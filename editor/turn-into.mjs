import { Selection } from 'prosemirror-state';
import { closeHistory } from 'prosemirror-history';

// The first search alias is also the displayed slash shortcut.
export const textBlocks = [
  ['T', 'Text', 'text paragraph', 'paragraph'],
  ['H1', 'Heading 1', 'h1 title', 'heading', 1],
  ['H2', 'Heading 2', 'h2 subtitle', 'heading', 2],
  ['H3', 'Heading 3', 'h3', 'heading', 3],
  ['•', 'Bulleted list', 'bullet ul bullets unordered', 'bullet_list'],
  ['1.', 'Numbered list', 'ol ordered', 'ordered_list'],
  ['☐', 'To-do list', 'todo task checkbox checklist', 'task'],
  ['❝', 'Quote', 'quote blockquote', 'blockquote'],
  ['ⓘ', 'Callout', 'callout note box', 'blockquote', true],
];

// Only unwrap containers whose entire contents can be represented as text rows.
export function conversionOptions(block) {
  const n = block.type.schema.nodes;
  let rows = [block];
  let current = block.type.name;
  if (block.type === n.blockquote) {
    rows = block.content.content;
  } else if (block.type === n.bullet_list || block.type === n.ordered_list) {
    const items = block.content.content;
    if (items.some(item => item.childCount !== 1)) return [];
    rows = items.map(item => item.firstChild);
    if (items.every(item => item.attrs.checked != null)) current = 'task';
  }
  if (rows.some(row => row.type !== n.paragraph && row.type !== n.heading)) return [];
  const multiline = rows.some(row => row.content.content.some(child => child.type === n.hard_break));
  return textBlocks.filter(([, , , type]) => type !== 'heading' || !multiline)
    .map(([icon, label, , type, param]) => ({
      icon, label,
      selected: type === current && (type !== 'heading' || block.attrs.level === param)
        && (type !== 'blockquote' || block.attrs.callout === !!param),
      convert(state, index) {
        const from = state.doc.resolve(0).posAtIndex(index);
        const paragraphs = rows.map(row => n.paragraph.create(null, row.content));
        let result;
        if (type === 'paragraph') result = paragraphs;
        else if (type === 'heading') result = rows.map(row => n.heading.create({ level: param }, row.content));
        else if (type === 'blockquote') result = n.blockquote.create({ callout: !!param }, paragraphs);
        else {
          const checked = type === 'task' ? false : null;
          const items = paragraphs.map(p => n.list_item.create({ checked }, p));
          result = n[type === 'task' ? 'bullet_list' : type].create({ tight: true }, items);
        }
        const tr = closeHistory(state.tr).replaceWith(from, from + block.nodeSize, result);
        return tr.setSelection(Selection.near(tr.doc.resolve(from)));
      },
    }));
}
