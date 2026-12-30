import { TextSelection } from 'prosemirror-state';
import { schema } from './markdown.mjs';

const n = schema.nodes;
export const isCell = node => node.type === n.table_header || node.type === n.table_cell;

function emptyRow(width, type, header) {
  return n.table_row.create(null, Array.from({ length: width }, (_, i) =>
    type.create(header?.child(i).attrs)));
}

export function createTable({ rows, columns }) {
  return n.table.create(null, [
    emptyRow(columns, n.table_header),
    ...Array.from({ length: rows }, () => emptyRow(columns, n.table_cell)),
  ]);
}

export function extendTable(tr, pos, column) {
  const table = tr.doc.nodeAt(pos);
  const header = table.firstChild;
  let target;
  if (column) {
    table.forEach((row, offset, index) => {
      const end = pos + offset + row.nodeSize;
      tr.insert(tr.mapping.map(end), (index ? n.table_cell : n.table_header).create());
    });
    target = pos + header.nodeSize + 1;
  } else {
    const end = pos + table.nodeSize - 1;
    tr.insert(end, emptyRow(header.childCount, n.table_cell, header));
    target = end + 2;
  }
  return tr.setSelection(TextSelection.create(tr.doc, target)).scrollIntoView();
}

export function moveCell(direction) {
  return (state, dispatch) => {
    const { $from } = state.selection;
    if (!isCell($from.parent)) return false;
    const boundary = direction > 0 ? $from.after() : $from.before();
    const next = TextSelection.findFrom(state.doc.resolve(boundary), direction, true);
    if (next) dispatch(state.tr.setSelection(next).scrollIntoView());
    return true;
  };
}

export function tableView(node, view, getPos) {
  const dom = document.createElement('div');
  dom.className = 'wiki-table';
  const scroller = document.createElement('div');
  const table = document.createElement('table');
  const contentDOM = table.createTBody();
  scroller.append(table);
  dom.append(scroller);
  for (const column of [true, false]) {
    const button = document.createElement('button');
    button.contentEditable = 'false';
    button.type = 'button';
    button.className = 'wiki-add';
    button.textContent = column ? '+ Add column' : '+ Add row';
    button.onmousedown = event => event.preventDefault();
    button.onclick = () => {
      view.dispatch(extendTable(view.state.tr, getPos(), column));
      view.focus();
    };
    dom.append(button);
  }
  return { dom, contentDOM, stopEvent: event => event.target.tagName === 'BUTTON' };
}

export function tablePicker(insert) {
  const width = 10, height = 8;
  const dom = document.createElement('div');
  dom.className = 'wiki-table-picker';
  const label = document.createElement('div');
  label.setAttribute('aria-live', 'polite');
  const grid = document.createElement('div');
  grid.style.gridTemplateColumns = 'repeat(' + width + ', 1fr)';
  dom.append(label, grid);
  let size;
  function select(columns, rows) {
    size = { columns, rows };
    label.textContent = describe(columns, rows) + ' + header';
    Array.from(grid.children).forEach((button, i) =>
      button.classList.toggle('active', i % width < columns && i < rows * width));
  }
  function describe(columns, rows) {
    return columns + ' column' + (columns === 1 ? '' : 's') + ' × ' + rows + ' row' + (rows === 1 ? '' : 's');
  }
  for (let rows = 1; rows <= height; rows++) {
    for (let columns = 1; columns <= width; columns++) {
      const button = document.createElement('button');
      button.type = 'button';
      button.tabIndex = -1;
      button.setAttribute('aria-label', describe(columns, rows));
      button.onmouseenter = () => select(columns, rows);
      button.onclick = () => insert({ columns, rows });
      grid.append(button);
    }
  }
  function keydown(key) {
    const { columns, rows } = size;
    switch (key) {
      case 'ArrowUp': select(columns, Math.max(1, rows - 1)); break;
      case 'ArrowDown': select(columns, Math.min(height, rows + 1)); break;
      case 'ArrowLeft': select(Math.max(1, columns - 1), rows); break;
      case 'ArrowRight': select(Math.min(width, columns + 1), rows); break;
      case 'Tab': case 'Enter': insert(size); break;
      default: return false;
    }
    return true;
  }
  return { dom, reset: () => select(2, 2), keydown };
}
