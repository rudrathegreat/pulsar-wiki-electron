'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ProviderSettings } = require('../agent/provider-settings');
const { geminiModels } = require('../agent/gemini');
const { createProvider } = require('../agent/providers');

test('Gemini settings validate before switching, persist outside chats and never return credentials in status', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'provider.json');
  const chatgpt = { status: async () => ({ ready: true }), inferenceConfig: async () => ({ accessToken: 'oauth' }) };
  const settings = new ProviderSettings(chatgpt, file, key => geminiModels(key, async (url, options) => {
    assert.equal(url.includes(key), false);
    assert.equal(options.headers['x-goog-api-key'], key);
    if (key === 'bad-key') return new Response('bad-key', { status: 400 });
    return Response.json({ models: ['gemini-test-pro', 'gemini-test-flash', 'gemini-test-image', 'other'].map(id =>
      ({ name: 'models/' + id, supportedGenerationMethods: ['generateContent'] })) });
  }));
  assert.equal((await settings.status()).provider, 'chatgpt');
  const status = await settings.update({ provider: 'gemini', key: 'private-key' });
  assert.equal(status.models.length, 2);
  assert.equal(status.selectedModel, 'gemini-test-flash');
  assert.ok(!JSON.stringify(status).includes('private-key'));
  await assert.rejects(settings.update({ provider: 'gemini', key: 'bad-key' }), /Google rejected/);
  await assert.rejects(settings.update({ provider: 'gemini', model: 'other' }), /Choose/);
  await settings.update({ provider: 'gemini', model: 'gemini-test-pro' });
  const restored = new ProviderSettings(chatgpt, file);
  assert.deepEqual(await restored.inferenceConfig(), { provider: 'gemini', apiKey: 'private-key', model: 'gemini-test-pro' });
  await restored.update({ remove: true });
  assert.equal((await restored.status()).ready, false);
  assert.ok(!fs.readFileSync(file, 'utf8').includes('private-key'));
  await assert.rejects(restored.inferenceConfig(), /Set up Gemini/);
  await restored.update({ provider: 'chatgpt' });
  assert.deepEqual(await restored.inferenceConfig(), { provider: 'chatgpt', accessToken: 'oauth' });
});

function stream(...parts) {
  return new Response(parts.map((part, i) => 'data: ' + JSON.stringify({
    candidates: [{ content: { parts: [part] }, finishReason: i === parts.length - 1 ? 'STOP' : undefined }],
  }) + '\n\n').join(''));
}

test('Gemini streams text, sends embedded documents and replays signed tool calls', async () => {
  const bodies = [];
  const call = { functionCall: { name: 'read', args: { name: 'test' }, id: '123' }, thoughtSignature: 'signed' };
  const adapter = createProvider({ provider: 'gemini', apiKey: 'secret', fetchImpl: async (url, options) => {
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:streamGenerateContent?alt=sse');
    assert.equal(options.headers['x-goog-api-key'], 'secret');
    bodies.push(JSON.parse(options.body));
    return bodies.length === 1 ? stream(call) : stream({ thought: true, text: 'hidden' }, { text: 'A' }, { text: 'B' });
  } });
  const deltas = [];
  const result = await adapter.runTurn({
    model: 'gemini-test', instructions: 'Help', tools: [{ name: 'read', inputSchema: { type: 'object' } }],
    messages: [{ role: 'assistant', text: 'previous' }, { role: 'user', content: [
      { type: 'input_text', text: 'read' }, { type: 'input_file', file_data: 'data:application/pdf;base64,YQ==' },
      { type: 'input_image', image_url: 'data:image/png;base64,Yg==' },
    ] }],
    executeTool: async (name, args) => name + args.name, onDelta: delta => deltas.push(delta),
  });
  assert.equal(bodies[0].contents[0].role, 'model');
  assert.equal(bodies[0].contents[1].parts[1].inlineData.mimeType, 'application/pdf');
  assert.equal(bodies[0].contents[1].parts[2].inlineData.mimeType, 'image/png');
  assert.deepEqual(bodies[1].contents[2].parts, [call]);
  assert.equal(bodies[1].contents[3].parts[0].functionResponse.response.result, 'readtest');
  assert.deepEqual(deltas, ['A', 'B']);
  assert.equal(result.text, 'AB');
});

test('Gemini rejects unavailable tools, incomplete streams and rate limits', async () => {
  for (const [response, code] of [
    [stream({ functionCall: { name: 'unlisted' } }), 'provider-error'],
    [new Response(''), 'provider-error'],
    [new Response('secret', { status: 429 }), 'rate-limit'],
  ]) {
    const adapter = createProvider({ provider: 'gemini', fetchImpl: async () => response });
    await assert.rejects(adapter.runTurn({ messages: [], model: 'test' }), error => error.code === code && !error.message.includes('secret'));
  }
});
