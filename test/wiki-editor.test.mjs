import test from 'node:test';
import assert from 'node:assert/strict';
import { EditorState } from 'prosemirror-state';
import { readPage, schema, selectAppendParagraph } from '../editor/markdown.mjs';

test('adding blocks reuses empty paragraphs and keeps the declaration last', () => {
  for (const footer of ['', '\n\n**AI declaration**: Original. Details.']) {
    const { tr, write } = edit('# Title' + footer);
    selectAppendParagraph(tr);
    assert.equal(tr.docChanged, false);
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

test('the empty insertion paragraph stays above the AI declaration', () => {
  const footer = '**AI declaration**: Original. Details.\n';
  const { doc, write, tr } = edit('# Title\n\n' + footer);
  assert.equal(write(tr.insertText('Notes', doc.firstChild.nodeSize + 1).doc), '# Title\n\nNotes\n\n' + footer);
});

test('display equations and tables keep their editable markup', () => {
  const equation = '$$\na_i = b_1\n- c\n$$';
  const table = '| a | b |\n| :- | -: |\n| 1 | 2 |';
  const { doc, tr, write } = edit(equation + '\n\n' + table);
  assert.equal(doc.firstChild.type, schema.nodes.source_block);
  assert.equal(doc.child(1).type, schema.nodes.source_block);
  assert.equal(write(tr.insertText('x', 4).doc), equation.replace('a_i', 'xa_i') + '\n\n' + table);
});
test('callouts preserve formatting and remain distinct from ordinary quotes', () => {
  const text = '> [!NOTE]\n> **Important**\n>\n> Second paragraph\n\n> Quote';
  const { doc, write, tr } = edit(text);
  assert.equal(doc.firstChild.attrs.callout, true);
  assert.equal(doc.child(1).attrs.callout, false);
  assert.equal(doc.firstChild.firstChild.textContent, 'Important');
  assert.equal(write(tr.insertText('!', 11).doc), text.replace('Important', 'Important!'));
});
