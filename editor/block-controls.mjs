import { Plugin, Selection, TextSelection } from 'prosemirror-state';
import { closeHistory } from 'prosemirror-history';

export function addBelow(state, index) {
  const at = state.doc.resolve(0).posAtIndex(index + 1);
  const tr = closeHistory(state.tr).insert(at, state.schema.nodes.paragraph.create());
  return tr.setSelection(TextSelection.create(tr.doc, at + 1));
}

export function duplicateBlock(state, index) {
  const at = state.doc.resolve(0).posAtIndex(index + 1);
  const tr = closeHistory(state.tr).insert(at, state.doc.child(index));
  return tr.setSelection(Selection.near(tr.doc.resolve(at)));
}

export function deleteBlock(state, index) {
  const from = state.doc.resolve(0).posAtIndex(index);
  const tr = closeHistory(state.tr).delete(from, from + state.doc.child(index).nodeSize);
  return tr.setSelection(Selection.near(tr.doc.resolve(from)));
}

// A gap is a document child boundary in the original, pre-move document.
export function moveBlock(state, index, gap) {
  if (gap === index || gap === index + 1) return null;
  const root = state.doc.resolve(0);
  const from = root.posAtIndex(index);
  const block = state.doc.child(index);
  const tr = closeHistory(state.tr).delete(from, from + block.nodeSize);
  const to = tr.mapping.map(root.posAtIndex(gap));
  tr.insert(to, block);
  const { selection } = state;
  if (selection instanceof TextSelection && selection.$from.index(0) === index &&
      selection.$to.index(0) === index) {
    return tr.setSelection(TextSelection.create(tr.doc, selection.anchor + to - from, selection.head + to - from));
  }
  return tr.setSelection(Selection.near(tr.doc.resolve(to)));
}

export function blockControls(root, panel, openPicker) {
  return new Plugin({ view(view) {
    // Keep the controls outside contenteditable, including for tables and code.
    const layer = document.createElement('div');
    layer.className = 'wiki-block-layer';
    const line = document.createElement('div');
    line.className = 'wiki-drop-line';
    line.hidden = true;
    layer.append(line);
    root.append(layer);
    const events = new AbortController();
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: events.signal });
    const blocks = view.dom.children;
    let hovered, drag, frame, trigger;
    const menu = document.createElement('div');
    menu.className = 'wiki-block-menu';
    menu.hidden = true;
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', 'Block actions');
    menu.innerHTML = `<button type="button" role="menuitem">Duplicate</button>
      <button type="button" role="menuitem">Delete</button>`;
    root.append(menu);
    function dismiss() {
      if (!trigger) return;
      trigger.setAttribute('aria-expanded', 'false');
      trigger = null;
      menu.hidden = true;
      update();
    }
    function showActions(button, index) {
      if (trigger === button) return dismiss();
      dismiss();
      trigger = button;
      button.setAttribute('aria-expanded', 'true');
      menu.hidden = false;
      const rect = button.getBoundingClientRect();
      menu.style.left = Math.max(4, Math.min(rect.left, innerWidth - menu.offsetWidth - 4)) + 'px';
      menu.style.top = (rect.bottom + menu.offsetHeight + 8 > innerHeight
        ? rect.top - menu.offsetHeight - 4 : rect.bottom + 4) + 'px';
      menu.onclick = e => {
        const item = e.target.closest('button');
        if (!item) return;
        const action = item === menu.firstElementChild ? duplicateBlock : deleteBlock;
        dismiss();
        view.dispatch(action(view.state, index).scrollIntoView());
        view.focus();
      };
      menu.firstElementChild.focus({ preventScroll: true });
    }
    menu.onkeydown = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        trigger.focus({ preventScroll: true });
        dismiss();
      } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        const first = e.key === 'Home' || (e.key !== 'End' && e.target === menu.lastElementChild);
        (first ? menu.firstElementChild : menu.lastElementChild).focus();
      }
    };
    function outside(e) {
      if (trigger && !trigger.contains(e.target) && !menu.contains(e.target)) dismiss();
    }
    on(document, 'pointerdown', outside);
    on(document, 'focusin', outside);
    on(panel, 'scroll', dismiss);
    on(window, 'resize', dismiss);
    on(window, 'blur', dismiss);
    function toolbar() {
      const bar = document.createElement('div');
      bar.className = 'wiki-block-tools';
      bar.innerHTML = `<button type="button" aria-label="Add block below" title="Add block below" aria-haspopup="listbox">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12M8 2v12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
        </button><button type="button" aria-label="Block actions" title="Block actions" aria-haspopup="menu" aria-expanded="false">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button><button type="button" aria-label="Move block" title="Drag to move, or use the up and down arrows">
        <svg width="16" height="18" viewBox="0 0 16 18" fill="currentColor" aria-hidden="true">
        <circle cx="5" cy="4" r="1.5"/><circle cx="11" cy="4" r="1.5"/>
        <circle cx="5" cy="9" r="1.5"/><circle cx="11" cy="9" r="1.5"/>
        <circle cx="5" cy="14" r="1.5"/><circle cx="11" cy="14" r="1.5"/></svg></button>`;
      layer.append(bar);
      const [add, actions, grip] = bar.children;
      const index = () => Array.prototype.indexOf.call(blocks, bar.block);
      bar.onmousedown = e => e.preventDefault();
      add.onclick = () => openPicker(addBelow(view.state, index()));
      actions.onclick = () => showActions(actions, index());
      grip.onkeydown = e => {
        if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return;
        e.preventDefault();
        const i = index(), gap = e.key === 'ArrowUp' ? i - 1 : i + 2;
        if (gap >= 0 && gap <= blocks.length) view.dispatch(moveBlock(view.state, i, gap).scrollIntoView());
      };
      grip.onpointerdown = e => {
        if (e.button !== 0 || drag) return;
        e.preventDefault();
        grip.setPointerCapture(e.pointerId);
        drag = { grip, id: e.pointerId, index: index(), start: e.clientY };
      };
      grip.onpointermove = e => {
        if (drag?.id !== e.pointerId || (!drag.active && Math.abs(e.clientY - drag.start) < 4)) return;
        drag.active = true;
        drag.y = e.clientY;
        drag.x = e.clientX;
        layer.classList.add('moving');
        preview();
      };
      grip.onpointerup = e => {
        if (drag?.id !== e.pointerId) return;
        const { index, gap } = drag;
        cancel();
        if (gap == null) return;
        const tr = moveBlock(view.state, index, gap);
        if (tr) {
          view.dispatch(tr);
          view.focus();
        }
      };
      grip.onlostpointercapture = cancel;
      return bar;
    }

    function cancel() {
      if (!drag) return;
      drag.grip.releasePointerCapture(drag.id);
      drag = null;
      cancelAnimationFrame(frame);
      layer.classList.remove('moving');
      line.hidden = true;
      hovered = null;
      update();
    }
    function preview() {
      cancelAnimationFrame(frame);
      const { x, y } = drag;
      const bounds = panel.getBoundingClientRect();
      line.hidden = true;
      drag.gap = null;
      if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) return;
      const speed = Math.max(0, y - bounds.bottom + 40) - Math.max(0, bounds.top + 40 - y);
      if (speed) {
        const before = panel.scrollTop;
        panel.scrollTop += speed / 2;
        if (before !== panel.scrollTop) frame = requestAnimationFrame(preview);
      }
      let low = 0, high = blocks.length;
      while (low < high) {
        const mid = (low + high) >> 1;
        const rect = blocks[mid].getBoundingClientRect();
        if (y < rect.top + rect.height / 2) high = mid;
        else low = mid + 1;
      }
      drag.gap = low;
      if (low === drag.index || low === drag.index + 1) return;
      const above = blocks[low - 1]?.getBoundingClientRect().bottom;
      const below = blocks[low]?.getBoundingClientRect().top;
      const top = above == null ? below : below == null ? above : (above + below) / 2;
      line.style.top = top - layer.getBoundingClientRect().top + 'px';
      line.hidden = false;
    }
    const active = toolbar(), hover = toolbar();
    function place(bar, block) {
      bar.block = block;
      bar.hidden = !block;
      if (block) {
        const rect = block.getBoundingClientRect();
        bar.style.top = rect.top - layer.getBoundingClientRect().top + 'px';
        // Keep a path to the buttons from anywhere along a tall block.
        bar.style.height = rect.height + 'px';
      }
    }
    function update() {
      if (drag || trigger) return;
      const focused = document.activeElement;
      const current = view.hasFocus() || active.contains(focused)
        ? blocks[view.state.selection.$head.index(0)] : focused?.closest('.wiki-inline > *');
      if (hovered?.parentNode !== view.dom) hovered = null;
      place(active, current);
      place(hover, hover.contains(focused) ? hover.block : hovered !== current && hovered);
    }
    on(panel, 'pointerover', e => {
      if (drag || hover.contains(e.target)) return;
      hovered = e.target.closest('.wiki-inline > *');
      update();
    });
    on(panel, 'pointerleave', () => { hovered = null; update(); });
    on(root, 'focusin', update);
    on(root, 'focusout', () => queueMicrotask(update));
    on(window, 'keydown', e => { if (e.key === 'Escape') cancel(); });
    on(window, 'blur', cancel);
    const observer = new ResizeObserver(update);
    observer.observe(view.dom);
    update();
    return {
      update(view, previous) {
        if (previous.doc !== view.state.doc) dismiss();
        if (drag && previous.doc !== view.state.doc) cancel();
        update();
      },
      destroy() {
        cancelAnimationFrame(frame);
        events.abort();
        observer.disconnect();
        menu.remove();
        layer.remove();
      },
    };
  } });
}
