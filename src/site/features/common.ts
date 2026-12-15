import { h } from '../lib/dom';
import { tape } from '../components/poster';

// Building blocks shared by the project features: roman-numeral chapter markers and the numbered
// story grid with dog-eared tiles.

export function chapter(numeral: string, kicker: string, title: string, id?: string): HTMLElement {
  return h(
    'header',
    { class: 'chapter', ...(id ? { id } : {}) },
    h('span', { class: 'chapter__numeral', 'aria-hidden': 'true' }, numeral),
    h('p', { class: 'chapter__kicker' }, kicker),
    h('h4', { class: 'chapter__title' }, title),
  );
}

export interface StoryTile {
  title: string;
  body: string;
  stat?: string;
  span: [number, number];
  art: string;
  link?: { href: string; label: string };
}

export function storyGrid<T extends StoryTile>(tiles: T[], prefix: string, art: (tile: T) => Node): HTMLElement {
  return h(
    'ol',
    { class: 'story-grid' },
    ...tiles.map((tile, index) => {
      const id = `${prefix}-tile-${index + 1}`;
      return h(
        'li',
        { class: `story-tile story-tile--${tile.art} story-tile--w${tile.span[0]} story-tile--h${tile.span[1]}`, tabindex: tile.link ? null : 0, 'aria-labelledby': id },
        h('span', { class: 'story-tile__num', 'aria-hidden': 'true' }, String(index + 1).padStart(2, '0')),
        h('h5', { class: 'story-tile__title', id }, tile.title),
        tile.stat ? h('p', { class: 'story-tile__stat' }, tile.stat) : null,
        h('p', { class: 'story-tile__body' }, tape(tile.body)),
        art(tile),
        tile.link ? h('a', { class: 'story-tile__link', href: tile.link.href }, tile.link.label) : null,
      );
    }),
  );
}
