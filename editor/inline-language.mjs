import { Plugin } from 'prosemirror-state';
import { languageSelector } from './code-block.mjs';

const selector = 'code[data-language], .wiki-inline-draft[data-kind="inline_code"]';

function focusedCode(view) {
  if (!view.hasFocus()) return null;
  const { $from } = view.state.selection;
  if ($from.parent.attrs.kind === 'inline_code') return view.nodeDOM($from.before());
  const mark = view.state.schema.marks.code;
  if (!mark.isInSet(view.state.storedMarks || $from.marks())) return null;
  const left = $from.nodeBefore;
  const { node } = view.domAtPos($from.pos, left && mark.isInSet(left.marks) ? -1 : 1);
  return node.parentElement?.closest(selector);
}

function mount(view) {
  const popup = document.createElement('div');
  popup.className = 'wiki-code-header wiki-inline-language';
  popup.hidden = true;
  const { select, setLanguage } = languageSelector();
  select.setAttribute('aria-label', 'Inline code language');
  popup.append(select);
  view.dom.after(popup);
  const panel = view.dom.closest('#panel-wiki');

  let anchor, hovered, timer;
  function position() {
    if (popup.hidden) return;
    if (!anchor?.isConnected) return hide();
    const rect = anchor.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    if (rect.bottom < bounds.top || rect.top > bounds.bottom) return hide();
    const width = popup.getBoundingClientRect().width;
    const left = Math.min(rect.left + (rect.width - width) / 2, innerWidth - width - 6);
    const top = rect.bottom + 5 + popup.offsetHeight > Math.min(bounds.bottom, innerHeight)
      ? rect.top - popup.offsetHeight - 5 : rect.bottom + 5;
    popup.style.left = Math.max(6, left) + 'px';
    popup.style.top = Math.max(6, top) + 'px';
  }
  function hide() {
    popup.hidden = true;
    anchor = null;
  }
  function refresh() {
    clearTimeout(timer);
    if (select.matches(':focus, :open')) return;
    if (!hovered?.isConnected) hovered = null;
    const target = hovered || focusedCode(view);
    if (!target) return hide();
    anchor = target;
    const pos = view.posAtDOM(anchor, 0);
    setLanguage(anchor.dataset.language ?? view.state.doc.resolve(pos).parent.attrs.params);
    popup.hidden = false;
    position();
  }
  function over(event) {
    const target = event.target.closest(selector);
    if (!target) return;
    hovered = target;
    refresh();
  }
  function leave() {
    hovered = null;
    // Leave time for the pointer to cross the gap below the code.
    clearTimeout(timer);
    timer = setTimeout(refresh, 180);
  }
  function out(event) {
    if (hovered && !hovered.contains(event.relatedTarget)) leave();
  }
  popup.onmouseenter = () => clearTimeout(timer);
  popup.onmouseleave = leave;
  select.onblur = leave;
  select.onkeydown = event => {
    if (event.key === 'Escape' && !select.matches(':open')) {
      event.preventDefault();
      view.focus();
      hide();
    }
  };
  select.onchange = () => {
    if (!anchor?.isConnected) return;
    const from = view.posAtDOM(anchor, 0);
    const { tr, schema } = view.state;
    if (anchor.dataset.kind === 'inline_code') {
      tr.setNodeAttribute(from - 1, 'params', select.value);
    } else {
      const to = view.posAtDOM(anchor, anchor.childNodes.length);
      tr.addMark(from, to, schema.marks.code.create({ params: select.value }));
    }
    hovered = null;
    view.dispatch(tr);
    view.focus();
    refresh();
  };
  function keydown(event) {
    if (popup.hidden || event.isComposing) return;
    if (event.key === 'Tab' && !event.shiftKey && focusedCode(view) === anchor) {
      event.preventDefault();
      select.focus();
    } else if (event.key === 'Escape') hide();
  }
  const events = [
    ['mouseover', over], ['mouseout', out], ['focus', refresh], ['blur', leave],
    ['keydown', keydown],
  ];
  for (const [name, fn] of events) view.dom.addEventListener(name, fn, true);
  // The browser can update the selected label after the change handler runs.
  const popupResize = new ResizeObserver(position);
  popupResize.observe(popup);
  window.addEventListener('scroll', position, true);
  window.addEventListener('resize', position);
  return {
    update: refresh,
    destroy() {
      clearTimeout(timer);
      popupResize.disconnect();
      for (const [name, fn] of events) view.dom.removeEventListener(name, fn, true);
      window.removeEventListener('scroll', position, true);
      window.removeEventListener('resize', position);
      popup.remove();
    },
  };
}

export const inlineLanguage = new Plugin({ view: mount });
