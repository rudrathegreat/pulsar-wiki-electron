import MarkdownIt from 'markdown-it';
import { Selection, TextSelection } from 'prosemirror-state';
import { Schema } from 'prosemirror-model';
import { schema as basic, MarkdownParser, MarkdownSerializer, defaultMarkdownParser, defaultMarkdownSerializer } from 'prosemirror-markdown';

const nodes = basic.spec.nodes;
const marks = basic.spec.marks;

// Source files are flat in each workspace. Never resolve relative paths
// against the browser location or allow a decoded directory separator.
export function sourceFileHref(href) {
  const match = /^(?:\.\.?\/|\/)?raw\/([^/?#]+)(?:[?#]page=(\d+))?$/i.exec(href);
  if (!match) return null;
  try {
    const name = decodeURIComponent(match[1]);
    if (/[/\\\u0000-\u001f]/.test(name) || name === '.' || name === '..') return null;
    return '/#file/' + encodeURIComponent(name) + (match[2] ? '?page=' + match[2] : '');
  } catch { return null; }
}

// Resolve wiki destinations for display only. Keep the mark's Markdown href
// intact so editing nearby text does not rewrite the author's links.
function linkAttributes(href) {
  const file = sourceFileHref(href);
  if (file) return { href: file };
  const route = /^(?:WIKILINK:|\/?#wiki\/|\/wiki\/|(?:\.\.?\/)?wiki\/)([^/?#]+)$/i.exec(href);
  const relative = /^(?:\.\/)?([^/?#]+\.md)$/i.exec(href);
  if (route || relative) {
    try {
      const page = decodeURIComponent((route || relative)[1]).replace(/\.md$/i, '')
        .trim().toLowerCase().replace(/\s+/g, '-');
      if (/^[a-z0-9]+(?:[-+][a-z0-9]+)*$/.test(page)) {
        return { href: '/wiki/' + encodeURIComponent(page), class: 'wiki-link', 'data-page': page };
      }
    } catch { return { href: null }; }
  }
  return { href: /^(?:https?:\/\/|\/(?!\/))/i.test(href) ? href : null };
}

function cellSpec(tag) {
  return {
    content: 'inline*', isolating: true,
    attrs: { align: { default: null } },
    parseDOM: [{ tag, getAttrs: dom => ({ align: dom.getAttribute('align') }) }],
    toDOM: node => [tag, { align: node.attrs.align }, 0],
  };
}

export const schema = new Schema({
  nodes: nodes.update('heading', { ...nodes.get('heading'), content: 'inline*' })
    .update('blockquote', {
      ...nodes.get('blockquote'),
      attrs: { callout: { default: false } },
      parseDOM: [{ tag: 'blockquote', getAttrs: dom => ({ callout: dom.classList.contains('wiki-callout') }) }],
      toDOM: node => ['blockquote', { class: node.attrs.callout ? 'wiki-callout' : null }, 0],
    })
    .update('list_item', { ...nodes.get('list_item'), attrs: { checked: { default: null } } })
    .update('image', { ...nodes.get('image'), toDOM: node => ['span', node.attrs.alt || 'Image'] })
    .append({
      table: { group: 'block', content: 'table_row+', isolating: true,
        parseDOM: [{ tag: 'table' }], toDOM: () => ['table', ['tbody', 0]] },
      table_row: { content: 'table_header+ | table_cell+', isolating: true,
        parseDOM: [{ tag: 'tr' }], toDOM: () => ['tr', 0] },
      table_header: cellSpec('th'),
      table_cell: cellSpec('td'),
      formula: { group: 'inline', inline: true, attrs: { source: {} }, toDOM: node => ['span', node.attrs.source] },
      inline_draft: {
        attrs: { kind: {}, params: { default: '' }, original: { default: null } },
        group: 'inline', inline: true, content: 'text*', marks: '', code: true,
        toDOM: node => ['span', { class: 'wiki-inline-draft', 'data-kind': node.attrs.kind, spellcheck: 'false' }, 0],
      },
      source_block: { group: 'block', content: 'text*', marks: '', code: true, defining: true, toDOM: () => ['pre', 0] },
      math_block: {
        group: 'block', content: 'text*', marks: '', code: true, defining: true,
        attrs: { open: { default: '$$\n' }, close: { default: '\n$$' } },
        toDOM: () => ['pre', 0],
      },
    }),
  marks: marks.update('code', {
    ...marks.get('code'),
    inclusive: false,
    attrs: { params: { default: '' } },
    toDOM: mark => ['code', { 'data-language': mark.attrs.params }, 0],
  }).update('link', {
    ...marks.get('link'),
    toDOM({ attrs: { href, title } }) {
      return ['a', { ...linkAttributes(href), title, rel: 'noopener noreferrer' }, 0];
    },
  }).append({ strike: { parseDOM: [{ tag: 'del' }, { tag: 's' }], toDOM: () => ['del', 0] } }),
});

const md = new MarkdownIt('commonmark', { html: false }).enable(['table', 'strikethrough']);
// Only consume metadata immediately following a Markdown code span.
md.inline.ruler.before('text', 'inline_code_language', (state, silent) => {
  if (silent || state.src[state.pos] !== '<' || state.pending) return false;
  const code = state.tokens.at(-1);
  if (code?.type !== 'code_inline' || code.info) return false;
  const match = /^<!--pw-lang:([a-z]+)-->/.exec(state.src.slice(state.pos));
  if (!match) return false;
  code.info = match[1];
  state.pos += match[0].length;
  return true;
});
export const inlineSyntax = /(\[\[[^\]\n]+\]\]|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|(?<!\\)\$(?!\s)(?:\\.|[^$\n\\])+(?<!\s)\$)/;
md.inline.ruler.before('escape', 'formula', (state, silent) => {
  if (!'[$\\'.includes(state.src[state.pos])) return false;
  const match = inlineSyntax.exec(state.src.slice(state.pos));
  if (!match || match.index) return false;
  if (!silent) state.push('formula', '', 0).content = match[0];
  state.pos += match[0].length;
  return true;
});

// Keep display math together even when LaTeX resembles a Markdown list or rule.
md.block.ruler.before('fence', 'display_math', (state, start, end, silent) => {
  const line = state.getLines(start, start + 1, 0, false).trim();
  const close = line.startsWith('$$') ? '$$' : line.startsWith('\\[') ? '\\]' : null;
  if (!close) return false;
  let last = start;
  while (last < end && !state.getLines(last, last + 1, 0, false).trim().slice(last === start ? 2 : 0).endsWith(close)) last++;
  if (last === end) return false;
  if (!silent) {
    const token = state.push('math_block', '', 0);
    token.map = [start, last + 1];
    const raw = state.getLines(start, last + 1, state.blkIndent, false).trim();
    const body = raw.slice(2, -2);
    const multiline = start !== last;
    token.meta = {
      open: raw.slice(0, 2) + (multiline ? '\n' : ''),
      close: (multiline ? '\n' : '') + close,
    };
    // MarkdownParser removes one trailing newline from standalone tokens.
    token.content = body.replace(/^\n|\n$/g, '') + '\n';
    state.line = last + 1;
  }
  return true;
});

function cellAttrs(token) {
  return { align: token.attrGet('style')?.split(':')[1] || null };
}

const parser = new MarkdownParser(schema, { parse: tokens => tokens }, {
  ...defaultMarkdownParser.tokens,
  code_inline: { mark: 'code', getAttrs: token => ({ params: token.info || '' }) },
  table: { block: 'table' },
  thead: { ignore: true },
  tbody: { ignore: true },
  tr: { block: 'table_row' },
  th: { block: 'table_header', getAttrs: cellAttrs },
  td: { block: 'table_cell', getAttrs: cellAttrs },
  blockquote: { block: 'blockquote', getAttrs(token, tokens, i) {
    const parts = tokens[i + 1]?.type === 'paragraph_open' && tokens[i + 2]?.children;
    if (parts?.[0]?.type !== 'text' || parts[0].content !== '[!NOTE]') return {};
    if (parts.length > 1 && parts[1].type !== 'softbreak') return {};
    parts.splice(0, 2);
    return { callout: true };
  } },
  softbreak: { node: 'hard_break' },
  s: { mark: 'strike' },
  formula: { node: 'formula', getAttrs: token => ({ source: token.content }) },
  math_block: { block: 'math_block', noCloseToken: true, getAttrs: token => token.meta },
  list_item: { block: 'list_item', getAttrs(token, tokens, i) {
    const first = tokens[i + 1]?.type === 'paragraph_open' && tokens[i + 2]?.children?.[0];
    const task = first && first.type === 'text' && /^\[([ xX])\](?: |$)/.exec(first.content);
    if (!task) return {};
    first.content = first.content.slice(task[0].length);
    return { checked: task[1] !== ' ' };
  } },
});

const serializer = new MarkdownSerializer({
  ...defaultMarkdownSerializer.nodes,
  table(state, node) {
    const separators = { left: ':---', center: ':---:', right: '---:' };
    const line = values => {
      state.ensureNewLine();
      state.write('| ' + values.join(' | ') + ' |');
    };
    node.forEach((row, _, index) => {
      const values = [], alignment = [];
      row.forEach(cell => {
        const paragraph = schema.nodes.paragraph.create(null, cell.content);
        const value = serializer.serialize(schema.nodes.doc.create(null, paragraph));
        values.push(value.replace(/\|/g, '\\|').replace(/\n/g, ' '));
        alignment.push(separators[cell.attrs.align] || '---');
      });
      line(values);
      if (!index) line(alignment);
    });
    state.closeBlock(node);
  },
  blockquote(state, node) {
    state.wrapBlock('> ', null, node, () => {
      if (node.attrs.callout) {
        state.write('[!NOTE]');
        state.ensureNewLine();
      }
      state.renderContent(node);
    });
  },
  formula(state, node) { state.write(node.attrs.source); },
  inline_draft(state, node) {
    const content = inlineContent(node);
    if (content) state.renderInline(schema.nodes.paragraph.create(null, content));
  },
  source_block(state, node) { state.write(node.textContent); state.closeBlock(node); },
  math_block(state, node) {
    state.write(node.attrs.open + node.textContent + node.attrs.close);
    state.closeBlock(node);
  },
  hard_break(state) { state.write('\n'); },
  bullet_list(state, node) { state.renderList(node, '  ', () => '- '); },
  list_item(state, node) {
    if (node.attrs.checked != null) state.write(node.attrs.checked ? '[x] ' : '[ ] ');
    state.renderContent(node);
  },
}, {
  ...defaultMarkdownSerializer.marks,
  code: {
    ...defaultMarkdownSerializer.marks.code,
    close(state, mark, parent, index) {
      const close = defaultMarkdownSerializer.marks.code.close(state, mark, parent, index);
      return mark.attrs.params ? close + '<!--pw-lang:' + mark.attrs.params + '-->' : close;
    },
  },
  strike: { open: '~~', close: '~~', mixable: true },
});

function contentEnd(doc) {
  const last = doc.lastChild;
  const declaration = last?.type === schema.nodes.paragraph &&
    schema.marks.strong.isInSet(last.firstChild?.marks ?? []) && /^AI declaration:/i.test(last.textContent);
  return doc.content.size - (declaration ? last.nodeSize : 0);
}

function inlineContent(node) {
  const value = node.textContent;
  if (!value.trim()) return null;
  if (node.attrs.kind === 'inline_code') {
    const code = schema.marks.code.create({ params: node.attrs.params });
    return schema.text(value, code.addToSet(node.marks));
  }
  const source = node.attrs.original?.attrs.source.startsWith('\\(')
    ? '\\(' + value + '\\)' : '$' + value.trim() + '$';
  return schema.nodes.formula.create({ source }, null, node.marks);
}

export function startInlineDraft(tr, queryLength, kind) {
  const start = tr.selection.from - queryLength;
  tr.replaceWith(start, tr.selection.from, schema.nodes.inline_draft.create({ kind }));
  return tr.setSelection(TextSelection.create(tr.doc, start + 1));
}

export function exitInlineAtEnd(state, dispatch) {
  const cursor = state.selection.$cursor;
  if (cursor?.parent.type !== schema.nodes.inline_draft || cursor.parentOffset !== cursor.parent.content.size) return false;
  if (dispatch) dispatch(finishInlineDraft(state.tr).scrollIntoView());
  return true;
}

export function enterInlineAtStart(state, dispatch) {
  const cursor = state.selection.$cursor;
  if (!cursor || cursor.textOffset || !cursor.nodeAfter) return false;
  return reopenInline(state, dispatch, cursor.pos + cursor.nodeAfter.nodeSize, 0);
}

export function exitInlineAtStart(state, dispatch) {
  const cursor = state.selection.$cursor;
  if (cursor?.parent.type !== schema.nodes.inline_draft || cursor.parentOffset) return false;
  if (dispatch) {
    const tr = finishInlineDraft(state.tr);
    dispatch(tr.setSelection(TextSelection.create(tr.doc, cursor.before())).scrollIntoView());
  }
  return true;
}

export function reopenInline(state, dispatch, pos = state.selection.$cursor?.pos, offset) {
  if (pos == null) return false;
  const $end = state.doc.resolve(pos);
  const node = $end.nodeBefore;
  if (!node || $end.textOffset) return false;
  const code = node.isText && schema.marks.code.isInSet(node.marks);
  let value;
  if (code) value = node.text;
  else if (node.type === schema.nodes.formula) {
    const { source } = node.attrs;
    if (source.startsWith('\\(')) value = source.slice(2, -2);
    else if (source.startsWith('$') && !source.startsWith('$$')) value = source.slice(1, -1);
  }
  if (!value) return false;
  if (dispatch) {
    const start = pos - node.nodeSize;
    const draft = schema.nodes.inline_draft.create({
      kind: code ? 'inline_code' : 'inline_math',
      params: code ? code.attrs.params : '',
      original: node.toJSON(),
    }, schema.text(value), code ? code.removeFromSet(node.marks) : node.marks);
    const tr = state.tr.replaceWith(start, pos, draft);
    dispatch(tr.setSelection(TextSelection.create(tr.doc, start + 1 + (offset ?? value.length))).scrollIntoView());
  }
  return true;
}

export function finishInlineDraft(tr, start = tr.selection.$from.before(), cancel = false) {
  const node = tr.doc.nodeAt(start);
  const content = cancel ? (node.attrs.original && schema.nodeFromJSON(node.attrs.original)) : inlineContent(node);
  const end = start + node.nodeSize;
  const inside = tr.selection.from > start && tr.selection.to < end;
  if (!content) return tr.delete(start, end);
  tr.replaceWith(start, end, content);
  if (inside) {
    tr.setSelection(TextSelection.create(tr.doc, start + content.nodeSize));
    tr.removeStoredMark(schema.marks.code);
  }
  return tr;
}

export function exitMathBlock(tr) {
  const after = tr.selection.$from.after();
  if (after === contentEnd(tr.doc)) return selectAppendParagraph(tr);
  return tr.setSelection(Selection.near(tr.doc.resolve(after), 1));
}

export function selectAppendParagraph(tr) {
  const end = contentEnd(tr.doc);
  const previous = tr.doc.resolve(end).nodeBefore;
  if (previous?.type !== schema.nodes.paragraph || previous.content.size) {
    tr.insert(end, schema.nodes.paragraph.create());
  }
  return tr.setSelection(TextSelection.create(tr.doc, contentEnd(tr.doc) - 1));
}

export function readPage(source) {
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const lines = source.split('\n');
  const offsets = [0];
  for (const line of lines) offsets.push(offsets.at(-1) + line.length + 1);
  const tokens = md.parse(source, {});
  const original = new WeakMap();
  const blocks = [];
  let previousEnd = 0;
  function add(node, start, end) {
    const gap = source.slice(previousEnd, start);
    // Reference definitions don't produce Markdown-it tokens. Retain them as editable source.
    if (gap.trim()) {
      const raw = gap.trim();
      const at = previousEnd + gap.indexOf(raw);
      add(schema.nodes.source_block.create(null, schema.text(raw.replace(/\r\n/g, '\n'))), at, at + raw.length);
    }
    original.set(node, { raw: source.slice(start, end), gap: source.slice(previousEnd, start) });
    blocks.push(node);
    previousEnd = end;
  }
  for (let i = 0; i < tokens.length;) {
    const token = tokens[i++];
    const [start, end] = token.map;
    const group = [token];
    while (i < tokens.length && (tokens[i].level || tokens[i].nesting === -1)) group.push(tokens[i++]);
    const raw = source.slice(offsets[start], offsets[end]).replace(/[\r\n]+$/, '');
    const node = parser.parse(group).firstChild;
    add(node, offsets[start], offsets[start] + raw.length);
  }
  const prefix = original.get(blocks[0])?.gap || '';
  const suffix = source.slice(previousEnd);
  // A declaration already provides a final text block. Add space above it on demand.
  const placeholder = schema.nodes.paragraph.create();
  let doc = schema.nodes.doc.create(null, blocks);
  if (contentEnd(doc) === doc.content.size) doc = schema.nodes.doc.create(null, [...blocks, placeholder]);
  function blockMarkdown(block) {
    return original.get(block)?.raw ?? serializer.serialize(schema.nodes.doc.create(null, block)).replace(/\n/g, eol);
  }
  function appendBlock(markdown) {
    const declaration = contentEnd(doc) < doc.content.size ? original.get(doc.lastChild).raw : '';
    const body = source.slice(0, source.length - suffix.length - declaration.length);
    const separator = !body || body.endsWith(eol + eol) ? '' : body.endsWith(eol) ? eol : eol + eol;
    return body + separator + markdown.replace(/\r?\n/g, eol) + (declaration ? eol + eol + declaration : '') + suffix;
  }
  function write(current) {
    if (current.eq(doc)) return source;
    let text = prefix;
    let previous;
    const end = contentEnd(current);
    current.forEach((block, offset, index) => {
      if (block === placeholder || (offset + block.nodeSize === end && block.type === schema.nodes.paragraph && !block.content.size)) return;
      const saved = original.get(block);
      const value = blockMarkdown(block);
      if (index) text += (previous && saved?.gap) || eol + eol;
      text += value;
      previous = saved;
    });
    return text + suffix;
  }
  return { doc, write, blockMarkdown, appendBlock };
}
