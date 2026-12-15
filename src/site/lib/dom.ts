import { createElement, type IconNode } from 'lucide';

type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, string | number | boolean | null | undefined | EventListener>;

// Small element builder: on* attributes become listeners, booleans toggle attributes.
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = String(value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  append(node, children);
  return node;
}

export function append(node: Node, children: (Child | Child[])[]): void {
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

export function icon(node: IconNode, size = 16, className = ''): SVGElement {
  const svg = createElement(node, { width: size, height: size, 'stroke-width': 1.5, 'aria-hidden': 'true', class: `icon ${className}`.trim() });
  return svg;
}

export const svgNs = 'http://www.w3.org/2000/svg';

export function prefersReducedMotion(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? 'auto' : 'smooth';
}

export const dateLabel = (value: string) =>
  new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(value));

// Calls back once when the element first comes within `margin` of the viewport.
export function whenNear(node: Element, callback: () => void, margin = '300px'): void {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    callback();
  }, { rootMargin: margin });
  observer.observe(node);
}

// Tracks whether an element is on screen and the tab is visible.
export function watchVisibility(node: Element, onChange: (visible: boolean) => void): () => void {
  let onScreen = false;
  const update = () => onChange(onScreen && !document.hidden);
  const observer = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    update();
  });
  observer.observe(node);
  document.addEventListener('visibilitychange', update);
  return () => {
    observer.disconnect();
    document.removeEventListener('visibilitychange', update);
  };
}
