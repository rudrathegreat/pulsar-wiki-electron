'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const test = require('node:test');
const { ProviderSettings } = require('../agent/provider-settings');

test('provider dropdown shows only the selected controls and restores saved models', async t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'provider-picker-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const file = path.join(folder, 'provider.json');
  let lookups = 0;
  const settings = new ProviderSettings({ status: async () => ({ ready: false }) }, file, async () => {
    lookups++;
    return [{ id: 'gemini-test', name: 'Test' }];
  });
  const source = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
  assert.match(html, /<select id="ai-provider"[^>]*>\s*<option value="chatgpt">ChatGPT<\/option>\s*<option value="gemini">Google Gemini<\/option>\s*<option value="claude">Anthropic Claude<\/option>/);
  const elements = new Map();
  const $ = id => {
    assert.ok(html.includes('id="' + id + '"'), id);
    if (!elements.has(id)) elements.set(id, {
      addEventListener(type, fn) { this[type] = fn; },
      setAttribute() {}, removeAttribute() {}, focus() {},
      replaceChildren() { this.items = []; }, appendChild(option) { this.items.push(option); },
    });
    return elements.get(id);
  };
  const dom = new Proxy({}, { get: (_, key) => $(key.replace(/[A-Z]/g, c => '-' + c.toLowerCase())) });
  const state = { chatgpt: await settings.status() };
  const context = vm.createContext({
    state, $, dom, document: { createElement: () => ({}) }, modelUpdateNotice: null,
    api: { updateProvider: input => settings.update(input) }, stripEmoji: text => text, updateAgentUi() {},
  });
  vm.runInContext(source.slice(source.indexOf('function accountLabel('), source.indexOf('function openChatGPTSettings('))
    + source.slice(source.indexOf('async function changeProvider('), source.indexOf('dom.chatgptModelSave.addEventListener')), context);
  context.renderChatGPTSettings();
  const picker = $('ai-provider');
  assert.equal(picker.value, 'chatgpt');
  assert.equal(dom.chatgptConnect.hidden, false);
  assert.ok($('gemini-form').hidden && $('claude-form').hidden);

  async function select(value) {
    picker.value = value;
    picker.change({ target: picker });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(dom.chatgptError.textContent, '');
    assert.equal(state.chatgpt.provider, value);
    assert.equal($('gemini-form').hidden, value !== 'gemini');
    assert.equal($('claude-form').hidden, value !== 'claude');
    assert.equal(dom.chatgptConnect.hidden, value !== 'chatgpt');
    assert.equal($('provider-options').hidden, false);
  }
  await select('gemini');
  assert.ok($('gemini-key').required && dom.chatgptModelField.hidden);
  assert.equal(lookups, 0);
  $('gemini-key').value = 'test-key';
  $('gemini-form').submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(dom.chatgptModel.value, 'gemini-test');
  assert.equal(dom.chatgptModelField.hidden, false);
  $('gemini-key').value = 'unsaved';
  await select('claude');
  assert.equal($('gemini-key').value, '');
  assert.ok(dom.chatgptModelField.hidden);
  assert.equal(dom.chatgptModel.items.length, 0);
  await select('chatgpt');
  await select('gemini');
  assert.equal(lookups, 1);
  assert.equal(dom.chatgptModel.value, 'gemini-test');
  assert.equal((await new ProviderSettings({}, file).status()).provider, 'gemini');
});
