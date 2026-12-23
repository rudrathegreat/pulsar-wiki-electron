'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { normalize: normalizeOrcid, createAuthorMatcher } = require('../public/orcid');
const { parse, text } = require('../public/bibtex');

const ARXIV_API = 'https://export.arxiv.org/api/query';
const ADS_API = 'https://api.adsabs.harvard.edu/v1/search/query';
const MAX_RESULTS = 50;
const MAX_SCREENED = 120;
const MAX_PDF_BYTES = 75 * 1024 * 1024;
const ALLOWED_PDF_HOSTS = new Set(['arxiv.org', 'export.arxiv.org']);
const FILTERS = [
  { key: 'author', label: 'Author', example: 'author:"Jocelyn Bell Burnell"' },
  { key: 'year', label: 'Publication year', example: 'year:2024' },
  { key: 'from', label: 'Published from', example: 'from:2020' },
  { key: 'to', label: 'Published through', example: 'to:2026' },
  { key: 'title', label: 'Exact title', example: 'title:"pulsar timing arrays"' },
  { key: 'object', label: 'Astronomical object', example: 'object:"Crab pulsar"' },
  { key: 'category', label: 'arXiv category', example: 'category:astro-ph.HE' },
  { key: 'source', label: 'Data source', example: 'source:arxiv' },
  { key: 'doi', label: 'DOI', example: 'doi:10.1234/example' },
  { key: 'bibcode', label: 'ADS bibcode', example: 'bibcode:2024ApJ...' },
];

const QUESTION_WORDS = /^(what|when|where|which|who|why|how|does|do|did|can|could|is|are|was|were|find|show|looking\s+for|papers?\s+(?:about|on))\b/i;
const DOI_PATTERN = /\b10\.\d{4,9}\/[-._;()/:a-z0-9]+\b/i;
const ARXIV_PATTERN = /(?:arxiv:\s*)?(\d{4}\.\d{4,5}(?:v\d+)?|[a-z-]+(?:\.[A-Z]{2})?\/\d{7}(?:v\d+)?)/i;
const FILTER_PATTERN = /(?:^|\s)(author|year|from|to|title|object|category|source|doi|bibcode):(?:"([^"]*)"|(\S+))/gi;

function decodeXml(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
    .replace(/&#x([\da-f]+);/gi, (_, number) => String.fromCodePoint(parseInt(number, 16)));
}

function textOf(xml, tag) {
  const match = String(xml).match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? decodeXml(match[1]).replace(/\s+/g, ' ').trim() : '';
}

function textsOf(xml, tag) {
  return [...String(xml).matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'gi'))]
    .map(match => decodeXml(match[1]).replace(/\s+/g, ' ').trim()).filter(Boolean);
}

function escapeQueryValue(value) {
  return String(value || '').replace(/["\\]/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseExpression(input) {
  const raw = String(input || '').trim();
  const filters = {};
  let match;
  FILTER_PATTERN.lastIndex = 0;
  while ((match = FILTER_PATTERN.exec(raw)) !== null) {
    const key = match[1].toLowerCase();
    const value = (match[2] ?? match[3] ?? '').trim();
    if (!value) continue;
    if (!filters[key]) filters[key] = [];
    filters[key].push(value);
  }
  const terms = raw.replace(FILTER_PATTERN, ' ').replace(/\s+/g, ' ').trim();
  return { raw, terms, filters };
}

function classifyQuery(input) {
  const parsed = parseExpression(input);
  const doi = parsed.raw.match(DOI_PATTERN)?.[0] || parsed.filters.doi?.[0] || null;
  const arxiv = parsed.raw.match(ARXIV_PATTERN)?.[1] || null;
  const isUrl = /^https?:\/\//i.test(parsed.terms);
  let bibcode = parsed.filters.bibcode?.[0] || (/^\d{4}[a-z.][a-z0-9.&]{13}[a-z]$/i.test(parsed.terms) ? parsed.terms : null);
  if (isUrl) {
    try {
      const url = new URL(parsed.terms);
      const adsMatch = url.hostname.endsWith('adsabs.harvard.edu') && url.pathname.match(/\/abs\/([^/]+)/i);
      if (adsMatch) bibcode = decodeURIComponent(adsMatch[1]);
    } catch { /* malformed links are handled as ordinary specific searches */ }
  }
  const exactFilter = Boolean((parsed.filters.title && !parsed.terms) || parsed.filters.doi || parsed.filters.bibcode);
  const quotedTitle = /^"[^\"]+"$/.test(parsed.terms);
  let intent = 'keywords';
  if (doi || arxiv || bibcode || isUrl || exactFilter || quotedTitle) intent = 'specific';
  else if (QUESTION_WORDS.test(parsed.terms) || /\?$/.test(parsed.terms)) intent = 'research-question';
  return { ...parsed, intent, doi, arxiv, bibcode, isUrl };
}

function arxivIdFromValue(value) {
  const match = String(value || '').match(ARXIV_PATTERN);
  return match ? match[1].replace(/v\d+$/i, '') : null;
}

function usefulTerms(value, maximum = 24) {
  const stop = new Set(['a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'do', 'does', 'for', 'from', 'how', 'in', 'is', 'of', 'on', 'or', 'papers', 'research', 'that', 'the', 'these', 'to', 'using', 'what', 'when', 'where', 'which', 'with']);
  for (const word of ['use', 'can', 'could', 'search', 'find', 'show', 'looking', 'interested', 'test', 'about']) stop.add(word);
  const terms = String(value || '').toLowerCase().match(/[a-z0-9][a-z0-9+.-]{2,}/g) || [];
  return [...new Set(terms.filter(term => !stop.has(term)))].slice(0, maximum);
}

const astronomyNames = [
  ['PTA', 'pulsar timing array'],
  ['FRB', 'fast radio burst'],
  ['MSP', 'millisecond pulsar'],
].map(([short, long]) => ({ short, long, pattern: new RegExp('\\b(?:' + short + '|' + long + ')(s?)\\b', 'gi') }));

function phraseVariants(value) {
  const phrase = escapeQueryValue(value);
  if (!phrase) return [];
  // Substitute whole expressions in place, keeping survey names and modifiers attached.
  const release = /\b(?:data release |dr\s*)(\d+(?:\.\d+)?)\b/gi;
  let abbreviated = phrase.replace(release, 'DR$1');
  let expanded = phrase.replace(release, 'Data Release $1');
  for (const { short, long, pattern } of astronomyNames) {
    abbreviated = abbreviated.replace(pattern, short + '$1');
    expanded = expanded.replace(pattern, long + '$1');
  }
  return [phrase, abbreviated, expanded];
}

function topicClause(phrases, arxiv = false) {
  const fields = arxiv ? ['ti', 'abs'] : ['title', 'abstract'];
  const variants = new Map();
  for (const phrase of phrases.flatMap(phraseVariants)) {
    const key = phrase.toLowerCase();
    if (!variants.has(key)) variants.set(key, phrase);
  }
  const alternatives = [...variants.values()].flatMap(phrase => fields.map(field => field + ':"' + phrase + '"'));
  return alternatives.length ? '(' + alternatives.join(' OR ') + ')' : '';
}

function topicQuery(classified, arxiv = false) {
  // Only a natural-language question without a plan needs a keyword fallback.
  const terms = classified.intent === 'research-question'
    ? usefulTerms(classified.terms) : [classified.terms];
  return terms.map(term => topicClause([term], arxiv)).filter(Boolean).join(' AND ');
}

function buildArxivQuery(classified, plan) {
  const { filters } = classified;
  const clauses = [];
  if (classified.arxiv) clauses.push(`id:${escapeQueryValue(classified.arxiv)}`);
  else if (classified.doi) clauses.push(`doi:${escapeQueryValue(classified.doi)}`);
  else if (plan) clauses.push(plan.queries[0].map(terms => topicClause(terms, true)).join(' AND '));
  else clauses.push(topicQuery(classified, true));
  for (const value of filters.title || []) clauses.push(`ti:"${escapeQueryValue(value)}"`);
  for (const value of filters.author || []) clauses.push(`au:"${escapeQueryValue(value)}"`);
  for (const value of filters.category || []) clauses.push(`cat:${escapeQueryValue(value)}`);
  for (const value of filters.object || []) clauses.push(topicClause([value], true));
  const year = filters.year?.[0];
  const from = year || filters.from?.[0];
  const to = year || filters.to?.[0];
  if (/^\d{4}$/.test(from || '') || /^\d{4}$/.test(to || '')) {
    clauses.push(`submittedDate:[${/^\d{4}$/.test(from || '') ? from : '1900'}01010000 TO ${/^\d{4}$/.test(to || '') ? to : '2999'}12312359]`);
  }
  return clauses.filter(Boolean).join(' AND ') || topicClause(['pulsar'], true);
}

function buildAdsQuery(classified, includeTerms = true) {
  const { filters } = classified;
  const clauses = [];
  if (!includeTerms) { /* Only apply user-specified filters to planned searches. */ }
  else if (classified.bibcode) clauses.push(`bibcode:"${escapeQueryValue(classified.bibcode)}"`);
  else if (classified.doi) clauses.push(`doi:"${escapeQueryValue(classified.doi)}"`);
  else if (classified.arxiv) clauses.push(`identifier:"arXiv:${escapeQueryValue(classified.arxiv)}"`);
  else clauses.push(topicQuery(classified));
  for (const value of filters.title || []) clauses.push(`title:"${escapeQueryValue(value)}"`);
  for (const value of filters.author || []) clauses.push(`author:"${escapeQueryValue(value)}"`);
  for (const value of filters.object || []) clauses.push(`object:"${escapeQueryValue(value)}"`);
  const year = filters.year?.[0];
  const from = year || filters.from?.[0];
  const to = year || filters.to?.[0];
  if (/^\d{4}$/.test(from || '') || /^\d{4}$/.test(to || '')) clauses.push(`year:[${from || '*'} TO ${to || '*'}]`);
  return clauses.filter(Boolean).join(' AND ') || (includeTerms ? topicClause(['pulsar']) : '');
}

function scientificQueries(plan) {
  return [...new Set(plan.queries.map(groups => groups.map(terms => topicClause(terms)).join(' AND ')))];
}

// Take one rank at a time so a broad first query cannot exhaust the screening budget.
function mergeSearches(searches) {
  const merged = [];
  for (let i = 0; i < MAX_RESULTS; i++) {
    for (const search of searches) if (search.results[i]) merged.push(search.results[i]);
  }
  return deduplicate(merged).slice(0, MAX_SCREENED);
}

function resultId(result) {
  const identity = result.doi || result.arxivId || result.bibcode || result.title;
  return crypto.createHash('sha256').update(`${result.provider}:${identity}`).digest('hex').slice(0, 20);
}

function parseArxivFeed(xml) {
  const entries = String(xml || '').match(/<entry(?:\s[^>]*)?>[\s\S]*?<\/entry>/gi) || [];
  return entries.map(entry => {
    const idUrl = textOf(entry, 'id');
    const arxivId = arxivIdFromValue(idUrl);
    const links = [...entry.matchAll(/<link\b([^>]*)\/?\s*>/gi)].map(match => match[1]);
    const hrefFor = predicate => {
      const attrs = links.find(predicate);
      return attrs?.match(/href=["']([^"']+)["']/i)?.[1] || null;
    };
    const pdfUrl = hrefFor(attrs => /type=["']application\/pdf["']/i.test(attrs)) || (arxivId ? `https://arxiv.org/pdf/${arxivId}` : null);
    const categories = [...entry.matchAll(/<category\b[^>]*term=["']([^"']+)["'][^>]*\/?>/gi)].map(match => decodeXml(match[1]));
    const result = {
      provider: 'arXiv', arxivId, bibcode: null, doi: textOf(entry, 'arxiv:doi') || null,
      title: textOf(entry, 'title'), authors: textsOf(entry, 'name'), abstract: textOf(entry, 'summary'),
      authorOrcids: [...entry.matchAll(/<author(?:\s[^>]*)?>([\s\S]*?)<\/author>/gi)].map(match => normalizeOrcid(textOf(match[1], 'orcid') || textOf(match[1], 'arxiv:orcid'))),
      published: textOf(entry, 'published'), publication: textOf(entry, 'arxiv:journal_ref') || 'arXiv preprint', categories,
      pdfUrl, recordUrl: hrefFor(attrs => /rel=["']alternate["']/i.test(attrs)) || idUrl,
      citationCount: null, referenceCount: null,
    };
    return { ...result, id: resultId(result), canImport: Boolean(pdfUrl) };
  }).filter(result => result.title && result.arxivId);
}

function parseAdsResponse(payload) {
  const docs = Array.isArray(payload?.response?.docs) ? payload.response.docs : [];
  return docs.map(doc => {
    const identifiers = Array.isArray(doc.identifier) ? doc.identifier : [];
    const properties = [].concat(doc.property || []).map(value => String(value).toLowerCase());
    const arxivId = identifiers.map(arxivIdFromValue).find(Boolean) || null;
    const result = {
      provider: 'NASA ADS', bibcode: doc.bibcode || null, arxivId,
      publicationStatus: properties.includes('refereed') ? 'refereed'
        : properties.includes('notrefereed') ? 'non-refereed' : null,
      collections: [].concat(doc.database || []).map(value => String(value).toLowerCase()),
      doi: (Array.isArray(doc.doi) ? doc.doi[0] : doc.doi) || null,
      title: (Array.isArray(doc.title) ? doc.title[0] : doc.title) || 'Untitled paper',
      authors: Array.isArray(doc.author) ? doc.author : [], abstract: doc.abstract || '',
      authorOrcids: (Array.isArray(doc.author) ? doc.author : []).map((_, index) => normalizeOrcid(doc.orcid_pub?.[index]) || normalizeOrcid(doc.orcid_user?.[index])),
      published: doc.pubdate || (doc.year ? `${doc.year}-01-01` : ''), publication: doc.pub || 'NASA ADS record',
      categories: [], pdfUrl: arxivId ? `https://arxiv.org/pdf/${arxivId}` : null,
      recordUrl: doc.bibcode ? `https://ui.adsabs.harvard.edu/abs/${encodeURIComponent(doc.bibcode)}/abstract` : null,
      citationCount: Number.isFinite(doc.citation_count) ? doc.citation_count : null,
      referenceCount: Number.isFinite(doc.reference_count) ? doc.reference_count : null,
    };
    return { ...result, id: resultId(result), canImport: Boolean(result.pdfUrl) };
  });
}

function deduplicate(results) {
  const seen = new Set();
  return results.filter(result => {
    const key = (result.doi && `doi:${result.doi.toLowerCase()}`)
      || (result.arxivId && `arxiv:${result.arxivId.toLowerCase()}`)
      || `title:${result.title.toLowerCase().replace(/\W/g, '')}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function safeFileName(result) {
  const base = result.arxivId || result.doi || result.bibcode || result.title || 'paper';
  const cleaned = base.replace(/[<>:"/\\|?*]+/g, '-').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 140);
  return `${cleaned || 'paper'}.pdf`;
}

function referenceKeys(fields) {
  const normalized = value => text(value || '').trim().toLowerCase();
  const doi = normalized(fields.doi).replace(/^https?:\/\/(?:dx\.)?doi\.org\//, '').replace(/^doi:\s*/, '');
  const title = normalized(fields.title).replace(/[^\p{L}\p{N}]/gu, '');
  const bibcode = normalized(fields.bibcode || fields.adsbibcode);
  const keys = [];
  if (doi) keys.push('doi:' + doi);
  if (title) keys.push('title:' + title);
  if (bibcode) keys.push('bibcode:' + bibcode);
  for (const value of [fields.arxivId, fields.eprint, fields.url]) {
    const id = value && arxivIdFromValue(text(value));
    if (id) keys.push('arxiv:' + id.toLowerCase());
  }
  return keys;
}

class SourceDiscoveryService {
  constructor({ rawDir, fetchImpl = globalThis.fetch, adsToken = process.env.NASA_ADS_API_TOKEN, now = Date.now, onImport = () => {}, references = null, paperRanking = null } = {}) {
    if (!rawDir) throw new Error('rawDir is required');
    if (typeof fetchImpl !== 'function') throw new Error('fetch implementation is required');
    this.rawDir = rawDir;
    this.fetch = fetchImpl;
    this.adsPages = new Map();
    this.adsToken = adsToken || '';
    this.now = now;
    this.cache = new Map();
    this.orcidCache = new Map();
    this.onImport = onImport;
    this.references = references;
    this.paperRanking = paperRanking;
    this.searchPlans = new Map();
    this.importQueue = Promise.resolve();
  }

  get adsToken() { return this._adsToken; }
  set adsToken(value) {
    this._adsToken = value;
    this.adsPages.clear();
  }

  async questionPlan(terms) {
    const key = terms.trim();
    const existing = this.searchPlans.get(key);
    if (existing && existing.expires > this.now()) return existing.promise;
    const promise = Promise.resolve().then(() => this.paperRanking.plan(terms));
    const entry = { promise, expires: this.now() + 30 * 60 * 1000 };
    this.searchPlans.set(key, entry);
    if (this.searchPlans.size > 100) this.searchPlans.delete(this.searchPlans.keys().next().value);
    try { return await promise; }
    catch (error) { if (this.searchPlans.get(key) === entry) this.searchPlans.delete(key); throw error; }
  }

  downloaded(result) {
    return this.markDownloaded([result])[0].downloaded;
  }

  bibliographyIndex() {
    const content = this.references ? this.references.read().content : '';
    if (this.lastBibliography?.content === content) return this.lastBibliography.index;
    const entries = content ? parse(content).entries : [];
    const index = new Map();
    for (const { fields } of entries) {
      const file = text(fields.file || '').replace(/\\/g, '/');
      for (const key of referenceKeys(fields)) {
        if (!index.has(key)) index.set(key, []);
        if (/^raw\/[^/]+\.pdf$/i.test(file)) index.get(key).push(file.slice(4));
      }
    }
    this.lastBibliography = { content, index };
    return index;
  }

  markDownloaded(results) {
    if (!results.length) return [];
    // Reuse parsing across searches, but check files live.
    const index = this.bibliographyIndex();
    const exists = name => {
      const local = path.join(this.rawDir, name);
      return fs.statSync(local, { throwIfNoEntry: false })?.isFile() || false;
    };
    return results.map(result => {
      const matches = referenceKeys(result).filter(key => index.has(key));
      const downloaded = exists(safeFileName(result)) || matches.some(key => index.get(key).some(exists));
      return { ...result, downloaded, cited: matches.length > 0 };
    });
  }

  remember(results) {
    const expires = this.now() + 30 * 60 * 1000;
    for (const result of results) this.cache.set(result.id, { result, expires });
    if (this.cache.size > 1000) {
      for (const [id, value] of this.cache) if (value.expires < this.now()) this.cache.delete(id);
    }
  }

  cached(id) {
    const entry = this.cache.get(String(id));
    if (!entry || entry.expires < this.now()) {
      this.cache.delete(String(id));
      return null;
    }
    return entry.result;
  }

  async fetchText(url, options, label, timeoutMs = 15000) {
    options.signal?.throwIfAborted();
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
    const response = await this.fetch(url, { ...options, signal });
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      throw Object.assign(new Error(`${label} returned ${response.status}.`), { status: response.status });
    }
    return response.text();
  }

  async fetchAdsSearch(params, { signal, retryTimeoutMs = 15000 } = {}) {
    const url = `${ADS_API}?${params}`;
    const options = { headers: { Authorization: `Bearer ${this.adsToken}` }, signal };
    try {
      return await this.fetchText(url, options, 'NASA ADS');
    } catch (error) {
      signal?.throwIfAborted();
      if (!(error instanceof TypeError || error.name === 'TimeoutError' || [500, 502, 503, 504].includes(error.status))) throw error;
      await delay(250, undefined, { signal });
      return this.fetchText(url, options, 'NASA ADS', retryTimeoutMs);
    }
  }

  async searchRefereedArticles(topics, { signal } = {}) {
    const searches = topics.map(topic => usefulTerms(topic, 6))
      .filter(terms => terms.length)
      .map(terms => `(${terms.map(term => `abs:"${escapeQueryValue(term)}"`).join(' AND ')})`);
    if (!searches.length) return [];
    const params = new URLSearchParams({
      q: `(${searches.join(' OR ')}) AND property:refereed AND doctype:article`,
      fl: 'bibcode,title,author,year,pub,volume,page,eid,abstract,doi',
      rows: '12',
      sort: 'score desc',
    });
    const body = await this.fetchAdsSearch(params, { signal });
    const payload = JSON.parse(body);
    if (!Array.isArray(payload?.response?.docs)) throw new SyntaxError('NASA ADS returned an invalid search response.');
    const docs = payload.response.docs.filter(doc => doc && Array.isArray(doc.author) && doc.author.length &&
      [doc.bibcode, Array.isArray(doc.title) ? doc.title[0] : doc.title, doc.pub, doc.abstract, ...doc.author]
        .every(value => typeof value === 'string' && value.trim()) && /^\d{4}$/.test(doc.year));
    const papers = parseAdsResponse({ response: { docs } });
    return deduplicate(papers.map((paper, index) => {
      const doc = docs[index];
      const page = Array.isArray(doc.page) ? doc.page[0] : doc.page;
      return { ...paper, year: String(doc.year), volume: doc.volume, page: doc.eid || page };
    }));
  }

  async authorOrcids(papers, { signal } = {}) {
    if (!Array.isArray(papers) || papers.length > 50 || papers.some(paper => !paper || !Array.isArray(paper.authors) || paper.authors.length > 3000 || paper.authors.some(name => typeof name !== 'string' || name.length > 500))) {
      throw new Error('Provide up to 50 papers with author names.');
    }
    const output = new Array(papers.length);
    const pending = new Map();
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(4, papers.length) }, async () => {
      while (next < papers.length) {
        signal?.throwIfAborted();
        const index = next++;
        const paper = papers[index];
        const doi = typeof paper.doi === 'string' ? paper.doi.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '').trim().slice(0, 512) : '';
        const bibcode = typeof paper.bibcode === 'string' ? paper.bibcode.slice(0, 100) : '';
        const arxivId = typeof paper.arxivId === 'string' ? arxivIdFromValue(paper.arxivId) : '';
        const title = typeof paper.title === 'string' ? paper.title.trim().slice(0, 1000) : '';
        const key = JSON.stringify([doi, bibcode, arxivId, title, Boolean(this.adsToken)]);
        if (!doi && !bibcode && !arxivId && !title) { output[index] = paper.authors.map(() => null); continue; }
        const cached = this.orcidCache.get(key);
        let lookup = cached?.expires > this.now() ? cached.matcher : pending.get(key);
        if (!lookup) {
          lookup = (async () => {
            const records = [];
            let resolvedDoi = doi;
            if (this.adsToken) {
              try {
                const q = bibcode ? `bibcode:"${escapeQueryValue(bibcode)}"` : doi ? `doi:"${escapeQueryValue(doi)}"` : arxivId ? `identifier:"arXiv:${escapeQueryValue(arxivId)}"` : `title:"${escapeQueryValue(title)}"`;
                const params = new URLSearchParams({ q, fl: 'title,doi,author,orcid_pub,orcid_user', rows: '2' });
                const payload = JSON.parse(await this.fetchText(`${ADS_API}?${params}`, { headers: { Authorization: `Bearer ${this.adsToken}` }, signal }, 'NASA ADS'));
                const docs = payload.response?.docs || [];
                const titleKey = value => String(value || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
                const matches = !doi && !bibcode && !arxivId ? docs.filter(doc => titleKey(doc.title?.[0]) === titleKey(title)) : docs;
                const doc = matches.length === 1 ? matches[0] : null;
                if (!resolvedDoi && doc) resolvedDoi = Array.isArray(doc.doi) ? doc.doi[0] : doc.doi;
                if (Array.isArray(doc?.author)) doc.author.forEach((name, i) => records.push({ name, orcid: normalizeOrcid(doc.orcid_pub?.[i]) || normalizeOrcid(doc.orcid_user?.[i]) }));
              } catch { signal?.throwIfAborted(); }
            }
            if (resolvedDoi && /^10\.\d{4,9}\/\S+$/i.test(resolvedDoi)) {
              try {
                const payload = JSON.parse(await this.fetchText(`https://api.crossref.org/works/${encodeURIComponent(resolvedDoi)}`, { headers: { Accept: 'application/json' }, signal }, 'Crossref'));
                if (Array.isArray(payload.message?.author)) payload.message.author.forEach(item => records.push({ name: [item.given, item.family].filter(Boolean).join(' ') || item.name, orcid: item.ORCID }));
              } catch { signal?.throwIfAborted(); }
            }
            signal?.throwIfAborted();
            const matcher = createAuthorMatcher(records);
            this.orcidCache.set(key, { matcher, expires: this.now() + 10 * 60 * 1000 });
            if (this.orcidCache.size > 1000) this.orcidCache.delete(this.orcidCache.keys().next().value);
            return matcher;
          })();
          pending.set(key, lookup);
        }
        const matchAuthors = await lookup;
        signal?.throwIfAborted();
        output[index] = matchAuthors(paper.authors);
        // Retain discovered IDs for a subsequent import of this same work.
        for (const { result } of this.cache.values()) {
          if ((doi && result.doi?.toLowerCase() === doi.toLowerCase()) || (bibcode && result.bibcode === bibcode) || (arxivId && result.arxivId === arxivId)) {
            const ids = matchAuthors(result.authors);
            result.authorOrcids = result.authors.map((_, i) => normalizeOrcid(result.authorOrcids?.[i]) || ids[i]);
          }
        }
      }
    }));
    return { orcids: output };
  }

  async searchAdsPages(bases, filters, rows, sort, cacheable, signal, onPage) {
    const pages = [];
    const token = this.adsToken;
    let next = 0;
    let stopped = false;
    const worker = async () => {
      while (!stopped && next < bases.length && token === this.adsToken) {
        signal?.throwIfAborted();
        const index = next++;
        const q = [bases[index], ...filters].join(' AND ');
        const key = JSON.stringify([q, rows, sort]);
        const cached = cacheable && this.adsPages.get(key);
        if (cached && cached.expires > this.now()) {
          pages[index] = cached.page;
          continue;
        }
        const params = new URLSearchParams({ q, fl: 'bibcode,title,author,orcid_pub,orcid_user,year,pub,pubdate,abstract,doi,identifier,citation_count,reference_count,property,database', rows: String(rows), sort });
        try {
          const response = await this.fetchAdsSearch(params, { signal, retryTimeoutMs: 25000 });
          signal?.throwIfAborted();
          const page = { source: 'NASA ADS', results: parseAdsResponse(JSON.parse(response)) };
          pages[index] = page;
          onPage?.(page);
          if (cacheable && page.results.length && token === this.adsToken) {
            this.adsPages.set(key, { page, expires: this.now() + 5 * 60 * 1000 });
            if (this.adsPages.size > 32) this.adsPages.delete(this.adsPages.keys().next().value);
          }
        } catch (error) {
          signal?.throwIfAborted();
          pages[index] = { source: 'NASA ADS', results: [], error: error.message };
          if (error.status !== 400) stopped = true;
        }
      }
    };
    // Preserve query order for round-robin merging, regardless of response timing.
    await Promise.all(Array.from({ length: Math.min(3, bases.length) }, worker));
    if (token !== this.adsToken) throw new Error('SciX settings changed. Please repeat the search.');
    return pages;
  }

  async search(input, { limit = 20, sort = 'default', filters = {}, signal } = {}) {
    signal?.throwIfAborted();
    const started = this.now();
    const metrics = {};
    const query = classifyQuery(input);
    const sorts = { default: 'score desc', citations: 'citation_count desc', recent: 'date desc', author: 'first_author asc' };
    if (!Object.hasOwn(sorts, sort)) throw new Error('Choose a valid sort order.');
    const { refereed = 'refereed', collection = 'all', year = '', minCitations = '' } = filters || {};
    if (!['all', 'refereed', 'non-refereed'].includes(refereed)) throw new Error('Choose a valid refereed status.');
    if (!['all', 'astronomy', 'physics', 'general'].includes(collection)) throw new Error('Choose a valid collection.');
    if (year !== '' && !/^\d{4}$/.test(String(year))) throw new Error('Publication year must have four digits.');
    if (minCitations !== '' && (!/^\d+$/.test(String(minCitations)) || !Number.isSafeInteger(Number(minCitations)))) throw new Error('Minimum citations must be a non-negative whole number.');
    const clauses = [];
    if (refereed !== 'all') clauses.push(`property:${refereed === 'refereed' ? 'refereed' : 'notrefereed'}`);
    if (collection !== 'all') clauses.push(`database:${collection}`);
    if (year !== '') clauses.push(`year:${year}`);
    if (minCitations !== '') clauses.push(`citation_count:[${Number(minCitations)} TO *]`);
    // arXiv cannot verify peer review, ADS collections, or citation counts.
    const requiresAds = refereed !== 'all' || collection !== 'all' || minCitations !== '' || ['citations', 'author'].includes(sort);
    const rows = Math.min(MAX_SCREENED, Math.max(1, Number(limit) || 20));
    const sourceFilter = query.filters.source?.[0]?.toLowerCase();
    const settled = [];
    const searchWarnings = [];
    const specific = query.intent === 'specific';
    const simple = query.intent === 'keywords' && query.terms.split(/\s+/).length <= 6;
    const rerank = !specific && Boolean(query.terms) && typeof this.paperRanking?.rank === 'function';
    const needsPlan = !specific && query.terms && !simple && typeof this.paperRanking?.plan === 'function';
    const route = specific ? 'specific' : needsPlan || query.intent === 'research-question' ? 'research' : 'keywords';
    let plan;
    if (needsPlan) {
      try {
        plan = await this.questionPlan(query.terms);
      } catch { searchWarnings.push('AI search selection was unavailable; the standard question search was used.'); }
    }
    signal?.throwIfAborted();
    const retrievalStart = this.now();
    metrics.planningMs = retrievalStart - started;
    let earlyRank, finishRetrieval;
    const rankWarnings = [];
    const questionRoute = route === 'research' || rerank;
    const candidateRows = rerank || (questionRoute && sort !== 'default') ? MAX_RESULTS : Math.min(rows, MAX_RESULTS);
    if ((!sourceFilter || ['scix', 'ads', 'nasa-ads'].includes(sourceFilter)) && this.adsToken) {
      const bases = plan ? scientificQueries(plan) : [buildAdsQuery(query)];
      const userFilters = [plan && buildAdsQuery(query, false), ...clauses].filter(Boolean);
      // The first floor(120 / query count) rows per page fit the round-robin budget.
      // Only exact title/abstract matches can reuse these provisional decisions.
      const onPage = page => {
        if (!rerank || earlyRank || !this.paperRanking.batchSize || bases.length < 2) return;
        const first = deduplicate(page.results.slice(0, Math.floor(MAX_SCREENED / bases.length)));
        if (first.length < this.paperRanking.batchSize) return;
        const finalPapers = new Promise(resolve => { finishRetrieval = resolve; });
        earlyRank = this.paperRanking.rank(query.terms, first, { plan, signal, warnings: rankWarnings, finalPapers, metrics });
        earlyRank.catch(() => {}); // Observed below after retrieval completes.
      };
      try {
        settled.push(...await this.searchAdsPages(bases, userFilters, candidateRows, questionRoute ? sorts.default : sorts[sort], Boolean(plan || (simple && rerank)), signal, onPage));
      } catch (error) {
        finishRetrieval?.([]);
        throw error;
      }
    }
    signal?.throwIfAborted();
    if (!requiresAds && (sourceFilter === 'arxiv' || (!sourceFilter && !settled.some(item => item.results.length)))) {
      const arxivQuery = year === '' ? query : { ...query, filters: { ...query.filters, year: [String(year)] } };
      const url = `${ARXIV_API}?search_query=${encodeURIComponent(buildArxivQuery(arxivQuery, plan))}&start=0&max_results=${candidateRows}&sortBy=${sort === 'recent' && !questionRoute ? 'submittedDate' : 'relevance'}&sortOrder=descending`;
      settled.push(await this.fetchText(url, { headers: { 'User-Agent': 'PulsarWiki/1.0 source discovery' }, signal }, 'arXiv')
        .then(parseArxivFeed).then(results => ({ source: 'arXiv', results })).catch(error => ({ source: 'arXiv', results: [], error: error.message })));
    }
    signal?.throwIfAborted();
    const warnings = [...searchWarnings, ...settled.filter(item => item.error).map(item => `${item.source}: ${item.error}`)];
    let candidates = mergeSearches(settled);
    metrics.retrievalMs = this.now() - retrievalStart;
    finishRetrieval?.(candidates);
    const sortRanked = values => {
      const ordered = values.slice();
      if (questionRoute && sort !== 'default') ordered.sort((a, b) => {
        if (sort === 'citations') return (b.citationCount ?? -1) - (a.citationCount ?? -1);
        if (sort === 'recent') return String(b.published || b.year || '').localeCompare(String(a.published || a.year || ''));
        if (sort === 'author') return String(a.authors?.[0] || '\uffff').localeCompare(String(b.authors?.[0] || '\uffff'));
        return 0;
      });
      return ordered;
    };
    let ranking = 'provider';
    if (rerank && candidates.length) {
      try {
        candidates = await (earlyRank || this.paperRanking.rank(query.terms, candidates, { plan, signal, warnings: rankWarnings, metrics }));
        warnings.push(...rankWarnings);
        ranking = 'ai';
      } catch {
        candidates = [];
        warnings.push('AI relevance checks failed. No unverified papers are shown. Please retry.');
      }
    }
    signal?.throwIfAborted();
    candidates = sortRanked(candidates);
    const results = this.markDownloaded(candidates.slice(0, rows));
    this.remember(results);
    if (!this.adsToken && sourceFilter !== 'arxiv') warnings.push(`NASA ADS is unavailable until a NASA ADS API token is added in Settings; ${sourceFilter || requiresAds ? 'no results are shown for the selected filters' : 'arXiv results are shown'}.`);
    if (requiresAds && (!settled.length || settled.some(item => item.error))) warnings.push('The selected filters or sort order require NASA ADS metadata. arXiv fallback is unavailable for these options. Choose All publications, All collections, no minimum citations, and Default or Most recent to allow arXiv results.');
    metrics.totalMs = this.now() - started;
    return { metrics, query: { intent: query.intent, terms: query.terms, filters: query.filters }, results, warnings, ranking, route, filters: FILTERS };
  }

  async related(id, identity = {}, { signal } = {}) {
    signal?.throwIfAborted();
    let source = this.cached(id);
    // Browser cards can outlive the short-lived search cache. Recover only
    // citation identifiers, never client-supplied import URLs or file metadata.
    if (!source && ['NASA ADS', 'arXiv'].includes(identity.provider)) {
      const candidate = { provider: identity.provider };
      for (const key of ['bibcode', 'doi', 'arxivId']) {
        if (typeof identity[key] === 'string' && identity[key].trim().length <= 512) candidate[key] = identity[key].trim();
      }
      if ((candidate.bibcode || candidate.doi || candidate.arxivId) && resultId(candidate) === id) source = { ...candidate, id };
    }
    if (!source) throw new Error('This paper preview expired. Search for it again.');
    const fields = 'bibcode,title,author,orcid_pub,orcid_user,year,pub,pubdate,abstract,doi,identifier,citation_count,reference_count';
    const limit = 5;
    const groupKey = identity.group;
    const start = identity.start === undefined ? 0 : Number(identity.start);
    if ((groupKey !== undefined && !['references', 'citations'].includes(groupKey)) ||
        !Number.isSafeInteger(start) || start < 0 || (start && !groupKey)) throw new Error('Invalid related paper page.');
    const unavailable = error => ({ sourceId: source.id, groups: [
      { key: 'references', label: 'References', results: [], error },
      { key: 'citations', label: 'Cited in', results: [], error },
    ] });
    if (!this.adsToken) return unavailable('Add a NASA ADS API token in Settings to load citation links.');
    let bibcode = source.bibcode;
    if (!bibcode) {
      const query = source.doi ? `doi:"${escapeQueryValue(source.doi)}"`
        : source.arxivId ? `identifier:"arXiv:${escapeQueryValue(source.arxivId)}"` : null;
      if (!query) return unavailable('No ADS identifier is available for this paper.');
      try {
        const params = new URLSearchParams({ q: query, fl: fields, rows: '1' });
        const payload = JSON.parse(await this.fetchText(`${ADS_API}?${params}`, { headers: { Authorization: `Bearer ${this.adsToken}` }, signal }, 'NASA ADS'));
        bibcode = parseAdsResponse(payload)[0]?.bibcode;
      } catch (error) {
        signal?.throwIfAborted();
        return unavailable(`Citation links could not be loaded: ${error.message}`);
      }
      if (!bibcode) return unavailable('This paper has no matching NASA ADS record.');
    }
    const groups = await Promise.all([
      { key: 'references', label: 'References', operator: 'references' },
      { key: 'citations', label: 'Cited in', operator: 'citations' },
    ].filter(search => !groupKey || search.key === groupKey).map(async search => {
      const params = new URLSearchParams({ q: `${search.operator}(bibcode:"${escapeQueryValue(bibcode)}")`, fl: fields, rows: String(limit), start: String(start), sort: 'date desc' });
      try {
        const payload = JSON.parse(await this.fetchText(`${ADS_API}?${params}`, { headers: { Authorization: `Bearer ${this.adsToken}` }, signal }, 'NASA ADS'));
        signal?.throwIfAborted();
        const results = this.markDownloaded(parseAdsResponse(payload).filter(result => result.bibcode !== bibcode));
        this.remember(results);
        const fetched = Array.isArray(payload.response?.docs) ? payload.response.docs.length : 0;
        const nextStart = start + fetched;
        const total = payload.response?.numFound;
        const hasMore = Number.isSafeInteger(total) ? nextStart < total : fetched === limit;
        return { key: search.key, label: search.label, results, limit, nextStart, hasMore };
      } catch (error) {
        signal?.throwIfAborted();
        return { key: search.key, label: search.label, results: [], error: `Could not load ${search.label.toLowerCase()}: ${error.message}` };
      }
    }));
    return { sourceId: source.id, groups };
  }

  async downloadPdf(result) {
    if (!result?.pdfUrl) throw new Error(`${result?.title || 'Paper'} does not have an open arXiv PDF.`);
    const url = new URL(result.pdfUrl);
    if (url.protocol !== 'https:' || !ALLOWED_PDF_HOSTS.has(url.hostname.toLowerCase())) throw new Error('Only trusted arXiv PDF downloads can be imported.');
    const fileName = safeFileName(result);
    const destination = path.join(this.rawDir, fileName);
    if (this.downloaded(result)) throw new Error(`${result.title || 'Paper'} is already downloaded.`);
    const response = await this.fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000), headers: { 'User-Agent': 'PulsarWiki/1.0 source import' } });
    if (!response.ok) throw new Error(`PDF download returned ${response.status}.`);
    const type = String(response.headers.get('content-type') || '').toLowerCase();
    if (!type.includes('pdf') && !url.pathname.toLowerCase().includes('/pdf/')) throw new Error('The source did not return a PDF.');
    const declaredLength = Number(response.headers.get('content-length') || 0);
    if (declaredLength > MAX_PDF_BYTES) throw new Error('The PDF is larger than 75 MB.');
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > MAX_PDF_BYTES) throw new Error('The PDF is larger than 75 MB.');
    if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('The downloaded file is not a valid PDF.');
    fs.mkdirSync(this.rawDir, { recursive: true });
    const temporary = `${destination}.${process.pid}.${crypto.randomUUID()}.tmp`;
    try {
      fs.writeFileSync(temporary, bytes, { flag: 'wx' });
      fs.renameSync(temporary, destination);
    } catch (error) {
      try { fs.unlinkSync(temporary); } catch { /* best effort */ }
      throw error;
    }
    return { name: fileName, existed: false, source: result };
  }

  async import(ids) {
    const operation = this.importQueue.then(() => this.importQueued(ids));
    this.importQueue = operation.catch(() => {});
    return operation;
  }

  async importQueued(ids) {
    const uniqueIds = [...new Set(Array.isArray(ids) ? ids.map(String) : [])];
    if (!uniqueIds.length || uniqueIds.length > 25) throw new Error('Select between 1 and 25 papers to import.');
    const results = uniqueIds.map(id => this.cached(id));
    if (results.some(result => !result)) throw new Error('One or more paper previews expired. Run the search again.');
    const imported = [];
    const failed = [];
    for (const result of results) {
      try {
        const item = await this.downloadPdf(result);
        await this.onImport(item);
        imported.push(item);
      }
      catch (error) { failed.push({ id: result.id, title: result.title, error: error.message }); }
    }
    return { imported, failed };
  }
}

module.exports = {
  FILTERS, SourceDiscoveryService, buildAdsQuery, buildArxivQuery, classifyQuery,
  parseAdsResponse, parseArxivFeed, parseExpression, safeFileName,
};
