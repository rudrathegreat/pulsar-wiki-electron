'use strict';

const { Lexer } = require('marked');

function sourceHref(name) {
  const file = encodeURIComponent(name).replaceAll('(', '%28').replaceAll(')', '%29');
  return '/#file/' + file;
}

function sourceLink(name) {
  const label = name.replace(/[\\[\]*_~\x60|<>$]/g, '\\$&');
  return '[' + label + '](' + sourceHref(name) + ')';
}

// Work with the actual file inventory. Never infer a destination from a title.
function sourceLinker(names) {
  const files = new Map();
  for (const name of names) {
    if (!name.includes('.') || /[\r\n]/.test(name)) continue;
    files.set(name, name);
    files.set(encodeURIComponent(name), name);
  }
  if (!files.size) return text => text;
  const alternatives = [...files.keys()].sort((a, b) => b.length - a.length)
    .map(value => value.replace(/[.*+?^$()|[\]\\]/g, '\\$&')).join('|');
  const pattern = new RegExp('(?<![\\p{L}\\p{N}_./+-])(?:(?:\\.\\./|\\./|/)?raw/)?(' +
    alternatives + ')(?![\\p{L}\\p{N}_/+-]|\\.\\w)', 'gu');

  function linkText(part) {
    // A space in an unencoded destination makes the Markdown parser treat
    // the entire citation as prose. Repair it before matching bare names.
    return part.replace(/\[([^\]\n]+)\]\(((?:\.\.?\/|\/)?raw\/[^()\n]+)\)|\[([^\]\n]+)\]/g,
      (raw, label, path, standalone) => {
        const name = files.get(standalone || path.replace(/^(?:\.\.?\/|\/)?raw\//, ''));
        if (!name) return raw;
        return standalone ? sourceLink(name) : '[' + label + '](' + sourceHref(name) + ')';
      }).split(/(\[[^\]\n]+\]\([^)]+\))/g).map((text, index) =>
        index % 2 ? text : text.replace(pattern, (_, file) => sourceLink(files.get(file)))).join('');
  }

  function render(token) {
    if (token.type === 'link') {
      const target = /^(?:(?:\.\.?\/|\/)?raw\/)?([^/?#]+)(?:[?#]page=(\d+))?$/.exec(token.href);
      if (!target) return token.raw; // Keep exact passage, file and external links.
      let name;
      try { name = files.get(decodeURIComponent(target[1])); } catch { return token.raw; }
      if (!name) return token.raw;
      return '[' + token.text + '](' + sourceHref(name) + (target[2] ? '?page=' + target[2] : '') + ')';
    }
    if (token.type === 'codespan') {
      const name = files.get(token.text.replace(/^(?:\.\.\/)?raw\//, ''));
      return name ? sourceLink(name) : token.raw;
    }
    if (['strong', 'em', 'del'].includes(token.type)) {
      return token.raw.replace(token.text, () => token.tokens.map(render).join(''));
    }
    if (token.type !== 'text') return token.raw;
    return token.raw.split(/(\[\[.*?\]\]|\$[^$]+\$)/g).map((part, i) =>
      i % 2 ? part : linkText(part)).join('');
  }

  return markdown => {
    let fence = '';
    return markdown.replace(/[^\r\n]+/g, line => {
      const marker = /^ {0,3}(\x60{3,}|~{3,}|\$\$)/.exec(line)?.[1];
      if (fence) {
        if (marker?.startsWith(fence) && line.trim() === marker) fence = '';
        return line;
      }
      if (marker) {
        if (marker !== '$$' || line.trim() === marker) fence = marker;
        return line;
      }
      if (/^(?:\s*>| {4}|\t)/.test(line) || !line.includes('.')) return line;
      return Lexer.lexInline(line).map(render).join('');
    });
  };
}

// Check newly supplied Sources fields before the AI transaction writes anything.
// Leave existing bibliographies and explicit uncertainty statements alone.
function validSourceList(markdown, original, names) {
  const previous = new Set(original.split(/\r?\n/));
  for (const line of markdown.split(/\r?\n/)) {
    const field = /^\s*\*\*Sources?\*\*:\s*(.+)$/i.exec(line)?.[1]?.trim();
    if (!field || previous.has(line) || /^(?:none\b|unavailable\b|needs? verification\b|no sources?\b)/i.test(field)) continue;
    let linked = /\[\[[^\]\n]+\]\]/.test(field);
    const tokens = Lexer.lexInline(field);
    for (const token of tokens) {
      if (['strong', 'em', 'del'].includes(token.type)) {
        tokens.push(...token.tokens);
        continue;
      }
      if (token.type === 'link') {
        const file = /^\/#file\/([^?#]+)/.exec(token.href);
        if (file) {
          try { if (!names.has(decodeURIComponent(file[1]))) return false; }
          catch { return false; }
        }
        if (file || /^(?:https?:\/\/|\/(?:wiki\/|#reading\/|#notebook\/))/.test(token.href)) linked = true;
      } else if (/\.(?:pdf|txt|ipynb|csv|tex|bib|docx?)\b/i.test(token.raw)) return false;
    }
    if (!linked) return false;
  }
  return true;
}

module.exports = { sourceHref, sourceLink, sourceLinker, validSourceList };
