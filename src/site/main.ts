import { startChrome } from './chrome';
import { SECTIONS, setContent, type SiteContent } from './content';
import { about } from './sections/about';
import { publications } from './sections/publications';
import { experience } from './sections/experience';
import { projects } from './sections/projects';
import { music } from './sections/music';
import { mangaAnime } from './sections/manga';
import { photos } from './sections/photos';

const BUILDERS = { about, publications, experience, projects, music, 'manga-anime': mangaAnime, photos } as const;

// Builds the home page into the server-rendered skeleton, using the server's live content.
export function bootHome(data: Partial<SiteContent>): void {
  setContent(data);
  const main = document.querySelector<HTMLElement>('#main');
  if (!main) throw new Error('missing page skeleton');
  for (const section of SECTIONS) main.append(BUILDERS[section.id](section));
  startChrome({ cover: true, main, stickerAnchors: [...main.children].slice(1), stickerSeed: 'home' });

  // honour a deep link once the sections exist
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
}
