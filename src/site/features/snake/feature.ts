import { ArrowUpRight } from 'lucide';
import { h, icon, svgNs } from '../../lib/dom';
import { ringType, seeded, tape } from '../../components/poster';
import { chapter, storyGrid, type StoryTile } from '../common';
import { snakeHero, snakePlates } from './figures';
import { BENCH, GA_STEPS, HYPOTHESIS, LINKS, LOOP_STEPS, NEXT, OPEN, QUESTION, QUESTION_PLAIN, SETUP, TILES } from './story';

// Feature 02: Snake-ML as a research story, using the same chapter grammar as MarI/O Kart.

const external = { target: '_blank', rel: 'noopener noreferrer' };

function question(): HTMLElement {
  const corners = ['How few', 'numbers', 'steer a', 'snake?'];
  return h(
    'div',
    { class: 'kq kq--snake' },
    h(
      'div',
      { class: 'kq__stage' },
      ...corners.map((word, i) => h('span', { class: `kq__corner kq__corner--${i}`, 'aria-hidden': 'true' }, word)),
      h('div', { class: 'kq__object' }, snakeHero()),
    ),
    h(
      'div',
      { class: 'kq__foot' },
      h('p', { class: 'kq__kicker' }, tape('Feature 02'), tape('Frontiers in Bioinformatics · 2026'), tape('First author')),
      h('h3', { class: 'kq__title', id: 'project-snake-ml-title' }, 'Snake-ML'),
      h('p', { class: 'kq__question' }, QUESTION),
      h('p', { class: 'kq__plain' }, tape(QUESTION_PLAIN)),
      h(
        'nav',
        { class: 'kq__links', 'aria-label': 'Related work' },
        h('a', { class: 'ink-button', href: LINKS.paper }, 'Read the paper ↗'),
        h('a', { class: 'ink-button ink-button--ghost', href: LINKS.kart }, 'Where it led: MarI/O Kart →'),
      ),
    ),
  );
}

function tileArt(tile: StoryTile): Node {
  const svg = (inner: string, label?: string) => {
    const el = document.createElementNS(svgNs, 'svg');
    el.setAttribute('viewBox', '0 0 160 60');
    el.setAttribute('class', 'tile-art tile-art--svg');
    if (label) {
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', label);
    } else el.setAttribute('aria-hidden', 'true');
    el.innerHTML = inner;
    return el;
  };
  switch (tile.art) {
    case 'grow':
      // grid cells needed for a coarse map: 4, 16, 64 … versus three readings per dimension
      return svg('<rect x="6" y="40" width="8" height="8"/><rect x="22" y="32" width="16" height="16"/><rect x="46" y="16" width="32" height="32"/><path d="M90 48H154" class="thin"/><rect x="92" y="40" width="8" height="8" class="spot"/><rect x="104" y="40" width="8" height="8" class="spot"/><rect x="116" y="40" width="8" height="8" class="spot"/><text x="6" y="12">2D 3D 4D</text>');
    case 'local':
      return svg('<rect x="70" y="24" width="12" height="12" class="spot"/><path d="M76 30H140M76 30H12M76 30V2M76 30V58" class="dash"/><path d="M140 22V38M12 22V38" />');
    case 'invariant':
      return svg('<g><rect x="12" y="20" width="10" height="10"/><rect x="40" y="10" width="8" height="8" class="spot"/><path d="M22 25L40 14" class="dash"/></g><g transform="rotate(35 120 30)"><rect x="92" y="22" width="10" height="10"/><rect x="120" y="12" width="8" height="8" class="spot"/><path d="M102 27L120 16" class="dash"/></g><text x="66" y="56">=</text>');
    case 'planes':
      return svg('<path d="M80 50V8" class="spot-stroke"/><path d="M80 50L140 40M80 50L22 36" class="thin"/><path d="M80 30A20 20 0 0 1 100 46" class="spot-stroke"/><path d="M80 30A20 20 0 0 0 62 44" /><text x="84" y="10">u</text>');
    case 'net': {
      const nodes = (n: number, x: number) => Array.from({ length: n }, (_, i) => [x, 6 + ((i + 0.5) / n) * 48]);
      const a = nodes(8, 10);
      const b = nodes(12, 80);
      const c = nodes(2, 150);
      const links = [...a.flatMap((p) => b.map((q) => [p, q])), ...b.flatMap((p) => c.map((q) => [p, q]))].map(([p, q]) => `M${p[0]} ${p[1]}L${q[0]} ${q[1]}`).join('');
      return svg(`<path d="${links}" class="thin" stroke-width="0.4"/>${[...a, ...b, ...c].map(([x, y]) => `<rect x="${x - 2}" y="${y - 2}" width="4" height="4" class="spot"/>`).join('')}`);
    }
    case 'evolve':
      return svg('<rect x="10" y="10" width="40" height="10"/><rect x="10" y="30" width="40" height="10" class="spot"/><path d="M50 15C70 15 70 25 90 25M50 35C70 35 70 25 90 25" class="thin"/><rect x="90" y="20" width="20" height="10"/><rect x="110" y="20" width="20" height="10" class="spot"/><path d="M138 18l6 6M144 18l-6 6" class="spot-stroke"/>');
    case 'browser':
      return svg('<rect x="10" y="8" width="140" height="46"/><path d="M10 18H150"/><rect x="16" y="11" width="4" height="4" class="spot"/><path d="M24 44C50 24 70 50 96 30S134 24 144 34" class="spot-stroke"/>');
    case 'gpu':
      return svg('<rect x="6" y="14" width="58" height="34"/><rect x="96" y="14" width="58" height="34"/><path d="M64 31H96" class="spot-stroke"/><text x="10" y="10">trainer</text><text x="150" y="10" text-anchor="end">renderer</text><text x="80" y="58" text-anchor="middle">one context</text>');
    case 'yes':
      return svg('<rect x="10" y="10" width="40" height="40"/><path d="M18 30l8 10 18-22" class="spot-stroke"/>');
    case 'no':
      return svg('<path d="M10 20h30v30H10zM22 10h30v30H22zM10 20l12-10M40 20l12-10M40 50l12-10M10 50l12-10" class="thin"/><path d="M70 20l20 20M90 20L70 40" class="spot-stroke"/>');
    case 'fork':
      return svg('<path d="M10 30H70" /><path d="M70 30L140 10M70 30L140 50" class="thin"/><text x="144" y="14">optimizer</text><text x="144" y="54">senses</text><rect x="64" y="25" width="10" height="10" class="spot"/>');
    default:
      return svg('<path d="M10 40H40V20H70V40H100" /><rect x="96" y="34" width="10" height="10" class="spot"/><rect x="130" y="16" width="8" height="8" class="spot"/>');
  }
}

// IV — two loops and the shared texture
function loopRing(title: string, steps: readonly (readonly [string, string])[], className: string): HTMLElement {
  return h(
    'figure',
    { class: `loop ${className}` },
    h('figcaption', {}, h('span', { class: 'loop__title' }, title), h('span', { class: 'loop__repeat' }, '↻ repeat')),
    h('ol', {}, ...steps.map(([name, text], i) => h('li', { style: `--i:${i}` }, h('b', {}, `${i + 1}`), h('h5', {}, name), h('p', {}, tape(text))))),
  );
}

function textureGrid(): HTMLElement {
  const random = seeded('uwc texture');
  const rows = 9;
  const cols = 10;
  const grid = h('div', { class: 'texels', role: 'img', 'aria-label': 'A grid of coloured pixels: each row is one snake, each pixel one body part, its colour the part’s position' });
  for (let r = 0; r < rows; r++) {
    const length = 3 + Math.floor(random() * 8);
    let p = [random(), random(), random()];
    for (let c = 0; c < cols; c++) {
      const cell = h('i', {});
      if (c < length) {
        p = p.map((v) => Math.min(1, Math.max(0, v + (random() - 0.5) * 0.14)));
        cell.style.background = `rgb(${p.map((v) => Math.round(v * 255)).join(' ')})`;
        if (c === 0) cell.classList.add('is-head');
      }
      grid.append(cell);
    }
  }
  return h(
    'figure',
    { class: 'uwc' },
    h(
      'div',
      { class: 'uwc__lanes' },
      h('div', { class: 'uwc__lane uwc__lane--before' }, h('p', {}, tape('Before')), h('div', { class: 'uwc__flow' }, h('span', {}, 'Trainer GPU'), h('i', {}, '→'), h('span', { class: 'is-cpu' }, 'CPU copy'), h('i', {}, '→'), h('span', {}, 'Renderer GPU'))),
      h('div', { class: 'uwc__lane uwc__lane--after' }, h('p', {}, tape('After · unified WebGL context')), h('div', { class: 'uwc__flow' }, h('span', {}, 'Trainer'), h('i', {}, '⇄'), h('span', {}, 'Renderer'), h('em', {}, 'one GPU memory'))),
    ),
    grid,
    h(
      'figcaption',
      {},
      tape('Each row is one snake and each pixel one body part, head first. A pixel holds four 32-bit numbers, so the trainer’s tensor is already a picture the renderer can read. Nothing has to leave the GPU.'),
    ),
  );
}

// VI — benchmark chart from Tables 2 and 3
export function benchChart(): HTMLElement {
  const W = 1000;
  const H = 400;
  const pad = { l: 70, r: 170, t: 30, b: 50 };
  const xs = BENCH.snakes;
  const x = (n: number) => pad.l + ((n - xs[0]) / (xs.at(-1)! - xs[0])) * (W - pad.l - pad.r);
  const y = (ms: number) => H - pad.b - (ms / 3000) * (H - pad.t - pad.b);
  const path = (values: number[]) => values.map((v, i) => `${i ? 'L' : 'M'}${x(xs[i]).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const series = [
    { key: 'cloud', label: 'Cloud', values: BENCH.cloud, cls: 'is-cloud' },
    { key: 'edge', label: 'Browser', values: BENCH.edge, cls: 'is-edge' },
    { key: 'uwc', label: 'Shared GPU', values: BENCH.uwc, cls: 'is-uwc' },
  ];
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'bench');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Time per update against the number of snakes: the cloud version climbs from 430 to 2,766 milliseconds, the browser version from 107 to 617, and the shared-context version stays between 75 and 103.');
  svg.innerHTML = `${[0, 500, 1000, 1500, 2000, 2500, 3000].map((t) => `<path class="bench__grid" d="M${pad.l} ${y(t)}H${W - pad.r}"/><text class="bench__tick" x="${pad.l - 10}" y="${y(t) + 5}" text-anchor="end">${t.toLocaleString('en')}</text>`).join('')}
    ${[300, 700, 1100, 1500, 1900].map((n) => `<text class="bench__tick" x="${x(n)}" y="${H - 22}" text-anchor="middle">${n.toLocaleString('en')}</text>`).join('')}
    <text class="bench__tick" x="${pad.l}" y="${H - 4}">snakes training at once →</text><text class="bench__tick" x="${pad.l - 10}" y="${pad.t - 8}" text-anchor="end">ms</text>
    ${series.map((s) => `<path class="bench__line ${s.cls}" d="${path(s.values)}"/>${s.values.map((v, i) => `<rect class="bench__dot ${s.cls}" x="${x(xs[i]) - 4}" y="${y(v) - 4}" width="8" height="8"/>`).join('')}<text class="bench__label ${s.cls}" x="${x(xs.at(-1)!) + 14}" y="${y(s.values.at(-1)!) + 5}">${s.label}</text>`).join('')}`;
  const table = h(
    'table',
    { class: 'sr-only' },
    h('caption', {}, 'Milliseconds per update (paper Tables 2 and 3)'),
    h('thead', {}, h('tr', {}, h('th', {}, 'Snakes'), h('th', {}, 'Cloud'), h('th', {}, 'Browser'), h('th', {}, 'Shared context'))),
    h('tbody', {}, ...xs.map((n, i) => h('tr', {}, h('td', {}, String(n)), h('td', {}, String(BENCH.cloud[i])), h('td', {}, String(BENCH.edge[i])), h('td', {}, String(BENCH.uwc[i]))))),
  );
  return h(
    'figure',
    { class: 'plate', id: 'fig-snake-bench' },
    h('div', { class: 'plate__stage' }, svg, table),
    h('figcaption', { class: 'plate__head' }, h('span', {}, 'Fig. 6'), h('span', {}, 'Faster with every snake'), h('span', {}, 'Tables 2 & 3')),
    h('p', { class: 'plate__caption' }, tape('Time for one update of every game, as more snakes train at once. Running in the browser cuts it about fourfold. Sharing one GPU context keeps it nearly flat, so the advantage grows with the population.')),
  );
}

function results(): HTMLElement {
  return h(
    'div',
    { class: 'snake-results' },
    h('div', { class: 'kart-setup' }, h('h5', {}, tape('Setup')), h('dl', {}, ...SETUP.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))))),
    benchChart(),
    h(
      'div',
      { class: 'speedups' },
      h(
        'div',
        { class: 'record' },
        h('p', { class: 'record__kicker' }, tape('Browser vs. cloud')),
        ringType('4.58×', { family: 'Space Grotesk', weight: 600, letterSpacing: 0.01, rings: [0.2, 0.15, 0.1, 0.05], solid: true, className: 'record__agent record__agent--blue', label: '4.58 times faster' }),
        h('p', { class: 'record__kicker' }, tape('average 4.03×')),
      ),
      h(
        'div',
        { class: 'record' },
        h('p', { class: 'record__kicker' }, tape('Shared GPU context vs. cloud')),
        ringType('31.97×', { family: 'Space Grotesk', weight: 600, letterSpacing: 0.01, rings: [0.2, 0.15, 0.1, 0.05], solid: true, className: 'record__agent', label: '31.97 times faster' }),
        h('p', { class: 'record__kicker' }, tape('average 15.97× · up to 7.13× over the browser build')),
      ),
    ),
    h(
      'div',
      { class: 'verdict' },
      h('div', { class: 'verdict__cell verdict__cell--yes' }, h('span', {}, '2D'), h('b', {}, '✓'), h('p', {}, 'learns to navigate')),
      h('div', { class: 'verdict__cell verdict__cell--no' }, h('span', {}, 'N>2'), h('b', {}, '✗'), h('p', {}, 'fails to generalize')),
    ),
    h(
      'div',
      { class: 'receipt', role: 'group', 'aria-label': 'What the experiments settled' },
      h('p', { class: 'receipt__head' }, 'LEARNING', h('span', {}, 'genetic algorithms')),
      ...OPEN.map((item) => h('div', { class: 'receipt__row' }, h('b', {}, item.figure), h('span', {}, h('strong', {}, item.title), item.note))),
      h('p', { class: 'receipt__total' }, h('span', {}, 'Optimizer'), h('span', {}, 'or'), h('span', {}, 'senses?')),
    ),
  );
}

function transition(): HTMLElement {
  return h(
    'div',
    { class: 'kart-next' },
    ringType('OPTIMIZER OR SENSES?', { family: 'Space Grotesk', weight: 600, letterSpacing: 0.01, rings: [0.032, 0.014], className: 'kart-next__ring', label: 'Optimizer or senses?' }),
    h('p', { class: 'kart-next__question' }, NEXT),
    h(
      'nav',
      { class: 'kq__links', 'aria-label': 'Continue' },
      h('a', { class: 'ink-button', href: LINKS.kartResults }, 'What changing the optimizer did →'),
      h('a', { class: 'ink-button ink-button--ghost', href: LINKS.doi, ...external }, 'Paper (DOI)', icon(ArrowUpRight, 16)),
      h('a', { class: 'ink-button ink-button--ghost', href: LINKS.repo, ...external }, 'Code', icon(ArrowUpRight, 16)),
    ),
  );
}

export function snakeFeature(): HTMLElement {
  return h(
    'article',
    { class: 'feature feature--snake', id: 'project-snake-ml', 'aria-labelledby': 'project-snake-ml-title' },
    h('div', { class: 'feature__runhead', 'aria-hidden': 'true' }, h('span', {}, 'Feature 02 · Snake-ML'), h('span', { class: 'runhead__rule' }), h('span', {}, 'N-dimensional spatial reasoning')),
    chapter('I', 'Context & question', 'How few numbers can steer a snake?'),
    question(),
    chapter('II', 'The story so far', 'Twelve steps from a flat board to four dimensions'),
    storyGrid(TILES, 'snake', tileArt),
    chapter('III', 'Hypothesis', 'Few cues, any dimension'),
    h(
      'div',
      { class: 'hypothesis' },
      ringType('FEW CUES,', { family: 'Space Grotesk', weight: 600, letterSpacing: 0.01, rings: [0.032, 0.014], className: 'hypothesis__ring' }),
      ringType('ANY DIMENSION.', { family: 'Space Grotesk', weight: 600, letterSpacing: 0.01, rings: [0.032, 0.014], className: 'hypothesis__ring hypothesis__ring--offset hypothesis__ring--blue' }),
      h('p', {}, tape(HYPOTHESIS)),
    ),
    chapter('IV', 'System design', 'Two loops and one shared picture'),
    h('div', { class: 'snake-system' }, loopRing('Learning loop · each generation', GA_STEPS, 'loop--ga'), loopRing('Behaviour loop · each frame', LOOP_STEPS, 'loop--frame'), textureGrid()),
    chapter('V', 'The math, drawn', 'Geometry for any number of dimensions'),
    h('div', { class: 'plates' }, ...snakePlates()),
    chapter('VI', 'Experiments & results', 'Fast to train, hard to scale'),
    results(),
    chapter('VII', 'What it leaves open', 'The question MarI/O Kart picked up'),
    transition(),
  );
}
