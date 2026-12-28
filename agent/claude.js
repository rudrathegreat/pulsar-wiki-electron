'use strict';

const { createInterface } = require('node:readline');
const { Readable } = require('node:stream');
const { ProviderError, MAX_RESPONSE_STEPS, callTool } = require('./providers');

async function request(fetchImpl, apiKey, endpoint, options) {
  let response;
  try {
    response = await fetchImpl('https://api.anthropic.com/v1/' + endpoint, {
      ...options, redirect: 'error',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2026-10-21', 'Content-Type': 'application/json' },
    });
  } catch {
    options.signal?.throwIfAborted();
    throw new ProviderError('Could not reach Anthropic. Check your connection and try again.');
  }
  if (response.ok) return response;
  if ([401, 403].includes(response.status)) throw new ProviderError('Check the Claude API key and its permissions in Settings.', 'invalid-api-key');
  if (response.status === 429) throw new ProviderError('Claude API rate limit reached. Try again later.', 'rate-limit');
  if (response.status === 402) throw new ProviderError('Check your Anthropic API billing and credits.', 'billing-error');
  if (response.status === 404) throw new ProviderError('Claude model unavailable. Refresh the model list in Settings.', 'model-unavailable');
  if (response.status === 413) throw new ProviderError('The attachment or conversation exceeds the Claude API request limit.');
  throw new ProviderError('Claude API request failed (HTTP ' + response.status + '). Check model support, input size and API credits.');
}

async function claudeModels(apiKey, fetchImpl = fetch) {
  const models = [];
  const signal = AbortSignal.timeout(15000);
  let cursor;
  do {
    const params = new URLSearchParams({ limit: '100' });
    if (cursor) params.set('after_id', cursor);
    const response = await request(fetchImpl, apiKey, 'models?' + params, { signal });
    const page = await response.json();
    for (const { id, display_name } of page.data || []) {
      if (/^claude-[\w.-]+$/.test(id)) models.push({ id, name: display_name || id });
    }
    cursor = page.has_more && page.last_id;
  } while (cursor);
  if (!models.length) throw new ProviderError('No Claude models are available for this key.');
  return models;
}

function contentFor(message) {
  if (!Array.isArray(message.content)) return message.content || message.text;
  return message.content.map(part => {
    if (part.type === 'input_text') return { type: 'text', text: part.text };
    const match = /^data:(application\/pdf|image\/(?:png|jpeg|webp|gif));base64,(.+)$/.exec(part.image_url || part.file_data || '');
    if (!match) throw new ProviderError('Claude requires an embedded PDF or supported image.');
    return { type: match[1] === 'application/pdf' ? 'document' : 'image',
      source: { type: 'base64', media_type: match[1], data: match[2] } };
  });
}

async function readMessage(response, onDelta) {
  const content = [];
  const inputs = new Map();
  const openBlocks = new Set();
  let stopReason;
  let complete = false;
  const lines = createInterface({ input: Readable.fromWeb(response.body), crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.startsWith('data:')) continue;
    const event = JSON.parse(line.slice(5));
    const { index, delta } = event;
    if (event.type === 'error') throw new ProviderError('Claude interrupted the response. Try again.');
    if (event.type === 'content_block_start') {
      openBlocks.add(index);
      content[index] = event.content_block;
    }
    if (event.type === 'content_block_delta') {
      const block = content[index];
      if (delta.type === 'text_delta') {
        block.text += delta.text;
        onDelta?.(delta.text);
      } else if (delta.type === 'input_json_delta') {
        inputs.set(index, (inputs.get(index) || '') + delta.partial_json);
      } else if (delta.type === 'thinking_delta') block.thinking += delta.thinking;
      else if (delta.type === 'signature_delta') block.signature = delta.signature;
    }
    if (event.type === 'content_block_stop') openBlocks.delete(index);
    if (event.type === 'content_block_stop' && inputs.has(index)) {
      content[index].input = JSON.parse(inputs.get(index) || '{}');
      inputs.delete(index);
    }
    if (event.type === 'message_delta') stopReason = delta.stop_reason || stopReason;
    if (event.type === 'message_stop') complete = true;
  }
  if (!complete || openBlocks.size || inputs.size || !['end_turn', 'tool_use', 'stop_sequence'].includes(stopReason)) {
    throw new ProviderError('Claude did not finish the response. Try a shorter request or a different model.', 'incomplete-response');
  }
  return { content, stopReason };
}

function createClaudeAdapter({ apiKey, fetchImpl = fetch }) {
  return {
    reportsRequestStart: true,
    async runTurn({ model, instructions, messages, tools = [], executeTool, onDelta, onTool, signal, textFormat, onStarted }) {
      const body = {
        model, stream: true, max_tokens: 16384, system: instructions || undefined,
        messages: messages.map(message => ({ role: message.role, content: contentFor(message) })),
      };
      if (tools.length) body.tools = tools.map(tool => ({
        name: tool.name, description: tool.description, input_schema: tool.inputSchema,
      }));
      if (textFormat?.schema) body.output_config = { format: { type: 'json_schema', schema: textFormat.schema } };
      try {
        for (let step = 0; step < MAX_RESPONSE_STEPS; step++) {
          signal?.throwIfAborted();
          const response = await request(fetchImpl, apiKey, 'messages', { method: 'POST', body: JSON.stringify(body), signal });
          onStarted?.();
          const { content, stopReason } = await readMessage(response, onDelta);
          signal?.throwIfAborted();
          if (stopReason !== 'tool_use') {
            const text = content.filter(block => block.type === 'text').map(block => block.text).join('');
            if (!text.trim()) throw new ProviderError('Claude returned no text.', 'empty-response');
            return { text };
          }
          const calls = content.filter(block => block.type === 'tool_use');
          if (!calls.length || calls.some(call => !call.id || !tools.some(tool => tool.name === call.name))) {
            throw new ProviderError('Claude requested an unavailable tool.');
          }
          const results = [];
          for (const call of calls) {
            signal?.throwIfAborted();
            const result = await callTool(executeTool, onTool, call.name, call.input);
            results.push({ type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(result), is_error: result?.ok === false });
          }
          body.messages.push({ role: 'assistant', content }, { role: 'user', content: results });
        }
        throw new ProviderError('Claude reached the response step limit.', 'response-step-limit');
      } catch (error) {
        if (signal?.aborted) throw new ProviderError('The request was stopped.', 'aborted');
        if (error instanceof ProviderError) throw error;
        throw new ProviderError('The Claude response could not be read. Please try again.');
      }
    },
  };
}

module.exports = { createClaudeAdapter, claudeModels };
