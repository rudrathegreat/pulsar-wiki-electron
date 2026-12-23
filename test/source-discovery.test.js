'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const {
  SourceDiscoveryService,
  buildAdsQuery,
  buildArxivQuery,
  classifyQuery,
  parseAdsResponse,
  parseArxivFeed,
  safeFileName,
} = require('../agent/source-discovery');

function searchPlan(phrase) {
  return { essential: [phrase],
    queries: [[[phrase]], [[phrase + ' observations']]] };
}

test('refereed literature search retries a temporary ADS error and skips malformed records', async () => {
  const record = { bibcode: '2013MNRAS.431.2378S', title: ['Pulsar timing noise'], author: ['Shannon, R. M.'], year: '2013', pub: 'MNRAS', abstract: 'A pulsar timing study.' };
  const requests = [];
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', async fetchImpl(url) {
    requests.push(url);
    if (requests.length === 1) return new Response('', { status: 503 });
    return Response.json({ response: { docs: [{ ...record, pub: [] }, null, record] } });
  } });
  const papers = await service.searchRefereedArticles(['pulsar timing']);
  assert.equal(requests.length, 2);
  assert.equal(requests[0], requests[1]);
  assert.deepEqual(papers.map(paper => paper.title), ['Pulsar timing noise']);
});

test('SciX search retries a timeout and returns the recovered result', async () => {
  const requests = [];
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', async fetchImpl(url) {
    requests.push(url);
    if (requests.length === 1) throw new DOMException('Timed out', 'TimeoutError');
    return Response.json({ response: { docs: [{ bibcode: '2008ApJ...679..675V', title: ['Pulsar timing'] }] } });
  } });
  const result = await service.search('pulsar source:scix');
  assert.equal(requests.length, 2);
  assert.equal(requests[0], requests[1]);
  assert.equal(result.results[0].title, 'Pulsar timing');
  assert.deepEqual(result.warnings, []);
});

test('cancelling paper detail requests stops both related calls without retrying', async () => {
  const calls = [];
  const controller = new AbortController();
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', fetchImpl(url, { signal }) {
    calls.push(signal);
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  } });
  service.remember([{ id: 'paper', bibcode: '2008ApJ...679..675V' }]);
  const pending = service.related('paper', {}, { signal: controller.signal });
  assert.equal(calls.length, 2);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.ok(calls.every(signal => signal.aborted));
});

const ARXIV_FEED = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:arxiv="http://arxiv.org/schemas/atom">
  <entry>
    <id>http://arxiv.org/abs/2401.01234v2</id>
    <updated>2024-02-03T00:00:00Z</updated>
    <published>2024-01-05T00:00:00Z</published>
    <title>Precision &amp; pulsar timing</title>
    <summary>We present a detailed timing analysis.</summary>
    <author><name>Ada Pulsar</name></author>
    <author><name>Sam Timing</name></author>
    <arxiv:doi>10.1234/example.1</arxiv:doi>
    <arxiv:journal_ref>Monthly Notices of the Royal Astronomical Society</arxiv:journal_ref>
    <link title="pdf" href="https://arxiv.org/pdf/2401.01234v2" rel="related" type="application/pdf"/>
    <link href="https://arxiv.org/abs/2401.01234v2" rel="alternate" type="text/html"/>
    <category term="astro-ph.HE"/>
  </entry>
</feed>`;

test('query classification distinguishes questions, exact identifiers, and inline filters', () => {
  const question = classifyQuery('How do pulsar glitches affect timing noise? author:"Jane Doe" year:2024');
  assert.equal(question.intent, 'research-question');
  assert.equal(question.terms, 'How do pulsar glitches affect timing noise?');
  assert.deepEqual(question.filters.author, ['Jane Doe']);
  assert.deepEqual(question.filters.year, ['2024']);

  const doi = classifyQuery('https://doi.org/10.1234/ABC.9');
  assert.equal(doi.intent, 'specific');
  assert.equal(doi.doi.toLowerCase(), '10.1234/abc.9');

  const ads = classifyQuery('https://ui.adsabs.harvard.edu/abs/2024ApJ...123..456A/abstract');
  assert.equal(ads.bibcode, '2024ApJ...123..456A');
});

test('provider queries retain structured ADS-style filters', () => {
  const query = classifyQuery('millisecond pulsar binaries author:"J. Smith" from:2020 to:2025 category:astro-ph.HE');
  const arxiv = buildArxivQuery(query);
  const ads = buildAdsQuery(query);
  assert.match(arxiv, /ti:"millisecond pulsar binaries" OR abs:"millisecond pulsar binaries"/);
  assert.match(arxiv, /au:"J\. Smith"/);
  assert.match(arxiv, /submittedDate:\[202001010000 TO 202512312359\]/);
  assert.match(ads, /author:"J\. Smith"/);
  assert.match(ads, /year:\[2020 TO 2025\]/);
});

test('arXiv and ADS records normalize to preview and import metadata', () => {
  const [arxiv] = parseArxivFeed(ARXIV_FEED);
  assert.equal(arxiv.arxivId, '2401.01234');
  assert.equal(arxiv.title, 'Precision & pulsar timing');
  assert.deepEqual(arxiv.authors, ['Ada Pulsar', 'Sam Timing']);
  assert.equal(arxiv.canImport, true);
  assert.equal(arxiv.publication, 'Monthly Notices of the Royal Astronomical Society');
  assert.equal(arxiv.categories[0], 'astro-ph.HE');

  const [ads] = parseAdsResponse({ response: { docs: [{
    bibcode: '2024ApJ...123..456A', title: ['An ADS paper'], author: ['A. Author'], year: 2024,
    identifier: ['arXiv:2401.01234'], citation_count: 8, reference_count: 22,
  }] } });
  assert.equal(ads.provider, 'NASA ADS');
  assert.equal(ads.arxivId, '2401.01234');
  assert.equal(ads.citationCount, 8);
  assert.equal(ads.canImport, true);
});

test('search caches previews and import writes a validated PDF without overwriting it', async t => {
  const rawDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulsarwiki-sources-'));
  t.after(() => fs.rmSync(rawDir, { recursive: true, force: true }));
  const calls = [];
  const fetchImpl = async url => {
    calls.push(String(url));
    if (String(url).includes('/api/query')) return new Response(ARXIV_FEED, { status: 200, headers: { 'content-type': 'application/atom+xml' } });
    if (String(url).startsWith('https://arxiv.org/pdf/')) {
      return new Response(Buffer.from('%PDF-1.4\nminimal test pdf'), { status: 200, headers: { 'content-type': 'application/pdf' } });
    }
    throw new Error(`Unexpected URL ${url}`);
  };
  const service = new SourceDiscoveryService({ rawDir, fetchImpl, adsToken: '' });
  const search = await service.search('How do pulsars keep time?', { limit: 5, filters: { refereed: 'all' } });
  assert.equal(search.query.intent, 'research-question');
  assert.equal(search.results.length, 1);
  assert.match(search.warnings.join(' '), /NASA ADS is unavailable/);

  const first = await service.import([search.results[0].id]);
  assert.equal(first.imported.length, 1);
  assert.equal(first.imported[0].existed, false);
  assert.equal(fs.readFileSync(path.join(rawDir, first.imported[0].name), 'utf8').startsWith('%PDF-'), true);

  const second = await service.import([search.results[0].id]);
  assert.equal(second.imported.length, 0);
  assert.match(second.failed[0].error, /already downloaded/);
  const again = await service.search('pulsar', { filters: { refereed: 'all' } });
  assert.equal(again.results[0].downloaded, true);
  assert.equal(calls.filter(url => url.startsWith('https://arxiv.org/pdf/')).length, 1);
});

test('saved bibliography identifies renamed PDFs and prevents cross-provider duplicate imports', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pulsarwiki-duplicates-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const rawDir = path.join(root, 'raw'); fs.mkdirSync(rawDir);
  fs.writeFileSync(path.join(rawDir, 'renamed.pdf'), '%PDF-1.4');
  const { References } = require('../agent/references');
  const refs = new References({ rootDir: root, rawDir });
  refs.add([{ name: 'renamed.pdf', title: 'Precision & pulsar timing', doi: '10.1234/example.1', arxivId: '2401.01234' }]);
  let downloads = 0;
  const service = new SourceDiscoveryService({ rawDir, references: refs, adsToken: '', fetchImpl: async url => {
    if (String(url).includes('/api/query')) return new Response(ARXIV_FEED);
    downloads++; throw new Error('Unexpected download');
  } });
  const search = await service.search('pulsar', { filters: { refereed: 'all' } });
  assert.equal(search.results[0].downloaded, true);
  const result = await service.import([search.results[0].id]);
  assert.match(result.failed[0].error, /already downloaded/);
  assert.equal(downloads, 0);
  fs.unlinkSync(path.join(rawDir, 'renamed.pdf'));
  assert.equal((await service.search('pulsar', { filters: { refereed: 'all' } })).results[0].downloaded, false);
});

test('search marks bibliography matches as cited without requiring a downloaded PDF', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pulsarwiki-cited-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const rawDir = path.join(root, 'raw'); fs.mkdirSync(rawDir);
  const { References } = require('../agent/references');
  const refs = new References({ rootDir: root, rawDir });
  const service = new SourceDiscoveryService({ rawDir, references: refs, adsToken: '', fetchImpl: async () => new Response(ARXIV_FEED) });
  for (const field of ['doi = {https://doi.org/10.1234/EXAMPLE.1}', 'eprint = {2401.01234v3}', 'title = {Precision \\& pulsar timing}']) {
    fs.writeFileSync(refs.file, `@article{example, ${field}}`);
    const paper = (await service.search('pulsar', { filters: { refereed: 'all' } })).results[0];
    assert.equal(paper.cited, true, field);
    assert.equal(paper.downloaded, false, field);
  }
  fs.writeFileSync(refs.file, '@article{other, title = {Another paper}}');
  assert.equal((await service.search('pulsar', { filters: { refereed: 'all' } })).results[0].cited, false);
  fs.writeFileSync(refs.file, '@article{ads, adsbibcode = {2024ApJ...123..456A}}');
  assert.equal(service.markDownloaded([{ bibcode: '2024ApJ...123..456A', title: 'Different' }])[0].cited, true);
});

test('default search uses sciX without requesting arXiv when matches exist', async () => {
  const calls = [];
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', fetchImpl: async url => {
    calls.push(String(url));
    return Response.json({ response: { docs: [{ bibcode: '2024ApJ...123..456A', title: ['Pulsar timing'] }] } });
  } });
  const result = await service.search('pulsar');
  assert.equal(calls.length, 1);
  assert.ok(calls[0].startsWith('https://api.adsabs.harvard.edu/'));
  const params = new URL(calls[0]).searchParams;
  assert.match(params.get('q'), /property:refereed/);
  assert.equal(params.get('sort'), 'score desc');
  assert.equal(result.results[0].provider, 'NASA ADS');
  assert.deepEqual(result.warnings, []);
});

test('question searches rank a larger filtered candidate set before limiting, and preserve explicit sort', async () => {
  const requests = [];
  let rankCalls = 0;
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', paperRanking: { async rank(question, papers) {
    rankCalls++;
    assert.equal(question, 'what is a pulsar?');
    return [...papers].reverse();
  } }, fetchImpl: async url => {
    requests.push(new URL(String(url)).searchParams);
    return Response.json({ response: { docs: [
      { bibcode: 'timing', title: ['Timing software'], abstract: 'A pulsar timing package.' },
      { bibcode: 'review', title: ['Pulsar review'], abstract: 'An overview of pulsars.' },
    ] } });
  } });
  const result = await service.search('what is a pulsar?', { limit: 1 });
  assert.equal(requests[0].get('rows'), '50');
  assert.match(requests[0].get('q'), /property:refereed/);
  assert.equal(result.results[0].bibcode, 'review');
  assert.equal(result.ranking, 'ai');
  assert.equal(service.cached(result.results[0].id).bibcode, 'review');
  const sorted = await service.search('what is a pulsar?', { limit: 1, sort: 'recent' });
  assert.equal(requests[1].get('rows'), '50');
  assert.equal(requests[1].get('sort'), 'score desc');
  assert.equal(sorted.results[0].bibcode, 'review');
  assert.equal(rankCalls, 2);
});

test('filter changes reuse the same question plan and sort within relevant papers', async () => {
  let planCalls = 0;
  const requests = [];
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', paperRanking: {
    async plan() { planCalls++; return searchPlan('pulsar glitches'); },
    async rank(question, papers) { assert.equal(question, 'How do glitches affect pulsars?'); return [papers[1], papers[2]]; },
  }, fetchImpl: async url => {
    requests.push(new URL(String(url)).searchParams);
    return Response.json({ response: { docs: [
      { bibcode: 'irrelevant', title: ['Irrelevant'], citation_count: 999 },
      { bibcode: 'relevant1', title: ['Relevant 1'], citation_count: 2 },
      { bibcode: 'relevant2', title: ['Relevant 2'], citation_count: 10 },
    ] } });
  } });
  await service.search('How do glitches affect pulsars? title:"pulsar"', { limit: 2 });
  const filtered = await service.search('How do glitches affect pulsars? title:"pulsar"', { limit: 2, sort: 'citations', filters: { refereed: 'all', collection: 'astronomy', minCitations: '1' } });
  assert.equal(planCalls, 1);
  assert.equal(filtered.route, 'research');
  assert.deepEqual(filtered.results.map(paper => paper.bibcode), ['relevant2', 'relevant1']);
  assert.match(requests[2].get('q'), /abstract:"pulsar glitches"/);
  for (const request of requests.slice(2)) {
    for (const filter of ['title:"pulsar"', 'database:astronomy', 'citation_count:[1 TO *]']) assert.ok(request.get('q').includes(filter));
    assert.equal(request.get('sort'), 'score desc');
  }
});

test('the toolbar can access eligible papers beyond rank 20 with ADS filter metadata', async () => {
  let calls = 0;
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', paperRanking: {
    async plan() { return searchPlan('Gaia'); },
    async rank(question, papers) { return papers.filter(p => p.bibcode !== 'p0'); },
  }, fetchImpl: async url => {
    const params = new URL(url).searchParams;
    assert.equal(params.get('rows'), '50');
    assert.match(params.get('fl'), /property,database/);
    const base = calls++ % 2 * 50;
    return Response.json({ response: { docs: Array.from({ length: 50 }, (_, i) => ({
      title: ['Paper ' + (base + i)], bibcode: 'p' + (base + i), citation_count: i + base,
      database: ['ASTRONOMY', 'Physics'], property: [i ? 'REFEREED' : 'NOTREFEREED'],
    })) } });
  } });
  const data = await service.search('How does Gaia work?', { limit: 120, filters: { refereed: 'all' } });
  assert.equal(data.results.length, 99);
  assert.equal(data.results[0].publicationStatus, 'non-refereed');
  assert.equal(data.results.at(-1).publicationStatus, 'refereed');
  assert.deepEqual(data.results.at(-1).collections, ['astronomy', 'physics']);
  assert.equal(service.cached(data.results.at(-1).id).bibcode, 'p99');
  const sorted = await service.search('How does Gaia work?', { limit: 1, sort: 'citations' });
  assert.equal(sorted.results[0].bibcode, 'p99');
});

test('query planning and title filters survive control changes', async () => {
  let plans = 0;
  const calls = [];
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', paperRanking: {
    async plan() { plans++; return searchPlan('pulsar'); },
  }, fetchImpl: async url => {
    calls.push(new URL(String(url)).searchParams);
    return Response.json({ response: { docs: [{ bibcode: 'one', title: ['One'], pubdate: '2020-01-01' }, { bibcode: 'two', title: ['Two'], pubdate: '2024-01-01' }] } });
  } });
  await service.search('what is a pulsar? title:"pulsar"');
  const changed = await service.search('what is a pulsar? title:"pulsar"', { sort: 'recent', filters: { refereed: 'all' } });
  assert.equal(plans, 1);
  assert.equal(changed.route, 'research');
  assert.deepEqual(changed.results.map(paper => paper.bibcode), ['two', 'one']);
  assert.match(calls[2].get('q'), /abstract:"pulsar"\) AND title:"pulsar"/);
  assert.equal(calls[1].get('sort'), 'score desc');
});

test('question search omits unverified papers on ranking failure', async () => {
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', paperRanking: { async rank() { throw new Error('unavailable'); } }, fetchImpl: async () => Response.json({ response: { docs: [{ bibcode: 'first', title: ['First'] }, { bibcode: 'second', title: ['Second'] }] } }) });
  const result = await service.search('what is a pulsar?');
  assert.deepEqual(result.results, []);
  assert.equal(result.ranking, 'provider');
  assert.match(result.warnings.join(' '), /No unverified papers are shown/);
});

test('questions share a single route and short topics skip planning but retain ranking', async () => {
  const calls = [];
  let plans = 0;
  let rankCalls = 0;
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', paperRanking: {
    async plan() { return searchPlan(++plans === 1 ? 'pulsar' : 'pulsar timing noise'); },
    async rank(question, papers) { rankCalls++; return [...papers].reverse(); },
  }, fetchImpl: async url => {
    calls.push(new URL(String(url)).searchParams);
    return Response.json({ response: { docs: [{ bibcode: 'one', title: ['One'] }, { bibcode: 'two', title: ['Two'] }] } });
  } });
  const review = await service.search('what is a pulsar? author:"Smith"', { filters: { collection: 'astronomy' } });
  assert.equal(calls.length, 2);
  assert.match(calls[0].get('q'), /title:"pulsar" OR abstract:"pulsar"/);
  for (const filter of ['author:"Smith"', 'property:refereed', 'database:astronomy']) assert.ok(calls[0].get('q').includes(filter));
  assert.equal(review.route, 'research');
  assert.equal(rankCalls, 1);
  const research = await service.search('how does timing noise affect pulsars?');
  assert.equal(calls.length, 4);
  assert.match(calls[2].get('q'), /abstract:"pulsar timing noise"/);
  assert.equal(research.results[0].bibcode, 'two');
  assert.equal(rankCalls, 2);
  await service.search('pulsars');
  assert.equal(calls.length, 5);
  assert.equal(plans, 2);
  assert.match(calls[4].get('q'), /abstract:"pulsars"/);
  assert.equal(rankCalls, 3);
});

test('failed planning uses standard question search and reports the fallback', async () => {
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', paperRanking: {
    async plan() { throw new Error('offline'); },
    async rank(question, papers) { return papers; },
  }, fetchImpl: async () => Response.json({ response: { docs: [{ bibcode: 'one', title: ['One'] }] } }) });
  const result = await service.search('what is a pulsar?');
  assert.match(result.warnings.join(' '), /selection was unavailable/);
  assert.equal(result.results[0].bibcode, 'one');
});

test('arXiv uses original terms without a separate review route', async () => {
  let query;
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: '', paperRanking: {
    async plan() { return searchPlan('pulsar'); },
    async rank(question, papers) { return papers; },
  }, fetchImpl: async url => { query = new URL(String(url)).searchParams.get('search_query'); return new Response(ARXIV_FEED); } });
  const result = await service.search('what is a pulsar? source:arxiv', { filters: { refereed: 'all' } });
  assert.match(query, /ti:"pulsar" OR abs:"pulsar"/);
  assert.doesNotMatch(result.warnings.join(' '), /review search/);
  assert.equal(result.results.length, 1);
});

test('ADS receives filters and sorting before limiting results', async () => {
  let params;
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', fetchImpl: async url => {
    params = new URL(String(url)).searchParams;
    return Response.json({ response: { docs: [] } });
  } });
  for (const [sort, expected] of [['default', 'score desc'], ['citations', 'citation_count desc'], ['recent', 'date desc'], ['author', 'first_author asc']]) {
    await service.search('pulsar author:"Jane Doe"', { sort, filters: { refereed: 'non-refereed', collection: 'astronomy', year: '2024', minCitations: '12' } });
    assert.equal(params.get('sort'), expected);
    assert.equal(params.get('rows'), '20');
    for (const clause of ['author:"Jane Doe"', 'property:notrefereed', 'database:astronomy', 'year:2024', 'citation_count:[12 TO *]']) assert.ok(params.get('q').includes(clause));
  }
});

test('restricted searches never silently fall back to unverified arXiv records', async () => {
  const calls = [];
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: '', fetchImpl: async url => { calls.push(url); return new Response(ARXIV_FEED); } });
  for (const options of [{}, { sort: 'citations', filters: { refereed: 'all' } }, { sort: 'author', filters: { refereed: 'all' } }, { filters: { refereed: 'all', minCitations: '0' } }, { filters: { refereed: 'all', collection: 'physics' } }]) {
    const data = await service.search('pulsar', options);
    assert.equal(data.results.length, 0);
    assert.match(data.warnings.join(' '), /require NASA ADS metadata/);
  }
  assert.equal(calls.length, 0);
});

test('arXiv supports recent sorting and publication year when ADS-only filters are cleared', async () => {
  let params;
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: '', fetchImpl: async url => {
    params = new URL(String(url)).searchParams;
    return new Response(ARXIV_FEED);
  } });
  const data = await service.search('pulsar', { sort: 'recent', filters: { refereed: 'all', year: '2024' } });
  assert.equal(data.results.length, 1);
  assert.equal(params.get('sortBy'), 'submittedDate');
  assert.match(params.get('search_query'), /submittedDate:\[202401010000 TO 202412312359\]/);
});

test('invalid search controls are rejected before contacting a provider', async () => {
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', fetchImpl: async () => { assert.fail('Unexpected provider call'); } });
  for (const options of [{ sort: '__proto__' }, { filters: { refereed: 'unknown' } }, { filters: { collection: 'astronomy OR *' } }, { filters: { year: '2024 OR *' } }, { filters: { minCitations: '-1' } }, { filters: { minCitations: '1.5' } }]) {
    await assert.rejects(service.search('pulsar', options));
  }
});

for (const outcome of ['empty', 'error', 'invalid response']) {
  test(`default search falls back to arXiv after sciX ${outcome}`, async () => {
    const calls = [];
    const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', fetchImpl: async url => {
      calls.push(String(url));
      if (String(url).startsWith('https://api.adsabs.harvard.edu/')) {
        if (outcome === 'error') return new Response('', { status: 503 });
        if (outcome === 'invalid response') return new Response('invalid JSON');
        return Response.json({ response: { docs: [] } });
      }
      return new Response(ARXIV_FEED);
    } });
    const result = await service.search('pulsar', { filters: { refereed: 'all' } });
    assert.equal(calls.length, outcome === 'error' ? 3 : 2);
    assert.ok(calls[0].startsWith('https://api.adsabs.harvard.edu/'));
    assert.ok(calls.at(-1).startsWith('https://export.arxiv.org/'));
    assert.equal(result.results[0].provider, 'arXiv');
    assert.equal(result.warnings.length, outcome === 'empty' ? 0 : 1);
  });
}

for (const provider of ['arxiv', 'scix', 'ads', 'nasa-ads']) {
  test(`explicit source:${provider} searches only the selected provider`, async () => {
    const calls = [];
    const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', fetchImpl: async url => {
      calls.push(String(url));
      return provider === 'arxiv' ? new Response(ARXIV_FEED) : Response.json({ response: { docs: [] } });
    } });
    await service.search(`pulsar source:${provider}`, { filters: { refereed: 'all' } });
    assert.equal(calls.length, 1);
    assert.ok(calls[0].startsWith(provider === 'arxiv' ? 'https://export.arxiv.org/' : 'https://api.adsabs.harvard.edu/'));
  });
}

test('import filenames are portable and bounded', () => {
  const name = safeFileName({ doi: '10.1234/a:b/c*d?e', title: 'ignored' });
  assert.equal(name, '10.1234-a-b-c-d-e.pdf');
  assert.ok(name.length <= 144);
});

test('related resolves arXiv records in ADS and keeps real citation groups cached', async () => {
  const queries = [];
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', fetchImpl: async url => {
    const params = new URL(String(url)).searchParams;
    const query = params.get('q');
    queries.push(query);
    const doc = query.startsWith('doi:') ? { bibcode: 'main' }
      : { bibcode: query.startsWith('references(') ? 'reference' : 'citing', title: ['Related paper'], abstract: 'Full abstract', author: ['Author'], pub: 'Journal', identifier: ['arXiv:2401.09999'] };
    return Response.json({ response: { docs: [doc] } });
  } });
  const [paper] = parseArxivFeed(ARXIV_FEED);
  service.remember([paper]);
  const data = await service.related(paper.id);
  assert.equal(queries[0], 'doi:"10.1234/example.1"');
  assert.ok(queries.includes('references(bibcode:"main")'));
  assert.ok(queries.includes('citations(bibcode:"main")'));
  assert.deepEqual(data.groups.map(group => group.key), ['references', 'citations']);
  for (const group of data.groups) {
    assert.equal(group.results[0].abstract, 'Full abstract');
    assert.equal(service.cached(group.results[0].id).publication, 'Journal');
    assert.equal(group.limit, 5);
  }
});

test('related distinguishes unavailable, unmatched and failed ADS data from empty groups', async () => {
  const [paper] = parseArxivFeed(ARXIV_FEED);
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: '', fetchImpl: async () => { throw new Error('Should not fetch'); } });
  service.remember([paper]);
  assert.match((await service.related(paper.id)).groups[0].error, /token in Settings/);
  service.adsToken = 'test';
  service.fetch = async () => Response.json({ response: { docs: [] } });
  assert.match((await service.related(paper.id)).groups[0].error, /no matching/);
  service.remember([{ ...paper, bibcode: 'known' }]);
  service.fetch = async url => new URL(String(url)).searchParams.get('q').startsWith('references(')
    ? new Response('', { status: 503 }) : Response.json({ response: { docs: [] } });
  const { groups } = await service.related(paper.id);
  assert.match(groups[0].error, /503/);
  assert.equal(groups[1].error, undefined);
  assert.deepEqual(groups[1].results, []);
});

test('related recovers expired and lost search entries from matching citation identifiers', async () => {
  let now = 0;
  const queries = [];
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', now: () => now, fetchImpl: async url => {
    const query = new URL(String(url)).searchParams.get('q');
    queries.push(query);
    return Response.json({ response: { docs: query.startsWith('doi:') ? [{ bibcode: 'resolved' }] : [{ bibcode: 'related', title: ['Related paper'] }] } });
  } });
  const [arxiv] = parseArxivFeed(ARXIV_FEED);
  const [ads] = parseAdsResponse({ response: { docs: [{ bibcode: 'known', doi: ['10.1234/test'] }] } });
  for (const paper of [arxiv, ads]) {
    service.remember([paper]);
    now += 31 * 60 * 1000;
    assert.equal(service.cached(paper.id), null);
    for (const reset of [false, true]) {
      if (reset) service.cache.clear();
      const data = await service.related(paper.id, paper);
      assert.equal(data.sourceId, paper.id);
      assert.deepEqual(data.groups.map(group => group.results[0].bibcode), ['related', 'related']);
      assert.equal(service.cached(data.groups[0].results[0].id).title, 'Related paper');
    }
  }
  assert.ok(queries.includes('doi:"10.1234/example.1"'));
  assert.ok(queries.includes('references(bibcode:"known")'));
  await assert.rejects(service.related(arxiv.id, { ...arxiv, doi: '10.1234/different' }), /preview expired/);
  await assert.rejects(service.related(arxiv.id), /preview expired/);
});


test('related pages each citation group independently using ADS totals', async () => {
  const calls = [];
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', fetchImpl: async url => {
    const params = new URL(String(url)).searchParams;
    calls.push(params);
    const start = Number(params.get('start'));
    const total = params.get('q').startsWith('references(') ? 7 : 5;
    return Response.json({ response: { numFound: total, docs: Array.from({ length: Math.min(5, total - start) }, (_, i) => ({ bibcode: `paper-${start + i}`, title: ['Related'] })) } });
  } });
  const [paper] = parseArxivFeed(ARXIV_FEED);
  service.remember([{ ...paper, bibcode: 'main' }]);
  const first = await service.related(paper.id);
  assert.deepEqual(first.groups.map(g => [g.results.length, g.hasMore, g.nextStart]), [[5, true, 5], [5, false, 5]]);
  const next = await service.related(paper.id, { group: 'references', start: '5' });
  assert.equal(next.groups.length, 1);
  assert.equal(next.groups[0].results.length, 2);
  assert.equal(next.groups[0].hasMore, false);
  assert.equal(calls.length, 3);
  assert.equal(calls[2].get('rows'), '5');
  await assert.rejects(service.related(paper.id, { group: 'invalid', start: '10' }), /Invalid/);
});

test('topic searches keep phrases whole and expand survey and pulsar aliases in both directions', () => {
  for (const [long, short] of [
    ['Gaia Data Release 4', 'Gaia DR4'], ['fast radio bursts', 'FRBs'],
    ['pulsar timing array', 'PTA'], ['millisecond pulsar binaries', 'MSP binaries'],
  ]) {
    for (const input of [short, long]) {
      const query = classifyQuery(input);
      const ads = buildAdsQuery(query), arxiv = buildArxivQuery(query);
      for (const phrase of [short, long]) {
        assert.ok(ads.includes('title:"' + phrase + '"') && ads.includes('abstract:"' + phrase + '"'));
        assert.ok(arxiv.includes('ti:"' + phrase + '"') && arxiv.includes('abs:"' + phrase + '"'));
      }
      assert.doesNotMatch(ads + arxiv, /full:|all:| AND /);
    }
  }
  assert.equal(buildAdsQuery(classifyQuery('gaia data release 4')),
    '(title:"gaia data release 4" OR abstract:"gaia data release 4" OR title:"gaia DR4" OR abstract:"gaia DR4")');
  assert.equal(buildAdsQuery(classifyQuery('PSR J0437-4715')), '(title:"PSR J0437-4715" OR abstract:"PSR J0437-4715")');
});
