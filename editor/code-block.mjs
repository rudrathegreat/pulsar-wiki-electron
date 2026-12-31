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

export function codeBlockView(node, view, getPos) {
  const dom = document.createElement('div');
  dom.className = 'wiki-code';
  const select = document.createElement('select');
  select.contentEditable = 'false';
  select.setAttribute('aria-label', 'Code language');
  for (const [id, name] of languages) select.add(new Option(name, id));
  const pre = document.createElement('pre');
  const contentDOM = document.createElement('code');
  contentDOM.spellcheck = false;
  pre.append(contentDOM);
  dom.append(select, pre);
  function update(next) {
    if (next.type !== node.type) return false;
    node = next;
    const id = language(node);
    if (select.value !== id) {
      if (select.length > languages.size) select.remove(languages.size);
      if (!languages.has(id)) select.add(new Option(id, id));
      select.value = id;
    }
    return true;
  }
  update(node);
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
    stopEvent: event => select.contains(event.target),
    ignoreMutation: mutation => select.contains(mutation.target),
  };
}

// Cache relative offsets by immutable node so edits elsewhere reuse tokenisation.
const cache = new WeakMap();
function ranges(node) {
  if (cache.has(node)) return cache.get(node);
  const id = language(node);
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
    if (node.type.name === 'code_block') {
      for (const [from, to, type] of ranges(node)) {
        spans.push(Decoration.inline(pos + 1 + from, pos + 1 + to, { class: 'syntax-' + type }));
      }
    }
    return !node.isTextblock;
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
