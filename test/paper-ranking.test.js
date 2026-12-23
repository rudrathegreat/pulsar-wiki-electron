'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const os = require('node:os');
const { PaperRanking } = require('../agent/paper-ranking');
const { SourceDiscoveryService, buildAdsQuery, classifyQuery } = require('../agent/source-discovery');

const plan = {
  essential: ['Gaia data', 'neutron star mass'],
  queries: [[['Gaia'], ['neutron star', 'pulsar'], ['mass']], [['Gaia'], ['compact companion']]],
};

function model(reply) {
  return new PaperRanking({
    authService: { async inferenceConfig() { return { accessToken: 'test', model: 'mock' }; } },
    providerFactory: () => ({ async runTurn({ messages }) {
      return { text: JSON.stringify(reply(JSON.parse(messages[0].text))) };
    } }),
  });
}

test('planner rejects query syntax, duplicate searches and incomplete plans', async () => {
  assert.deepEqual(await model(() => plan).plan('Gaia'), plan);
  for (const invalid of [null, { ...plan, essential: ['a','b','c','d'] }, { ...plan, queries: [...plan.queries, [['third']], [['fourth']]] }, { ...plan, essential: [] },
    { ...plan, queries: [[['Gaia']], [['gaia']]] },
    { ...plan, queries: [plan.queries[0], [['Gaia" OR *:*']]] }]) {
    await assert.rejects(model(() => invalid).plan('Gaia'));
  }
});

test('long topic and question merge different SciX searches and reject incidental matches before limiting', async () => {
  const queries = [];
  const good = { bibcode: 'good', title: ['Orbital solution'], abstract: 'Gaia constrains a neutron star mass.' };
  const bad = { bibcode: 'bad', title: ['Stellar evolution'], abstract: 'Mentions Gaia.', citation_count: 10000 };
  const paperRanking = model(({ papers, essential }) => {
    if (!papers) return plan;
    assert.deepEqual(essential, plan.essential);
    assert.equal(papers.length, 2);
    return papers.map(({ index, sentences }) => ({ index, evidence: 1, score: 95, matches: [true, sentences[0][1] === good.abstract] }));
  });
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', paperRanking, fetchImpl: async url => {
    const q = new URL(url).searchParams.get('q');
    queries.push(q);
    return Response.json({ response: { docs: q.includes('compact companion') ? [good, bad] : [bad] } });
  } });
  for (const question of ['Gaia constraints on neutron star masses in binaries', 'How can Gaia constrain neutron star masses?']) {
    const data = await service.search(question + ' year:2025', { sort: 'citations' });
    assert.equal(data.ranking, 'ai');
    assert.deepEqual(data.results.map(p => [p.bibcode, p.relevanceScore]), [['good', 95]]);
  }
  assert.equal(queries.length, 2); // Same provider queries for both prompts.
  assert.ok(queries.every(q => q.includes('year:[2025 TO 2025]') && q.includes('property:refereed')));
  assert.ok(queries[0].includes('(title:"neutron star" OR abstract:"neutron star" OR title:"pulsar" OR abstract:"pulsar")'));
});

test('reuse screened papers and fresh ADS pages but refresh local state and changed evidence', async () => {
  let now = 0, requests = 0, reads = 0;
  const screened = [];
  const paperRanking = model(({ papers }) => {
    if (!papers) return plan;
    screened.push(papers.map(p => p.title));
    return papers.map(({ index, title }) => [index, title === 'Other' ? 20 : 95, [true, title !== 'Other'], 0]);
  });
  paperRanking.now = () => now;
  const service = new SourceDiscoveryService({
    rawDir: os.tmpdir(), adsToken: 'test', now: () => now, paperRanking,
    references: { read() { return { content: ++reads === 1 ? '' : '@article{gaia,title={Astrometry}}' }; } },
    fetchImpl: async () => {
      requests++;
      return Response.json({ response: { docs: [
        { title: ['Astrometry'], abstract: String(now), citation_count: requests },
        { title: ['Other'] },
      ] } });
    },
  });
  const search = async () => (await service.search('How does Gaia constrain masses?')).results;
  const first = await search();
  assert.equal(first.length, 1);
  assert.equal(first[0].cited, false);
  assert.equal((await search())[0].cited, true);
  assert.deepEqual([requests, reads, screened.length], [2, 2, 1]);
  now += 301000;
  assert.equal((await search())[0].citationCount, 3);
  assert.deepEqual(screened[1], ['Astrometry']);
  service.adsToken = 'replacement';
  await search();
  assert.deepEqual([requests, screened.length], [6, 2]);
  now += 24 * 60 * 60 * 1000 + 1;
  await search();
  assert.deepEqual(screened[2], ['Astrometry', 'Other']);
  await service.search('Another question?');
  assert.equal(screened.length, 4);
});

test('parallel retrieval is bounded and preserves query order despite late responses', async () => {
  const pending = [];
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test',
    fetchImpl: url => new Promise(resolve => {
      const title = new URL(url).searchParams.get('q');
      pending.push(() => resolve(Response.json({ response: { docs: [{ title: [title] }] } })));
    }) });
  const pages = service.searchAdsPages(['a','b','c','d'], [], 50, 'score desc', true);
  assert.equal(pending.length, 3);
  pending[2]();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(pending.length, 4);
  pending[3](); pending[1](); pending[0]();
  assert.deepEqual((await pages).map(page => page.results[0].title), ['a','b','c','d']);
});

test('scores only order matches, with requirements and verifiable evidence still mandatory', async () => {
  const papers = [{ title: 'Gaia observations' }];
  const decision = { index: 0, score: 75, matches: [true, true], evidence: 0 };
  for (const score of [0, 1, 55, 74, 75, 100]) {
    const results = await model(() => [{ ...decision, score }]).rank('topic', papers, { plan });
    assert.equal(results[0].relevanceScore, score);
  }
  assert.deepEqual(await model(() => [{ ...decision, score: 100, matches: [false, true] }]).rank('topic', papers, { plan }), []);
  await assert.rejects(model(() => [{ ...decision, evidence: 'Invented' }]).rank('topic', papers, { plan }));
  for (const response of [[], [decision, decision], [{ ...decision, index: 1 }], [{ ...decision, matches: ['true', true] }]]) {
    await assert.rejects(model(() => response).rank('topic', papers, { plan }));
  }
});

test('broken batches are omitted and other papers retain global relevance ordering', async () => {
  const papers = Array.from({ length: 31 }, (_, i) => ({ title: 'Paper ' + i }));
  const warnings = [];
  const ranking = model(({ papers }) => papers[0].title === 'Paper 10' ? [] :
    papers.map(({ title, index }) => ({ index, score: title === 'Paper 30' ? 100 : 75, matches: [true], evidence: 0 })));
  const result = await ranking.rank('topic', papers, { warnings });
  assert.equal(result.length, 28);
  assert.equal(result[0].title, 'Paper 30');
  assert.match(warnings[0], /3 papers/);
});

test('failed screening never silently restores a planned result. Identifiers bypass AI', async () => {
  let calls = 0;
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test',
    paperRanking: model(({ papers }) => { calls++; return papers ? [] : plan; }),
    fetchImpl: async () => Response.json({ response: { docs: [{ title: ['One'] }] } }) });
  const data = await service.search('How does Gaia constrain masses?');
  assert.deepEqual(data.results, []);
  assert.match(data.warnings.join(' '), /checks failed/);
  for (const id of ['10.1234/abc', '2024ApJ...123..456A', 'arXiv:2401.12345', '"A title"']) {
    assert.equal((await service.search(id)).route, 'specific');
  }
  assert.equal(calls, 4);
  assert.match(buildAdsQuery(classifyQuery('How to use Gaia data releases to search for or test neutron star masses?')), /"masses"/);
});

test('recovers only missing or malformed decisions and does not cache unresolved papers', async () => {
  const requests = [];
  const papers = ['One', 'Two', 'Three'].map(title => ({ title }));
  const ranking = model(({ papers: batch }) => {
    requests.push(batch.map(p => p.title));
    if (requests.length === 1) return [[0, 91, [true], 0], [1, 99, [true], 99]];
    return batch.map(({ index, title }) => [index, 90, [true], 0]);
  });
  const results = await ranking.rank('topic', papers);
  assert.deepEqual(results.map(p => p.title), ['One', 'Two', 'Three']);
  assert.deepEqual(requests, [['One', 'Two', 'Three'], ['Two'], ['Three']]);
  await ranking.rank('topic', papers);
  assert.equal(requests.length, 3);
});

test('falls back to compact JSON when the subscription rejects structured output', async () => {
  let formats = [];
  const ranking = new PaperRanking({ authService: { async inferenceConfig() { return { accessToken: 'test', model: 'mock' }; } },
    providerFactory: () => ({ async runTurn({ textFormat }) {
      formats.push(Boolean(textFormat));
      if (textFormat) throw Object.assign(new Error('unsupported'), { code: 'unsupported-capability' });
      return { text: JSON.stringify([[0, 90, [true], 0]]) };
    } }) });
  const result = await ranking.rank('topic', [{ title: 'Evidence' }]);
  assert.equal(result.length, 1);
  assert.deepEqual(formats, [true, false]);
});

test('does not retry authentication failures or show unverified papers', async () => {
  let calls = 0;
  const ranking = new PaperRanking({ authService: { async inferenceConfig() { return { accessToken: 'test', model: 'mock' }; } },
    providerFactory: () => ({ async runTurn() { calls++; throw Object.assign(new Error('expired'), { code: 'reauthorization-required' }); } }) });
  await assert.rejects(ranking.rank('topic', [{ title: 'One' }, { title: 'Two' }]));
  assert.equal(calls, 1);
});

test('waits for the slowest batch and ranks all accepted papers together', async () => {
  const pending = [];
  let finished = false;
  const ranking = new PaperRanking({ batchSize: 1, concurrency: 2,
    authService: { async inferenceConfig() { return { accessToken: 'test', model: 'mock' }; } },
    providerFactory: () => ({ runTurn({ messages }) { return new Promise(resolve => {
      const paper = JSON.parse(messages[0].text).papers[0];
      pending.push({ title: paper.title, resolve: score => resolve({ text: JSON.stringify({ rows: [{ i: 0, s: score, m: [true], e: 0 }] }) }) });
    }); } }) });
  const promise = ranking.rank('topic', [{ title: 'First' }, { title: 'Second' }, { title: 'Third' }]).then(results => { finished = true; return results; });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(pending.length, 2);
  pending[1].resolve(80);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(finished, false);
  assert.equal(pending.length, 3);
  pending[2].resolve(95);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(finished, false);
  pending[0].resolve(90);
  assert.deepEqual((await promise).map(p => p.title), ['Third', 'First', 'Second']);
});

test('completed search contains screened, importable results in requested order', async () => {
  const ranking = model(({ papers }) => papers.map(({ index, title }) => [index, 90, [true], 0]));
  ranking.batchSize = 1;
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', paperRanking: ranking,
    fetchImpl: async () => Response.json({ response: { docs: [{ title: ['First'], citation_count: 1 }, { title: ['Second'], citation_count: 20 }] } }) });
  ranking.plan = async () => ({ ...plan, essential: ['topic'] });
  const result = await service.search('topic', { sort: 'citations' });
  assert.ok(result.results.every(paper => paper.relevanceScore === 90 && service.cached(paper.id)));
  assert.deepEqual(result.results.map(p => p.title), ['Second', 'First']);
});

test('screens 120 papers in twelve batches of ten with eight concurrent requests', async () => {
  const sizes = [];
  let active = 0, peak = 0;
  const ranking = new PaperRanking({
    authService: { async inferenceConfig() { return { model: 'mock' }; } },
    providerFactory: () => ({ async runTurn({ messages }) {
      const { papers } = JSON.parse(messages[0].text);
      sizes.push(papers.length);
      peak = Math.max(peak, ++active);
      await new Promise(resolve => setImmediate(resolve));
      active--;
      return { text: JSON.stringify(papers.map(p => [p.index, 90, [true], 0])) };
    } }),
  });
  const papers = Array.from({ length: 120 }, (_, i) => ({ title: 'Paper ' + i }));
  const results = await ranking.rank('topic', papers);
  assert.equal(results.length, 120);
  assert.equal(peak, 8);
  assert.deepEqual(sizes, Array(12).fill(10));
});

test('idle workers screen split retries concurrently', async () => {
  let active = 0, peak = 0;
  const ranking = new PaperRanking({
    authService: { async inferenceConfig() { return { model: 'mock' }; } },
    providerFactory: () => ({ async runTurn({ messages }) {
      const { papers } = JSON.parse(messages[0].text);
      if (papers.length > 1) return { text: '[]' };
      peak = Math.max(peak, ++active);
      await new Promise(resolve => setImmediate(resolve));
      active--;
      return { text: JSON.stringify([[0, 90, [true], 0]]) };
    } }),
  });
  const results = await ranking.rank('topic', [{ title: 'One' }, { title: 'Two' }]);
  assert.equal(results.length, 2);
  assert.equal(peak, 2);
});

test('starts screening before the last SciX page, then uses final evidence and order', async () => {
  let release, started;
  const slow = new Promise(resolve => { release = resolve; });
  const screening = new Promise(resolve => { started = resolve; });
  const batches = [];
  const ranking = model(({ papers }) => {
    if (!papers) return plan;
    batches.push(papers);
    started();
    return papers.map(p => [p.index, p.sentences[0]?.[1] === 'obsolete' ? 90 : 95, [true, true], 0]);
  });
  const docs = Array.from({ length: 10 }, (_, i) => ({ title: ['Paper ' + i], abstract: 'obsolete' }));
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', paperRanking: ranking,
    fetchImpl: async url => {
      if (new URL(url).searchParams.get('q').includes('compact companion')) return Response.json({ response: { docs } });
      await slow;
      return Response.json({ response: { docs: [{ title: ['Paper 0'], abstract: 'updated' }, { title: ['Late'] }] } });
    } });
  const search = service.search('How does Gaia constrain masses?');
  await screening;
  assert.equal(batches.length, 1);
  release();
  const { results, metrics } = await search;
  assert.equal(results.length, 11);
  assert.equal(results[0].abstract, 'updated');
  assert.equal(results[1].title, 'Late');
  assert.equal(metrics.attempts, 2);
  assert.deepEqual(batches.map(batch => batch.length), [10, 2]);
  assert.ok(metrics.totalMs >= metrics.retrievalMs);
});

test('balances abstracts, reuses one screening client and leaves planning effort unchanged', async () => {
  let clients = 0;
  const lengths = [], efforts = [];
  const ranking = new PaperRanking({
    authService: { async inferenceConfig() { return { model: 'mock' }; } },
    providerFactory() {
      clients++;
      return { async runTurn({ messages, reasoningEffort }) {
        const { papers } = JSON.parse(messages[0].text);
        efforts.push(reasoningEffort);
        if (!papers) return { text: JSON.stringify(plan) };
        lengths.push(papers.reduce((sum, p) => sum + p.sentences[0][1].length, 0));
        return { text: JSON.stringify(papers.map(p => [p.index, 90, [true], 0])) };
      } };
    },
  });
  await ranking.plan('topic');
  const papers = Array.from({ length: 20 }, (_, i) => ({ title: 'Paper ' + i, abstract: 'a'.repeat(i < 10 ? 100 : 10) }));
  const results = await ranking.rank('topic', papers);
  assert.equal(clients, 2);
  assert.deepEqual(efforts, [undefined, 'low', 'low']);
  assert.deepEqual(lengths, [550, 550]);
  assert.deepEqual(results.map(p => p.title), papers.map(p => p.title));
});

test('persistent decisions expire and contain no queries, abstracts or tokens', async t => {
  const fs = require('node:fs'), path = require('node:path');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ranking-'));
  const cacheFile = path.join(folder, 'scores.json');
  t.after(() => { fs.rmSync(folder, { recursive: true, force: true }); });
  let calls = 0, now = 0;
  const run = (abstract, selected = 'mock') => new PaperRanking({
    cacheFile, now: () => now,
    authService: { async inferenceConfig() { return { model: selected, accessToken: 'secret' }; } },
    providerFactory: () => ({ async runTurn() {
      calls++;
      return { text: JSON.stringify([[0, 0, [true], 0]]) };
    } }),
  }).rank('question', [{ title: 'Example', abstract }]);
  await run('private');
  assert.doesNotMatch(fs.readFileSync(cacheFile, 'utf8'), /secret|private|Example|question/);
  assert.equal((await run('private'))[0].relevanceScore, 0);
  assert.equal(calls, 1);
  await run('changed');
  await run('changed', 'another');
  now += 86400001;
  await run('changed');
  assert.equal(calls, 4);
});

test('repeated malformed JSON is bounded to four requests per full batch', async () => {
  let calls = 0;
  const ranking = new PaperRanking({
    authService: { async inferenceConfig() { return { model: 'mock' }; } },
    providerFactory: () => ({ async runTurn() { calls++; return { text: '[' }; } }),
  });
  await assert.rejects(ranking.rank('topic', Array.from({ length: 10 }, (_, i) => ({ title: String(i) }))));
  assert.equal(calls, 4);
});

test('unsupported effort falls back and the next search remembers the working mode', async () => {
  const efforts = [];
  const ranking = new PaperRanking({
    authService: { async inferenceConfig() { return { model: 'mock' }; } },
    providerFactory: () => ({ async runTurn({ reasoningEffort }) {
      efforts.push(reasoningEffort);
      if (reasoningEffort) throw Object.assign(new Error(), { code: 'invalid-request' });
      return { text: JSON.stringify([[0, 95, [true], 0]]) };
    } }),
  });
  for (const title of ['Paper A', 'Paper B']) assert.equal((await ranking.rank('topic', [{ title }])).length, 1);
  assert.deepEqual(efforts, ['low', 'low', undefined, undefined]);
});

test('six workers share one unsupported schema probe through the ChatGPT adapter', async () => {
  const { createChatGPTAdapter } = require('../agent/providers');
  const requests = [];
  const client = { responses: { async create(request) {
    requests.push(request);
    if (request.text) throw Object.assign(new Error('format'), { status: 400 });
    const { papers } = JSON.parse(request.input[0].content);
    const text = JSON.stringify(papers.map(p => [p.index, 90, [true], 0]));
    return [{ type: 'response.completed', response: {
      output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }],
    } }];
  } } };
  const ranking = new PaperRanking({
    authService: { async inferenceConfig() { return { model: 'mock' }; } },
    providerFactory: () => createChatGPTAdapter({ client }),
  });
  const results = await ranking.rank('topic', Array.from({ length: 60 }, (_, i) => ({ title: 'Paper ' + i })));
  assert.equal(results.length, 60);
  assert.equal(requests.length, 7);
  assert.equal(requests.filter(request => request.text).length, 1);
  assert.ok(requests.every(request => request.reasoning.effort === 'low'));
});

test('screening verifies sentence numbers within the correct paper and supports title-only records', async () => {
  const papers = [{ title: 'Vela', abstract: 'First observation. A second glitch occurred.' }, { title: 'Title only' }];
  let payload;
  const ranking = model(data => {
    payload = data;
    return [[0, 94, [true], 2], [1, 82, [true], 0]];
  });
  assert.equal((await ranking.rank('Vela glitches', papers)).length, 2);
  assert.deepEqual(payload.papers[0].sentences, [[1, 'First observation.'], [2, 'A second glitch occurred.']]);
  assert.deepEqual(payload.papers[1].sentences, []);
  assert.deepEqual(payload.essential, ['Vela glitches']);
  assert.equal(Object.hasOwn(payload, 'objective'), false);
  for (const evidence of [-1, 3, 1.5, '2', null]) {
    await assert.rejects(model(() => [[0, 94, [true], evidence]]).rank('Vela glitches', papers.slice(0, 1)));
  }
  await assert.rejects(model(() => [[0, 94, [true], 1]]).rank('Vela glitches', papers.slice(1)));
});

test('short keywords bypass planning, preserve inline filters and still require AI evidence', async () => {
  const calls = [], requests = [];
  const service = new SourceDiscoveryService({
    rawDir: os.tmpdir(), adsToken: 'test',
    paperRanking: model(data => {
      calls.push(data);
      return [[0, 92, [true], 1], [1, 40, [false], -1]];
    }),
    fetchImpl: async url => {
      requests.push(new URL(url).searchParams.get('q'));
      return Response.json({ response: { docs: [
        { title: ['Vela'], abstract: 'Vela glitches were measured.' }, { title: ['Other'] },
      ] } });
    },
  });
  const result = await service.search('Vela glitches year:2025 title:"Vela"');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].question, 'Vela glitches');
  assert.deepEqual(calls[0].essential, ['Vela glitches']);
  assert.equal(requests.length, 1);
  assert.ok(requests[0].includes('(title:"Vela glitches" OR abstract:"Vela glitches")'));
  assert.match(requests[0], /title:"Vela"/);
  assert.match(requests[0], /year:\[2025 TO 2025\]/);
  assert.deepEqual(result.results.map(p => p.title), ['Vela']);
  assert.equal(result.ranking, 'ai');
});
