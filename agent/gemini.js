'use strict';

const { createInterface } = require('node:readline');
const { Readable } = require('node:stream');
const { ProviderError, MAX_RESPONSE_STEPS, callTool } = require('./providers');

const API = 'https://generativelanguage.googleapis.com/v1beta/models';

async function request(fetchImpl, apiKey, suffix, options) {
  let response;
  try {
    response = await fetchImpl(API + suffix, {
      ...options, redirect: 'error',
      headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
    });
  } catch {
    options.signal?.throwIfAborted();
    throw new ProviderError('Could not reach Google Gemini. Check your connection and try again.');
  }
  if (response.ok) return response;
  if (response.status === 429) throw new ProviderError('Gemini quota or rate limit reached. Check your Google API usage.', 'rate-limit');
  if ([401, 403].includes(response.status) || (response.status === 400 && !options.body)) {
    throw new ProviderError('Google rejected the Gemini API key. Check the key and its permissions.', 'invalid-api-key');
  }
  if (response.status === 404) throw new ProviderError('Gemini model unavailable. Refresh the models in Settings.', 'model-unavailable');
  throw new ProviderError('Gemini rejected the request (HTTP ' + response.status + '). Check model capabilities and input size.');
}

async function geminiModels(apiKey, fetchImpl = fetch) {
  const models = [];
  const signal = AbortSignal.timeout(15000);
  let token;
  do {
    const params = new URLSearchParams({ pageSize: '1000' });
    if (token) params.set('pageToken', token);
    const response = await request(fetchImpl, apiKey, '?' + params, { signal });
    const page = await response.json();
    for (const model of page.models || []) {
      const id = model.name?.split('/')[1];
      if (!/^gemini-[\w.-]+$/.test(id) || !model.supportedGenerationMethods?.includes('generateContent')) continue;
      if (/image|audio|tts|robotics|computer-use|live|embedding/i.test(id)) continue;
      models.push({ id, name: model.displayName || id });
    }
    token = page.nextPageToken;
  } while (token);
  if (!models.length) throw new ProviderError('Google returned no compatible Gemini models for this key.');
  return models;
}

function partsFor(message) {
  if (!Array.isArray(message.content)) return [{ text: message.content || message.text }];
  return message.content.map(part => {
    if (part.type === 'input_text') return { text: part.text };
    const match = /^data:([^;,]+);base64,(.+)$/.exec(part.image_url || part.file_data || '');
    if (!match) throw new ProviderError('Gemini requires an embedded image or PDF.');
    return { inlineData: { mimeType: match[1], data: match[2] } };
  });
}

function createGeminiAdapter({ apiKey, fetchImpl = fetch }) {
  return {
    reportsRequestStart: true,
    async runTurn({ model, instructions, messages, tools = [], executeTool, onDelta, onTool, signal, textFormat, onStarted }) {
      const contents = messages.map(message => ({
        role: message.role === 'assistant' ? 'model' : 'user', parts: partsFor(message),
      }));
      const body = { contents };
      if (instructions) body.systemInstruction = { parts: [{ text: instructions }] };
      if (tools.length) body.tools = [{ functionDeclarations: tools.map(tool => ({
        name: tool.name, description: tool.description, parametersJsonSchema: tool.inputSchema,
      })) }];
      if (textFormat?.schema) body.generationConfig = { responseMimeType: 'application/json', responseJsonSchema: textFormat.schema };

      try {
        for (let step = 0; step < MAX_RESPONSE_STEPS; step++) {
          const response = await request(fetchImpl, apiKey, '/' + encodeURIComponent(model) + ':streamGenerateContent?alt=sse',
            { method: 'POST', body: JSON.stringify(body), signal });
          onStarted?.();
          const parts = [];
          let text = '';
          let finish;
          const lines = createInterface({ input: Readable.fromWeb(response.body), crlfDelay: Infinity });
          for await (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const event = JSON.parse(line.slice(5));
            const candidate = event.candidates?.[0];
            if (event.error || event.promptFeedback?.blockReason) throw new ProviderError('Gemini could not process this prompt.');
            finish = candidate?.finishReason || finish;
            for (const part of candidate?.content?.parts || []) {
              parts.push(part);
              if (part.text && !part.thought) {
                text += part.text;
                onDelta?.(part.text);
              }
            }
          }
          signal?.throwIfAborted();
          if (finish !== 'STOP') throw new ProviderError('Gemini did not finish the response. Try a shorter request or a different model.');
          const calls = parts.filter(part => part.functionCall);
          if (!calls.length) {
            if (!text.trim()) throw new ProviderError('Gemini returned no text.', 'empty-response');
            return { text };
          }
          // Replay the complete model turn, including opaque thought signatures.
          contents.push({ role: 'model', parts });
          const results = [];
          for (const { functionCall: call } of calls) {
            signal?.throwIfAborted();
            if (!tools.some(tool => tool.name === call.name)) throw new ProviderError('Gemini requested an unavailable tool.');
            const result = await callTool(executeTool, onTool, call.name, call.args || {});
            results.push({ functionResponse: { name: call.name, id: call.id, response: { result } } });
          }
          contents.push({ role: 'user', parts: results });
        }
        throw new ProviderError('Gemini reached the response step limit.', 'response-step-limit');
      } catch (error) {
        if (signal?.aborted) throw new ProviderError('The request was stopped.', 'aborted');
        if (error instanceof ProviderError) throw error;
        throw new ProviderError('The Gemini response could not be read. Please try again.');
      }
    },
  };
}

module.exports = { createGeminiAdapter, geminiModels };
