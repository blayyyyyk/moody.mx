import { ChevronDown, ChevronUp, X } from 'lucide';
import { h, icon, scrollBehavior } from '../lib/dom';

// Scrolling list with hidden scrollbar and square up/down controls that appear only when there is more
// to see. It hands scrolling back to the page at both ends (no overscroll containment).
export function scrollList(label: string, subject: string): { root: HTMLElement; content: HTMLElement; reset: () => void } {
  const content = h('div', { class: 'scroll-list__content' });
  const viewport = h('div', { class: 'scroll-list__viewport', tabindex: 0, role: 'region', 'aria-label': label }, content);
  const move = (direction: number) => viewport.scrollBy({ top: direction * viewport.clientHeight * 0.75, behavior: scrollBehavior() });
  const up = h('button', { type: 'button', class: 'scroll-arrow scroll-arrow--up', 'aria-label': `Scroll ${subject} up`, onclick: () => move(-1) }, icon(ChevronUp, 20));
  const down = h('button', { type: 'button', class: 'scroll-arrow scroll-arrow--down', 'aria-label': `Scroll ${subject} down`, onclick: () => move(1) }, icon(ChevronDown, 20));

  const setArrow = (button: HTMLButtonElement, visible: boolean) => {
    button.dataset.visible = String(visible);
    button.disabled = !visible;
    button.tabIndex = visible ? 0 : -1;
    button.setAttribute('aria-hidden', String(!visible));
  };
  const update = () => {
    setArrow(up, viewport.scrollTop > 2);
    setArrow(down, viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop > 2);
  };
  viewport.addEventListener('scroll', update, { passive: true });
  viewport.addEventListener('keydown', (event) => {
    if (event.target !== viewport) return;
    if (event.key === 'PageDown' || event.key === 'PageUp') {
      event.preventDefault();
      move(event.key === 'PageDown' ? 1 : -1);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      viewport.scrollTo({ top: event.key === 'Home' ? 0 : viewport.scrollHeight });
    }
  });
  const observer = new ResizeObserver(update);
  observer.observe(viewport);
  observer.observe(content);
  update();
  return {
    root: h('div', { class: 'scroll-list' }, viewport, up, down),
    content,
    reset: () => {
      viewport.scrollTo({ top: 0 });
      update();
    },
  };
}

// Square bottom sheet on a native modal dialog: focus moves inside and is confined, Escape closes it,
// and focus returns to the control that opened it.
export function drawer(options: { title: string; description?: string; className?: string; onClose?: () => void }) {
  const titleId = `drawer-${Math.random().toString(36).slice(2, 9)}`;
  const body = h('div', { class: 'drawer__body' });
  const close = h('button', { type: 'button', class: 'control', 'aria-label': `Close ${options.title.toLowerCase()}` }, icon(X, 16), h('span', {}, 'Close'));
  const titleNode = h('h2', { class: 'drawer__title', id: titleId }, options.title);
  const descriptionNode = h('p', { class: 'drawer__description' }, options.description ?? '');
  const dialog = h(
    'dialog',
    { class: `drawer ${options.className ?? ''}`.trim(), 'aria-labelledby': titleId },
    h('header', { class: 'drawer__header' }, h('div', {}, titleNode, options.description ? descriptionNode : null), close),
    body,
  );
  let opener: HTMLElement | null = null;
  close.addEventListener('click', () => dialog.close());
  // a click on the backdrop lands on the dialog element itself
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('has-drawer');
    options.onClose?.();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    dialog.remove();
  });
  return {
    dialog,
    body,
    setTitle(text: string, description?: string) {
      titleNode.textContent = text;
      descriptionNode.textContent = description ?? '';
    },
    open() {
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      document.body.append(dialog);
      document.documentElement.classList.add('has-drawer');
      dialog.showModal();
      close.focus();
    },
  };
}
