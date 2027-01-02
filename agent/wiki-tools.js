'use strict';

const fs = require('node:fs');
const { createHash } = require('node:crypto');
const path = require('node:path');
const { sourceLink, sourceLinker, validSourceList } = require('./source-links');

const DEFAULT_READ_CHARS = 12000;
const MAX_READ_CHARS = 24000;
const MAX_SEARCH_RESULTS = 20;

class WikiToolError extends Error {
  constructor(message, code = 'tool-error') {
    super(message);
    this.name = 'WikiToolError';
    this.code = code;
  }
}

const TOOL_DEFINITIONS = Object.freeze([
  {
    name: 'list_wiki_pages',
    description: 'List available PulsarWiki Markdown pages.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'read_wiki_page',
    description: 'Read a bounded excerpt from one wiki page. Before replacing a page, read all chunks in this turn. While hasMore is true, continue at offset plus the returned content length. Use maxChars 24000 for large pages. Pass the lowercase, hyphenated page name in name (for example, "pulsar-timing-array"). If the page does not exist, this returns exists: false; that is useful when creating a new page. Read wiki/index first when answering a question.',
    inputSchema: {
      type: 'object',
      properties: { name: { type: 'string' }, offset: { type: 'integer' }, maxChars: { type: 'integer' } },
      required: ['name'], additionalProperties: false,
    },
  },
  {
    name: 'search_wiki',
    description: 'Search current wiki pages and return matching line excerpts. Pass the search text in the query field.',
    inputSchema: {
      type: 'object', properties: { query: { type: 'string' } }, required: ['query'], additionalProperties: false,
    },
  },
  {
    name: 'list_sources',
    description: 'List immutable source documents in raw/.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'read_source',
    description: 'Read a bounded local text, Markdown, data, notebook, or PDF excerpt from raw/. PDF and notebook text is extracted locally; raw files are never changed.',
    inputSchema: {
      type: 'object',
      properties: { name: { type: 'string' }, offset: { type: 'integer' }, maxChars: { type: 'integer' } },
      required: ['name'], additionalProperties: false,
    },
  },
  {
    name: 'apply_wiki_changes',
    description: 'Atomically apply wiki Markdown changes. Use the clickable source links supplied by list_sources or read_source in citations and Sources lists. Omit index for routine edits. For new pages, include their links in the complete index, preserving existing sections and entries. Never target log or log.md. Supply a single-line logSummary for the automatic log entry.',
    inputSchema: {
      type: 'object',
      properties: {
        changes: {
          type: 'array', minItems: 1, maxItems: 20,
          items: {
            type: 'object',
            properties: { name: { type: 'string' }, content: { type: 'string' } },
            required: ['name', 'content'], additionalProperties: false,
          },
        },
        logSummary: { type: 'string' },
      },
      required: ['changes', 'logSummary'], additionalProperties: false,
    },
  },
]);

function clamp(value, fallback, maximum) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(0, Math.min(Math.floor(number), maximum));
}

function safeName(value) {
  if (typeof value !== 'string') throw new WikiToolError('A file name is required.', 'invalid-name');
  const base = path.basename(value);
  if (base !== value || base.includes('..') || !base) throw new WikiToolError('Invalid file name.', 'invalid-name');
  return base;
}

function validPageName(value) {
  return value === 'index' || /^[a-z0-9]+(?:[-+][a-z0-9]+)*$/.test(value);
}

function firstDefined(object, keys) {
  for (const key of keys) {
    const value = object?.[key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

function toolPageName(args) {
  return firstDefined(args, ['name', 'page', 'pageName', 'fileName', 'filename']);
}

function toolQuery(args) {
  const value = firstDefined(args, ['query', 'q', 'search', 'searchQuery', 'search_term', 'term', 'keywords']);
  return Array.isArray(value) ? value.join(' ') : value;
}

function pageRevision(content) {
  return createHash('sha256').update(content).digest('hex');
}

function excerpt(content, offset, maxChars) {
  const start = clamp(offset, 0, content.length);
  const length = Math.max(1, clamp(maxChars, DEFAULT_READ_CHARS, MAX_READ_CHARS));
  return {
    offset: start,
    content: content.slice(start, start + length),
    hasMore: start + length < content.length,
    totalChars: content.length,
  };
}

function indexTargets(content) {
  return new Set(Array.from(content.matchAll(/\[\[([a-z0-9+-]+)(?:\|[^\]\r\n]*)?\]\]/g), match => match[1]));
}

// A mixed batch may insert entries, but reorganising the index is a separate edit.
function preservesIndexOrder(previous, next) {
  const outline = content => Array.from(
    content.matchAll(/^#{2,6}[ \t]+[^\r\n]+|\[\[([a-z0-9+-]+)(?:\|[^\]\r\n]*)?\]\]/gm),
    match => match[1] || match[0].trimEnd()
  );
  const existing = outline(previous);
  let position = 0;
  for (const item of outline(next)) {
    if (item === existing[position]) position++;
  }
  return position === existing.length;
}

function insertBeforeDeclaration(content, entry) {
  const newline = content.includes('\r\n') ? '\r\n' : '\n';
  const footer = content.search(/^\*\*AI declaration\*\*:/im);
  const body = footer < 0 ? content : content.slice(0, footer);
  return body + (body && !body.endsWith('\n') ? newline : '') + entry.replace(/\r?\n/g, newline) + newline
    + (footer < 0 ? '' : newline + content.slice(footer));
}

class WikiTools {
  constructor({ rootDir, wikiDir, rawDir, dataDir, fsModule = fs } = {}) {
    if (!rootDir || !wikiDir || !rawDir || !dataDir) throw new Error('Wiki tool directories are required.');
    this.rootDir = rootDir;
    this.wikiDir = wikiDir;
    this.rawDir = rawDir;
    this.dataDir = dataDir;
    this.fs = fsModule;
    this.pdfCache = new Map();
  }

  definitions() {
    return TOOL_DEFINITIONS;
  }

  wikiPath(name) {
    if (typeof name !== 'string' || !validPageName(name)) throw new WikiToolError('Wiki page names must use lowercase letters, numbers, hyphens, and plus signs.', 'invalid-page-name');
    return path.join(this.wikiDir, `${name}.md`);
  }

  sourcePath(name) {
    const fileName = safeName(name);
    const resolved = path.resolve(this.rawDir, fileName);
    if (path.dirname(resolved) !== path.resolve(this.rawDir)) throw new WikiToolError('Invalid source name.', 'invalid-source-name');
    return resolved;
  }

  listWikiPages() {
    return this.fs.readdirSync(this.wikiDir)
      .filter(name => name.endsWith('.md'))
      .map(name => name.slice(0, -3))
      .sort();
  }

  readFullWikiPage(name) {
    const filePath = this.wikiPath(name);
    try {
      return { name, exists: true, content: this.fs.readFileSync(filePath, 'utf8') };
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return { name, exists: false, content: '' };
    }
  }

  readWikiPage(args = {}, reads) {
    const name = String(toolPageName(args) || '').replace(/\.md$/i, '');
    const { exists, content } = this.readFullWikiPage(name);
    const part = excerpt(content, args.offset, args.maxChars);
    if (reads) {
      // Count only ranges from the same revision, including out-of-order tool calls.
      const revision = pageRevision(content);
      const previous = reads.get(name);
      const ranges = previous?.revision === revision ? previous.ranges : [];
      ranges.push([part.offset, part.offset + part.content.length]);
      ranges.sort((a, b) => a[0] - b[0]);
      let covered = 0;
      for (const [start, end] of ranges) {
        if (start > covered) break;
        covered = Math.max(covered, end);
      }
      reads.set(name, { revision, ranges, covered, exists });
    }
    return { name, exists, ...part };
  }

  searchWiki(args = {}) {
    const normalized = String(toolQuery(args) || '').trim().toLowerCase();
    if (!normalized) throw new WikiToolError('A search query is required.', 'invalid-query');
    const results = [];
    for (const page of this.listWikiPages()) {
      const content = this.fs.readFileSync(this.wikiPath(page), 'utf8');
      content.split(/\r?\n/).forEach((line, index) => {
        if (line.toLowerCase().includes(normalized) && results.length < MAX_SEARCH_RESULTS) {
          results.push({ page, line: index + 1, text: line.trim().slice(0, 240) });
        }
      });
      if (results.length >= MAX_SEARCH_RESULTS) break;
    }
    return { query: normalized, results };
  }

  listSources() {
    return this.fs.readdirSync(this.rawDir)
      .filter(name => this.fs.statSync(path.join(this.rawDir, name)).isFile())
      .sort()
      .map(name => ({ name, link: sourceLink(name), type: path.extname(name).slice(1).toLowerCase() || 'unknown' }));
  }

  async sourceText(name) {
    const filePath = this.sourcePath(name);
    if (!this.fs.existsSync(filePath)) throw new WikiToolError('Source file not found.', 'source-not-found');
    const extension = path.extname(filePath).toLowerCase();
    if (['.txt', '.md', '.markdown', '.csv', '.tsv', '.json', '.xml', '.yaml', '.yml', '.log', '.tex', '.py', '.r'].includes(extension)) {
      return this.fs.readFileSync(filePath, 'utf8');
    }
    if (extension === '.ipynb') {
      try {
        const notebook = JSON.parse(this.fs.readFileSync(filePath, 'utf8'));
        const cells = Array.isArray(notebook.cells) ? notebook.cells : [];
        return cells.map((cell, index) => {
          const source = Array.isArray(cell.source) ? cell.source.join('') : String(cell.source || '');
          const outputs = Array.isArray(cell.outputs) ? cell.outputs.flatMap(output => {
            if (Array.isArray(output.text)) return output.text.join('');
            if (typeof output.text === 'string') return output.text;
            const plain = output.data?.['text/plain'];
            return Array.isArray(plain) ? plain.join('') : (typeof plain === 'string' ? plain : '');
          }).filter(Boolean).join('\n') : '';
          return `## Cell ${index + 1} (${cell.cell_type || 'unknown'})\n${source}${outputs ? `\n\nOutput:\n${outputs}` : ''}`;
        }).join('\n\n');
      } catch {
        throw new WikiToolError('PulsarWiki could not extract text from that notebook.', 'notebook-extraction-failed');
      }
    }
    if (extension !== '.pdf') {
      const bytes = this.fs.readFileSync(filePath);
      const decoded = new TextDecoder('utf-8', { fatal: true });
      try {
        const content = decoded.decode(bytes);
        if (!content.includes('\0')) return content;
      } catch { /* Binary or non-UTF-8 source. */ }
      throw new WikiToolError('This source type cannot be read as text.', 'unsupported-source');
    }

    const stat = this.fs.statSync(filePath);
    const cached = this.pdfCache.get(filePath);
    if (cached && cached.modifiedMs === stat.mtimeMs) return cached.text;
    let pdfjs;
    try {
      pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    } catch {
      throw new WikiToolError('The local PDF text extractor is unavailable.', 'pdf-extractor-unavailable');
    }
    let document;
    try {
      const data = new Uint8Array(this.fs.readFileSync(filePath));
      const pdfRoot = path.dirname(require.resolve('pdfjs-dist/package.json'));
      document = await pdfjs.getDocument({
        data,
        isEvalSupported: false,
        standardFontDataUrl: path.join(pdfRoot, 'standard_fonts').replace(/\\/g, '/') + '/',
        cMapUrl: path.join(pdfRoot, 'cmaps').replace(/\\/g, '/') + '/',
        cMapPacked: true,
      }).promise;
      const pages = [];
      for (let number = 1; number <= document.numPages; number += 1) {
        const page = await document.getPage(number);
        const content = await page.getTextContent();
        pages.push(content.items.map(item => item.str || '').join(' '));
      }
      const text = pages.join('\n\n');
      this.pdfCache.set(filePath, { modifiedMs: stat.mtimeMs, text });
      return text;
    } catch (error) {
      throw new WikiToolError('PulsarWiki could not extract text from that PDF.', 'pdf-extraction-failed');
    } finally {
      if (document) await document.destroy();
    }
  }

  async readSource({ name, offset, maxChars } = {}) {
    const fileName = safeName(name);
    return { name: fileName, link: sourceLink(fileName), ...excerpt(await this.sourceText(fileName), offset, maxChars) };
  }

  sourceLinker() {
    return sourceLinker(this.listSources().map(source => source.name));
  }

  indexAddition(name, description, date, section = '') {
    const current = this.readFullWikiPage('index').content || '# Wiki index\n';
    if (indexTargets(current).has(name)) return [];
    const entry = '- [[' + name + ']]: ' + description;
    const newline = current.includes('\r\n') ? '\r\n' : '\n';
    const lines = current.split(newline);
    const heading = lines.indexOf(section || '## Research pages');
    let content;
    if (heading >= 0) {
      lines.splice(heading + 1, 0, entry);
      content = lines.join(newline);
    } else {
      content = insertBeforeDeclaration(current, section ? '\n' + section + '\n' + entry : entry);
    }
    content = content.replace(/^\*Last updated:[^*\r\n]+\*/im, '*Last updated: ' + date + '*')
      .replace(/^\*\*Last updated\*\*:[^\r\n]*/im, '**Last updated**: ' + date);
    return [{ name: 'index', content }];
  }

  applyWikiChanges({ changes, logSummary } = {}, { checkSources = false, reads } = {}) {
    if (!Array.isArray(changes) || !changes.length || changes.length > 20) throw new WikiToolError('Provide between one and twenty wiki changes.', 'invalid-changes');
    if (typeof logSummary !== 'string' || !logSummary.trim() || logSummary.length > 1000) {
      throw new WikiToolError('Provide a concise operation summary.', 'invalid-log-summary');
    }
    const names = new Set();
    const sources = new Set(this.listSources().map(source => source.name));
    const linkSources = sourceLinker(sources);
    const prepared = changes.map(change => {
      const name = String(change?.name || '').replace(/\.md$/i, '');
      if (!validPageName(name) || name === 'log') throw new WikiToolError('Changes may target normal pages or index.md, but never log.md.', 'invalid-page-name');
      if (names.has(name)) throw new WikiToolError('Each wiki page can be changed only once per operation.', 'duplicate-page');
      names.add(name);
      if (typeof change.content !== 'string' || change.content.length > 1024 * 1024) throw new WikiToolError('Invalid wiki page content.', 'invalid-content');
      if (change.hasMore || change.offset > 0 || change.totalChars > change.content.length) {
        throw new WikiToolError('Cannot save an incomplete excerpt of ' + name + '.', 'incomplete-page');
      }
      const content = linkSources(change.content);
      if (content.length > 1024 * 1024) throw new WikiToolError('Page too large after linking sources.', 'invalid-content');
      return { name, content, filePath: this.wikiPath(name) };
    });
    const logPath = this.wikiPath('log');
    const originals = new Map([...prepared.map(change => change.filePath), logPath].map(filePath => [
      filePath, this.fs.existsSync(filePath) ? this.fs.readFileSync(filePath) : null,
    ]));
    if (reads) {
      for (const { name, filePath } of prepared) {
        const original = originals.get(filePath);
        const read = reads.get(name);
        const length = original?.toString('utf8').length ?? 0;
        const incomplete = read
          ? read.exists !== (original !== null) || read.covered < length || read.revision !== pageRevision(original ?? '')
          : length > DEFAULT_READ_CHARS;
        if (incomplete) {
          throw new WikiToolError('No changes saved. Read all of ' + name + ' in this turn before replacing it.', 'incomplete-page');
        }
      }
    }
    if (checkSources) {
      for (const change of prepared) {
        if (!validSourceList(change.content, originals.get(change.filePath)?.toString('utf8') || '', sources)) {
          throw new WikiToolError('No changes saved. Use list_sources to verify each source and copy its clickable link into the Sources field on ' + change.name + '. Mark unavailable evidence as needing verification.', 'invalid-source-links');
        }
      }
    }
    const created = prepared.filter(change => change.name !== 'index' && originals.get(change.filePath) === null);
    const index = prepared.find(change => change.name === 'index');
    if (created.length || (reads && index && prepared.length > 1)) {
      const previous = index ? originals.get(index.filePath)?.toString('utf8') || '' : this.readFullWikiPage('index').content;
      const targets = indexTargets(index?.content ?? previous);
      if (created.some(change => !targets.has(change.name))) {
        throw new WikiToolError('Include an index entry for each new page, preserving existing sections and links.', 'index-update-required');
      }
      if (reads && index && !preservesIndexOrder(previous, index.content)) {
        throw new WikiToolError('Preserve the order of index sections and links when saving pages. Omit index for routine edits.', 'invalid-index');
      }
    }
    try {
      for (const change of prepared) {
        const temporary = `${change.filePath}.${process.pid}.${Date.now()}.tmp`;
        this.fs.writeFileSync(temporary, change.content, 'utf8');
        this.fs.renameSync(temporary, change.filePath);
      }
      const logPrefix = originals.get(logPath)?.toString('utf8') || '# Wiki log\n';
      const date = new Date().toISOString().slice(0, 10);
      const summary = linkSources(logSummary.trim().replace(/[\r\n\u2028\u2029]+/g, ' '));
      this.fs.writeFileSync(logPath, insertBeforeDeclaration(logPrefix, '- ' + date + ': ' + summary), 'utf8');
    } catch (error) {
      for (const [filePath, original] of originals) {
        try {
          if (original === null) this.fs.rmSync(filePath, { force: true });
          else this.fs.writeFileSync(filePath, original);
        } catch { /* Preserve the original failure while making best-effort rollback. */ }
      }
      throw new WikiToolError('No wiki changes were saved because the update could not be completed.', 'wiki-write-failed');
    }
    return { ok: true, changedPages: prepared.map(change => change.name), logUpdated: true };
  }

  async execute(name, args, reads = new Map()) {
    switch (name) {
      case 'list_wiki_pages': return { pages: this.listWikiPages() };
      case 'read_wiki_page': return this.readWikiPage(args, reads);
      case 'search_wiki': return this.searchWiki(args);
      case 'list_sources': return { sources: this.listSources() };
      case 'read_source': return this.readSource(args);
      case 'apply_wiki_changes': return this.applyWikiChanges(args, { checkSources: true, reads });
      default: throw new WikiToolError('Unknown tool request.', 'unknown-tool');
    }
  }
}

module.exports = { WikiTools, WikiToolError, TOOL_DEFINITIONS, validPageName };
