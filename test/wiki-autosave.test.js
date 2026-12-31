'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
function client(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const pages = { first: 'original\r\n', second: 'other' };
  const writes = [];
  function element() {
    const children = {};
    return {
      isConnected: true, append() {}, replaceChildren() {}, setAttribute() {}, remove() {},
      replaceWith() {}, focus() {},
      addEventListener(name, fn) { this[name] = fn; },
      querySelector(key) { return children[key] ??= element(); },
    };
  }
  const c = {
    state: {}, setTimeout, clearTimeout, writes, pages,
    document: { createElement: element }, dom: { wikiBc: element(), wikiBody: element() },
    normalizeWikiPageName: name => name, escHtml: s => s, $: element,
    updateWikiHistory() {}, highlightSidebarItem() {}, showPanel(panel) { c.state.panel = panel; },
    window: {
      WikiEditor(root, content, callbacks) {
        c.editor = callbacks;
        c.rendered = content;
        return { destroy() {} };
      },
      SourceEditor(field) { c.field = field; return { sync() {}, destroy() {} }; },
    },
    api: {
      async getWikiPage(page) { return { content: pages[page] }; },
      async saveWikiPage(page, value, base) {
        writes.push([page, value, base]);
        await c.delay;
        if (pages[page] !== base) throw Error('Page changed on disk');
        pages[page] = value;
      },
    },
  };
  c.dom.wikiBc.append = (status, action) => { c.status = status; c.markdown = action; };
  vm.runInNewContext(source.slice(source.indexOf('function wikiAutosave('), source.indexOf('function revealWikiFindMatch('))
    + source.slice(source.indexOf('function editWikiPage('), source.indexOf('\n}', source.indexOf('function editWikiPage(')) + 2), c);
  return c;
}

test('inline edits save after a short pause and during continuous typing', async t => {
  const c = client(t);
  await c.openPage('first');
  c.editor.change('one');
  t.mock.timers.tick(150);
  assert.equal(c.writes.length, 1);
  await c.state.inline.flush();
  for (let i = 0; i < 10; i++) {
    c.editor.change(String(i));
    t.mock.timers.tick(100);
  }
  assert.equal(c.writes.length, 2);
  await c.state.inline.flush();
  assert.equal(c.pages.first, '9');
  assert.equal(c.status.textContent, 'Saved');
});

test('leaving Markdown immediately saves before reopening the same page', async t => {
  const c = client(t);
  await c.openPage('first');
  await c.markdown.click();
  c.field.value = 'edited\n';
  c.field.input();
  await c.openPage('second');
  await c.openPage('first');
  assert.equal(c.rendered, 'edited\r\n');
  assert.equal(c.pages.second, 'other');
});

test('navigation waits for edits made during an outstanding save', async t => {
  const c = client(t);
  await c.openPage('first');
  let release;
  c.delay = new Promise(resolve => { release = resolve; });
  c.editor.change('one');
  t.mock.timers.tick(150);
  c.editor.change('two');
  const leaving = c.openPage('second');
  assert.equal(c.state.currentPage, 'first');
  release();
  await leaving;
  assert.deepEqual(c.writes, [['first', 'one', 'original\r\n'], ['first', 'two', 'one']]);
  assert.equal(c.state.currentPage, 'second');
});

test('a conflict keeps the draft open and leaves external edits untouched', async t => {
  const c = client(t);
  await c.openPage('first');
  c.editor.change('mine');
  c.pages.first = 'external';
  await c.openPage('second');
  assert.equal(c.state.currentPage, 'first');
  assert.equal(c.pages.first, 'external');
  assert.equal(c.state.inline.content(), 'mine');
  assert.match(c.status.textContent, /Unsaved.*retry/);
});
