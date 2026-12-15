import { ArrowRight } from 'lucide';
import { h, icon } from '../lib/dom';
import { tape } from '../components/poster';
import { POSTS, type PostSlug } from '../routes';
import { heroStage } from './mariokart/figures';
import { QUESTION as KART_QUESTION } from './mariokart/story';
import { snakeHero } from './snake/figures';
import { QUESTION as SNAKE_QUESTION } from './snake/story';

// The home page's taste of each project story: the question, three numbers and the live hero drawing,
// then a way into the full post. The pair fits one viewport, the drawing taking whatever room is left.

interface Showcase {
  slug: PostSlug;
  no: string;
  meta: string[];
  question: string;
  stats: [string, string][];
  hero: () => SVGSVGElement;
}

const SHOWCASES: Showcase[] = [
  {
    slug: 'mario-kart',
    no: '01',
    meta: ['CHI PLAY 2027 · in preparation', 'First author'],
    question: KART_QUESTION,
    stats: [
      ['3 / 3', 'laps finished once PPO replaced evolution'],
      ['95%', 'of slowdowns on the 33% of track that curves'],
      ['1:27', 'hierarchical agent, 11 s off the 1:16 record'],
    ],
    hero: heroStage,
  },
  {
    slug: 'snake-ml',
    no: '02',
    meta: ['Frontiers in Bioinformatics · 2026', 'First author'],
    question: SNAKE_QUESTION,
    stats: [
      ['2D ✓', 'learns to navigate from local cues alone'],
      ['N > 2 ✗', 'stalls under genetic algorithms'],
      ['31.97×', 'faster with one shared GPU context'],
    ],
    hero: snakeHero,
  },
];

// one half of the split: a hero drawing that links to the story, the question and three numbers
function showcase(item: Showcase): HTMLElement {
  const meta = POSTS.find((p) => p.slug === item.slug)!;
  const id = `showcase-${item.slug}`;
  return h(
    'article',
    { class: `showcase showcase--${item.slug}`, 'aria-labelledby': `${id}-title` },
    h('p', { class: 'kq__kicker showcase__kicker' }, tape(`Feature ${item.no}`), ...item.meta.map((m) => tape(m))),
    h('h3', { class: 'showcase__title', id: `${id}-title` }, h('a', { href: meta.path }, meta.title)),
    h('a', { class: 'showcase__hero', href: meta.path, 'aria-label': `${meta.title}: read the full story`, tabindex: -1 }, item.hero()),
    h('p', { class: 'showcase__question' }, item.question),
    h('dl', { class: 'showcase__stats' }, ...item.stats.map(([figure, label]) => h('div', {}, h('dt', {}, figure), h('dd', {}, tape(label))))),
    h('a', { class: 'ink-button showcase__cta', href: meta.path }, 'Read the full story', icon(ArrowRight, 16)),
  );
}

// the top of the Projects section: MarI/O Kart on the left, Snake-ML on the right
export function showcases(): HTMLElement {
  return h('div', { class: 'showcase-pair' }, ...SHOWCASES.map(showcase));
}
