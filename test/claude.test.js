'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createProvider } = require('../agent/providers');
const { claudeModels } = require('../agent/claude');
const { ProviderSettings } = require('../agent/provider-settings');

test('Claude reads paginated models, preserves Gemini settings and isolates API keys', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'provider.json');
  const gemini = { apiKey: 'google-secret', model: 'gemini-test', models: [{ id: 'gemini-test' }] };
  fs.writeFileSync(file, JSON.stringify({ provider: 'gemini', ...gemini }));
  const listClaude = key => claudeModels(key, async (url, options) => {
    assert.equal(options.headers['x-api-key'], 'anthropic-secret');
    assert.ok(url.startsWith('https://api.anthropic.com/v1/models?'));
    assert.ok(!url.includes('secret'));
    return Response.json(url.includes('after_id=claude-opus')
      ? { data: [{ id: 'claude-sonnet', display_name: 'Sonnet' }] }
      : { data: [{ id: 'claude-opus' }], has_more: true, last_id: 'claude-opus' });
  });
  const settings = new ProviderSettings({}, file, undefined, listClaude);
  await assert.rejects(settings.update({ provider: 'claude' }), /Enter a Claude/);
  const status = await settings.update({ provider: 'claude', key: 'anthropic-secret' });
  assert.equal(status.models.length, 2);
  assert.equal(status.selectedModel, 'claude-sonnet');
  assert.ok(status.geminiSaved && status.claudeSaved);
  assert.ok(!JSON.stringify(status).includes('secret'));
  await settings.update({ provider: 'claude', model: 'claude-opus' });
  const restored = new ProviderSettings({}, file, async key => {
    assert.equal(key, gemini.apiKey);
    return gemini.models;
  });
  assert.deepEqual(await restored.inferenceConfig(), { provider: 'claude', apiKey: 'anthropic-secret', model: 'claude-opus' });
  await restored.update({ provider: 'gemini' });
  await restored.update({ provider: 'claude', remove: true });
  assert.deepEqual(await restored.inferenceConfig(), { provider: 'gemini', apiKey: gemini.apiKey, model: gemini.model });
  assert.ok(!fs.readFileSync(file, 'utf8').includes('anthropic-secret'));
});

function stream(block, deltas, reason, complete = true) {
  const events = [
    { type: 'message_start' },
    { type: 'content_block_start', index: 0, content_block: block },
    ...deltas.map(delta => ({ type: 'content_block_delta', index: 0, delta })),
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: reason } },
  ];
  if (complete) events.push({ type: 'message_stop' });
  return new Response(events.map(event => 'event: ' + event.type + '\ndata: ' + JSON.stringify(event) + '\n\n').join(''));
}

const tool = { name: 'read_wiki_page', inputSchema: { type: 'object' } };
const call = { type: 'tool_use', id: 'tool-1', name: tool.name, input: {} };
const input = ['{"name":', '"timing"}'].map(partial_json => ({ type: 'input_json_delta', partial_json }));
const request = { model: 'claude-sonnet', messages: [{ role: 'user', text: 'read this' }], tools: [tool] };

test('Claude streams a tool round trip with PDF and image input', async () => {
  const bodies = [];
  const deltas = [];
  const adapter = createProvider({ provider: 'claude', apiKey: 'private', fetchImpl: async (url, options) => {
    assert.equal(url, 'https://api.anthropic.com/v1/messages');
    assert.equal(options.headers['x-api-key'], 'private');
    assert.ok(options.headers['anthropic-version']);
    bodies.push(JSON.parse(options.body));
    return bodies.length === 1 ? stream(call, input, 'tool_use')
      : stream({ type: 'text', text: '' }, ['Pulsar', ' timing'].map(text => ({ type: 'text_delta', text })), 'end_turn');
  } });
  const result = await adapter.runTurn({
    ...request, instructions: 'Help',
    messages: [{ role: 'user', content: [
      { type: 'input_text', text: 'Read' }, { type: 'input_file', file_data: 'data:application/pdf;base64,YQ==' },
      { type: 'input_image', image_url: 'data:image/png;base64,Yg==' },
    ] }],
    executeTool: async (name, args) => ({ name, args }), onDelta: text => deltas.push(text),
  });
  assert.equal(bodies[0].system, 'Help');
  assert.deepEqual(bodies[0].messages[0].content.map(part => part.type), ['text', 'document', 'image']);
  assert.deepEqual(bodies[0].tools[0].input_schema, tool.inputSchema);
  const output = bodies[1].messages[2].content[0];
  assert.equal(output.tool_use_id, 'tool-1');
  assert.deepEqual(JSON.parse(output.content), { name: tool.name, args: { name: 'timing' } });
  assert.deepEqual(deltas, ['Pulsar', ' timing']);
  assert.equal(result.text, 'Pulsar timing');
});

test('Claude rejects incomplete tool calls, unlisted tools and credential errors without executing', async () => {
  let executed = false;
  for (const response of [
    stream(call, input, 'tool_use', false), stream(call, input, 'max_tokens'),
    stream({ ...call, name: 'other' }, input, 'tool_use'), new Response('secret', { status: 401 }),
  ]) {
    const adapter = createProvider({ provider: 'claude', fetchImpl: async () => response });
    await assert.rejects(adapter.runTurn({ ...request, executeTool: () => { executed = true; } }),
      error => error.name === 'ProviderError' && !error.message.includes('secret'));
  }
  assert.equal(executed, false);
});

test('Claude sends structured response schemas and honors cancellation', async () => {
  const schema = { type: 'object', properties: {}, additionalProperties: false };
  let calls = 0;
  const adapter = createProvider({ provider: 'claude', fetchImpl: async (_url, options) => {
    calls++;
    assert.deepEqual(JSON.parse(options.body).output_config.format, { type: 'json_schema', schema });
    return stream({ type: 'text', text: '' }, [{ type: 'text_delta', text: '{}' }], 'end_turn');
  } });
  await adapter.runTurn({ ...request, tools: [], textFormat: { schema } });
  await assert.rejects(adapter.runTurn({ ...request, signal: AbortSignal.abort() }), { code: 'aborted' });
  assert.equal(calls, 1);
});
