import { h, prefersReducedMotion, watchVisibility } from '../lib/dom';
import { tape } from '../components/poster';

// Shared parts of the live figure plates: an on-screen-only animation loop, native range and toggle
// controls, numeric readouts, and the captioned plate frame.

export function animator(root: Element, step: (dt: number) => void, draw: () => void): { poke: () => void } {
  let frame = 0;
  let last = 0;
  let running = false;
  let heldUntil = 0;
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (now > heldUntil) step(dt);
    draw();
    frame = running ? requestAnimationFrame(tick) : 0;
  };
  watchVisibility(root, (visible) => {
    running = visible && !prefersReducedMotion();
    if (running && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
    if (!running) draw();
  });
  // a reader's input pauses the automatic motion for a few seconds
  return { poke: () => ((heldUntil = performance.now() + 5000), draw()) };
}

export function range(label: string, min: number, max: number, step: number, value: number, onInput: (v: number) => void): HTMLElement {
  const input = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
  input.addEventListener('input', () => onInput(Number(input.value)));
  return h('label', { class: 'plate__range' }, h('span', {}, label), input);
}

export function toggle(options: string[], initial: number, onPick: (i: number) => void): { root: HTMLElement; set: (i: number) => void } {
  const buttons = options.map((text, i) =>
    h('button', { type: 'button', class: 'plate__toggle', 'aria-pressed': String(i === initial), onclick: () => (set(i), onPick(i)) }, text),
  );
  const set = (i: number) => buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  return { root: h('div', { class: 'plate__toggles', role: 'group' }, ...buttons), set };
}

export function plate(opts: { id: string; no: number; title: string; view: string; stage: SVGSVGElement; controls?: Node[]; readout?: Node; formula: string[]; caption: string }): HTMLElement {
  return h(
    'figure',
    { class: 'plate', id: opts.id },
    h('div', { class: 'plate__stage' }, opts.stage),
    h('figcaption', { class: 'plate__head' }, h('span', {}, `Fig. ${opts.no}`), h('span', {}, opts.title), h('span', {}, opts.view)),
    opts.controls?.length ? h('div', { class: 'plate__controls' }, ...opts.controls) : null,
    opts.readout ?? null,
    h('p', { class: 'plate__caption' }, tape(opts.caption)),
    h('pre', { class: 'plate__formula' }, opts.formula.join('\n')),
  );
}

export function readoutCells(labels: string[]): { root: HTMLElement; set: (values: string[]) => void } {
  const values = labels.map(() => h('b', {}, '—'));
  const root = h('dl', { class: 'plate__readout', 'aria-live': 'off' }, ...labels.map((label, i) => h('div', {}, h('dt', {}, label), h('dd', {}, values[i]))));
  return { root, set: (next) => next.forEach((v, i) => (values[i].textContent = v)) };
}

