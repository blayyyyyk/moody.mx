import { Aperture, ArrowUpRight, Calendar, Camera, Expand, Focus, Timer } from 'lucide';
import { h, icon } from '../lib/dom';
import { content, type Photo, type SectionInfo } from '../content';
import { drawer } from '../components/ui';
import { posterSection, ringType, tape } from '../components/poster';

const UNAVAILABLE = 'Not recorded';
// Photos go through the Next.js image optimizer, which fetches Google's resized copy of the Drive photo
// (originals can be tens of megabytes) and serves it same-origin and cached.
const WIDTHS = [828, 1200, 1920];
const googleCopy = (photo: Photo) => `https://lh3.googleusercontent.com/d/${photo.id}=w2000`;
const optimized = (photo: Photo, width: number) => `/_next/image?url=${encodeURIComponent(googleCopy(photo))}&w=${width}&q=75`;
const image = (photo: Photo, width: number) => optimized(photo, WIDTHS.find((w) => w >= width) ?? 1920);
const srcset = (photo: Photo) => WIDTHS.map((width) => `${optimized(photo, width)} ${width}w`).join(', ');
const remote = (photo: Photo, width: number) => [
  `https://lh3.googleusercontent.com/d/${photo.id}=w${width}`,
  `https://drive.google.com/thumbnail?id=${encodeURIComponent(photo.id)}&sz=w${width}`,
];

function withFallback(img: HTMLImageElement, photo: Photo, width: number, onFail: () => void): void {
  const queue = remote(photo, width);
  img.addEventListener('error', () => {
    const next = queue.shift();
    if (!next) return onFail();
    img.removeAttribute('srcset');
    img.src = next;
  });
}

function dimensions(photo: Photo): { width: number; height: number } {
  const { width, height, rotation } = photo.meta;
  if (!(width && height && width > 0 && height > 0)) return { width: 4, height: 3 };
  // Drive reports clockwise quarter-turns; accept degree values from imported metadata too
  const quarter = rotation === 1 || rotation === 3 || rotation === -1 || rotation === -3 || (Number.isInteger(rotation) && Math.abs((rotation ?? 0) % 180) === 90);
  return quarter ? { width: height, height: width } : { width, height };
}

function describe(photo: Photo): string {
  if (photo.description?.trim()) return photo.description.trim();
  const title = photo.title?.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return title && !/^(?:DSC|DSCF|IMG|IMAGE|PXL|DCIM)[ _-]?\d+$/i.test(title) ? title : 'Photograph from Blake’s collection';
}

// a sparse random set of double-width photos, re-rolled per visit and kept apart in source order
function featuredIds(photos: Photo[]): Set<string> {
  if (photos.length < 6) return new Set();
  const count = Math.max(1, Math.floor(photos.length / 8));
  const candidates = photos.map((_, index) => index);
  for (let index = candidates.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [candidates[index], candidates[other]] = [candidates[other], candidates[index]];
  }
  const selected: number[] = [];
  for (const index of candidates) {
    if (selected.every((previous) => Math.abs(previous - index) >= 4)) selected.push(index);
    if (selected.length === count) break;
  }
  return new Set(selected.map((index) => photos[index].id));
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() && !/^(undefined|null|nan|invalid date)$/i.test(value.trim()) ? value.trim() : UNAVAILABLE);
const number = (value: unknown, suffix = '', prefix = '', allowZero = false) =>
  typeof value === 'number' && Number.isFinite(value) && (allowZero || value > 0) ? `${prefix}${Number(value.toPrecision(6))}${suffix}` : UNAVAILABLE;

function captureDate(value: unknown): string {
  const formatted = text(value).replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3');
  return Number.isFinite(Date.parse(formatted)) ? formatted.replace('T', ' ') : UNAVAILABLE;
}

function fileSize(value: unknown): string {
  const bytes = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return UNAVAILABLE;
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(2)} MB` : bytes >= 1_000 ? `${(bytes / 1_000).toFixed(1)} kB` : `${bytes} B`;
}

function metadataGroup(title: string, entries: [string, string][]): HTMLElement {
  return h('section', { class: 'meta-group', 'aria-label': title }, h('h3', {}, title), h('dl', {}, entries.map(([label, value]) => h('div', {}, h('dt', {}, label), h('dd', {}, value)))));
}

function openPhoto(photo: Photo): void {
  const m = photo.meta;
  const exposure = m.exposureTime;
  const shutter = typeof exposure === 'number' && exposure > 0 && exposure < 1 ? `1/${Number((1 / exposure).toPrecision(4))} s` : number(exposure, ' s');
  const format = text(photo.fileExtension);
  const size = dimensions(photo);
  const sheet = drawer({ title: 'Photo details', className: 'drawer--photo' });
  const figure = h('figure', { class: 'photo-detail__figure', 'aria-busy': 'true' });
  const loading = h('p', { class: 'photo-detail__loading', role: 'status' }, 'Developing photo…');
  const full = h('img', {
    class: 'photo-detail__image',
    src: image(photo, 2400),
    srcset: srcset(photo),
    sizes: '(min-width: 1024px) calc(100vw - 376px), calc(100vw - 24px)',
    alt: describe(photo),
    width: size.width,
    height: size.height,
  });
  full.addEventListener('load', () => {
    loading.remove();
    figure.removeAttribute('aria-busy');
  });
  withFallback(full, photo, 2400, () => figure.replaceChildren(h('p', { class: 'empty', role: 'status' }, 'Photo unavailable. Close and reopen to try again.')));
  figure.append(loading, full);
  sheet.body.append(
    h(
      'div',
      { class: 'photo-detail' },
      figure,
      h(
        'aside',
        { class: 'photo-detail__meta', 'aria-label': 'Photo metadata', tabindex: 0 },
        metadataGroup('Camera / lens', [
          ['Make', text(m.cameraMake)],
          ['Camera', text(m.cameraModel)],
          ['Lens', text(m.lens)],
        ]),
        metadataGroup('Capture settings', [
          ['Taken', captureDate(m.date)],
          ['Aperture', number(m.aperture, '', 'f/')],
          ['Shutter', shutter],
          ['ISO', number(m.isoSpeed)],
          ['Focal length', number(m.focalLength, ' mm')],
          ['Exposure', text(m.exposureMode)],
          ['White balance', text(m.whiteBalance)],
          ...(m.exposureBias != null ? [['Compensation', number(m.exposureBias, ' EV', '', true)] as [string, string]] : []),
          ...(m.meteringMode ? [['Metering', text(m.meteringMode)] as [string, string]] : []),
          ...(typeof m.flashUsed === 'boolean' ? [['Flash', m.flashUsed ? 'Fired' : 'Did not fire'] as [string, string]] : []),
          ...(m.maxApertureValue != null ? [['Max aperture (APEX)', number(m.maxApertureValue, '', '', true)] as [string, string]] : []),
        ]),
        metadataGroup('File info', [
          ['Dimensions', number(m.width) !== UNAVAILABLE && number(m.height) !== UNAVAILABLE ? `${m.width} × ${m.height} px` : UNAVAILABLE],
          ['Format', format === UNAVAILABLE ? UNAVAILABLE : format.toUpperCase()],
          ['Size', fileSize(photo.fileSize)],
          ['Color space', text(m.colorSpace)],
        ]),
        h('a', { class: 'action-bar action-bar--split', href: photo.original, target: '_blank', rel: 'noopener noreferrer' }, 'Download original', icon(ArrowUpRight, 14)),
      ),
    ),
  );
  sheet.open();
}

function ticker(photo: Photo): HTMLElement {
  const m = photo.meta;
  const items = () => [
    h('span', {}, icon(Calendar, 12), m.date?.replace(':', '/').replace(':', '/') || '?'),
    h('span', {}, icon(Focus, 12), m.focalLength ? `${m.focalLength}mm` : '?'),
    h('span', {}, icon(Camera, 12), `${m.width || '?'} x ${m.height || '?'}`),
    h('span', {}, icon(Aperture, 12), m.aperture ? `f/${m.aperture}` : '?'),
    h('span', {}, icon(Timer, 12), m.exposureTime != null ? `${m.exposureTime}s` : '?'),
    h('span', {}, h('b', { class: 'iso' }, 'ISO'), String(m.isoSpeed || '?')),
  ];
  // two identical runs scroll by half their width, so the loop has no seam
  return h('div', { class: 'ticker', 'aria-hidden': 'true' }, h('div', { class: 'ticker__track' }, h('div', { class: 'ticker__run' }, items()), h('div', { class: 'ticker__run' }, items())));
}

function cameraViews(): HTMLElement {
  return h(
    'div',
    { class: 'camera-views', role: 'group', 'aria-label': 'Sony α7 III camera views' },
    ['Top', 'Side', 'Front'].map((view) =>
      h(
        'figure',
        { class: 'camera-views__cell' },
        h('div', { class: 'camera-views__trace', role: 'img', 'aria-label': `Sony α7 III with attached lens, ${view.toLowerCase()} view`, style: `--trace:url('/camera-illustrations/${view.toLowerCase()}.svg')` }),
        h('figcaption', {}, h('span', {}, 'α7 III'), h('span', {}, view)),
      ),
    ),
  );
}

function leadImage(photo: Photo): HTMLImageElement {
  const img = h('img', { src: image(photo, 1800), srcset: srcset(photo), sizes: '100vw', alt: describe(photo), loading: 'lazy', decoding: 'async' });
  withFallback(img, photo, 2000, () => img.remove());
  return img;
}

const BLOCKS = ['pink', null, null, 'blue', null, 'red', null, null, 'pink', null, 'yellow', null, null];

// The newest photograph as the section's poster, after the Bokan My Love sheet on p. 230: huge striped
// lettering and the capture date in striped numerals printed straight over the picture.
function lead(items: Photo[]): HTMLElement | null {
  const dated = items.filter((photo) => photo.meta.date);
  const photo = [...dated].sort((a, b) => (b.meta.date ?? '').localeCompare(a.meta.date ?? ''))[0] ?? items[0];
  if (!photo) return null;
  const m = photo.meta;
  const [day, time] = (m.date ?? '').split(' ');
  const [year, month, date] = (day ?? '').split(':');
  const stripes = [0.2, 0.15, 0.1, 0.05];
  const settings = [m.aperture ? `f/${m.aperture}` : null, m.exposureTime ? (m.exposureTime < 1 ? `1/${Math.round(1 / m.exposureTime)} s` : `${m.exposureTime} s`) : null, m.isoSpeed ? `ISO ${m.isoSpeed}` : null, m.focalLength ? `${m.focalLength} mm` : null].filter(Boolean) as string[];
  return h(
    'div',
    { class: 'photo-lead' },
    h(
      'button',
      { type: 'button', class: 'photo-lead__frame', 'aria-label': `View photo: ${describe(photo)}`, onclick: () => openPhoto(photo) },
      leadImage(photo),
    ),
    h('span', { class: 'photo-lead__bar photo-lead__bar--a', 'aria-hidden': 'true' }),
    h('span', { class: 'photo-lead__bar photo-lead__bar--b', 'aria-hidden': 'true' }),
    ringType('PHOTOS', { family: 'Space Grotesk', weight: 600, letterSpacing: 0.01, rings: stripes, solid: true, className: 'photo-lead__word' }),
    year ? ringType(`${year} ${Number(month)}.${Number(date)}`, { family: 'Space Grotesk', weight: 600, letterSpacing: 0.01, rings: stripes, solid: true, className: 'photo-lead__date' }) : null,
    h(
      'p',
      { class: 'photo-lead__fine' },
      tape(`Latest frame${time ? ` · ${time}` : ''}`),
      m.cameraModel ? tape([m.cameraMake ?? '', ' ', m.cameraModel].join('').trim()) : null,
      m.lens ? tape(m.lens) : null,
      settings.length ? tape(settings.join(' · ')) : null,
    ),
  );
}

export function photos(section: SectionInfo): HTMLElement {
  const items = content.photos;
  const featured = featuredIds(items);
  const gallery = h('div', { class: 'gallery', role: 'group', 'aria-label': 'Photographs' });
  const tiles = items.map((photo) => {
    const ratio = dimensions(photo);
    const description = describe(photo);
    const isFeatured = featured.has(photo.id);
    const frame = h('div', { class: 'tile__frame', style: `aspect-ratio:${ratio.width} / ${ratio.height}` });
    const img = h('img', {
      class: 'tile__image',
      src: image(photo, isFeatured ? 1600 : 1000),
      srcset: srcset(photo),
      sizes: isFeatured ? '(max-width: 639px) 66vw, 66vw' : '(max-width: 639px) 33vw, 33vw',
      alt: description,
      loading: 'lazy',
      decoding: 'async',
    });
    img.addEventListener('load', () => {
      img.dataset.loaded = 'true';
      // decoded dimensions win when metadata already applied orientation or was missing
      if (img.naturalWidth && img.naturalHeight && Math.abs(img.naturalWidth / img.naturalHeight - ratio.width / ratio.height) > 0.01) {
        frame.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`;
        schedule();
      }
    });
    withFallback(img, photo, isFeatured ? 1600 : 1000, () => frame.replaceChildren(h('p', { class: 'tile__error', role: 'status' }, 'Photo unavailable')));
    frame.append(img, ticker(photo));
    const open = h('button', { type: 'button', class: 'tile__open', 'aria-label': `View photo: ${description}`, onclick: () => openPhoto(photo) }, icon(Expand, 16), h('span', {}, 'view photo details'));
    const tile = h('div', { class: `tile${isFeatured ? ' tile--featured' : ''}`, 'data-featured': String(isFeatured) }, frame, open);
    // overprinted spot blocks on a few tiles, like the pink bars laid across the photos on p. 231
    const block = BLOCKS[items.indexOf(photo) % BLOCKS.length];
    if (block) tile.append(h('span', { class: `tile__block tile__block--${block}`, 'aria-hidden': 'true' }));
    gallery.append(tile);
    return tile;
  });

  // three-column masonry: each photo drops into the shortest column; featured photos take the lower of
  // two neighbouring columns
  let frame = 0;
  function layout(): void {
    frame = 0;
    const width = gallery.clientWidth;
    if (!width || !tiles.length) return;
    const gap = parseFloat(getComputedStyle(gallery).getPropertyValue('--gap')) || 12;
    const column = (width - 2 * gap) / 3;
    tiles.forEach((tile) => (tile.style.width = `${tile.dataset.featured === 'true' ? column * 2 + gap : column}px`));
    const heights = tiles.map((tile) => tile.offsetHeight);
    const columns = [0, 0, 0];
    tiles.forEach((tile, index) => {
      let at = 0;
      let top = 0;
      if (tile.dataset.featured === 'true') {
        const left = Math.max(columns[0], columns[1]);
        const right = Math.max(columns[1], columns[2]);
        at = right < left ? 1 : 0;
        top = Math.min(left, right);
        columns[at] = columns[at + 1] = top + heights[index] + gap;
      } else {
        at = columns.indexOf(Math.min(...columns));
        top = columns[at];
        columns[at] = top + heights[index] + gap;
      }
      tile.style.transform = `translate(${(at * (column + gap)).toFixed(2)}px, ${top.toFixed(2)}px)`;
    });
    gallery.style.height = `${Math.max(0, Math.max(...columns) - gap)}px`;
    gallery.dataset.layout = 'masonry';
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(layout);
  };
  new ResizeObserver(schedule).observe(gallery);

  return posterSection(
    section,
    `${items.length} frames · Sony α7 III`,
    h(
      'div',
      { class: 'photos' },
      h('h2', { class: 'sr-only', id: `${section.id}-title` }, 'Photos'),
      lead(items),
      cameraViews(),
      items.length ? gallery : h('p', { class: 'empty' }, tape('No photographs to show yet.')),
    ),
  );
}
