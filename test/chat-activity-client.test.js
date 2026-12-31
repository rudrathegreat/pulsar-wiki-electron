'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
const start = source.indexOf('function handleToolStatus(event)');
const code = source.slice(start, source.indexOf('\nfunction handleAiError', start));

test('wiki activity shows one readable numbered item per action and updates its status', () => {
  const items = [];
  const activity = { hidden: true };
  const context = {
    aiTarget: { activity, activityOutput: { appendChild: item => items.push(item) }, actions: [] },
    document: { createElement: () => ({ textContent: '', classList: { toggle() {} } }) },
    stripEmoji: value => String(value), scrollChat() {},
  };
  vm.createContext(context);
  vm.runInContext(code, context);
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
