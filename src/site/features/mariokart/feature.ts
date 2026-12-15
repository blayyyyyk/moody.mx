import { ArrowUpRight } from 'lucide';
import { h, icon, svgNs } from '../../lib/dom';
import { ringType, tape } from '../../components/poster';
import { chapter, storyGrid } from '../common';
import telemetry from '../../content/mariokart-telemetry.json';
import { heroStage, kartStill, mathPlates } from './figures';
import { ABLATIONS, CENTRAL, HYPOTHESIS, LAVALLE, LINKS, QUESTION, QUESTION_PLAIN, SENSES, SETUP, SINCE, STATIONS, TILES, type Tile } from './story';

// Feature 01: MarI/O Kart told as a research story, chapter by chapter, in the Publications poster's
// voice (thin serif display, monospace fine print on tape) with other POSUTĀ POSTER spreads mixed in.

const external = { target: '_blank', rel: 'noopener noreferrer' };

// I — question, laid out like the Publications poster: serif words in the corners, the object in the middle
function question(): HTMLElement {
  const corners = ['How little', 'does a kart', 'need to', 'see?'];
  return h(
    'div',
    { class: 'kq' },
    h(
      'div',
      { class: 'kq__stage' },
      ...corners.map((word, i) => h('span', { class: `kq__corner kq__corner--${i}`, 'aria-hidden': 'true' }, word)),
      h('div', { class: 'kq__object' }, heroStage()),
    ),
    h(
      'div',
      { class: 'kq__foot' },
      h('p', { class: 'kq__kicker' }, tape('Feature 01'), tape('CHI PLAY 2027 · in preparation'), tape('First author')),
      h('h3', { class: 'kq__title', id: 'project-mariokart-title' }, 'MarI/O Kart'),
      h('p', { class: 'kq__question' }, QUESTION),
      h('p', { class: 'kq__plain' }, tape(QUESTION_PLAIN)),
      h(
        'nav',
        { class: 'kq__links', 'aria-label': 'Related work' },
        h('a', { class: 'ink-button', href: LINKS.snake }, 'Where this started: Snake-ML →'),
        h('a', { class: 'ink-button ink-button--ghost', href: LINKS.paper }, 'Read the Snake-ML paper ↗'),
      ),
    ),
  );
}

// II — the story so far as a numbered grid, after the book's contents spreads
function tileArt(tile: Tile): Node {
  switch (tile.art) {
    case 'kart':
      return h('div', { class: 'tile-art tile-art--kart' }, kartStill());
    case 'pixels':
      return h('div', { class: 'tile-art tile-art--pair', 'aria-hidden': 'true' }, h('i', { class: 'swatch swatch--checker' }), h('i', { class: 'swatch swatch--line' }));
    case 'hatch':
      return h('div', { class: 'tile-art', 'aria-hidden': 'true' }, h('i', { class: 'swatch swatch--hatch swatch--wide' }));
    case 'laps':
      return h('div', { class: 'tile-art tile-art--laps', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {}));
    case 'times': {
      // bar lengths proportional to race time: 1:27 = 87 s, 1:16 = 76 s
      const bar = (who: string, label: string, seconds: number, className: string) =>
        h('div', { class: className }, h('span', {}, who), h('span', {}, h('b', {}, label), h('i', { style: `width:${((seconds / 87) * 100).toFixed(1)}%` })));
      return h(
        'div',
        { class: 'tile-art tile-art--times', role: 'img', 'aria-label': 'Race times: hierarchical agent 1:27, human world record 1:16' },
        bar('Agent', '1:27', 87, 'is-agent'),
        bar('World record', '1:16', 76, 'is-human'),
      );
    }
    case 'receipt':
      return h(
        'div',
        { class: 'tile-art tile-art--receipt', 'aria-hidden': 'true' },
        h('p', {}, h('span', {}, 'RL best'), h('span', {}, '85.103 s')),
        h('p', {}, h('span', {}, 'Imitation'), h('span', {}, '74.872 s')),
        h('p', {}, h('span', {}, 'Robustness'), h('span', {}, '3 / 9')),
      );
    case 'strip': {
      const strip = h('div', { class: 'tile-art tile-art--strip', 'aria-hidden': 'true' });
      // curved stretches shaded across a third of the strip; the slowdown ticks fall inside them
      [[0.06, 0.17], [0.4, 0.51], [0.7, 0.81]].forEach(([a, b]) => strip.append(h('i', { style: `left:${a * 100}%;width:${(b - a) * 100}%` })));
      return strip;
    }
    default: {
      const svg = document.createElementNS(svgNs, 'svg');
      svg.setAttribute('viewBox', '0 0 160 60');
      svg.setAttribute('class', 'tile-art tile-art--svg');
      svg.setAttribute('aria-hidden', 'true');
      const drawings: Record<string, string> = {
        middle: '<path d="M8 30H152" class="thin"/><path d="M8 22V38M152 22V38"/><rect x="72" y="18" width="16" height="24" class="spot"/><text x="8" y="56">pixels</text><text x="152" y="56" text-anchor="end">nothing</text>',
        snake: '<rect x="14" y="26" width="10" height="10"/><rect x="26" y="26" width="10" height="10"/><rect x="38" y="26" width="10" height="10"/><rect x="50" y="26" width="10" height="10" class="spot"/><path d="M60 31H120" class="dash"/><rect x="122" y="27" width="8" height="8" class="spot"/><path d="M55 26V6" class="dash"/><path d="M55 36V56" class="dash"/>',
        stray: '<path d="M6 40C40 40 70 38 100 30S140 14 154 10" class="thin"/><path d="M6 40C40 40 70 40 96 42" /><path d="M96 42C112 44 124 52 132 58" class="dash spot-stroke"/>',
        months: '<path d="M6 44H150" class="thin"/><rect x="6" y="24" width="18" height="20" class="spot"/><text x="6" y="58">lessons</text>' + Array.from({ length: 24 }, (_, i) => `<path d="M${40 + i * 4.6} 44V${18 + (i % 5) * 3}" class="thin"/>`).join('') + '<text x="150" y="10" text-anchor="end">millions of examples</text>',
        dims: '<rect x="10" y="12" width="36" height="36"/><path d="M18 30l7 8 14-16" class="spot-stroke"/><path d="M92 20h30v30H92zM104 10h30v30h-30zM92 20l12-10M122 20l12-10M122 50l12-10M92 50l12-10" class="thin"/><path d="M140 14l14 14M154 14l-14 14" class="spot-stroke"/>',
        times: '',
        receipt: '',
      };
      svg.innerHTML = drawings[tile.art] ?? '';
      return svg;
    }
  }
}

// IV — the machine, after the "Zero Factory" poster's chain of parts
function pipeline(): HTMLElement {
  return h(
    'ol',
    { class: 'pipeline' },
    ...STATIONS.map((station, index) =>
      h(
        'li',
        { class: `station station--${station.id}` },
        h('span', { class: 'station__no', 'aria-hidden': 'true' }, String(index + 1)),
        h('h5', {}, station.title),
        h('p', {}, tape(station.body)),
        station.id === 'senses'
          ? h(
              'ul',
              { class: 'senses' },
              ...SENSES.map((sense) => h('li', {}, sense.fig ? h('a', { href: `#${sense.fig}` }, sense.label) : h('span', {}, sense.label))),
            )
          : null,
        station.id === 'buttons'
          ? h('div', { class: 'keys', 'aria-hidden': 'true' }, ...['A', '←', '→', 'R'].map((key) => h('kbd', {}, key)))
          : null,
      ),
    ),
    h('li', { class: 'pipeline__loop', 'aria-hidden': 'true' }, '↺ the game advances two frames, then the loop runs again'),
  );
}

// VI — where the seconds leak, from real telemetry
export function gapChart(): HTMLElement {
  const W = 1000;
  const H = 360;
  const pad = { l: 64, r: 24, t: 24, b: 46 };
  const max = Math.ceil(Math.max(...telemetry.gap.map(([, g]) => g)) / 2) * 2;
  const x = (p: number) => pad.l + p * (W - pad.l - pad.r);
  const y = (g: number) => H - pad.b - (g / max) * (H - pad.t - pad.b);
  const line = telemetry.gap.map(([p, g], i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)} ${y(Math.max(0, g)).toFixed(1)}`).join('');
  const area = `${line}L${x(1)} ${y(0)}L${x(0)} ${y(0)}Z`;
  const final = telemetry.gap.at(-1)![1];
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'gap-chart');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Time behind the speedrunner's line across the race. The gap grows steadily to ${final.toFixed(1)} seconds by the finish, rising fastest in stretches of each lap.`);
  const ticks = Array.from({ length: max / 2 + 1 }, (_, i) => i * 2);
  svg.innerHTML = `<defs><pattern id="gap-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.4" height="8" class="gap-chart__hatch"/></pattern></defs>
    ${ticks.map((t) => `<path class="gap-chart__grid" d="M${pad.l} ${y(t)}H${W - pad.r}"/><text class="gap-chart__tick" x="${pad.l - 10}" y="${y(t) + 5}" text-anchor="end">${t}s</text>`).join('')}
    ${telemetry.laps.map((p, i) => `<path class="gap-chart__lap" d="M${x(p)} ${pad.t}V${H - pad.b}"/><text class="gap-chart__tick" x="${x(p) + 8}" y="${pad.t + 14}">lap ${i + 2}</text>`).join('')}
    <text class="gap-chart__tick" x="${x(0) + 8}" y="${pad.t + 14}">lap 1</text>
    <path class="gap-chart__area" d="${area}" fill="url(#gap-hatch)"/>
    <path class="gap-chart__line" d="${line}"/>
    <rect class="gap-chart__end" x="${x(1) - 7}" y="${y(final) - 7}" width="14" height="14"/>
    <text class="gap-chart__final" x="${x(1) - 16}" y="${y(final) + 6}" text-anchor="end">+${final.toFixed(1)} s</text>
    <text class="gap-chart__tick" x="${x(0)}" y="${H - 14}">start</text><text class="gap-chart__tick" x="${x(1)}" y="${H - 14}" text-anchor="end">finish</text>
    <text class="gap-chart__tick" x="${x(0.5)}" y="${H - 14}" text-anchor="middle">race progress →</text>`;
  return h(
    'figure',
    { class: 'plate plate--wide', id: 'fig-gap' },
    h('div', { class: 'plate__stage' }, svg),
    h('figcaption', { class: 'plate__head' }, h('span', {}, 'Fig. 7'), h('span', {}, 'Where the seconds leak'), h('span', {}, 'Real telemetry')),
    h(
      'p',
      { class: 'plate__caption' },
      tape(
        `How far behind the agent is at each point of the race, comparing ${telemetry.agent.label} (${telemetry.agent.seconds} s) with ${telemetry.human.label} (${telemetry.human.seconds} s). Flat stretches mean it keeps pace; steep ones are where time leaks.`,
      ),
    ),
    h('p', { class: 'plate__callout' }, h('b', {}, '95%'), tape(' of the agent’s slowdowns came on curved or winding stretches, only '), h('b', {}, '33%'), tape(' of the track.')),
  );
}

function ablationMatrix(): HTMLElement {
  const label = { none: 'No real progress', stall: 'Stalls off the expert path', finish: 'Finished all 3 laps' } as const;
  return h(
    'figure',
    { class: 'ablation' },
    h(
      'table',
      {},
      h('caption', {}, 'What changed, and how far the kart got. The senses were the same in every row.'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Optimizer'), h('th', { scope: 'col' }, 'Variant'), h('th', { scope: 'col' }, 'Outcome'))),
      h(
        'tbody',
        {},
        ...ABLATIONS.map((row) =>
          h(
            'tr',
            { 'data-outcome': row.outcome },
            h('th', { scope: 'row' }, row.method),
            h('td', {}, row.variant),
            h('td', {}, h('span', { class: `outcome outcome--${row.outcome}` }, h('i', { 'aria-hidden': 'true' }), label[row.outcome])),
          ),
        ),
      ),
    ),
  );
}

function results(): HTMLElement {
  return h(
    'div',
    { class: 'kart-results' },
    h(
      'div',
      { class: 'kart-setup' },
      h('h5', {}, tape('Setup')),
      h('dl', {}, ...SETUP.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
    ),
    ablationMatrix(),
    gapChart(),
    h(
      'div',
      { class: 'record' },
      h('p', { class: 'record__kicker' }, tape('Hierarchical agent'), tape('Figure-8 Circuit')),
      ringType('1:27', { family: 'Space Grotesk', weight: 600, letterSpacing: 0.01, rings: [0.2, 0.15, 0.1, 0.05], solid: true, className: 'record__agent', label: 'Agent: 1 minute 27 seconds' }),
      h('p', { class: 'record__gap' }, h('span', { class: 'tape tape--accent' }, 'within 11 seconds')),
      ringType('1:16', { family: 'Space Grotesk', weight: 600, letterSpacing: 0.01, rings: [0.032, 0.014], className: 'record__human', label: 'Human world record: 1 minute 16 seconds' }),
      h('p', { class: 'record__kicker' }, tape('Human world record')),
    ),
    h(
      'div',
      { class: 'receipt', role: 'group', 'aria-label': 'Since then' },
      h('p', { class: 'receipt__head' }, 'SINCE THEN', h('span', {}, 'marIOkart reports, Dec 2026')),
      ...SINCE.map((item) => h('div', { class: 'receipt__row' }, h('b', {}, item.figure), h('span', {}, h('strong', {}, item.title), item.note))),
      h('p', { class: 'receipt__total' }, h('span', {}, 'Fast once'), h('span', {}, '≠'), h('span', {}, 'robust')),
    ),
  );
}

function transition(): HTMLElement {
  return h(
    'div',
    { class: 'kart-next' },
    ringType('WHEN IS LESS ENOUGH?', { family: 'Space Grotesk', weight: 600, letterSpacing: 0.01, rings: [0.032, 0.014], className: 'kart-next__ring', label: 'When is less enough?' }),
    h('p', { class: 'kart-next__question' }, CENTRAL),
    h('p', { class: 'kart-next__context' }, tape(LAVALLE)),
    h(
      'nav',
      { class: 'kq__links', 'aria-label': 'Continue' },
      h('a', { class: 'ink-button', href: LINKS.snake }, 'Would PPO rescue Snake-ML beyond 2D? →'),
      h('a', { class: 'ink-button ink-button--ghost', href: LINKS.video, ...external }, 'Watch a run', icon(ArrowUpRight, 16)),
      h('a', { class: 'ink-button ink-button--ghost', href: LINKS.repo, ...external }, 'Code', icon(ArrowUpRight, 16)),
    ),
  );
}

export function mariokartFeature(): HTMLElement {
  return h(
    'article',
    { class: 'feature feature--kart', id: 'project-mariokart', 'aria-labelledby': 'project-mariokart-title' },
    h('div', { class: 'feature__runhead', 'aria-hidden': 'true' }, h('span', {}, 'Feature 01 · MarI/O Kart'), h('span', { class: 'runhead__rule' }), h('span', {}, 'Mario Kart DS · reinforcement learning')),
    chapter('I', 'Context & question', 'How little does a kart need to see?'),
    question(),
    chapter('II', 'The story so far', 'Twelve steps from a driver’s license to a race track'),
    storyGrid(TILES, 'kart', tileArt),
    chapter('III', 'Hypothesis', 'Same eyes, better driver'),
    h(
      'div',
      { class: 'hypothesis' },
      ringType('SAME EYES,', { family: 'Space Grotesk', weight: 600, letterSpacing: 0.01, rings: [0.032, 0.014], className: 'hypothesis__ring' }),
      ringType('BETTER DRIVER.', { family: 'Space Grotesk', weight: 600, letterSpacing: 0.01, rings: [0.032, 0.014], className: 'hypothesis__ring hypothesis__ring--offset' }),
      h('p', {}, tape(HYPOTHESIS)),
    ),
    chapter('IV', 'System design', 'From the game’s memory to the buttons, about thirty times a second'),
    pipeline(),
    chapter('V', 'The math, drawn', 'What the kart actually computes'),
    h('div', { class: 'plates' }, ...mathPlates()),
    chapter('VI', 'Experiments & results', 'Same senses, different teachers'),
    results(),
    chapter('VII', 'What it leaves open', 'The question that comes next'),
    transition(),
  );
}
