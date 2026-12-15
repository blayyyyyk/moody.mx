import { h } from '../lib/dom';
import { ABOUT, LINKS, type SectionInfo } from '../content';
import { posterSection, tape } from '../components/poster';

// After the exhibition poster on pp. 200–201: heavy bracket bars frame a centred picture, the title runs
// down one side in huge letters, a rotated line runs down the other, and fine print sits under the frame.
// The book printed it in positive and negative; the light and dark themes are those two printings.
export function about(section: SectionInfo): HTMLElement {
  const external = { target: '_blank', rel: 'noopener noreferrer' };
  const frame = h(
    'div',
    { class: 'about-frame' },
    h('span', { class: 'about-frame__bar about-frame__bar--top', 'aria-hidden': 'true' }),
    h('span', { class: 'about-frame__bar about-frame__bar--bottom', 'aria-hidden': 'true' }),
    h(
      'h2',
      { class: 'about-frame__title', id: `${section.id}-title` },
      ...Array.from('ABOUT', (letter) => h('span', { 'aria-hidden': 'true' }, letter)),
      h('span', { class: 'sr-only' }, 'About'),
    ),
    h(
      'figure',
      { class: 'about-frame__portrait' },
      h('img', { src: '/profile-cropped.jpg', alt: 'Portrait of Blake Moody', loading: 'lazy', decoding: 'async' }),
      h('figcaption', {}, tape('Photo taken by Kendal Brosnan')),
      h('span', { class: 'about-frame__swoosh', 'aria-hidden': 'true' }),
    ),
    h('p', { class: 'about-frame__side', 'aria-hidden': 'true' }, h('span', {}, 'Computing as'), h('span', {}, 'a creative medium')),
  );
  const notes = h(
    'div',
    { class: 'about-notes' },
    ...ABOUT.map((block, index) =>
      h('div', { class: 'about-notes__item' }, h('h3', {}, h('span', { class: 'about-notes__num' }, `0${index + 1}`), ' ', tape(block.title)), h('p', {}, tape(block.text))),
    ),
    h(
      'nav',
      { class: 'about-notes__links', 'aria-label': 'Social links' },
      h('a', { href: LINKS.instagram, ...external }, 'Instagram ↗'),
      h('a', { href: LINKS.github, ...external }, 'Github ↗'),
      h('a', { href: LINKS.linkedin, ...external }, 'LinkedIn ↗'),
    ),
  );
  const dates = h(
    'div',
    { class: 'about-dates', 'aria-hidden': 'true' },
    h('span', {}, 'Boston, MA'),
    h('span', {}, 'CS Graduate · Researcher'),
  );
  return posterSection(section, 'Blake Moody', h('div', { class: 'about-poster' }, dates, frame, notes));
}
