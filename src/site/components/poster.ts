import { h, svgNs } from '../lib/dom';
import { SECTIONS, type SectionInfo } from '../content';

// Shared print vocabulary for the section posters. Each section borrows a composition from a poster
// spread in POSUTĀ POSTER and carries that spread's page numbers as its folios.

let uid = 0;
const nextId = (prefix: string) => `${prefix}-${++uid}`;

// Seeded random so every generated shape (bursts, speed lines, barcodes) is stable between visits.
export function seeded(seed: string): () => number {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507);
    state = Math.imul(state ^ (state >>> 13), 3266489909);
    state ^= state >>> 16;
    return (state >>> 0) / 4294967296;
  };
}

export interface RingType {
  family: string;
  weight?: number;
  // stroke widths in em, outermost first; odd rings cut away, so [0.09, 0.04] draws a double outline
  rings: number[];
  // keep the inside of the letters solid
  solid?: boolean;
  letterSpacing?: number;
  className?: string;
  label?: string;
}

// Display type drawn as concentric outlines, like the inline lettering on the Karaoke Bar and
// Bokan My Love posters. The rings are cut with an SVG mask, so the field shows between the lines.
export function ringType(text: string, options: RingType): SVGSVGElement {
  const size = 100;
  const id = nextId('ring');
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('class', `ring-type ${options.className ?? ''}`.trim());
  if (options.label) {
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', options.label);
  } else svg.setAttribute('aria-hidden', 'true');
  const font = `font-family="${options.family}" font-weight="${options.weight ?? 400}" font-size="${size}" letter-spacing="${(options.letterSpacing ?? 0) * size}"`;
  const pad = Math.max(...options.rings, 0.02) * size;
  const rings = options.rings
    .map((width, index) => {
      const last = index === options.rings.length - 1;
      const colour = index % 2 === 0 ? 'white' : 'black';
      const fill = last && options.solid ? colour : 'none';
      return `<use href="#${id}-t" stroke="${colour}" stroke-width="${width * size}" stroke-linejoin="round" fill="${fill}"/>`;
    })
    .join('');
  svg.innerHTML = `<defs><text id="${id}-t" x="0" y="0" ${font}>${escape(text)}</text>
    <mask id="${id}-m" maskUnits="userSpaceOnUse"><rect fill="black"/>${rings}</mask></defs>
    <rect class="ring-type__plate" fill="currentColor" mask="url(#${id}-m)"/>`;
  const mask = svg.querySelector('mask')!;
  const plates = [mask.querySelector('rect')!, svg.querySelector<SVGRectElement>('.ring-type__plate')!];
  // the mask and its plate cover exactly the lettering: an oversized mask is rasterised at a capped
  // resolution and the lines come out soft
  const setBox = (x: number, y: number, width: number, height: number) => {
    const box = { x: x.toFixed(2), y: y.toFixed(2), width: width.toFixed(2), height: height.toFixed(2) };
    svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.width} ${box.height}`);
    for (const node of [mask, ...plates]) for (const [key, value] of Object.entries(box)) node.setAttribute(key, value);
  };
  const measure = () => {
    const probe = document.createElementNS(svgNs, 'svg');
    probe.setAttribute('style', 'position:absolute;visibility:hidden;width:0;height:0');
    probe.innerHTML = `<text ${font}>${escape(text)}</text>`;
    document.body.append(probe);
    const box = (probe.firstChild as SVGTextElement).getBBox();
    probe.remove();
    if (box.width > 0) setBox(box.x - pad, box.y - pad, box.width + pad * 2, box.height + pad * 2);
  };
  setBox(-pad, -size - pad, text.length * size * 0.6 + pad * 2, size * 1.2 + pad * 2);
  const run = () => (document.body ? measure() : addEventListener('DOMContentLoaded', measure, { once: true }));
  requestAnimationFrame(run);
  void document.fonts.load(`${options.weight ?? 400} ${size}px "${options.family}"`).then(() => requestAnimationFrame(run));
  return svg;
}

function escape(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
}

// Label tape: text printed on strips that hug each line, so it reads over the moving field without a box.
export function tape(content: string | Node | (string | Node | null)[], className = ''): HTMLElement {
  const span = h('span', { class: `tape ${className}`.trim() });
  for (const part of Array.isArray(content) ? content : [content]) if (part !== null) span.append(part);
  return span;
}

export function barcode(seed: string, length = 48): SVGSVGElement {
  const random = seeded(seed);
  const lines: number[] = [];
  for (let y = 0; y <= length; y += 2 + Math.floor(random() * 4)) lines.push(y);
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('viewBox', `0 0 22 ${length + 1}`);
  svg.setAttribute('class', 'barcode');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = lines.map((y) => `<line x1="0" x2="22" y1="${y + 0.5}" y2="${y + 0.5}"/>`).join('');
  return svg;
}

// Jagged explosion outline, like the starburst behind the eye on the Karaoke Bar poster.
export function burstPath(seed: string, cx: number, cy: number, rx: number, ry: number, spikes = 22): string {
  const random = seeded(seed);
  const points: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (i / (spikes * 2)) * Math.PI * 2 + (random() - 0.5) * 0.08;
    const outer = i % 2 === 0;
    const reach = outer ? 0.86 + random() * 0.28 : 0.6 + random() * 0.12;
    points.push(`${(cx + Math.cos(angle) * rx * reach).toFixed(1)} ${(cy + Math.sin(angle) * ry * reach).toFixed(1)}`);
  }
  return `M${points.join('L')}Z`;
}

// Manga focus lines converging on a point, each a thin wedge so they taper toward the centre.
export function speedLines(seed: string, cx: number, cy: number, inner: number, outer: number, count = 120): string {
  const random = seeded(seed);
  let d = '';
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + random() * 0.03;
    const start = inner * (0.85 + random() * 0.6);
    const spread = 0.004 + random() * 0.012;
    const ax = cx + Math.cos(angle) * start;
    const ay = cy + Math.sin(angle) * start;
    const b1 = [cx + Math.cos(angle - spread) * outer, cy + Math.sin(angle - spread) * outer];
    const b2 = [cx + Math.cos(angle + spread) * outer, cy + Math.sin(angle + spread) * outer];
    d += `M${ax.toFixed(1)} ${ay.toFixed(1)}L${b1[0].toFixed(1)} ${b1[1].toFixed(1)}L${b2[0].toFixed(1)} ${b2[1].toFixed(1)}Z`;
  }
  return d;
}

const pad = (n: number) => String(n).padStart(3, '0');

// The book's running head and folios: a thin top line with the section number, and the spread's page
// numbers under the composition.
export function runningHead(section: SectionInfo, right: string): HTMLElement {
  const index = SECTIONS.findIndex((item) => item.id === section.id) + 1;
  return h(
    'div',
    { class: 'runhead', 'aria-hidden': 'true' },
    h('span', {}, `No. ${String(index).padStart(2, '0')} / ${String(SECTIONS.length).padStart(2, '0')}`),
    h('span', { class: 'runhead__rule' }),
    h('span', {}, right),
  );
}

export function folios(section: SectionInfo): HTMLElement {
  return h(
    'div',
    { class: 'folios', 'aria-hidden': 'true' },
    h('span', {}, pad(section.folio[0])),
    h('span', { class: 'folios__caption' }, `after POSUTĀ POSTER, pp. ${pad(section.folio[0])}–${pad(section.folio[1])}`),
    h('span', {}, pad(section.folio[1])),
  );
}

export function posterSection(section: SectionInfo, right: string, ...body: Node[]): HTMLElement {
  return h(
    'section',
    { class: `poster poster--${section.id}`, id: section.id, 'aria-labelledby': `${section.id}-title` },
    runningHead(section, right),
    ...body,
    folios(section),
  );
}
