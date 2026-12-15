import { ArrowUpRight } from 'lucide';
import { h, icon } from '../lib/dom';
import { content, type Publication, type SectionInfo } from '../content';
import { posterSection, tape } from '../components/poster';
import { wireframe } from '../components/wireframe';

// After the exhibition poster on pp. 366–367: four huge thin serif words hold the corners, the object sits
// in the middle on open ground, and the title, dates and fine print run along the foot.
function cornerWords(title: string): string[] {
  const words = title.split(/\s+/).filter(Boolean);
  // the four longest words, kept in reading order
  const picked = words
    .map((word, index) => ({ word: word.replace(/[^\p{L}\p{N}-]/gu, ''), index }))
    .filter((item) => item.word.length > 3)
    .sort((a, b) => b.word.length - a.word.length || a.index - b.index)
    .slice(0, 4)
    .sort((a, b) => a.index - b.index)
    .map((item) => item.word);
  while (picked.length < 4) picked.push(['Read', 'the', 'paper', '↗'][picked.length]);
  return picked;
}

function publication(entry: Publication, index: number, model: boolean): HTMLElement {
  const title = entry.Title ?? 'Untitled';
  const corners = cornerWords(title);
  return h(
    'article',
    { class: 'pub' },
    h(
      'div',
      { class: 'pub__stage' },
      ...corners.map((word, i) => h('span', { class: `pub__corner pub__corner--${i}`, 'aria-hidden': 'true' }, word)),
      model ? h('div', { class: 'pub__object' }, wireframe('/models/simplify_Enchiridion_.wire.bin', 'Wireframe model of a book, turning slowly', 5.2)) : null,
    ),
    h(
      'div',
      { class: 'pub__foot' },
      h('p', { class: 'pub__kicker' }, tape(`Publication ${String(index + 1).padStart(2, '0')}`), entry.Journal ? tape(entry.Journal) : null, entry.Date ? tape(entry.Date) : null),
      // each word stays whole, so compounds like N-dimensional never break at the hyphen
      h('h3', { class: 'pub__title' }, ...title.split(/\s+/).flatMap((word, i) => [i ? ' ' : '', h('span', { class: 'nowrap' }, word)])),
      entry.Authors ? h('p', { class: 'pub__authors' }, tape(entry.Authors)) : null,
      entry.Abstract ? h('p', { class: 'pub__abstract' }, tape(entry.Abstract)) : null,
      entry.Link ? h('a', { class: 'ink-button', href: entry.Link, target: '_blank', rel: 'noopener noreferrer' }, 'Read Abstract', icon(ArrowUpRight, 16)) : null,
    ),
  );
}

export function publications(section: SectionInfo): HTMLElement {
  const entries = content.publications.filter((entry) => entry.Title);
  const heading = h('h2', { class: 'pub-heading', id: `${section.id}-title` }, 'Publications');
  return posterSection(
    section,
    `${entries.length} paper${entries.length === 1 ? '' : 's'}`,
    h(
      'div',
      { class: 'pub-poster' },
      heading,
      entries.length ? entries.map((entry, index) => publication(entry, index, index === 0)) : h('p', { class: 'empty empty--italic' }, tape('No publications found.')),
    ),
  );
}
