'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ThreadStore } = require('../agent/thread-store');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../server.js'), 'utf8');
const handler = source.slice(source.indexOf("wss.on('connection'"), source.indexOf("server.on('upgrade'"));

test('chat allows 15 minutes, reports timeout once and stops immediately on request', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const wss = new EventEmitter();
  const ws = new EventEmitter();
  const replies = [];
  const turns = [];
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-timeout-'));
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));
  const store = new ThreadStore({ dataDir });
  const { id } = store.create();
  const prior = [{ role: 'user', text: 'hello' }, { role: 'assistant', text: 'hi' }];
  store.append(id, prior);
  const workspace = {
    ingestJobs: new Map(),
    agentService: {
      threadStore: store,
      runTurn({ signal, onDelta }) {
        if (!turns.length) {
          onDelta('Partial ');
          onDelta('reply');
        }
        turns.push(signal);
        return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
      },
    },
  };
  ws.readyState = 1;
  ws.send = data => replies.push(JSON.parse(data));
  vm.runInNewContext(source.match(/const CHAT_TIMEOUT_MINUTES = .*?;/)[0] + handler, {
    wss, WebSocket: { OPEN: 1 }, CHAT_PROTOCOL_VERSION: 4, AbortController, setTimeout, clearTimeout,
    requestWorkspace: () => workspace, currentWorkspace: () => workspace,
    workspaceScope: { run: (_, fn) => fn() },
  });
  wss.emit('connection', ws);
  replies.length = 0;
  const send = type => ws.emit('message', JSON.stringify({ type, threadId: id, text: 'edit' }));
  send('chat');
  replies.length = 0;
  t.mock.timers.tick(899999);
  assert.equal(turns[0].aborted, false);
  t.mock.timers.tick(1);
  assert.equal(turns[0].aborted, true);
  await new Promise(setImmediate);
  assert.deepEqual(replies.map(m => m.code), ['chat-timeout', 1]);
  assert.match(replies[0].text, /timed out after 15 minutes/);
  const reopened = new ThreadStore({ dataDir });
  assert.deepEqual(reopened.get(id).messages.map(m => m.text), ['hello', 'hi', 'edit', 'Partial reply']);
  assert.equal(reopened.get(id).messages.at(-1).timeoutNotice, replies[0].text);
  assert.deepEqual(reopened.context(id), prior);
  replies.length = 0;
  send('chat');
  send('abort');
  assert.equal(turns[1].aborted, true);
  t.mock.timers.tick(900000);
  await new Promise(setImmediate);
  assert.deepEqual(replies, [{ type: 'done', code: -1, threadId: id }]);
  assert.equal(store.get(id).messages.length, 4);

  const fresh = store.create();
  ws.emit('message', JSON.stringify({ type: 'chat', threadId: fresh.id, text: 'first question' }));
  t.mock.timers.tick(900000);
  const loaded = new ThreadStore({ dataDir });
  assert.equal(loaded.get(fresh.id).title, 'first question');
  assert.equal(loaded.get(fresh.id).messages[1].text, '');
  assert.match(loaded.get(fresh.id).messages[1].timeoutNotice, /timed out/);
  loaded.append(fresh.id, prior);
  assert.deepEqual(loaded.context(fresh.id), prior);
});
