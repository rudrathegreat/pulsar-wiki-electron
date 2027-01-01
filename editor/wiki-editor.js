import { EditorState, TextSelection, Plugin } from 'prosemirror-state';
import { EditorView, Decoration, DecorationSet } from 'prosemirror-view';
import { baseKeymap, chainCommands, toggleMark, exitCode } from 'prosemirror-commands';
import { history, undo, redo } from 'prosemirror-history';
import { splitListItem, liftListItem, sinkListItem } from 'prosemirror-schema-list';
import { keymap } from 'prosemirror-keymap';
import { inputRules, InputRule, textblockTypeInputRule, wrappingInputRule, undoInputRule } from 'prosemirror-inputrules';
import { readPage, schema, inlineSyntax, sourceFileHref, selectAppendParagraph, exitMathBlock,
  startInlineDraft, finishInlineDraft, exitInlineAtEnd, enterInlineAtStart, exitInlineAtStart,
  reopenInline } from './markdown.mjs';
import 'prosemirror-view/style/prosemirror.css';
import { createTable, isCell, moveCell, tablePicker, tableView } from './tables.mjs';
import { codeBlockView, codeHighlighting } from './code-block.mjs';
import { inlineLanguage } from './inline-language.mjs';
import './code-block.css';
import { textBlocks } from './turn-into.mjs';
import { blockControls } from './block-controls.mjs';

const n = schema.nodes;
const commands = [
  ...textBlocks,
  ['✦', 'AI', 'ai', 'disabled'],
  ['—', 'Divider', 'hr rule', 'horizontal_rule'],
  ['<>', 'Code block', 'code fence', 'code_block'],
  ['`', 'Inline code', 'icode inlinecode', 'inline_code'],
  ['∑', 'Math block', 'math latex equation', 'math_block'],
  ['𝑥', 'Inline math', 'imath inlinemath latex equation', 'inline_math'],
  ['▦', 'Table', 'table grid', 'table'],
  ['[[', 'Wiki link', 'wiki page reference', 'wiki'],
];

function slash(state) {
  const { $from, empty } = state.selection;
  if (!empty || !$from.parent.isTextblock || $from.parent.type.spec.code) return null;
  const before = $from.parent.textBetween(0, $from.parentOffset, '\n', '\uFFFC');
  return /\[\[([^\[\]\n|]*)$/.exec(before) || /(?<!\S)\/([\w -]*)$/.exec(before);
}

const isInline = type => type === 'inline_code' || type === 'inline_math';

function applyCommand(view, [, , , type, param]) {
  const { state } = view;
  const { $from } = state.selection;
  const start = $from.before();
  const tail = $from.parent.content.cut($from.parentOffset);
  const paragraph = n.paragraph.create(null, tail);
  let block, pos = start + 1;
  if (type === 'page') {
    const from = $from.pos - (slash(state)?.[0].length ?? 0);
    const tr = state.tr.replaceWith(from, $from.pos, n.formula.create({ source: '[[' + param + ']]' }));
    view.dispatch(tr.scrollIntoView());
    view.focus();
    return;
  }
  if (type === 'heading') block = n.heading.create({ level: param }, tail);
  else if (type === 'paragraph') block = paragraph;
  else if (type === 'blockquote') {
    block = n.blockquote.create({ callout: !!param }, paragraph);
    pos++;
  } else if (type === 'horizontal_rule') {
    block = [n.horizontal_rule.create(), paragraph];
    pos++;
  } else if (type === 'table') {
    block = [createTable(param), paragraph];
    pos += 2;
  } else if (type === 'math_block' || type === 'code_block') {
    block = [n[type].create(), paragraph];
  } else {
    const checked = type === 'task' ? false : null;
    block = n[type === 'task' ? 'bullet_list' : type].create({ tight: true }, n.list_item.create({ checked }, paragraph));
    pos += 2;
  }
  const tr = state.tr.replaceWith(start, $from.after(), block);
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, pos)).scrollIntoView());
  view.focus();
}

function listItem(node, view, getPos) {
  const dom = document.createElement('li');
  if (node.attrs.checked == null) return { dom, contentDOM: dom };
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = node.attrs.checked;
  box.contentEditable = 'false';
  box.setAttribute('aria-label', 'Completed');
  box.onchange = () => view.dispatch(view.state.tr.setNodeMarkup(getPos(), null, { checked: box.checked }));
  dom.className = 'wiki-task';
  const contentDOM = document.createElement('div');
  dom.append(box, contentDOM);
  return { dom, contentDOM, stopEvent: event => event.target === box };
}

function sourceBlock(node, view, getPos) {
  const dom = document.createElement('div');
  const contentDOM = document.createElement('pre');
  const preview = document.createElement('div');
  preview.contentEditable = 'false';
  dom.className = 'wiki-special';
  const math = node.type === n.math_block;
  if (math) dom.classList.add('wiki-math');
  dom.append(preview, contentDOM);
  function update(next) {
    if (next.type !== node.type) return false;
    if (math) preview.textContent = next.textContent.trim() ? '$$' + next.textContent + '$$' : '';
    else preview.innerHTML = renderMd(next.textContent);
    typesetMath(preview);
    return true;
  }
  update(node);
  preview.onmousedown = event => {
    if (event.target.closest('a')) return;
    event.preventDefault();
    const tr = view.state.tr;
    view.dispatch(tr.setSelection(TextSelection.create(tr.doc, getPos() + 1)));
    view.focus();
  };
  return { dom, contentDOM, update, ignoreMutation: change => preview.contains(change.target) };
}

const rules = inputRules({ rules: [
  textblockTypeInputRule(/^(#{1,6})\s$/, n.heading, m => ({ level: m[1].length })),
  textblockTypeInputRule(/^(?:~~~|```)([\w+#-]*)\s$/, n.code_block, m => ({ params: m[1] })),
  wrappingInputRule(/^>\s$/, n.blockquote),
  wrappingInputRule(/^[-*+]\s$/, n.bullet_list, { tight: true }),
  wrappingInputRule(/^1\.\s$/, n.ordered_list, { tight: true }),
  new InputRule(new RegExp(inlineSyntax.source + '$'), (state, match, from, to) =>
    state.tr.replaceWith(from, to, n.formula.create({ source: match[0] }))),
] });

function caretBoundary() {
  const gap = document.createElement('span');
  gap.className = 'wiki-caret-boundary';
  gap.setAttribute('aria-hidden', 'true');
  return gap;
}

function decorations(state) {
  const { $from } = state.selection;
  if (!$from.depth) return null;
  const match = slash(state);
  if (match?.[0].startsWith('/')) {
    return DecorationSet.create(state.doc, [
      Decoration.inline($from.pos - match[0].length, $from.pos, {
        class: 'wiki-slash-query',
        ...(!match[1] && { 'data-placeholder': 'Type to Search' }),
      }),
    ]);
  }
  const active = $from.parent;
  const attrs = isCell(active) || active.type === n.source_block || active.type === n.math_block ? { class: 'editing' }
    : active.isTextblock && !active.content.size && !active.type.spec.code
      ? { 'data-hint': active.type === n.heading ? 'Heading ' + active.attrs.level : "Type '/' for commands" } : null;
  const spans = attrs ? [Decoration.node($from.before(), $from.after(), attrs)] : [];
  if (state.selection.$cursor && !$from.textOffset) {
    // Give Chromium a caret position beyond the padding, outside the code mark.
    const boxed = node => node && (schema.marks.code.isInSet(node.marks) ||
      (node.type === n.formula && !node.attrs.source.startsWith('[[')));
    const side = active.type === n.inline_draft && !$from.parentOffset ? -1
      : boxed($from.nodeBefore) ? -1 : boxed($from.nodeAfter) ? 1 : 0;
    if (side) spans.push(Decoration.widget($from.pos, caretBoundary, { side, marks: [] }));
  }
  return spans.length ? DecorationSet.create(state.doc, spans) : null;
}

window.WikiEditor = function mount(root, source, { change, save, pages, page, move }) {
  const { doc, write, blockMarkdown } = readPage(source);
  const transfer = move && {
    destinations: () => pages().map(p => p.name).filter(name =>
      name.toLowerCase() !== page.toLowerCase() && name.toLowerCase() !== 'log').sort((a, b) => a.localeCompare(b)),
    async send(name, block, tr) {
      const markdown = blockMarkdown(block);
      if (!markdown.trim()) throw new Error('This block is empty.');
      await move(name, write(tr.doc), content => readPage(content).appendBlock(markdown));
    },
  };
  const menu = document.createElement('div');
  menu.className = 'wiki-slash';
  menu.hidden = true;
  const list = document.createElement('div');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Insert content');
  const close = document.createElement('button');
  close.type = 'button';
  close.innerHTML = '<b aria-hidden="true">×</b>Close menu<kbd>Esc</kbd>';
  close.setAttribute('aria-keyshortcuts', 'Escape');
  close.onmousedown = e => e.preventDefault();
  close.onclick = () => dismiss();
  const picker = tablePicker(size => applyCommand(view, ['', '', '', 'table', size]));
  picker.dom.hidden = true;
  picker.dom.onmousedown = e => e.preventDefault();
  const linkSearch = document.createElement('input');
  linkSearch.type = 'search';
  linkSearch.autocomplete = 'off';
  linkSearch.placeholder = 'Search wiki pages…';
  linkSearch.setAttribute('aria-label', 'Search wiki pages to link');
  linkSearch.hidden = true;
  linkSearch.oninput = event => {
    // Keep manual [[page]] entry working while the search field has focus.
    const complete = /^([^\]\n]+)\]\]$/.exec(linkSearch.value);
    if (!event.isComposing && complete) return applyCommand(view, ['', '', '', 'page', complete[1]]);
    selected = 0;
    showMenu();
  };
  linkSearch.onblur = () => { if (!linkSearch.hidden) dismiss(); };
  linkSearch.onkeydown = event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      dismiss();
      view.focus();
      showMenu();
    } else if (!menuKey(event.key)) return;
    event.preventDefault();
  };
  menu.append(linkSearch, list, picker.dom, close);
  root.append(menu);
  let matches = [], selected = 0, dismissed = false, adding = false;
  function choose(command) {
    if (command[3] === 'wiki') return showMenu(true);
    if (isInline(command[3])) {
      const length = slash(view.state)?.[0].length ?? 0;
      view.dispatch(startInlineDraft(view.state.tr, length, command[3]).scrollIntoView());
      view.focus();
      return;
    }
    if (command[3] !== 'table') return applyCommand(view, command);
    list.hidden = true;
    picker.dom.hidden = false;
    picker.reset();
    showMenu();
  }
  function resetPicker() {
    linkSearch.hidden = true;
    list.hidden = false;
    picker.dom.hidden = true;
  }
  function dismiss() {
    resetPicker();
    adding = false;
    dismissed = menu.hidden = true;
    save();
  }
  function showMenu(openLink = false) {
    const match = adding ? ['', ''] : slash(view.state);
    if (!match) dismissed = false;
    menu.hidden = !match || dismissed || (linkSearch.hidden && !view.hasFocus());
    if (menu.hidden) return;
    if (!picker.dom.hidden) return positionMenu(match);
    const opening = linkSearch.hidden && (openLink || match[0].startsWith('[['));
    if (opening) {
      linkSearch.value = openLink ? '' : match[1];
      linkSearch.hidden = false;
      selected = 0;
    }
    const linking = !linkSearch.hidden;
    const query = (linkSearch.hidden ? match[1] : linkSearch.value).toLowerCase();
    const { $from } = view.state.selection;
    const inlineOnly = !adding && (match.index > 0 || isCell($from.parent));
    matches = linking
      ? pages().filter(page => page.name.toLowerCase().includes(query.replace(/ /g, '-'))).slice(0, 30)
        .map(page => ['[[', page.name, '', 'page', page.name])
      : commands.filter(([, title, aliases, type]) => (!inlineOnly || isInline(type)) &&
        (title + ' ' + aliases).toLowerCase().includes(query));
    if (!matches.length && linkSearch.hidden) { menu.hidden = true; return; }
    close.hidden = linking;
    if (matches[selected]?.[3] === 'disabled') selected = matches.findIndex(c => c[3] !== 'disabled');
    list.replaceChildren();
    if (!matches.length) list.textContent = 'No matching pages.';
    matches.forEach((command, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = command[3] === 'disabled';
      button.setAttribute('role', 'option');
      button.setAttribute('aria-selected', selected === i);
      const icon = document.createElement('b');
      icon.textContent = command[0];
      button.append(icon, command[1]);
      const aliases = command[2];
      if (aliases) {
        const shortcut = document.createElement('kbd');
        shortcut.textContent = '/' + aliases.split(' ')[0];
        button.append(shortcut);
      }
      button.onmousedown = e => e.preventDefault();
      button.onclick = () => choose(command);
      list.append(button);
    });
    positionMenu(match);
    list.children[selected]?.scrollIntoView({ block: 'nearest' });
    if (opening) linkSearch.focus({ preventScroll: true });
  }
  function positionMenu(match) {
    const rect = view.coordsAtPos(view.state.selection.from);
    const left = match[0] && !match.index ? view.dom.getBoundingClientRect().left : rect.left;
    menu.style.left = Math.max(6, Math.min(left, innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.max(6, rect.bottom + menu.offsetHeight + 12 > innerHeight
      ? rect.top - menu.offsetHeight - 6 : rect.bottom + 6) + 'px';
  }
  const panel = root.closest('#panel-wiki');
  const view = new EditorView(root, {
    attributes: { class: 'md-body wiki-inline', 'aria-label': 'Wiki page', role: 'textbox', 'aria-multiline': 'true' },
    state: EditorState.create({ doc, plugins: [
      history(), rules, codeHighlighting, inlineLanguage, blockControls(root, panel, openPicker, transfer),
      keymap({
        'Mod-s': () => { save(); return true; },
        'Mod-z': undo, 'Mod-y': redo, 'Mod-Shift-z': redo,
        'Mod-b': toggleMark(schema.marks.strong), 'Mod-i': toggleMark(schema.marks.em),
        'Mod-Shift-s': toggleMark(schema.marks.strike),
        'Mod-Enter': exitCode, Backspace: undoInputRule,
        ArrowRight: chainCommands(exitInlineAtEnd, enterInlineAtStart),
        ArrowLeft: chainCommands(exitInlineAtStart, (state, dispatch) => reopenInline(state, dispatch)),
        Enter: chainCommands(moveCell(1), (state, dispatch) => {
          const { $from } = state.selection;
          if ($from.depth < 2 || $from.node(-1).type !== n.list_item) return false;
          return splitListItem(n.list_item, $from.node(-1).attrs.checked != null ? { checked: false } : {})(state, dispatch);
        }, liftListItem(n.list_item)),
        Tab: chainCommands(moveCell(1), sinkListItem(n.list_item)),
        'Shift-Tab': chainCommands(moveCell(-1), liftListItem(n.list_item)),
        'Shift-Enter': (state, dispatch) => {
          if (state.selection.$from.parent.type === n.math_block) {
            dispatch(exitMathBlock(state.tr).scrollIntoView());
            return true;
          }
          if (isCell(state.selection.$from.parent)) return moveCell(-1)(state, dispatch);
          if (state.selection.$from.parent.type.spec.code) return false;
          dispatch(state.tr.replaceSelectionWith(n.hard_break.create()).scrollIntoView());
          return true;
        },
      }), keymap(baseKeymap),
      new Plugin({
        props: { decorations },
        appendTransaction(transactions, previous, state) {
          // Finish the draft when the cursor leaves it by mouse or arrow key.
          const { $from } = previous.selection;
          if ($from.parent.type !== n.inline_draft) return;
          let start = $from.before();
          for (const tr of transactions) start = tr.mapping.map(start);
          const draft = state.doc.nodeAt(start);
          if (draft?.type !== n.inline_draft) return;
          const { from, to } = state.selection;
          if (from > start && to < start + draft.nodeSize) return;
          return finishInlineDraft(state.tr, start);
        },
      }),
    ] }),
    nodeViews: {
      code_block: codeBlockView,
      table: tableView,
      list_item: listItem, source_block: sourceBlock, math_block: sourceBlock,
      formula(node) {
        const dom = document.createElement('span');
        dom.textContent = node.attrs.source;
        if (node.attrs.source.startsWith('[[')) dom.innerHTML = renderMd(node.attrs.source).replace(/^<p>|<\/p>\s*$/g, '');
        else typesetMath(dom);
        return { dom };
      },
    },
    handleClickOn(view, pos, node, nodePos, event) {
      if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return false;
      if (node.type === n.formula) return reopenInline(view.state, view.dispatch, nodePos + node.nodeSize);
      const code = event.target.closest('code[data-language]');
      if (code) {
        const start = view.posAtDOM(code, 0);
        const end = view.posAtDOM(code, code.childNodes.length);
        return reopenInline(view.state, view.dispatch, end, Math.max(0, Math.min(pos, end) - start));
      }
      return false;
    },
    handleKeyDown(view, event) {
      const { $from } = view.state.selection;
      if (!event.isComposing && $from.parent.type === n.inline_draft &&
          (event.key === 'Enter' || event.key === 'Escape' ||
            (event.key === 'Backspace' && !$from.parent.content.size))) {
        const start = $from.before();
        const tr = finishInlineDraft(view.state.tr, start, event.key === 'Escape');
        view.dispatch(tr.scrollIntoView());
        return true;
      }
      if (menu.hidden || event.isComposing) return false;
      if (event.key === 'Escape') { dismiss(); return true; }
      if (!picker.dom.hidden) return picker.keydown(event.key);
      return menuKey(event.key);
    },
    handleDOMEvents: {
      blur() {
        if (!linkSearch.hidden) return;
        resetPicker(); adding = false; menu.hidden = true; save();
      },
      focus() { requestAnimationFrame(() => { if (!view.isDestroyed) showMenu(); }); },
    },
    dispatchTransaction(tr) {
      resetPicker();
      adding = false;
      // Moving the selection can also commit an inline draft via appendTransaction.
      const previousDoc = view.state.doc;
      view.updateState(view.state.apply(tr));
      selected = 0;
      showMenu();
      if (view.state.doc !== previousDoc && !tr.getMeta('movedTo')) change(write(view.state.doc), !menu.hidden);
    },
  });
  function menuKey(key) {
    if (key === 'Enter' || key === 'Tab') {
      if (key === 'Tab' && !matches.length) return false;
      if (matches[selected]) choose(matches[selected]);
      return true;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(key)) return false;
    if (selected < 0 || !matches.length) return true;
    do {
      selected = (selected + (key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
    } while (matches[selected][3] === 'disabled');
    showMenu();
    return true;
  }
  const row = document.createElement('div');
  row.className = 'wiki-add-row';
  const add = document.createElement('button');
  add.className = 'wiki-add';
  add.type = 'button';
  add.textContent = '+ Add block';
  add.setAttribute('aria-label', 'Add block at end of page');
  add.setAttribute('aria-haspopup', 'listbox');
  add.onclick = () => openPicker(selectAppendParagraph(view.state.tr));
  function openPicker(tr) {
    view.dispatch(tr.scrollIntoView());
    view.focus();
    adding = true;
    dismissed = false;
    showMenu();
  }
  row.append(add);
  root.append(row);
  const position = () => { if (!menu.hidden) showMenu(); };
  panel.addEventListener('scroll', position);
  window.addEventListener('resize', position);
  return {
    focusEnd() {
      view.dispatch(selectAppendParagraph(view.state.tr).scrollIntoView());
      view.focus();
    },
    destroy() {
      panel.removeEventListener('scroll', position);
      window.removeEventListener('resize', position);
      view.destroy();
      menu.remove();
      row.remove();
    },
  };
};
window.WikiEditor.sourceFileHref = sourceFileHref;
