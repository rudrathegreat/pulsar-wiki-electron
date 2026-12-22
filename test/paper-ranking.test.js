'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const os = require('node:os');
const { PaperRanking } = require('../agent/paper-ranking');
const { SourceDiscoveryService, buildAdsQuery, classifyQuery } = require('../agent/source-discovery');

const plan = {
  type: 'research', phrase: 'Gaia neutron star masses', objective: 'Measure neutron star masses with Gaia',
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
  for (const invalid of [null, { ...plan, type: 'other' }, { ...plan, essential: [] },
    { ...plan, queries: [[['Gaia']], [['gaia']]] },
    { ...plan, queries: [plan.queries[0], [['Gaia" OR *:*']]] }]) {
    await assert.rejects(model(() => invalid).plan('Gaia'));
  }
});

test('topic and question merge different SciX searches and reject incidental matches before limiting', async () => {
  const queries = [];
  const good = { bibcode: 'good', title: ['Orbital solution'], abstract: 'Gaia constrains a neutron star mass.' };
  const bad = { bibcode: 'bad', title: ['Stellar evolution'], abstract: 'Mentions Gaia.', citation_count: 10000 };
  const paperRanking = model(({ papers, essential }) => {
    if (!papers) return plan;
    assert.deepEqual(essential, plan.essential);
    assert.equal(papers.length, 2);
    return papers.map(({ index, abstract }) => ({ index, evidence: abstract, score: 95, matches: [true, abstract === good.abstract] }));
  });
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test', paperRanking, fetchImpl: async url => {
    const q = new URL(url).searchParams.get('q');
    queries.push(q);
    return Response.json({ response: { docs: q.includes('compact companion') ? [good, bad] : [bad] } });
  } });
  for (const question of ['Gaia neutron star masses', 'How can Gaia constrain neutron star masses?']) {
    const data = await service.search(question + ' year:2025', { sort: 'citations' });
    assert.equal(data.ranking, 'ai');
    assert.deepEqual(data.results.map(p => [p.bibcode, p.relevanceScore]), [['good', 95]]);
  }
  assert.equal(queries.length, 4);
  assert.ok(queries.every(q => q.includes('year:[2025 TO 2025]') && q.includes('property:refereed')));
  assert.ok(queries[0].includes('(abs:"neutron star" OR abs:"pulsar")'));
});

test('single candidate must clear threshold, every requirement and verifiable evidence', async () => {
  const papers = [{ title: 'Gaia observations' }];
  const decision = { index: 0, score: 75, matches: [true, true], evidence: 'Gaia observations' };
  for (const change of [{ score: 74 }, { matches: [false, true] }, { evidence: 'Invented' }]) {
    assert.deepEqual(await model(() => [{ ...decision, ...change }]).rank('topic', papers, { plan }), []);
  }
  for (const response of [[], [decision, decision], [{ ...decision, index: 1 }], [{ ...decision, matches: ['true', true] }]]) {
    await assert.rejects(model(() => response).rank('topic', papers, { plan }));
  }
});

test('broken batches are omitted and other papers retain global relevance ordering', async () => {
  const papers = Array.from({ length: 31 }, (_, i) => ({ title: 'Paper ' + i }));
  const warnings = [];
  const ranking = model(({ papers }) => papers[0].title === 'Paper 15' ? [] :
    papers.map(({ title, index }) => ({ index, score: title === 'Paper 30' ? 100 : 75, matches: [true], evidence: title })));
  const result = await ranking.rank('topic', papers, { warnings });
  assert.equal(result.length, 16);
  assert.equal(result[0].title, 'Paper 30');
  assert.match(warnings[0], /15 papers/);
});

test('failed screening never silently restores a planned result. Identifiers bypass AI', async () => {
  let calls = 0;
  const service = new SourceDiscoveryService({ rawDir: os.tmpdir(), adsToken: 'test',
    paperRanking: model(({ papers }) => { calls++; return papers ? [] : plan; }),
    fetchImpl: async () => Response.json({ response: { docs: [{ title: ['One'] }] } }) });
  const data = await service.search('Gaia');
  assert.deepEqual(data.results, []);
  assert.match(data.warnings.join(' '), /checks failed/);
  for (const id of ['10.1234/abc', '2024ApJ...123..456A', 'arXiv:2401.12345', '"A title"']) {
    assert.equal((await service.search(id)).route, 'specific');
  }
  assert.equal(calls, 2);
  assert.match(buildAdsQuery(classifyQuery('How to use Gaia data releases to search for or test neutron star masses?')), /"masses"/);
});
