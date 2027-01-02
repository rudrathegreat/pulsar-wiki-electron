'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { WikiTools, WikiToolError } = require('../agent/wiki-tools');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pulsarwiki-tools-'));
  const wiki = path.join(root, 'wiki');
  const raw = path.join(root, 'raw');
  const data = path.join(root, 'data');
  fs.mkdirSync(wiki);
  fs.mkdirSync(raw);
  fs.mkdirSync(data);
  fs.writeFileSync(path.join(wiki, 'index.md'), '# Index\n');
  fs.writeFileSync(path.join(wiki, 'log.md'), '# Wiki log\n');
  fs.writeFileSync(path.join(wiki, 'timing.md'), '# Timing\nThe timing residual is useful.\n');
  fs.writeFileSync(path.join(raw, 'paper.txt'), 'A source document about timing residuals.');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, wiki, raw, data, tools: new WikiTools({ rootDir: root, wikiDir: wiki, rawDir: raw, dataDir: data }) };
}

test('AI writes use verified file links throughout pages, the index and log', async t => {
  const { tools, raw } = fixture(t);
  fs.writeFileSync(path.join(raw, '2612.24397.pdf'), '');
  fs.writeFileSync(path.join(raw, 'A paper (1).pdf'), '');
  const link = '[2612.24397.pdf](/#file/2612.24397.pdf)';
  assert.equal(tools.listSources().find(s => s.name === '2612.24397.pdf').link, link);
  assert.equal((await tools.readSource({ name: 'paper.txt' })).link, '[paper.txt](/#file/paper.txt)');
  const preserved = [
    '[page](/#file/paper.txt?page=7)', '[passage](/#reading/doc/id?revision=2)',
    '[external](https://example.org/paper.txt)', '[[timing|paper.txt]]', 'missing.pdf',
    '> paper.txt', '```js\nconst file = "paper.txt";\n```', '`open("paper.txt")`',
  ].join('\n');
  const save = content => tools.execute('apply_wiki_changes', {
    changes: [{ name: 'timing', content }, { name: 'index', content: 'See 2612.24397.pdf.' }],
    logSummary: 'Read raw/2612.24397.pdf.',
  });
  await save('**Sources**: 2612.24397.pdf, `paper.txt`, A paper (1).pdf\n' +
    '[Paper](../raw/2612.24397.pdf#page=3)\n(source: paper.txt)\n' + preserved);
  const page = tools.readWikiPage({ name: 'timing' }).content;
  assert.equal(page, '**Sources**: ' + link + ', [paper.txt](/#file/paper.txt), [A paper (1).pdf](/#file/A%20paper%20%281%29.pdf)\n' +
    '[Paper](/#file/2612.24397.pdf?page=3)\n(source: [paper.txt](/#file/paper.txt))\n' + preserved);
  assert.equal(tools.readWikiPage({ name: 'index' }).content, 'See ' + link + '.');
  assert.ok(tools.readWikiPage({ name: 'log' }).content.includes('Read ' + link + '.'));
  await save(page);
  assert.equal(tools.readWikiPage({ name: 'timing' }).content, page);
});

test('unresolved AI source lists return a correction before any page is written', async t => {
  const { tools } = fixture(t);
  for (const source of ['Unlinked paper', 'paper.txt, missing.pdf', '[Missing](/#file/missing.pdf)']) {
    await assert.rejects(tools.execute('apply_wiki_changes', {
      changes: [{ name: 'index', content: '# Changed' }, { name: 'new-page', content: '**Sources**: ' + source }],
      logSummary: 'Update',
    }), { code: 'invalid-source-links' });
    assert.equal(tools.readWikiPage({ name: 'index' }).content, '# Index\n');
    assert.equal(tools.readWikiPage({ name: 'new-page' }).exists, false);
    assert.equal(tools.readWikiPage({ name: 'log' }).content, '# Wiki log\n');
  }
});

test('wiki tools provide bounded reads and reject traversal', async t => {
  const { tools } = fixture(t);
  const page = tools.readWikiPage({ name: 'timing', offset: 2, maxChars: 8 });
  assert.equal(page.content, 'Timing\nT');
  assert.equal(page.hasMore, true);
  assert.deepEqual(tools.searchWiki({ query: 'residual' }).results[0].page, 'timing');
  assert.equal((await tools.readSource({ name: 'paper.txt', maxChars: 7 })).content, 'A sourc');
  assert.throws(() => tools.readWikiPage({ name: '../raw/paper' }), error => error instanceof WikiToolError && error.code === 'invalid-page-name');
  await assert.rejects(
    tools.readSource({ name: '../paper.txt' }),
    error => error instanceof WikiToolError && error.code === 'invalid-name'
  );
});

test('wiki tools tolerate common provider argument aliases and treat a missing page as an absence check', t => {
  const { tools } = fixture(t);
  const missing = tools.readWikiPage({ pageName: 'hellings-downs-function' });
  assert.deepEqual(missing, {
    name: 'hellings-downs-function', exists: false, offset: 0, content: '', hasMore: false, totalChars: 0,
  });
  assert.equal(tools.readWikiPage({ filename: 'timing.md' }).exists, true);
  assert.equal(tools.searchWiki({ q: 'residual' }).results[0].page, 'timing');
  assert.equal(tools.searchWiki({ searchQuery: 'residual' }).results[0].page, 'timing');
});

test('wiki tools extract notebook code, Markdown, and plain-text outputs for handovers', async t => {
  const { raw, tools } = fixture(t);
  fs.writeFileSync(path.join(raw, 'analysis.ipynb'), JSON.stringify({
    cells: [
      { cell_type: 'markdown', source: ['# Method\n', 'Barycentre the observations.'], outputs: [] },
      { cell_type: 'code', source: ['fit_timing_model(data)'], outputs: [{ text: ['RMS: 1.2 us'] }] },
    ],
  }));
  const notebook = await tools.readSource({ name: 'analysis.ipynb' });
  assert.match(notebook.content, /Cell 1 \(markdown\)/);
  assert.match(notebook.content, /fit_timing_model\(data\)/);
  assert.match(notebook.content, /RMS: 1\.2 us/);
});

test('PDF source extraction loads standard fonts without warnings and preserves the source', async t => {
  const { raw, tools } = fixture(t);
  const stream = 'BT /F1 12 Tf 72 720 Td (Standard font paper) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let source = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(source));
    source += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(source);
  source += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  source += offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  source += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = Buffer.from(source);
  const file = path.join(raw, 'standard-font.pdf');
  fs.writeFileSync(file, bytes);
  const warnings = [];
  t.mock.method(console, 'log', (...args) => warnings.push(args.join(' ')));
  t.mock.method(console, 'warn', (...args) => warnings.push(args.join(' ')));

  const extracted = await tools.readSource({ name: 'standard-font.pdf' });
  assert.match(extracted.content, /Standard font paper/);
  assert.deepEqual(warnings, [], 'PDF extraction must load bundled font data without warnings');
  assert.deepEqual(fs.readFileSync(file), bytes);
  assert.equal((await tools.readSource({ name: 'standard-font.pdf' })).content, extracted.content);
});

test('new pages require an index entry and prohibited targets reject the entire batch', t => {
  const { wiki, raw, tools } = fixture(t);
  assert.throws(
    () => tools.applyWikiChanges({ changes: [{ name: 'new-page', content: '# New' }], logSummary: 'new page' }),
    error => error instanceof WikiToolError && error.code === 'index-update-required'
  );
  assert.equal(fs.existsSync(path.join(raw, 'new-page.md')), false);

  const result = tools.applyWikiChanges({
    changes: [
      { name: 'new-page', content: '# New\n' },
      { name: 'index', content: '# Index\n- [[new-page]]\n' },
    ],
    logSummary: 'Added the new page.',
  });
  assert.deepEqual(result.changedPages, ['new-page', 'index']);
  assert.match(fs.readFileSync(path.join(wiki, 'log.md'), 'utf8'), /Added the new page/);
  assert.throws(
    () => tools.applyWikiChanges({
      changes: [{ name: 'raw-write', content: '# no' }, { name: 'index', content: '# Index' }, { name: 'log', content: 'no' }],
      logSummary: 'bad write',
    }),
    error => error instanceof WikiToolError && error.code === 'invalid-page-name'
  );
  assert.equal(fs.existsSync(path.join(raw, 'raw-write.md')), false);
});

test('routine edits skip the index and append one entry before the log declaration', async t => {
  const { tools, wiki } = fixture(t);
  const index = '# Index\r\n' + 'Long index\r\n'.repeat(10000) + '## Timing\r\n- [[timing|Timing]]\r\n';
  const footer = '**AI declaration**: Existing attribution. Existing work.\r\n';
  fs.writeFileSync(path.join(wiki, 'index.md'), index);
  fs.writeFileSync(path.join(wiki, 'log.md'), '# History\r\n- Earlier\r\n\r\n' + footer);
  assert.deepEqual(tools.indexAddition('timing', 'New title', '2027-01-02'), []);
  const result = await tools.execute('apply_wiki_changes', {
    changes: [{ name: 'timing', content: '# Revised' }], logSummary: 'One\r\n- two',
  });
  assert.deepEqual(result.changedPages, ['timing']);
  assert.equal(result.logUpdated, true);
  assert.equal(tools.readFullWikiPage('index').content, index);
  const log = tools.readFullWikiPage('log').content;
  assert.match(log, /^# History\r\n- Earlier\r\n\r\n- \d{4}-\d{2}-\d{2}: One - two\r\n\r\n/);
  assert.ok(log.endsWith(footer));
  for (const name of ['log', 'log.md', 'wiki/log.md']) {
    await assert.rejects(tools.execute('apply_wiki_changes', {
      changes: [{ name: 'timing', content: 'bad' }, { name, content: 'bad' }], logSummary: 'bad',
    }), { code: 'invalid-page-name' });
  }
  assert.equal(tools.readFullWikiPage('log').content, log);
  assert.equal(tools.readFullWikiPage('timing').content, '# Revised');
});

test('new entries preserve existing index sections, aliased links and footer', async t => {
  const { tools, wiki } = fixture(t);
  const current = '# Index\n## Research pages\n- [[timing|Timing]]\n## Related pages\n- [[log]]\n\n**AI declaration**: Prior. Work.\n';
  fs.writeFileSync(path.join(wiki, 'index.md'), current);
  const save = content => tools.execute('apply_wiki_changes', {
    changes: [{ name: 'noise', content: '# Noise' }, { name: 'index', content }], logSummary: 'Added noise',
  });
  await assert.rejects(save(current), { code: 'index-update-required' });
  await assert.rejects(save('[[noise]]'), { code: 'invalid-index' });
  await assert.rejects(save(current.replace('## Research pages', '[[noise]]')), { code: 'invalid-index' });
  assert.equal(tools.readFullWikiPage('noise').exists, false);
  const [addition] = tools.indexAddition('noise', 'Noise.', '2027-01-02');
  await save(addition.content);
  assert.equal(tools.readFullWikiPage('index').content, current.replace('- [[timing', '- [[noise]]: Noise.\n- [[timing'));
});

test('full reads preserve growing pages while AI reads remain paginated', async t => {
  const { wiki, tools } = fixture(t);
  for (const size of [11999, 12000, 24000, 24001, 120000, 1100000]) {
    const content = 'x'.repeat(size - 4) + 'tail';
    fs.writeFileSync(path.join(wiki, 'index.md'), content);
    assert.equal(tools.readFullWikiPage('index').content, content);
    assert.equal(tools.readWikiPage({ name: 'index' }).content.length, Math.min(size, 12000));
    let result = '';
    do {
      const part = await tools.execute('read_wiki_page', { name: 'index', offset: result.length, maxChars: 2000000 });
      assert.ok(part.content.length <= 24000 && part.content.length > 0);
      result += part.content;
      assert.equal(part.hasMore, result.length < size);
    } while (result.length < size);
    assert.equal(result, content);
  }
  assert.throws(() => tools.readFullWikiPage('../raw/paper'), { code: 'invalid-page-name' });
});

test('incomplete and stale reads cannot replace a page or partially commit a batch', async t => {
  const { wiki, tools } = fixture(t);
  const original = 'x'.repeat(30000) + 'tail';
  const file = path.join(wiki, 'index.md');
  fs.writeFileSync(file, original);
  const reads = new Map();
  const read = offset => tools.execute('read_wiki_page', { name: 'index', offset }, reads);
  const save = content => tools.execute('apply_wiki_changes', {
    changes: [{ name: 'new-page', content: 'new' }, { name: 'index', content }], logSummary: 'Update',
  }, reads);
  const first = await read(0);
  await read(24000);
  await assert.rejects(save(first.content), { code: 'incomplete-page' });
  assert.throws(() => tools.applyWikiChanges({ changes: [first], logSummary: 'Update' }), { code: 'incomplete-page' });
  assert.equal(tools.readFullWikiPage('index').content, original);
  assert.equal(tools.readFullWikiPage('new-page').exists, false);
  assert.equal(tools.readFullWikiPage('log').content, '# Wiki log\n');
  await read(12000);
  fs.writeFileSync(file, original.replace('tail', 'edit'));
  await assert.rejects(save(original), { code: 'incomplete-page' });
  await read(24000);
  await read(0);
  await read(12000);
  await save(original.replace('tail', 'edit') + '\n- [[new-page]]');
  assert.ok(tools.readFullWikiPage('index').content.endsWith('edit\n- [[new-page]]'));
});
