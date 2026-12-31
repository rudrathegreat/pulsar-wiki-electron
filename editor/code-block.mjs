import Prism from 'prismjs';
import 'prismjs/components/prism-python.js';
import 'prismjs/components/prism-bash.js';
import 'prismjs/components/prism-c.js';
import 'prismjs/components/prism-cpp.js';
import 'prismjs/components/prism-csharp.js';
import 'prismjs/components/prism-fortran.js';
import 'prismjs/components/prism-go.js';
import 'prismjs/components/prism-java.js';
import 'prismjs/components/prism-json.js';
import 'prismjs/components/prism-julia.js';
import 'prismjs/components/prism-latex.js';
import 'prismjs/components/prism-markdown.js';
import 'prismjs/components/prism-matlab.js';
import 'prismjs/components/prism-powershell.js';
import 'prismjs/components/prism-r.js';
import 'prismjs/components/prism-rust.js';
import 'prismjs/components/prism-sql.js';
import 'prismjs/components/prism-typescript.js';
import 'prismjs/components/prism-yaml.js';
import { Plugin, TextSelection } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';

// ProseMirror owns the editable DOM. Never let Prism rewrite it.
Prism.manual = true;

const languages = new Map([
  ['', 'Plain text'], ['python', 'Python'], ['bash', 'Bash / Shell'],
  ['c', 'C'], ['cpp', 'C++'], ['csharp', 'C#'], ['css', 'CSS'],
  ['fortran', 'Fortran'], ['go', 'Go'], ['html', 'HTML'], ['java', 'Java'],
  ['javascript', 'JavaScript'], ['json', 'JSON'], ['julia', 'Julia'],
  ['latex', 'LaTeX'], ['markdown', 'Markdown'], ['matlab', 'MATLAB'],
  ['powershell', 'PowerShell'], ['r', 'R'], ['rust', 'Rust'], ['sql', 'SQL'],
  ['typescript', 'TypeScript'], ['xml', 'XML'], ['yaml', 'YAML'],
]);
const aliases = new Map(Object.entries({
  py: 'python', python3: 'python', sh: 'bash', shell: 'bash', js: 'javascript',
  ts: 'typescript', 'c++': 'cpp', 'c#': 'csharp', cs: 'csharp', tex: 'latex',
  md: 'markdown', yml: 'yaml', jl: 'julia', f90: 'fortran', rs: 'rust',
  text: '', plaintext: '', txt: '',
}));

function language(node) {
  const tag = node.attrs.params.trim().split(/\s/, 1)[0].toLowerCase();
  return aliases.get(tag) ?? tag;
}

// Keep titles in the fence info string, outside the executable code.
const titleField = /\s+title=("(?:[^"\\]|\\.)*")(?=\s|$)/;

export function codeTitle(params) {
  const field = params.match(titleField);
  if (!field) return '';
  try { return JSON.parse(field[1]); }
  catch { return field[1].slice(1, -1); }
}

export function withCodeTitle(params, title) {
  const rest = params.replace(titleField, '').trim();
  if (!title) return rest;
  // Backticks in the info string would invalidate a Markdown fence.
  return (rest || 'text') + ' title=' + JSON.stringify(title).replaceAll('`', '\\u0060');
}

function languageOption(id, name) {
  const option = new Option(name, id);
  const icon = document.createElement('span');
  icon.className = 'wiki-seti';
  icon.dataset.language = id;
  icon.setAttribute('aria-hidden', 'true');
  option.prepend(icon);
  return option;
}

export function languageSelector() {
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Code language');
  // Let the browser mirror the selected option, including its icon.
  const button = document.createElement('button');
  button.type = 'button';
  button.append(document.createElement('selectedcontent'));
  select.append(button);
  // Scroll a real element so the picker uses the app's custom scrollbar.
  const options = document.createElement('div');
  options.className = 'wiki-code-languages';
  for (const [id, name] of languages) options.append(languageOption(id, name));
  select.append(options);
  function setLanguage(id) {
    if (select.value !== id) {
      if (select.length > languages.size) select.remove(languages.size);
      if (!languages.has(id)) options.append(languageOption(id, id));
      select.value = id;
    }
  }
  return { select, setLanguage };
}

export function codeBlockView(node, view, getPos) {
  const dom = document.createElement('div');
  dom.className = 'wiki-code';
  const header = document.createElement('div');
  header.className = 'wiki-code-header';
  header.contentEditable = 'false';
  const title = document.createElement('input');
  title.placeholder = 'Add title';
  title.setAttribute('aria-label', 'Code block title');
  title.spellcheck = false;
  const { select, setLanguage } = languageSelector();
  const pre = document.createElement('pre');
  const contentDOM = document.createElement('code');
  contentDOM.spellcheck = false;
  pre.append(contentDOM);
  header.append(title, select);
  dom.append(header, pre);
  function update(next) {
    if (next.type !== node.type) return false;
    node = next;
    const name = codeTitle(node.attrs.params);
    if (title.value !== name) title.value = name;
    setLanguage(language(node));
    return true;
  }
  update(node);
  title.oninput = () => {
    const params = withCodeTitle(node.attrs.params, title.value);
    view.dispatch(view.state.tr.setNodeAttribute(getPos(), 'params', params));
  };
  title.onkeydown = event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    const tr = view.state.tr;
    view.dispatch(tr.setSelection(TextSelection.create(tr.doc, getPos() + 1)));
    view.focus();
  };
  select.onchange = () => {
    const pos = getPos();
    const suffix = node.attrs.params.trim().replace(/^\S+/, '');
    const params = select.value ? select.value + suffix : suffix ? 'text' + suffix : '';
    const tr = view.state.tr.setNodeAttribute(pos, 'params', params);
    if (tr.selection.$from.parent !== tr.doc.nodeAt(pos)) {
      tr.setSelection(TextSelection.create(tr.doc, pos + node.nodeSize - 1));
    }
    view.dispatch(tr);
    view.focus();
  };
  return {
    dom, contentDOM, update,
    stopEvent: event => header.contains(event.target),
    ignoreMutation: mutation => header.contains(mutation.target),
  };
}

// Cache relative offsets by immutable node so edits elsewhere reuse tokenisation.
const cache = new WeakMap();
function ranges(node, id) {
  if (cache.has(node)) return cache.get(node);
  const result = [];
  let offset = 0;
  function walk(tokens, type) {
    for (const token of tokens) {
      if (typeof token !== 'string' && Array.isArray(token.content)) {
        walk(token.content, token.type);
        continue;
      }
      const end = offset + token.length;
      const style = typeof token === 'string' ? type : token.type;
      if (style && end > offset) result.push([offset, end, style]);
      offset = end;
    }
  }
  if (id && languages.has(id)) walk(Prism.tokenize(node.textContent, Prism.languages[id]));
  cache.set(node, result);
  return result;
}

function highlight(doc) {
  const spans = [];
  doc.descendants((node, pos) => {
    const mark = node.isText && node.type.schema.marks.code.isInSet(node.marks);
    const code = mark || (node.type.name === 'code_block' || node.attrs.kind === 'inline_code' ? node : null);
    if (code) {
      const start = mark ? pos : pos + 1;
      for (const [from, to, type] of ranges(node, language(code))) {
        spans.push(Decoration.inline(start + from, start + to, { class: 'syntax-' + type }));
      }
    }
    return !code;
  });
  return DecorationSet.create(doc, spans);
}

export const codeHighlighting = new Plugin({
  state: {
    init: (_, state) => highlight(state.doc),
    apply: (tr, previous) => tr.docChanged ? highlight(tr.doc) : previous,
  },
  props: { decorations(state) { return this.getState(state); } },
});
