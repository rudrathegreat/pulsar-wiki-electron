'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
const start = source.indexOf('function handleToolStatus(event)');
const code = source.slice(start, source.indexOf('\nfunction handleAiError', start));

function activityFixture() {
  const items = [];
  const details = { open: false };
  const activity = { hidden: true, querySelector: () => details };
  const activityOutput = { appendChild: item => items.push(item), scrollHeight: 320 };
  const context = {
    aiTarget: { activity, activityOutput, actions: [] },
    document: { createElement: () => ({ classList: { toggle() {} } }) },
    stripEmoji: String, scrollChat() {},
  };
  vm.runInNewContext(code, context);
  return { context, items, activity, details, activityOutput };
}

test('wiki activity shows one readable numbered item per action and updates its status', () => {
  const { context, items, activity } = activityFixture();
  context.handleToolStatus({ name: 'read_wiki_page', status: 'started', subject: 'pulsar-timing.md' });
  assert.equal(activity.hidden, false);
  assert.equal(items[0].textContent, 'Reading pulsar timing');
  context.handleToolStatus({ name: 'read_wiki_page', status: 'completed' });
  assert.equal(items.length, 1);
  assert.equal(items[0].textContent, 'Read pulsar timing');
  context.handleToolStatus({ name: 'list_wiki_pages', status: 'started' });
  context.handleToolStatus({ name: 'list_wiki_pages', status: 'completed' });
  assert.equal(items[1].textContent, 'Listed wiki pages');
  context.handleToolStatus({ name: 'read_source', status: 'started', subject: 'paper-name.pdf' });
  context.handleToolStatus({ name: 'read_source', status: 'failed', detail: 'Not found' });
  assert.equal(items[2].textContent, 'Reading source paper-name.pdf failed: Not found');
  context.handleToolStatus({ name: 'read_wiki_page', status: 'started' });
  context.handleToolStatus({ name: 'read_wiki_page', status: 'completed', subject: 'recovered-page' });
  assert.equal(items[3].textContent, 'Read recovered page');
});

test('wiki writes reveal filenames and retain them on completion or failure', () => {
  const { context, items, details, activityOutput } = activityFixture();
  const name = 'apply_wiki_changes';
  const files = ['timing-noise.md', 'index.md', 'log.md'];
  context.handleToolStatus({ name, status: 'started', files });
  assert.equal(details.open, true);
  assert.equal(activityOutput.scrollTop, 320);
  assert.equal(items[0].textContent, 'Editing timing-noise.md, index.md');
  context.handleToolStatus({ name, status: 'completed', files });
  assert.equal(items[0].textContent, 'Edited timing-noise.md, index.md (automatically logged in log.md)');
  context.handleToolStatus({ name, status: 'started', files });
  context.handleToolStatus({ name, status: 'failed', detail: 'Invalid sources' });
  assert.equal(items.length, 2);
  assert.equal(items[1].textContent, 'Editing timing-noise.md, index.md failed: Invalid sources');
  context.handleToolStatus({ name, status: 'started' });
  context.handleToolStatus({ name, status: 'completed' });
  assert.equal(items[2].textContent, 'Wiki changes saved.');
});

test('a real wiki save sends filenames through chat to the activity row', async t => {
  const { AgentService } = require('../agent/agent-service');
  const { callTool } = require('../agent/providers');
  const { ThreadStore } = require('../agent/thread-store');
  const { WikiTools } = require('../agent/wiki-tools');
  const rootDir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'wiki-activity-'));
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
  const wikiDir = path.join(rootDir, 'wiki');
  const rawDir = path.join(rootDir, 'raw');
  const dataDir = path.join(rootDir, 'data');
  for (const dir of [wikiDir, rawDir, dataDir]) fs.mkdirSync(dir);
  const service = new AgentService({
    instructions: 'Test wiki',
    wikiTools: new WikiTools({ rootDir, wikiDir, rawDir, dataDir }),
    threadStore: new ThreadStore({ dataDir }),
    authService: { async inferenceConfig() { return { model: 'test' }; } },
    providerFactory: () => ({
      async runTurn({ executeTool, onTool }) {
        await callTool(executeTool, onTool, 'apply_wiki_changes', {
          changes: [{ name: 'timing.md', content: '# Timing' }, { name: 'index', content: '[[timing]]' }],
          logSummary: 'Added timing',
        });
        return { text: 'Saved' };
      },
    }),
  });
  const { context, items } = activityFixture();
  const labels = [];
  await service.runTurn({
    threadId: service.createThread('Test').id, text: 'Save timing',
    onTool(event) {
      context.handleToolStatus(JSON.parse(JSON.stringify(event)));
      labels.push(items[0].textContent);
    },
  });
  assert.deepEqual(fs.readdirSync(wikiDir).sort(), ['index.md', 'log.md', 'timing.md']);
  assert.deepEqual(labels, ['Editing timing.md, index.md', 'Edited timing.md, index.md (automatically logged in log.md)']);
});

test('chat errors preserve partial output and manual stops replace typing dots with a neutral notice', () => {
  const children = ['partial response'];
  const el = { replaceChildren() { children.length = 0; }, appendChild(child) { children.push(child); } };
  const target = { el, buffer: 'partial response', activity: { classList: { remove() {} } } };
  const context = {
    aiTarget: target, state: {}, dom: { chatAbort: { style: {} } },
    document: { createElement: () => ({ setAttribute(key, value) { this[key] = value; } }) },
    scrollChat() {}, stripEmoji: text => text, updateAgentUi() {}, refreshThreads() {},
  };
  vm.runInNewContext(source.slice(source.indexOf('function showChatNotice'), source.indexOf('function appendChatMsg')), context);
  context.handleAiError({ text: 'Timed out' });
  context.handleAiDone(1);
  assert.equal(children[0], 'partial response');
  assert.equal(children[1].className, 'chat-error');
  assert.equal(children[1].role, 'alert');
  assert.equal(children[1].textContent, 'Error: Timed out');
  context.aiTarget = { ...target, buffer: '' };
  context.handleAiDone(-1);
  assert.equal(children.length, 1);
  assert.equal(children[0].role, 'status');
  assert.equal(children[0].textContent, 'You stopped this request.');

  const rows = [];
  context.clearChatMessages = () => {};
  context.appendChatMsg = (role, text) => {
    const row = { role, text, appendChild(child) { this.notice = child; } };
    rows.push(row);
    return { querySelector: () => row };
  };
  vm.runInNewContext(source.slice(source.indexOf('function renderThread(thread)'), source.indexOf('async function refreshThreads')), context);
  context.renderThread({ messages: [
    { role: 'user', text: 'edit' },
    { role: 'assistant', text: 'partial', timeoutNotice: 'Timed out' },
    { role: 'user', text: 'continue' },
  ] });
  assert.equal(rows[1].text, 'partial');
  assert.equal(rows[1].notice.className, 'chat-error');
  assert.equal(rows[1].notice.textContent, 'Error: Timed out');
  assert.equal(rows[2].notice, undefined);
});
