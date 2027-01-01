import test from 'node:test';
import assert from 'node:assert/strict';
import { EditorState, TextSelection } from 'prosemirror-state';
import { splitBlock } from 'prosemirror-commands';
import { history, undo } from 'prosemirror-history';
import { addBelow, deleteBlock, duplicateBlock, moveBlock } from '../editor/block-controls.mjs';
import { conversionOptions } from '../editor/turn-into.mjs';
import { codeHighlighting, codeTitle, withCodeTitle } from '../editor/code-block.mjs';
import { createTable, extendTable } from '../editor/tables.mjs';
import { readPage, schema, selectAppendParagraph, exitMathBlock,
  startInlineDraft, finishInlineDraft, exitInlineAtEnd, enterInlineAtStart, exitInlineAtStart,
  reopenInline } from '../editor/markdown.mjs';

test('add below inserts a focused paragraph after the entire list', () => {
  const { doc, write } = readPage('- one\n- two\n\nNext');
  const state = EditorState.create({ doc });
  const added = state.apply(addBelow(state, 0));
  assert.equal(added.selection.$from.parent, added.doc.child(1));
  assert.equal(added.doc.child(1).type, schema.nodes.paragraph);
  assert.equal(write(added.tr.insertText('Here').doc), '- one\n- two\n\nHere\n\nNext');
});

test('duplicate and delete act on the target block and undo independently', () => {
  const { doc, write } = readPage('First\n\n> **Quoted** text\n\nLast');
  let state = EditorState.create({ doc, plugins: [history()] });
  state = state.apply(duplicateBlock(state, 1));
  const copied = state.doc;
  assert.equal(write(copied), 'First\n\n> **Quoted** text\n\n> **Quoted** text\n\nLast');
  assert.ok(copied.child(2).eq(doc.child(1)));
  assert.equal(state.selection.$head.index(0), 2);
  state = state.apply(deleteBlock(state, 3));
  assert.equal(write(state.doc), 'First\n\n> **Quoted** text\n\n> **Quoted** text');
  for (const expected of [copied, doc]) {
    assert.ok(undo(state, tr => { state = state.apply(tr); }));
    assert.ok(state.doc.eq(expected));
  }
});

test('deleting the only block leaves an editable paragraph', () => {
  const doc = schema.nodes.doc.create(null, readPage('# Title').doc.firstChild);
  const state = EditorState.create({ doc });
  const cleared = state.apply(deleteBlock(state, 0));
  assert.equal(cleared.doc.firstChild.type, schema.nodes.paragraph);
  assert.equal(cleared.tr.insertText('New').doc.textContent, 'New');
});

test('turn into preserves formatted text and links through Markdown and undo', () => {
  const source = 'Before\n\n**Pulse** [[pulsar]]\n\nAfter';
  const { doc, write } = readPage(source);
  const state = EditorState.create({ doc, plugins: [history()] });
  const options = conversionOptions(doc.child(1));
  assert.equal(options.find(o => o.selected).label, 'Text');
  for (const option of options.filter(o => !o.selected)) {
    const changed = state.apply(option.convert(state, 1));
    const saved = write(changed.doc);
    if (option.label === 'Heading 2') assert.equal(saved, source.replace('**Pulse', '## **Pulse'));
    const reopened = readPage(saved);
    const types = conversionOptions(reopened.doc.child(1));
    assert.equal(types.find(o => o.selected)?.label, option.label);
    const back = types.find(o => o.label === 'Text').convert(EditorState.create({ doc: reopened.doc }), 1);
    assert.equal(reopened.write(back.doc), source);
    assert.ok(undo(changed, tr => assert.ok(tr.doc.eq(doc))));
  }
});

test('turn into keeps every list item and skips nested structures', () => {
  const { doc, write } = readPage('- First\n- **Second**');
  const numbered = conversionOptions(doc.firstChild).find(o => o.label === 'Numbered list');
  assert.equal(write(numbered.convert(EditorState.create({ doc }), 0).doc), '1. First\n2. **Second**');
  assert.deepEqual(conversionOptions(readPage('- First\n  - Nested').doc.firstChild), []);
  assert.deepEqual(conversionOptions(readPage('---').doc.firstChild), []);
});

test('cross-page moves preserve original Markdown, line endings and final declarations', () => {
  const note = '**AI declaration**: Keep this last.';
  const raw = '* [[link]]\n* **second**';
  const source = readPage('# Source\n\n' + raw + '\n\n' + note);
  const state = EditorState.create({ doc: source.doc });
  const markdown = source.blockMarkdown(state.doc.child(1));
  assert.equal(markdown, raw);
  assert.equal(source.write(deleteBlock(state, 1).doc), '# Source\n\n' + note);
  assert.equal(readPage('# End\r\n\r\n' + note + '\r\n').appendBlock(markdown),
    '# End\r\n\r\n* [[link]]\r\n* **second**\r\n\r\n' + note + '\r\n');
  assert.equal(readPage('').appendBlock(markdown), raw);
  assert.equal(readPage('Notes\n').appendBlock(markdown), 'Notes\n\n' + raw + '\n');
});

test('moving a block preserves inline formatting, caret and undo history', () => {
  const source = 'With **bold** and `code`\n\n> Quote\n\nLast';
  const { doc, write } = readPage(source);
  let state = EditorState.create({ doc, selection: TextSelection.create(doc, 3), plugins: [history()] });
  assert.equal(moveBlock(state, 0, 0), null);
  assert.equal(moveBlock(state, 0, 1), null);
  state = state.apply(moveBlock(state, 0, 3));
  assert.equal(write(state.doc), '> Quote\n\nLast\n\nWith **bold** and `code`');
  assert.equal(state.selection.$head.parent, doc.firstChild);
  assert.equal(state.selection.$head.parentOffset, 2);
  assert.equal(write(moveBlock(state, 2, 0).doc), source);
  assert.ok(undo(state, tr => { state = state.apply(tr); }));
  assert.equal(write(state.doc), source);
});

test('code titles survive Markdown round trips and preserve fence options', () => {
  const name = 'Plot "pulse" `profile` \\ 1';
  for (const params of ['', 'py linenos']) {
    const { doc, write } = readPage('~~~' + params + '\nprint(42)\n~~~');
    const tr = EditorState.create({ doc }).tr;
    tr.setNodeAttribute(0, 'params', withCodeTitle(params, name));
    const block = readPage(write(tr.doc)).doc.firstChild;
    assert.equal(block.textContent, 'print(42)');
    assert.equal(codeTitle(block.attrs.params), name);
    const renamed = withCodeTitle(block.attrs.params, 'demo.py');
    assert.equal(codeTitle(renamed), 'demo.py');
    assert.equal(withCodeTitle(renamed, ''), params || 'text');
  }
});

test('code colours follow edits and language changes without altering Markdown', () => {
  const { doc, write } = readPage('~~~py\n\n~~~');
  let state = EditorState.create({ doc, plugins: [codeHighlighting] });
  const tokens = () => codeHighlighting.getState(state).find().map(span =>
    [span.type.attrs.class, state.doc.textBetween(span.from, span.to)]);
  state = state.apply(state.tr.insertText('def hello(): return "🌠"', 1));
  assert.deepEqual(tokens().filter(([type]) => type === 'syntax-keyword'),
    [['syntax-keyword', 'def'], ['syntax-keyword', 'return']]);
  state = state.apply(state.tr.insertText(' # note', state.doc.firstChild.nodeSize - 1));
  assert.deepEqual(tokens().at(-1), ['syntax-comment', '# note']);
  state = state.apply(state.tr.setNodeAttribute(0, 'params', 'js'));
  assert.ok(!tokens().some(([, text]) => text === 'def'));
  assert.equal(write(state.doc), '```js\ndef hello(): return "🌠" # note\n```');
  for (const tag of ['', 'unknown']) {
    state = state.apply(state.tr.setNodeAttribute(0, 'params', tag));
    assert.deepEqual(tokens(), []);
  }
});

test('inline language survives typing, completion and reopening, and plain text clears it', () => {
  const { tr, write } = edit('See /icode and `42`');
  tr.setSelection(TextSelection.create(tr.doc, 11));
  startInlineDraft(tr, 6, 'inline_code');
  tr.setNodeAttribute(tr.selection.$from.before(), 'params', 'python');
  tr.insertText('return 42');
  const saved = 'See `return 42`<!--pw-lang:python--> and `42`';
  assert.equal(write(tr.doc), saved);
  finishInlineDraft(tr);
  assert.equal(write(tr.doc), saved);
  const { doc, write: saveAgain } = readPage(saved);
  assert.ok(doc.eq(tr.doc));
  const state = EditorState.create({ doc, plugins: [codeHighlighting] });
  const spans = codeHighlighting.getState(state).find();
  assert.deepEqual(spans.map(s => [s.type.attrs.class, doc.textBetween(s.from, s.to)]),
    [['syntax-keyword', 'return'], ['syntax-number', '42']]);
  const plain = state.apply(state.tr.addMark(5, 14, schema.marks.code.create()));
  assert.equal(saveAgain(plain.doc), 'See `return 42` and `42`');
  assert.deepEqual(codeHighlighting.getState(plain).find(), []);
});

for (const [type, query, value, expected] of [
  ['inline_code', '/icode', 'a_b()', '`a_b()`'],
  ['inline_math', '/imath', 'a_i', '$a_i$'],
]) {
  test(type + ' allows plain text and a new paragraph after Right Arrow', () => {
    const { tr, write } = edit('');
    startInlineDraft(tr, 0, type).insertText(value);
    let state = EditorState.create({ doc: tr.doc, selection: tr.selection });
    const dispatch = change => { state = state.apply(change); };
    const middle = TextSelection.create(state.doc, state.selection.from - 1);
    assert.equal(exitInlineAtEnd(state.apply(state.tr.setSelection(middle))), false);
    assert.equal(exitInlineAtEnd(state, dispatch), true);
    assert.equal(write(state.doc), expected);
    assert.equal(state.selection.$from.parent.type, schema.nodes.paragraph);
    assert.equal(splitBlock(state, change => {
      assert.equal(write(change.insertText('Next paragraph').doc), expected + '\n\nNext paragraph');
    }), true);
    const reopened = edit(expected);
    reopened.tr.setSelection(TextSelection.create(reopened.doc, reopened.doc.firstChild.nodeSize - 1));
    assert.equal(reopened.write(reopened.tr.insertText(' continues').doc), expected + ' continues');
  });

  test(type + ' is typed directly in the paragraph and can be cancelled', () => {
    const { tr, write } = edit('See ' + query + ' here');
    tr.setSelection(TextSelection.create(tr.doc, 11));
    startInlineDraft(tr, query.length, type);
    assert.equal(tr.selection.$from.parent.type, schema.nodes.inline_draft);
    assert.equal(tr.selection.$from.parent.textContent, '');
    tr.insertText(value);
    assert.equal(write(tr.doc), 'See ' + expected + ' here');
    finishInlineDraft(tr, tr.selection.$from.before(), true).insertText('text');
    assert.equal(write(tr.doc), 'See text here');
  });
}

for (const [original, updated] of [
  ['`x`<!--pw-lang:python-->', '`x2`<!--pw-lang:python-->'],
  ['$x$', '$x2$'],
  ['\\(x\\)', '\\(x2\\)'],
]) {
  test('Left Arrow reopens ' + original + ' for editing or cancellation', () => {
    const { doc, write } = edit('See ' + original + ' here');
    let state = EditorState.create({ doc, selection: TextSelection.create(doc, 6) });
    const dispatch = tr => { state = state.apply(tr); };
    assert.equal(reopenInline(state, dispatch), true);
    assert.equal(state.selection.$cursor.parentOffset, 1);
    dispatch(state.tr.insertText('2'));
    dispatch(finishInlineDraft(state.tr, state.selection.$from.before(), true));
    assert.ok(state.doc.eq(doc));
    assert.equal(reopenInline(state, dispatch), true);
    assert.equal(exitInlineAtEnd(state, dispatch), true);
    assert.equal(reopenInline(state, dispatch), true);
    dispatch(state.tr.insertText('2'));
    assert.equal(exitInlineAtEnd(state, dispatch), true);
    dispatch(state.tr.insertText('!'));
    assert.equal(write(state.doc), 'See ' + updated + '! here');
    assert.equal(reopenInline(state, dispatch), false);
    state.doc.check();
  });
}

for (const entry of ['`abc`', '$abc$']) {
  test('the left edge of ' + entry + ' separates inline editing from plain text', () => {
    const { doc, write } = edit('See ' + entry);
    let state = EditorState.create({ doc, selection: TextSelection.create(doc, 5) });
    const dispatch = tr => { state = state.apply(tr); };
    assert.equal(enterInlineAtStart(state, dispatch), true);
    assert.equal(state.selection.$cursor.parentOffset, 0);
    dispatch(state.tr.insertText('x'));
    dispatch(state.tr.setSelection(TextSelection.create(state.doc, 6)));
    assert.equal(exitInlineAtStart(state, dispatch), true);
    dispatch(state.tr.insertText('plain '));
    assert.equal(write(state.doc), 'See plain ' + entry.replace('abc', 'xabc'));
  });
}

test('Left Arrow leaves normal navigation inside code and after wiki links alone', () => {
  for (const source of ['`abc`', '[[page]]', 'abc']) {
    const { doc } = edit(source);
    assert.equal(reopenInline(EditorState.create({ doc, selection: TextSelection.create(doc, 2) })), false);
  }
});

test('inline commands replace only the query and leave the cursor in ordinary text', () => {
  function insertInline(tr, length, type, value) {
    return finishInlineDraft(startInlineDraft(tr, length, type).insertText(value));
  }
  for (const [type, query, value, expected] of [
    ['inline_code', '/icode', 'a_b()', '`a_b()`'],
    ['inline_math', '/imath', 'x_i', '$x_i$'],
  ]) {
    const { tr, write } = edit('See ' + query + ' here');
    tr.setSelection(TextSelection.create(tr.doc, 5 + query.length));
    insertInline(tr, query.length, type, value).insertText('!');
    tr.doc.check();
    const result = write(tr.doc);
    assert.equal(result, 'See ' + expected + '! here');
    assert.ok(readPage(result).doc.eq(tr.doc));
    const empty = edit('');
    assert.equal(empty.write(insertInline(empty.tr, 0, type, value).doc), expected);
  }
});

test('adding blocks reuses empty paragraphs and keeps the declaration last', () => {
  for (const footer of ['', '\n\n**AI declaration**: Original. Details.']) {
    const { tr, write } = edit('# Title' + footer);
    selectAppendParagraph(tr);
    assert.equal(write(tr.doc), '# Title' + footer);
    tr.insertText('One');
    selectAppendParagraph(tr);
    assert.equal(write(tr.doc), '# Title\n\nOne' + footer);
    selectAppendParagraph(tr).insertText('Two');
    assert.equal(write(tr.doc), '# Title\n\nOne\n\nTwo' + footer);
  }
});

function edit(source) {
  const { doc, write } = readPage(source);
  doc.check();
  assert.equal(write(doc), source);
  return { doc, write, tr: EditorState.create({ doc }).tr };
}

test('editing a heading preserves mixed line endings, citations, code, tables and definitions', () => {
  const rest = '\r\n\r\n[[page|Label]] and [paper](/#file/P.pdf)\n\n' +
    '| A | B |\n| --- | --- |\n| 1 | 2 |\n\n' +
    '~~~py\nprint("  spaced")\n~~~\n\n[ref]: https://example.com\n\n[see][ref]\n';
  const { write, tr } = edit('# Title' + rest);
  assert.equal(write(tr.insertText('New ', 1).doc), '# New Title' + rest);
});

test('relative citations and wiki destinations render as app links without rewriting Markdown', () => {
  for (const [destination, expected] of [
    ['../raw/2612.24397.pdf', '/#file/2612.24397.pdf'],
    ['../raw/My%20paper%23A.pdf#page=4', '/#file/My%20paper%23A.pdf?page=4'],
    ['raw/data.txt', '/#file/data.txt'],
    ['/#file/paper.pdf?page=3', '/#file/paper.pdf?page=3'],
    ['vela-pulsar.md', '/wiki/vela-pulsar'],
    ['WIKILINK:psr-j0740+6620', '/wiki/psr-j0740%2B6620'],
    ['../wiki/vela-pulsar.md', '/wiki/vela-pulsar'],
    ['https://example.org/paper.pdf', 'https://example.org/paper.pdf'],
    ['../raw/../private', null],
    ['../raw/..%2Fprivate', null],
    ['../raw/..%5Cprivate', null],
    ['../raw/%FF', null],
    ['//example.org', null],
  ]) {
    const source = 'See [2612.24397.pdf](' + destination + ')';
    const { doc, tr, write } = edit(source);
    const mark = doc.firstChild.lastChild.marks[0];
    assert.equal(mark.type.spec.toDOM(mark)[1].href, expected, destination);
    assert.equal(write(tr.insertText('Also ', 1).doc), 'Also ' + source);
  }
});

test('ordinary edits preserve inline math, wiki links, emphasis and line breaks', () => {
  const text = 'A [[psr-j0740+6620|star]] with $f^{-2}$ and **bold**\nsecond line';
  const { write, tr } = edit(text);
  assert.equal(write(tr.insertText('See ', 1).doc), 'See ' + text);
});

test('checkbox toggles persist as Markdown and reopen as tasks', () => {
  const { write, tr } = edit('- [ ] One\n- [x] Two\n');
  const result = write(tr.setNodeMarkup(1, null, { checked: true }).doc);
  assert.equal(result, '- [x] One\n- [x] Two\n');
  assert.equal(readPage(result).doc.firstChild.firstChild.attrs.checked, true);
});

test('Related pages leads directly into the declaration until a block is requested', () => {
  const footer = '**AI declaration**: Original. Details.\n';
  const related = '## Related pages\n\n- [[timing]]\n\n';
  const { doc, write, tr } = edit(related + footer);
  assert.equal(doc.childCount, 3);
  assert.equal(doc.child(1).type, schema.nodes.bullet_list);
  assert.match(doc.lastChild.textContent, /^AI declaration:/);
  selectAppendParagraph(tr);
  assert.equal(write(tr.doc), related + footer);
  assert.equal(write(tr.insertText('Notes').doc), related + 'Notes\n\n' + footer);
});

test('display equations retain source and untouched tables retain original markup', () => {
  const equation = '$$\na_i = b_1\n- c\n$$';
  const table = '| a | b |\n| :- | -: |\n| 1 | 2 |';
  const { doc, tr, write } = edit(equation + '\n\n' + table);
  assert.equal(doc.firstChild.type, schema.nodes.math_block);
  assert.equal(doc.firstChild.textContent, 'a_i = b_1\n- c');
  assert.equal(doc.child(1).type, schema.nodes.table);
  assert.equal(write(tr.insertText('x', 1).doc), equation.replace('a_i', 'xa_i') + '\n\n' + table);
});

test('math blocks start blank and keep delimiters outside editable text', () => {
  const blank = schema.nodes.math_block.create();
  assert.equal(blank.textContent, '');
  const { tr, write } = edit('');
  assert.equal(write(tr.insert(0, blank).doc), '$$\n\n$$');
  for (const source of ['$$x$$', '\\[x\\]', '$$\r\nx\r\n$$', '\\[\nx\n\\]']) {
    const page = edit(source);
    assert.equal(page.doc.firstChild.textContent, 'x');
    assert.equal(page.write(page.tr.insertText('y', 1).doc), source.replace('x', 'yx'));
  }
});

test('leaving display math moves to the next block without splitting the equation', () => {
  const equation = '$$\nx^2\n$$';
  for (const tail of ['', '\n\nNext', '\n\n**AI declaration**: Original. Details.']) {
    const { tr, write } = edit(equation + tail);
    tr.setSelection(TextSelection.create(tr.doc, 2));
    exitMathBlock(tr);
    assert.equal(tr.selection.$from.parent, tr.doc.child(1));
    assert.equal(tr.selection.$from.parentOffset, 0);
    assert.equal(write(tr.doc), equation + tail);
    assert.equal(write(tr.insertText('Here').doc), equation + '\n\nHere' + tail.replace(/^\n\nNext$/, 'Next'));
  }
});

test('tables add a separate header and grow without saving placeholders', () => {
  const { tr, write } = edit('');
  tr.insert(0, createTable({ rows: 2, columns: 2 }));
  const column = extendTable(EditorState.create({ doc: tr.doc }).tr, 0, true);
  column.insertText('Title');
  const row = extendTable(EditorState.create({ doc: column.doc }).tr, 0, false);
  row.insertText('A|B');
  row.doc.check();
  const saved = write(row.doc);
  assert.doesNotMatch(saved, /Column/);
  const table = edit(saved).doc.firstChild;
  assert.equal(table.childCount, 4);
  table.forEach(r => assert.equal(r.childCount, 3));
  assert.equal(table.firstChild.lastChild.textContent, 'Title');
  assert.equal(table.lastChild.firstChild.textContent, 'A|B');
});

test('cell edits preserve alignment, escaped pipes and inline formatting', () => {
  const source = '| A | B |\n| :---: | ---: |\n| **one** | a\\|b |';
  const { tr, write } = edit(source);
  assert.equal(write(tr.insertText('X', 3).doc), source.replace('A', 'XA'));
});
test('callouts preserve formatting and remain distinct from ordinary quotes', () => {
  const text = '> [!NOTE]\n> **Important**\n>\n> Second paragraph\n\n> Quote';
  const { doc, write, tr } = edit(text);
  assert.equal(doc.firstChild.attrs.callout, true);
  assert.equal(doc.child(1).attrs.callout, false);
  assert.equal(doc.firstChild.firstChild.textContent, 'Important');
  assert.equal(write(tr.insertText('!', 11).doc), text.replace('Important', 'Important!'));
});
