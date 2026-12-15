import { h, prefersReducedMotion, scrollBehavior } from '../lib/dom';
import { EXPERIENCE, type ExperienceItem, type SectionInfo } from '../content';
import { posterSection, ringType, tape } from '../components/poster';
import { experienceLogo } from './experience-logos';

// After the anniversary calendar on pp. 240–241: a giant numeral overprints the outline of the one before
// it, each role's flat geometric org logo sits behind them, and a ruled timeline runs along the foot.
// The stage stays pinned while the roles scroll past; the numeral, the logo and the timeline follow.

const INKS = ['var(--red)', 'var(--blue)', 'var(--pink)', 'var(--yellow)', 'var(--green)'];

function months(period: string): [number, number] {
  const toIndex = (text: string) => {
    const match = text.trim().match(/^(\d{1,2})\.(\d{4})$/);
    if (match) return Number(match[2]) * 12 + Number(match[1]) - 1;
    const now = new Date();
    return now.getFullYear() * 12 + now.getMonth();
  };
  const [start, end = 'Present'] = period.split(/\s*[–-]\s*/);
  return [toIndex(start), toIndex(end)];
}

function timeline(entries: ExperienceItem[], onPick: (index: number) => void) {
  const spans = entries.map((entry) => months(entry.period));
  const first = Math.min(...spans.map(([start]) => start));
  const last = Math.max(...spans.map(([, end]) => end)) + 1;
  const firstYear = Math.floor(first / 12);
  const lastYear = Math.ceil(last / 12);
  const range = lastYear * 12 - firstYear * 12;
  const at = (month: number) => `${(((month - firstYear * 12) / range) * 100).toFixed(2)}%`;
  const bars = entries.map((entry, index) => {
    const [start, end] = spans[index];
    return h(
      'button',
      {
        type: 'button',
        class: 'xp-time__bar',
        style: `--from:${at(start)};--to:${at(end + 1)};--row:${index};--ink:${INKS[index % INKS.length]}`,
        'aria-label': `${entry.index}: ${entry.role} at ${entry.organization}, ${entry.period}`,
        onclick: () => onPick(index),
      },
      h('span', { class: 'xp-time__tag' }, entry.index),
    );
  });
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) =>
    h('span', { class: 'xp-time__year', style: `--at:${at((firstYear + i) * 12)}` }, String(firstYear + i)),
  );
  return { root: h('nav', { class: 'xp-time', 'aria-label': 'Experience timeline' }, h('div', { class: 'xp-time__bars' }, bars), h('div', { class: 'xp-time__rule' }, years)), bars };
}

export function experience(section: SectionInfo): HTMLElement {
  const slots: HTMLElement[] = [];
  let active = -1;

  const solids = EXPERIENCE.map((entry, index) => {
    const solid = ringType(entry.index, { family: 'Inter', weight: 400, rings: [0.004], solid: true, className: 'xp-numeral__solid' });
    solid.dataset.index = String(index);
    return solid;
  });
  const ghosts = EXPERIENCE.map((entry, index) => {
    const ghost = ringType(entry.index, { family: 'Inter', weight: 400, rings: [0.012], className: 'xp-numeral__ghost' });
    ghost.dataset.index = String(index);
    return ghost;
  });
  const papers = EXPERIENCE.map((entry, index) => {
    const node = experienceLogo(entry.id, INKS[index % INKS.length]);
    node.dataset.index = String(index);
    node.dataset.state = 'off';
    return node;
  });
  const caption = h('p', { class: 'xp-caption', 'aria-hidden': 'true' });

  const pick = (index: number) => slots[index]?.scrollIntoView({ behavior: scrollBehavior(), block: 'center' });
  const time = timeline(EXPERIENCE, pick);

  const setActive = (index: number) => {
    if (index === active) return;
    const previous = active;
    active = index;
    solids.forEach((node, i) => (node.dataset.state = i === index ? 'on' : 'off'));
    // the outline behind is the numeral just left, like 25 printed under 30
    const ghostIndex = previous >= 0 && previous !== index ? previous : Math.min(index + 1, EXPERIENCE.length - 1);
    ghosts.forEach((node, i) => (node.dataset.state = i === ghostIndex && i !== index ? 'on' : 'off'));
    papers.forEach((node, i) => (node.dataset.state = i === index ? 'on' : 'off'));
    time.bars.forEach((bar, i) => {
      bar.dataset.active = String(i === index);
      if (i === index) bar.setAttribute('aria-current', 'step');
      else bar.removeAttribute('aria-current');
    });
    caption.textContent = `${EXPERIENCE[index].index} — ${EXPERIENCE[index].role}`;
  };

  const stage = h(
    'div',
    { class: 'xp-stage' },
    h('div', { class: 'xp-stage__head' }, h('h2', { id: `${section.id}-title` }, 'Experience'), h('span', {}, `${EXPERIENCE.length} roles`)),
    h('div', { class: 'xp-numeral' }, ...papers, ...ghosts, ...solids),
    caption,
    time.root,
  );

  const entries = h(
    'ol',
    { class: 'xp-entries' },
    EXPERIENCE.map((entry) => {
      const slot = h(
        'li',
        { class: 'xp-entry' },
        h(
          'article',
          { 'aria-labelledby': `xp-${entry.id}` },
          h('p', { class: 'xp-entry__index', 'aria-hidden': 'true' }, entry.index),
          h('h3', { class: 'xp-entry__role', id: `xp-${entry.id}` }, tape(entry.role)),
          h('p', { class: 'xp-entry__meta' }, tape(entry.organization), tape(entry.location), tape(entry.period)),
          h('ul', { class: 'xp-entry__points' }, entry.highlights.map((item) => h('li', {}, tape(item)))),
        ),
      );
      slots.push(slot);
      return slot;
    }),
  );

  let frame = 0;
  const update = () => {
    frame = 0;
    const centre = innerHeight / 2;
    let closest = 0;
    let distance = Infinity;
    slots.forEach((slot, index) => {
      const rect = slot.getBoundingClientRect();
      const d = Math.abs(rect.top + rect.height / 2 - centre);
      if (d < distance) {
        distance = d;
        closest = index;
      }
      const t = prefersReducedMotion() ? 1 : Math.max(0, Math.min(1, 1 - d / Math.max(innerHeight * 0.45, 280)));
      slot.style.setProperty('--focus', (t * t * (3 - 2 * t)).toFixed(3));
    });
    setActive(closest);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule, { passive: true });
  requestAnimationFrame(update);

  const years = EXPERIENCE.map((entry) => months(entry.period)).flat().map((month) => Math.floor(month / 12));
  return posterSection(section, `${Math.min(...years)} ——— ${Math.max(...years)}`, h('div', { class: 'xp-poster' }, stage, entries));
}
