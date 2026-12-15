import { ArrowLeft, ArrowRight } from 'lucide';
import { startChrome } from './chrome';
import { h, icon } from './lib/dom';
import { tape } from './components/poster';
import { POSTS, type PostSlug } from './routes';
import { mariokartFeature } from './features/mariokart/feature';
import { snakeFeature } from './features/snake/feature';

// A project story page: the same field, glyphs and navigation as home, then the full feature.
const FEATURES: Record<PostSlug, () => HTMLElement> = { 'mario-kart': mariokartFeature, 'snake-ml': snakeFeature };

// Builds a project story into the server-rendered skeleton.
export function bootPost(slug: PostSlug): void {
  document.body.dataset.page = 'post';
  document.body.dataset.post = slug;
  const meta = POSTS.find((p) => p.slug === slug);
  const main = document.querySelector<HTMLElement>('#main');
  if (!meta || !main) throw new Error('unknown project story');
  const next = POSTS[(POSTS.indexOf(meta) + 1) % POSTS.length];

  main.append(
    h(
      'nav',
      { class: 'post-crumbs', 'aria-label': 'Breadcrumb' },
      h('a', { href: '/#projects' }, icon(ArrowLeft, 14), 'Projects'),
      h('span', { 'aria-hidden': 'true' }, '/'),
      h('span', { 'aria-current': 'page' }, meta.title),
    ),
    h('div', { class: 'post' }, FEATURES[slug]()),
    h(
      'a',
      { class: 'post-next', href: next.path },
      h('span', { class: 'post-next__label' }, tape('Next story')),
      h('span', { class: 'post-next__title' }, next.title),
      h('span', { class: 'post-next__kicker' }, next.kicker, icon(ArrowRight, 18)),
    ),
  );
  startChrome({ cover: false, main, stickerAnchors: [...main.querySelectorAll('.chapter')].slice(1), stickerSeed: slug });
  document.title = `${meta.title} · moody.mx`;

  // honour a deep link to a figure once the story exists
  if (location.hash) requestAnimationFrame(() => document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView());
}
