'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const app = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
const markup = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');

function defaultPublicationStatus() {
  const select = markup.match(/<select id="source-refereed"[^>]*>([\s\S]*?)<\/select>/)[1];
  return select.match(/<option value="([^"]+)" selected>/)[1];
}

function client(searchSources) {
  const nodes = new Map();
  const element = id => {
    if (!nodes.has(id)) nodes.set(id, { value: '', hidden: false, innerHTML: '', classList: { remove() {} }, reportValidity: () => true });
    return nodes.get(id);
  };
  for (const [id, value] of Object.entries({ 'source-search-input': 'pulsar', 'source-sort': 'default', 'source-refereed': defaultPublicationStatus(), 'source-collection': 'all' })) element(id).value = value;
  const context = { AbortController, $: element, workspaceId: 'one', state: { selectedSourceIds: new Set(), sourcePapers: new Map() }, api: { searchSources }, SOURCE_FILTERS: [],
    dom: { sourceSearchInput: element('source-search-input'), sourceFilterSuggestions: element('suggestions'), sourceSearchStatus: element('status'), sourceResults: element('results') },
    closeSourceDetail(options) { assert.equal(options.restoreResults, false); }, loadSourceKeywords() {}, stripEmoji: String,
    renderSourceResults(results) { context.rendered = results; context.state.sourceResults = results; },
  };
  vm.createContext(context);
  vm.runInContext(app.slice(app.indexOf('async function runSourceSearch('), app.indexOf('function updateFilterSuggestions(')), context);
  return { context, element };
}

test('submitted searches retain inline restrictions but request the entire screened collection', async () => {
  const requests = [];
  const c = client(async (...args) => { requests.push(args); return { results: [] }; });
  await c.context.runSourceSearch();
  assert.equal(requests[0][2].sort, 'default');
  assert.equal(requests[0][1], 120);
  assert.equal(requests[0][2].filters.refereed, 'all');
  c.element('source-sort').value = 'citations';
  c.element('source-refereed').value = 'all';
  c.element('source-search-input').value = 'pulsar year:2024';
  c.element('source-min-citations').value = '10';
  await c.context.runSourceSearch();
  assert.equal(requests[1][2].sort, 'default');
  assert.equal(requests[1][0], 'pulsar year:2024');
  assert.equal(requests[1][2].filters.year, undefined);
  assert.equal(requests[1][2].filters.minCitations, undefined);
});

test('toolbar changes derive reversible views without issuing searches, ranking or author lookups', async () => {
  const papers = [
    { id: 'A', publicationStatus: 'refereed', collections: ['astronomy', 'physics'], published: '2020-01', citationCount: 4, authors: ['Zhao'] },
    { id: 'B', publicationStatus: 'non-refereed', collections: ['physics'], published: '2025-01', citationCount: 4, authors: ['Allen'] },
    { id: 'C', publicationStatus: 'refereed', collections: ['physics'], published: '2021-02', citationCount: 30, authors: ['Bell'], downloaded: true },
    { id: 'D', citationCount: null },
  ];
  let searches = 0, lookups = 0, keywords = 0;
  const { context, element } = client(async () => { searches++; return { results: papers, ranking: 'ai' }; });
  context.window = { AuthorOrcids: { hydrate() { lookups++; } } };
  context.loadSourceKeywords = () => { keywords++; };
  context.dom.sourceResultsSection = {};
  context.resultPaperMarkup = paper => paper.id;
  context.updateSourceSelection = () => {};
  const listeners = {};
  for (const id of ['sort', 'collection', 'refereed', 'min-citations', 'downloaded-filter']) {
    element('source-' + id).addEventListener = (event, handler) => { listeners[id] = handler; };
  }
  vm.runInContext(app.slice(app.indexOf('function renderSourceResults('), app.indexOf('function updateSourceSelection(')), context);
  vm.runInContext(app.slice(app.indexOf("for (const id of ['source-sort'"), app.indexOf("dom.sourceSearchInput.addEventListener('input'")), context);
  await context.runSourceSearch();
  assert.equal(element('results').innerHTML, 'ABCD');
  assert.equal(element('source-results-title').textContent, '4 papers found');
  element('source-search-input').value = 'unfinished new query';
  const change = (id, value, expected) => {
    element('source-' + id).value = value;
    listeners[id]();
    assert.equal(element('results').innerHTML, expected);
  };
  change('refereed', 'refereed', 'AC');
  assert.equal(element('source-results-title').textContent, 'Showing 2 of 4 papers');
  change('refereed', 'all', 'ABCD');
  assert.equal(element('source-results-title').textContent, '4 papers found');
  context.state.selectedSourceIds.add('B');
  change('sort', 'citations', 'CABD');
  assert.ok(context.state.selectedSourceIds.has('B'));
  change('sort', 'recent', 'BCAD');
  change('sort', 'author', 'BCAD');
  change('sort', 'default', 'ABCD');
  change('collection', 'astronomy', 'A');
  assert.equal(context.state.selectedSourceIds.size, 0);
  change('collection', 'physics', 'ABC');
  change('min-citations', '5', 'C');
  change('min-citations', '4', 'ABC');
  change('downloaded-filter', 'hide', 'AB');
  change('refereed', 'non-refereed', 'B');
  change('refereed', 'all', 'AB');
  change('downloaded-filter', 'all', 'ABC');
  change('collection', 'all', 'ABC');
  change('min-citations', '', 'ABCD');
  assert.deepEqual([searches, lookups, keywords], [1, 1, 1]);
  assert.equal(context.state.sourceResults, papers);
});

test('late searches cannot replace newer filtered results or errors', async () => {
  const pending = [];
  const c = client((_query, _limit, _options, signal) => new Promise((resolve, reject) => pending.push({ resolve, reject, signal })));
  const first = c.context.runSourceSearch();
  const second = c.context.runSourceSearch();
  assert.equal(pending[0].signal.aborted, true);
  assert.equal(pending[1].signal.aborted, false);
  pending[1].resolve({ results: ['new'] });
  await second;
  pending[0].resolve({ results: ['old'] });
  await first;
  assert.equal(c.context.rendered[0], 'new');
  const third = c.context.runSourceSearch();
  const fourth = c.context.runSourceSearch();
  pending[3].resolve({ results: ['newest'] });
  await fourth;
  pending[2].reject(new Error('Stale error'));
  await third;
  assert.equal(c.context.rendered[0], 'newest');
  assert.doesNotMatch(c.element('status').textContent, /Stale error/);
});

test('question searches issue one request and show the selected route', async () => {
  const calls = [];
  const c = client(async (...args) => { calls.push(args); return { results: [], query: { intent: 'research-question' } }; });
  c.element('source-search-input').value = 'what is a pulsar?';
  await c.context.runSourceSearch();
  assert.equal(calls.length, 1);
  assert.match(c.element('status').textContent, /Research question complete/);
});

 test('downloaded filter updates visible results without losing search results', () => {
  const nodes = new Map();
  const element = id => {
    if (!nodes.has(id)) nodes.set(id, { value: '', hidden: false, textContent: '' });
    return nodes.get(id);
  };
  const results = [{ id: 'saved', downloaded: true }, { id: 'new', downloaded: false }];
  const context = { $: element, state: { selectedSourceIds: new Set(), sourcePapers: new Map() },
    dom: { sourceResultsSection: {}, sourceResults: {} }, window: {},
    resultPaperMarkup: paper => paper.id, updateSourceSelection() {} };
  vm.createContext(context);
  vm.runInContext(app.slice(app.indexOf('function renderSourceResults('), app.indexOf('function updateSourceSelection(')), context);
  element('source-downloaded-filter').value = 'hide';
  context.renderSourceResults(results);
  assert.equal(context.dom.sourceResults.innerHTML, 'new');
  assert.equal(element('source-results-title').textContent, 'Showing 1 of 2 papers');
  assert.equal(context.state.sourceResults.length, 2);
  context.renderSourceResults([results[0]]);
  assert.match(context.dom.sourceResults.innerHTML, /All results are already downloaded/);
  element('source-downloaded-filter').value = 'all';
  context.renderSourceResults(context.state.sourceResults);
  assert.equal(context.dom.sourceResults.innerHTML, 'saved');
 });

test('keeps results hidden until the single ranked response arrives', async () => {
  let finish;
  const c = client((...args) => new Promise(resolve => {
    assert.equal(args.length, 4);
    finish = resolve;
  }));
  const search = c.context.runSourceSearch();
  assert.equal(c.context.rendered, undefined);
  assert.match(c.element('status').className, /loading/);
  finish({ results: [{ id: 'best' }, { id: 'next' }], ranking: 'ai' });
  await search;
  assert.deepEqual(c.context.rendered.map(p => p.id), ['best', 'next']);
});
