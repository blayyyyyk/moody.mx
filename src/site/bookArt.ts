import { clip, path, rectPolygon, zFold, type Line } from './lib/fold';
import { prefersReducedMotion } from './lib/dom';

// Z-folded poster-book cover from the moody.mx splash, drawn as outlines so the shader shows through.
// SVG masks keep the upper fold layers hiding the lines beneath them, and an SVG filter gives the ink its
// own small RGB split. The fold is live: scrolling away from the cover swings the second crease onto the
// first until the sheet lies flat, and the pointer nudges the creases so the paper seems to breathe.
export interface BookArtParams {
  visible: boolean;
  split: number;
}

export const defaultBookArtParams: BookArtParams = {
  visible: true,
  split: 1.2,
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const NAME = ['BLAKE', 'MOODY'];
const EMAIL = 'blake@mpsych.org';

const W = 720;
const H = 975;
const NAME_SIZE = 2 * 81.27;
const NAME_STEP = NAME_SIZE * 0.98;
const NAME_LINES = 5;
const TEXT_X = 46;
const COLUMN_X = 668;
const SHEET = { left: 39, right: 691, top: 35, bottom: 920 };
const FIRST_BASELINE = SHEET.top + (SHEET.bottom - SHEET.top - 0.727 * NAME_SIZE - (NAME_LINES - 1) * NAME_STEP) / 2 + 0.727 * NAME_SIZE;
const CREASE_1: Line = { at: [SHEET.right, 316], angle: -23 };
const CREASE_2: Line = { at: [600, 233], angle: CREASE_1.angle - 12.7 / 2 };
const BARCODE = [0, 3, 5, 9, 11, 12, 16, 19, 21, 25, 26, 30, 33, 35, 39, 42, 44, 48];

// the unfolded sheet: everything below crease 1 is the flap, lying flat where it was printed
function flatSheet(crease1: Line) {
  const sheet = rectPolygon(SHEET);
  return {
    top: path(clip(sheet, crease1, [SHEET.left, SHEET.top])),
    strip: 'M0 0Z',
    flapOnSheet: path(clip(sheet, crease1, [SHEET.left, SHEET.bottom])),
    flapTransform: '',
  };
}

function printMarkup(withLink: boolean): string {
  const names = Array.from(
    { length: NAME_LINES },
    (_, i) => `<text x="${TEXT_X}" y="${(FIRST_BASELINE + i * NAME_STEP).toFixed(2)}" font-size="${NAME_SIZE}" letter-spacing="-0.02em">${NAME[i % 2]}</text>`,
  ).join('');
  const bars = BARCODE.map((y) => `<line x1="0" x2="22" y1="${y + 0.5}" y2="${y + 0.5}"/>`).join('');
  const email = `<text transform="translate(${COLUMN_X} 48) rotate(90)" font-size="22" letter-spacing="1">${EMAIL}</text>`;
  return `
    <g class="ink-fill" aria-hidden="true">
      ${names}
      <text transform="translate(${COLUMN_X} 380) rotate(90)" font-size="20">Computing as a creative medium</text>
      <g class="ink-stroke" transform="translate(${COLUMN_X - 18} 730)">${bars}</g>
    </g>
    ${withLink ? `<a href="mailto:${EMAIL}" aria-label="Email ${EMAIL}" class="ink-fill book-link">${email}</a>` : `<g class="ink-fill" aria-hidden="true">${email}</g>`}`;
}

// Printed on the cover board itself, in the corner the sheet uncovers when it folds up, so the links read
// as something the fold reveals. The mask hides them wherever paper lies on top.
const UNDER = {
  cue: { x: 50, y: 864 },
  // two short rows keep clear of the flap's lower edge and of the imprint at the bottom right
  links: { x: 50, rows: [892, 940], perRow: 2, size: 25, gap: 30 },
};
const UNDER_LINKS = [
  { label: 'Instagram', href: 'https://www.instagram.com/blayyyyyk/' },
  { label: 'Github', href: 'https://github.com/blayyyyyk/' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/blake-moody-2626ba11b/' },
  { label: 'Email', href: `mailto:${EMAIL}` },
];

function underMarkup(): string {
  const links = UNDER_LINKS.map(({ label, href }, index) => {
    const external = href.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : '';
    const y = UNDER.links.rows[Math.floor(index / UNDER.links.perRow)];
    return `<a class="book-under__link" href="${href}"${external}><rect class="book-under__hit" height="46" y="${y - 31}"/><text class="ink-fill" y="${y}" font-size="${UNDER.links.size}">${label} ↗</text></a>`;
  }).join('');
  return `<a class="book-under__cue" href="#about"><text class="ink-fill" x="${UNDER.cue.x}" y="${UNDER.cue.y}" font-size="15" letter-spacing="0.5">↓ Scroll to unfold</text></a>${links}`;
}

function bookMarkup(): string {
  const full = `<rect x="0" y="0" width="${W}" height="${H}" fill="white"/>`;
  const channel = (row: number) =>
    Array.from({ length: 4 }, (_, r) => Array.from({ length: 5 }, (_, c) => (r === c && (r === row || r === 3) ? 1 : 0)).join(' ')).join('  ');
  // on paper each layer absorbs one channel, so offset layers leave cyan, magenta and yellow fringes
  const absorb = (row: number) =>
    Array.from({ length: 4 }, (_, r) => Array.from({ length: 5 }, (_, c) => (r === 3 ? (c === 3 ? 1 : 0) : r !== row && c === 4 ? 1 : 0)).join(' ')).join('  ');
  return `
    <title>Blake Moody, moody.mx</title>
    <defs>
      <clipPath id="book-top"><path data-fold="top"/></clipPath>
      <clipPath id="book-flap"><path data-fold="flap-sheet"/></clipPath>
      <mask id="book-under-strip" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
        ${full}<path data-fold="strip" fill="black"/><path data-fold="flap-sheet" data-fold-flap fill="black"/>
      </mask>
      <mask id="book-under-flap" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
        ${full}<path data-fold="flap-sheet" data-fold-flap fill="black"/>
      </mask>
      <mask id="book-revealed" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
        ${full}<path data-fold="top" fill="black"/><path data-fold="strip" fill="black"/><path data-fold="flap-sheet" data-fold-flap fill="black"/>
      </mask>
      <filter id="book-split-dark" x="-2%" y="-2%" width="104%" height="104%" color-interpolation-filters="sRGB">
        <feColorMatrix in="SourceGraphic" type="matrix" values="${channel(0)}" result="r"/>
        <feColorMatrix in="SourceGraphic" type="matrix" values="${channel(1)}" result="g"/>
        <feColorMatrix in="SourceGraphic" type="matrix" values="${channel(2)}" result="b"/>
        <feOffset in="r" data-split="-1" result="ro"/>
        <feOffset in="b" data-split="1" result="bo"/>
        <feBlend in="ro" in2="g" mode="screen" result="rg"/>
        <feBlend in="rg" in2="bo" mode="screen"/>
      </filter>
      <filter id="book-split-light" x="-2%" y="-2%" width="104%" height="104%" color-interpolation-filters="sRGB">
        <feColorMatrix in="SourceGraphic" type="matrix" values="${absorb(0)}" result="r"/>
        <feColorMatrix in="SourceGraphic" type="matrix" values="${absorb(1)}" result="g"/>
        <feColorMatrix in="SourceGraphic" type="matrix" values="${absorb(2)}" result="b"/>
        <feOffset in="r" data-split="-1" result="ro"/>
        <feOffset in="b" data-split="1" result="bo"/>
        <feBlend in="ro" in2="g" mode="multiply" result="rg"/>
        <feBlend in="rg" in2="bo" mode="multiply"/>
      </filter>
    </defs>
    <g data-split-group filter="url(#book-split-dark)">
      <rect class="edge" x="0.5" y="0.5" width="${W - 1}" height="${H - 1}"/>
      <g class="book-under" mask="url(#book-revealed)">${underMarkup()}</g>
      <g mask="url(#book-under-strip)">
        <path class="edge" data-fold="top"/>
        <g clip-path="url(#book-top)">${printMarkup(true)}</g>
      </g>
      <g mask="url(#book-under-flap)">
        <path class="edge" data-fold="strip"/>
      </g>
      <g data-fold-flap>
        <path class="edge" data-fold="flap-sheet"/>
        <g clip-path="url(#book-flap)">${printMarkup(false)}</g>
      </g>
      <g class="ink-fill" text-anchor="end" aria-hidden="true">
        <text x="${W - 30}" y="${H - 62}" font-size="22">BLAKE MOODY</text>
        <text x="${W - 30}" y="${H - 32}" font-size="22">moody.mx</text>
      </g>
    </g>`;
}

export interface BookArt {
  update: () => void;
  dispose: () => void;
}

export function createBookArt(container: HTMLElement, params: BookArtParams): BookArt {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'book');
  // a group rather than an image, so the links printed on the cover stay reachable
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'Cover: Blake Moody, moody.mx');
  svg.innerHTML = bookMarkup();
  const under = svg.querySelector<SVGGElement>('.book-under')!;
  // lay the links out along their baseline once the face's real widths are known
  const layoutLinks = () => {
    let x = UNDER.links.x;
    svg.querySelectorAll<SVGAElement>('.book-under__link').forEach((link, index) => {
      if (index % UNDER.links.perRow === 0) x = UNDER.links.x;
      const text = link.querySelector('text')!;
      const hit = link.querySelector('rect')!;
      text.setAttribute('x', String(x));
      const width = text.getComputedTextLength() || text.textContent!.length * UNDER.links.size * 0.55;
      hit.setAttribute('x', String(x - 4));
      hit.setAttribute('width', String(width + 8));
      x += width + UNDER.links.gap;
    });
  };
  requestAnimationFrame(layoutLinks);
  void document.fonts.ready.then(() => requestAnimationFrame(layoutLinks));
  // light ink adds channels on the dark print; on paper the ink subtracts them instead
  const splitGroup = svg.querySelector<SVGGElement>('[data-split-group]')!;
  container.append(svg);

  const offsets = svg.querySelectorAll<SVGFEOffsetElement>('feOffset[data-split]');
  const nodes = {
    top: svg.querySelectorAll<SVGPathElement>('[data-fold="top"]'),
    strip: svg.querySelectorAll<SVGPathElement>('[data-fold="strip"]'),
    flapSheet: svg.querySelectorAll<SVGPathElement>('[data-fold="flap-sheet"]'),
    flap: svg.querySelectorAll<SVGElement>('[data-fold-flap]'),
  };
  let unitsPerPx = 1;

  // fold state: `unfold` swings crease 2 onto crease 1 (0 folded, 1 flat); `tilt` and `nudge` follow the pointer
  const target = { unfold: 0, tilt: 0, nudge: 0 };
  const current = { unfold: 0, tilt: 0, nudge: 0 };
  let frame = 0;
  let last = 0;

  const drawFold = () => {
    const t = current.unfold;
    const crease1: Line = { at: [CREASE_1.at[0], CREASE_1.at[1] + current.nudge], angle: CREASE_1.angle + current.tilt };
    const at2: [number, number] = [CREASE_2.at[0], CREASE_2.at[1] + current.nudge];
    // as crease 2 closes onto crease 1 the strip narrows to nothing and the double reflection becomes the
    // identity, so the flap swings back into the sheet without any outline breaking physical sense
    const rad = (crease1.angle * Math.PI) / 180;
    const along = (at2[0] - crease1.at[0]) * Math.cos(rad) + (at2[1] - crease1.at[1]) * Math.sin(rad);
    const foot: [number, number] = [crease1.at[0] + along * Math.cos(rad), crease1.at[1] + along * Math.sin(rad)];
    const crease2: Line = {
      at: [at2[0] + (foot[0] - at2[0]) * t, at2[1] + (foot[1] - at2[1]) * t],
      angle: CREASE_2.angle + current.tilt * 1.6 + (crease1.angle - CREASE_2.angle - current.tilt * 1.6) * t,
    };
    const fold = t > 0.985 ? flatSheet(crease1) : zFold(SHEET, crease1, crease2);
    nodes.top.forEach((node) => node.setAttribute('d', fold.top));
    nodes.strip.forEach((node) => node.setAttribute('d', fold.strip));
    nodes.flapSheet.forEach((node) => node.setAttribute('d', fold.flapOnSheet));
    nodes.flap.forEach((node) => node.setAttribute('transform', fold.flapTransform));
    // once the paper has swung back over them the links are gone, so they leave the tab order too
    under.style.visibility = t > 0.4 ? 'hidden' : '';
  };

  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    const follow = 1 - Math.exp(-dt * 7);
    current.unfold += (target.unfold - current.unfold) * follow;
    current.tilt += (target.tilt - current.tilt) * follow * 0.6;
    current.nudge += (target.nudge - current.nudge) * follow * 0.6;
    drawFold();
    const settled = Math.abs(target.unfold - current.unfold) < 0.0005 && Math.abs(target.tilt - current.tilt) < 0.002 && Math.abs(target.nudge - current.nudge) < 0.05;
    if (settled) Object.assign(current, target);
    frame = settled ? 0 : requestAnimationFrame(tick);
    if (settled) drawFold();
  };

  const animate = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const onScroll = () => {
    if (prefersReducedMotion()) return;
    const height = container.getBoundingClientRect().height || innerHeight;
    const progress = Math.min(1, Math.max(0, scrollY / (height * 0.7)));
    // smoothstep so the paper eases off its crease and settles flat
    target.unfold = progress * progress * (3 - 2 * progress);
    animate();
  };

  const onPointer = (event: PointerEvent) => {
    if (prefersReducedMotion() || event.pointerType === 'touch') return;
    const x = event.clientX / innerWidth - 0.5;
    const y = event.clientY / innerHeight - 0.5;
    target.tilt = x * 3;
    target.nudge = y * 26;
    animate();
  };

  const onLeave = () => {
    target.tilt = 0;
    target.nudge = 0;
    animate();
  };

  const update = () => {
    svg.style.display = params.visible ? '' : 'none';
    const dark = document.documentElement.dataset.theme !== 'light';
    splitGroup.setAttribute('filter', `url(#book-split-${dark ? 'dark' : 'light'})`);
    svg.style.mixBlendMode = dark ? 'normal' : 'multiply';
    // filter offsets live in viewbox units, so convert the css-pixel split
    offsets.forEach((node) => node.setAttribute('dx', String(Number(node.dataset.split) * params.split * unitsPerPx)));
  };

  const observer = new ResizeObserver(([entry]) => {
    unitsPerPx = W / Math.max(1, entry.contentRect.width);
    update();
  });
  observer.observe(svg);
  drawFold();
  onScroll();
  update();
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('pointermove', onPointer, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);

  return {
    update,
    dispose: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      removeEventListener('scroll', onScroll);
      removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      svg.remove();
    },
  };
}
