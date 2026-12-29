'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const app = fs.readFileSync(path.join(__dirname, '..', 'public/app.js'), 'utf8');
const paper = { id: 'one', title: '<Pulsar clocks>', authors: ['A', 'B', 'C', 'D'], publication: 'Timing journal', abstract: 'Timing & noise', keywords: ['Pulsars'], canImport: true };
function client(getRelatedSources = async () => ({ groups: [] })) {
  const nodes = new Map();
  const element = id => {
    if (!nodes.has(id)) nodes.set(id, { innerHTML: '', textContent: '', hidden: false, disabled: false, focus() {}, classList: { toggle() {} } });
    return nodes.get(id);
  };
  const context = { AbortController, workspaceId: 'workspace1', state: { sourceResults: [paper], sourcePapers: new Map([[paper.id, paper]]), sourcePaperHistory: [], selectedSourceIds: new Set() },
    document: { querySelectorAll: () => [] },
    window: {},
    showPanel(panel) { context.state.panel = panel; },
    api: { getRelatedSources, async getSourceKeywords() { return { keywords: ['Timing'] }; } },
    stripEmoji: String, escHtml: value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), $: element,
    dom: { sourceResultsSection: element('results-section'), sourceResults: element('results'), sourceSelectedCount: element('count'), sourceImportSelected: element('import') },
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'notifications.js'), 'utf8'), context);
  vm.runInContext(app.slice(app.indexOf('function typesetMath('), app.indexOf('function wikiLinkForInAppNavigation(')), context);
  vm.runInContext(app.slice(app.indexOf('function formatPaperDate('), app.indexOf('async function runSourceSearch(')), context);
  vm.runInContext(app.slice(app.indexOf('async function importSelectedSources('), app.indexOf('function monitorSourceJob(')), context);
  context.dom.sourceJobStatus = element('job-status');
  context.loadFiles = async () => {};
  context.setSourceView = () => {};
  return { context, element };
}
test('paper abstracts typeset math on every navigation and keep HTML escaped', async () => {
  const c = client();
  const calls = [];
  c.context.renderMathInElement = (root, options) => calls.push({ root, options, markup: c.element('source-paper-metadata').innerHTML });
  const abstract = String.raw`A <script>alert(1)</script> & $M_\odot$; \(x_1^2\); $$\frac{a}{b}$$; \[\Delta t\].`;
  c.context.state.sourcePapers.set('math', { ...paper, id: 'math', abstract });
  await c.context.showSourceDetail('math');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].root, c.element('source-paper-abstract'));
  assert.ok(calls[0].markup.includes(c.context.escHtml(abstract)));
  assert.doesNotMatch(calls[0].markup, /<script>/);
  assert.deepEqual(Array.from(calls[0].options.delimiters, d => [d.left, d.right, d.display]), [
    ['$$', '$$', true], ['\\[', '\\]', true], ['\\(', '\\)', false], ['$', '$', false],
  ]);
  assert.equal(calls[0].options.throwOnError, false);
  await c.context.showSourceDetail('one');
  assert.equal(calls.length, 2);
  assert.match(calls[1].markup, /Timing &amp; noise/);
});

test('paper cards show citation counts and distinguish missing counts from zero', () => {
  const c = client();
  for (const [citationCount, expected] of [[8, '8 citations'], [1, '1 citation'], [0, '0 citations'], [null, 'Citations unavailable'], [undefined, 'Citations unavailable']]) {
    const markup = c.context.resultPaperMarkup({ ...paper, citationCount });
    assert.ok(markup.includes(`<p class="source-result-citations">${expected}</p>`));
  }
});

test('cite button saves the displayed paper and reports success or failure', async () => {
  const c = client();
  const markup = c.context.resultPaperMarkup(paper);
  assert.match(markup, /<button type="button" data-source-cite="one">Cite Article<\/button>/);
  let id;
  c.context.api.citeSource = async value => { id = value; return { added: true }; };
  const button = { disabled: false, textContent: '' };
  await c.context.citeSource('one', button);
  assert.equal(id, 'one');
  assert.equal(button.textContent, 'Added to references');
  c.context.api.citeSource = async () => ({ added: false });
  await c.context.citeSource('one', button);
  assert.equal(button.textContent, 'Already in references');
  c.context.setTimeout = () => {};
  c.context.clearTimeout = () => {};
  c.context.api.citeSource = async () => { throw new Error('Save failed'); };
  await c.context.citeSource('one', button);
  assert.equal(button.disabled, false);
  assert.match(c.element('workspace-status').textContent, /Save failed/);
});

test('direct import uses only the open paper and preserves other selections', async () => {
  const c = client();
  c.context.state.selectedSourceIds.add('other');
  await c.context.showSourceDetail('one');
  let importedIds;
  let finish;
  c.context.api.importSources = ids => {
    importedIds = [...ids];
    return new Promise(resolve => { finish = resolve; });
  };
  assert.equal(c.element('source-paper-import-current').disabled, false);
  const importing = c.context.importCurrentSource();
  assert.deepEqual(importedIds, ['one']);
  assert.equal(c.element('source-paper-import-current').disabled, true);
  assert.equal(c.element('source-paper-import').disabled, true);
  await c.context.importSelectedSources();
  assert.deepEqual(importedIds, ['one']);
  finish({ imported: [paper] });
  await importing;
  assert.equal(c.context.state.selectedSourceIds.has('other'), true);
  assert.equal(c.element('source-paper-import-current').disabled, false);
});

test('a paper opened from Ask AI shows the matching record and imports it from Sources', async () => {
  const c = client();
  const bibcode = '2024A&A...123..456A';
  const linked = { ...paper, id: 'linked', title: 'Linked pulsar paper', bibcode };
  c.context.api.searchSources = async (query, limit, { filters }) => {
    assert.equal(query, `bibcode:${bibcode} source:ads`);
    assert.equal(limit, 1);
    assert.equal(filters.refereed, 'all');
    return { results: [linked] };
  };
  await c.context.openLinkedPaper(bibcode);
  assert.equal(c.context.state.panel, 'files');
  assert.match(c.element('source-paper-metadata').innerHTML, /Linked pulsar paper/);
  assert.equal(c.element('source-paper-import-current').disabled, false);
  let importedIds;
  c.context.api.importSources = async ids => { importedIds = [...ids]; return { imported: [linked] }; };
  await c.context.importCurrentSource();
  assert.deepEqual(importedIds, ['linked']);
});
test('direct import follows nested navigation and rejects unavailable papers', async () => {
  const c = client();
  c.context.state.sourcePapers.set('two', { ...paper, id: 'two', canImport: false });
  await c.context.showSourceDetail('two');
  assert.equal(c.element('source-paper-import-current').disabled, true);
  c.context.api.importSources = () => { assert.fail('Unavailable paper must not import'); };
  await c.context.importCurrentSource();
  await c.context.showSourceDetail('one');
  let importedIds;
  c.context.api.importSources = async ids => { importedIds = [...ids]; throw new Error('Download failed'); };
  await c.context.importCurrentSource();
  assert.deepEqual(importedIds, ['one']);
  assert.equal(c.element('source-paper-import-current').disabled, false);
  assert.equal(c.element('job-status').textContent, 'Download failed');
});

test('imports preserve the selected-count element and notify only saved sources on repeated imports', async () => {
  const c = client();
  // Replacing a button's contents detaches its count span in the browser.
  for (const property of ['textContent', 'innerHTML']) {
    Object.defineProperty(c.context.dom.sourceImportSelected, property, {
      set() { c.context.dom.sourceSelectedCount = null; },
    });
  }
  const notifications = [], monitored = [];
  c.context.notifySourceAdded = file => notifications.push(file.name);
  c.context.monitorSourceJob = id => monitored.push(id);
  let loads = 0;
  c.context.loadFiles = async () => { loads++; };
  c.context.api.importSources = async () => ({
    imported: [{ name: 'saved.pdf' }], failed: [{ id: 'missing' }], ingestJob: { id: 'review' },
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    c.context.state.selectedSourceIds.add('one');
    await c.context.importSelectedSources();
    assert.equal(c.context.dom.sourceSelectedCount.textContent, 0);
    assert.equal(c.context.state.sourceImportRunning, false);
    assert.equal(c.element('source-import-label').textContent, 'Import selected');
    assert.doesNotMatch(c.element('job-status').className, /error/);
  }
  assert.deepEqual(notifications, ['saved.pdf', 'saved.pdf']);
  assert.deepEqual(monitored, ['review', 'review']);
  assert.equal(loads, 2);
  c.context.api.importSources = async () => { throw new Error('Download failed'); };
  c.context.state.selectedSourceIds.add('one');
  await c.context.importSelectedSources();
  assert.equal(c.context.state.sourceImportRunning, false);
  assert.equal(c.context.dom.sourceSelectedCount.textContent, 1);
  assert.equal(c.element('job-status').textContent, 'Download failed');
  assert.equal(notifications.length, 2);
});
test('paper details show full metadata and the same cards in references and cited in', async () => {
  const related = { ...paper, id: 'two', title: 'Referenced paper' };
  const c = client(async () => ({ groups: [{ key: 'references', results: [related] }, { key: 'citations', results: [] }] }));
  await c.context.showSourceDetail('one');
  assert.equal(c.element('source-search-page').hidden, true);
  assert.equal(c.element('source-paper-page').hidden, false);
  const metadata = c.element('source-paper-metadata').innerHTML;
  assert.match(metadata, /&lt;Pulsar clocks&gt;/);
  assert.match(metadata, /A, B, C, D/);
  assert.match(metadata, /Timing journal/);
  assert.match(metadata, /Timing &amp; noise/);
  assert.match(metadata, /<h3>Keywords<\/h3>/);
  const groups = c.element('source-paper-relations').innerHTML;
  assert.match(groups, /<h3>References<\/h3>/);
  assert.match(groups, /<h3>Cited in<\/h3>/);
  assert.match(groups, /class="source-result"/);
  assert.match(groups, /data-source-preview="two"/);
  assert.match(groups, /No records available/);
  assert.doesNotMatch(groups, /source-result-detail|Shared research topics/);
  await c.context.showSourceDetail('two');
  assert.equal(c.context.state.sourcePaperHistory[0], 'one');
  assert.match(c.element('source-paper-back').textContent, /previous paper/);
  c.context.state.selectedSourceIds.add('two');
  c.context.closeSourceDetail();
  assert.equal(c.element('source-search-page').hidden, false);
  assert.equal(c.element('source-paper-page').hidden, true);
  assert.equal(c.context.state.selectedSourceIds.has('two'), true);
  assert.equal(c.context.state.sourceResults[0].id, 'one');
});
test('paper details provide the displayed paper identifiers to citation lookup', async () => {
  const c = client(async (id, identity) => {
    assert.equal(id, paper.id);
    assert.equal(identity, paper);
    return { groups: [] };
  });
  await c.context.showSourceDetail(paper.id);
});

test('leaving a linked paper for a new search cancels its lookups without reloading old results', async () => {
  let relatedSignal;
  const c = client(async (_id, _paper, _page, signal) => {
    relatedSignal = signal;
    return { groups: [] };
  });
  const authorLookups = [];
  c.context.window.AuthorOrcids = {
    ...require('../public/orcid'),
    hydrate: (node, papers, { signal }) => authorLookups.push({ node, papers, signal }),
  };
  const bibcode = '2008ApJ...679..675V';
  const linked = { ...paper, id: 'linked', bibcode };
  c.context.api.searchSources = async () => ({ results: [linked] });
  c.context.renderSourceResults([paper]);
  await c.context.openLinkedPaper(bibcode);
  assert.equal(authorLookups[0].signal.aborted, true);
  assert.equal(relatedSignal, authorLookups[1].signal);
  await Promise.resolve();
  const lookupsBeforeClosing = authorLookups.length;
  c.context.closeSourceDetail({ restoreResults: false });
  assert.equal(relatedSignal.aborted, true);
  assert.equal(authorLookups.length, lookupsBeforeClosing);
  assert.equal(c.element('source-search-page').hidden, false);
});
test('late relation success and failure cannot overwrite a newer paper or workspace', async () => {
  const pending = [];
  const c = client(() => new Promise((resolve, reject) => pending.push({ resolve, reject })));
  c.context.state.sourcePapers.set('two', { ...paper, id: 'two' });
  const first = c.context.showSourceDetail('one');
  const second = c.context.showSourceDetail('two');
  pending[1].resolve({ groups: [{ key: 'references', results: [], error: 'Current paper status' }] });
  await second;
  const expected = c.element('source-paper-relations').innerHTML;
  pending[0].reject(new Error('Old paper failure'));
  await first;
  assert.equal(c.element('source-paper-relations').innerHTML, expected);
  const third = c.context.showSourceDetail('one');
  c.context.workspaceId = 'workspace2';
  pending[2].resolve({ groups: [{ key: 'references', results: [], error: 'Stale workspace' }] });
  await third;
  assert.doesNotMatch(c.element('source-paper-relations').innerHTML, /Stale workspace/);
});
test('failed relations provide an escaped retry action', async () => {
  const c = client(async () => { throw new Error('<Unavailable>'); });
  await c.context.showSourceDetail('one');
  assert.match(c.element('source-paper-relations').innerHTML, /&lt;Unavailable&gt;/);
  assert.match(c.element('source-paper-relations').innerHTML, /data-source-preview="one">Retry/);
});

test('author profile links appear in search cards, full details and related papers', async () => {
  const id = '0000-0002-1825-0097';
  const related = { ...paper, id: 'linked', authors: ['Ada'], authorOrcids: [id] };
  const c = client(async () => ({ groups: [{ key: 'references', results: [related] }] }));
  const lookups = [];
  c.context.window.AuthorOrcids = { ...require('../public/orcid'), hydrate: (container, papers) => { lookups.push({ container, papers }); } };
  c.context.state.sourcePapers.set('linked', related);
  assert.ok(c.context.resultPaperMarkup(related).includes(`href="https://orcid.org/${id}"`));
  await c.context.showSourceDetail('linked');
  assert.ok(c.element('source-paper-metadata').innerHTML.includes(`href="https://orcid.org/${id}"`));
  assert.ok(c.element('source-paper-relations').innerHTML.includes(`href="https://orcid.org/${id}"`));
  c.context.closeSourceDetail({ restoreResults: false });
  c.context.renderSourceResults([related]);
  assert.ok(c.element('results').innerHTML.includes(`href="https://orcid.org/${id}"`));
  assert.equal(lookups.length, 3);
});


test('show more loads only the chosen group and keeps the other group intact', async () => {
  const calls = [];
  const make = (prefix, count) => Array.from({ length: count }, (_, i) => ({ ...paper, id: `${prefix}${i}`, title: `${prefix}${i}` }));
  const c = client(async (id, identity, page) => {
    calls.push(page);
    if (!page) return { groups: [
      { key: 'references', results: make('ref', 5), hasMore: true, nextStart: 5 },
      { key: 'citations', results: make('cite', 5), hasMore: true, nextStart: 5 },
    ] };
    return { groups: [{ key: page.group, results: make('extra', 2), hasMore: false, nextStart: 7 }] };
  });
  await c.context.showSourceDetail('one');
  assert.match(c.element('source-paper-relations').innerHTML, /data-related-more="references"/);
  assert.match(c.element('source-paper-relations').innerHTML, /data-related-more="citations"/);
  await c.context.state.loadMoreRelated('references');
  assert.equal(calls[1].group, 'references');
  assert.equal(calls[1].start, 5);
  const markup = c.element('source-paper-relations').innerHTML;
  assert.match(markup, /extra1/);
  assert.match(markup, /cite4/);
  assert.doesNotMatch(markup, /data-related-more="references"/);
  assert.match(markup, /data-related-more="citations"/);
});
