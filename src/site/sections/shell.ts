import { Moon, Sun, SunMoon } from 'lucide';
import { h, icon } from '../lib/dom';
import { SECTIONS } from '../content';
import { home, isHome, POSTS } from '../routes';

import { cycleThemeMode, onTheme, themeMode, type ThemeMode } from '../theme';

const THEME_LABEL: Record<ThemeMode, string> = { system: 'System', light: 'Light', dark: 'Dark' };
const THEME_ICON = { system: SunMoon, light: Sun, dark: Moon };

function themeButton(): HTMLButtonElement {
  const button = h('button', { type: 'button', class: 'nav__theme' });
  const render = () => {
    const mode = themeMode();
    const next = (['system', 'light', 'dark'] as ThemeMode[])[(['system', 'light', 'dark'].indexOf(mode) + 1) % 3];
    button.replaceChildren(icon(THEME_ICON[mode], 16), h('span', { class: 'nav__theme-label' }, THEME_LABEL[mode]));
    button.setAttribute('aria-label', `Theme: ${THEME_LABEL[mode]}. Switch to ${THEME_LABEL[next]}`);
    button.title = `Theme: ${THEME_LABEL[mode]}`;
  };
  button.addEventListener('click', () => cycleThemeMode());
  onTheme(render);
  render();
  return button;
}

function makeNavItem(
  section: (typeof SECTIONS)[number],
  index: number,
  currentPost: string | undefined,
  menuIdPrefix: string,
): { cell: HTMLElement; link: HTMLAnchorElement } {
  const link = h(
    'a',
    { class: 'nav__link', href: home(section.id), 'data-section': section.id },
    h('span', { class: 'nav__index', 'aria-hidden': 'true' }, String(index + 1).padStart(2, '0')),
    h('span', { class: 'nav__label' }, 'nav' in section ? section.nav : section.title),
  );
  if (section.id !== 'projects') {
    const cell = h('div', { class: 'nav__cell', 'data-section': section.id, 'data-state': 'in' }, link);
    return { cell, link };
  }
  const menu = h(
    'ul',
    { class: 'nav__menu', id: `${menuIdPrefix}-projects-menu` },
    ...POSTS.map((p) =>
      h(
        'li',
        {},
        h(
          'a',
          { href: p.path, ...(p.slug === currentPost ? { 'aria-current': 'page' } : {}) },
          h('span', { class: 'nav__menu-title' }, p.title),
          h('span', { class: 'nav__menu-kicker' }, p.kicker),
        ),
      ),
    ),
  );
  const cell = h('div', { class: 'nav__cell nav__item nav__item--menu', 'data-section': section.id, 'data-state': 'in' }, link, menu);
  return { cell, link };
}

function setCellInteractivity(cell: HTMLElement, interactive: boolean): void {
  if (interactive) {
    cell.removeAttribute('aria-hidden');
    cell.querySelectorAll<HTMLElement>('a, button').forEach((el) => el.removeAttribute('tabindex'));
  } else {
    cell.setAttribute('aria-hidden', 'true');
    cell.querySelectorAll<HTMLElement>('a, button').forEach((el) => el.setAttribute('tabindex', '-1'));
  }
}

export function navigation(): HTMLElement | DocumentFragment {
  const onHome = isHome();
  const currentPost = document.body.dataset.post;

  const topItems = SECTIONS.map((section, i) => makeNavItem(section, i, currentPost, 'nav-top'));
  const topNav = h(
    'nav',
    { class: onHome ? 'nav nav--top nav--split' : 'nav nav--top', 'aria-label': 'Sections' },
    ...topItems.map((item) => item.cell),
    themeButton(),
  );

  if (!onHome) {
    // on a story page, Projects is where the reader is; keep a single top bar
    topItems.find((item) => item.link.dataset.section === 'projects')?.link.setAttribute('aria-current', 'page');
    return topNav;
  }

  // Mobile-only bottom bar holding sections that are currently below the viewport
  const bottomItems = SECTIONS.map((section, i) => {
    const item = makeNavItem(section, i, currentPost, 'nav-bottom');
    item.cell.dataset.state = 'out';
    setCellInteractivity(item.cell, false);
    return item;
  });
  const bottomNav = h(
    'nav',
    { class: 'nav nav--bottom', 'aria-label': 'Upcoming sections', 'data-empty': 'true' },
    ...bottomItems.map((item) => item.cell),
  );

  const mobileQuery = matchMedia('(max-width: 767px)');

  let frame = 0;
  const sync = () => {
    frame = 0;
    const vh = window.innerHeight;
    const topH = topNav.offsetHeight || 39;
    const bottomH = bottomNav.dataset.empty === 'true' ? 0 : bottomNav.offsetHeight || 39;
    const isMobile = window.innerWidth <= 767;

    let activeId: string | null = null;
    const inTop: boolean[] = [];

    for (let i = 0; i < SECTIONS.length; i++) {
      const section = SECTIONS[i];
      const el = document.getElementById(section.id);
      if (!el) {
        inTop.push(true);
        continue;
      }
      const rect = el.getBoundingClientRect();
      // Above or currently on the viewport -> top bar; strictly below -> bottom bar
      const onOrAbove = rect.top < vh - bottomH;
      inTop.push(onOrAbove);

      const readingLine = vh * 0.33;
      if (rect.top <= readingLine && rect.bottom > readingLine) {
        activeId = section.id;
      }
    }

    if (!activeId) {
      for (let i = 0; i < SECTIONS.length; i++) {
        const el = document.getElementById(SECTIONS[i].id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top < vh - bottomH && rect.bottom > topH) {
          activeId = SECTIONS[i].id;
          break;
        }
      }
    }

    topItems.forEach(({ link }) => {
      if (link.dataset.section === activeId) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    bottomItems.forEach(({ link }) => link.removeAttribute('aria-current'));

    if (!isMobile) {
      topNav.dataset.count = String(SECTIONS.length);
      bottomNav.dataset.empty = 'true';
      topItems.forEach(({ cell }) => {
        cell.dataset.state = 'in';
        setCellInteractivity(cell, true);
      });
      bottomItems.forEach(({ cell }) => {
        cell.dataset.state = 'out';
        delete cell.dataset.last;
        setCellInteractivity(cell, false);
      });
      document.documentElement.style.removeProperty('--nav-h');
      return;
    }

    let topCount = 0;
    let lastBottomIdx = -1;
    for (let i = 0; i < SECTIONS.length; i++) {
      const goesTop = inTop[i] || SECTIONS[i].id === activeId;
      topItems[i].cell.dataset.state = goesTop ? 'in' : 'out';
      setCellInteractivity(topItems[i].cell, goesTop);
      bottomItems[i].cell.dataset.state = goesTop ? 'out' : 'in';
      setCellInteractivity(bottomItems[i].cell, !goesTop);
      delete bottomItems[i].cell.dataset.last;
      if (goesTop) topCount += 1;
      else lastBottomIdx = i;
    }
    if (lastBottomIdx >= 0) bottomItems[lastBottomIdx].cell.dataset.last = 'true';

    topNav.dataset.count = String(topCount);
    bottomNav.dataset.empty = lastBottomIdx < 0 ? 'true' : 'false';
    document.documentElement.style.setProperty('--nav-h', `${topNav.offsetHeight || 39}px`);
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(sync);
  };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule, { passive: true });
  mobileQuery.addEventListener('change', sync);
  queueMicrotask(sync);

  const frag = document.createDocumentFragment();
  frag.append(topNav, bottomNav);
  return frag;
}

export function footer(syncedAt?: string): HTMLElement {
  if (!document.documentElement.dataset.footerArt) {
    document.documentElement.dataset.footerArt = 'halftone';
  }

  const lineart = h('div', { class: 'footer__layer footer__layer--lineart' });
  const loadLineart = () => {
    if (lineart.childElementCount > 0) return;
    void fetch('/footer-art.svg')
      .then((res) => (res.ok ? res.text() : ''))
      .then((markup) => {
        if (!markup) return;
        const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
        const svg = doc.querySelector('svg');
        if (svg) lineart.replaceChildren(document.importNode(svg, true));
      })
      .catch(() => undefined);
  };
  if (document.documentElement.dataset.footerArt === 'lineart') loadLineart();
  addEventListener('footer:art', () => {
    if (document.documentElement.dataset.footerArt === 'lineart') loadLineart();
  });

  const art = h(
    'div',
    { class: 'footer__art', 'aria-hidden': 'true' },
    h('div', { class: 'footer__layer footer__layer--halftone' }),
    h('div', { class: 'footer__layer footer__layer--engraving' }),
    h('img', {
      class: 'footer__layer footer__layer--lithograph',
      src: '/footer-lithograph.webp',
      alt: '',
      loading: 'lazy',
      decoding: 'async',
    }),
    lineart,
  );

  return h(
    'footer',
    { class: 'footer' },
    art,
    h(
      'div',
      { class: 'colophon' },
      h('span', { class: 'tape' }, 'Made by Blake Moody'),
      h('span', { class: 'tape' }, '2026, all rights reserved'),
      syncedAt
        ? h(
            'span',
            { class: 'tape' },
            'Content printed ',
            h('time', { datetime: syncedAt }, new Date(syncedAt).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' })),
          )
        : null,
      h('span', { class: 'tape' }, 'Typeset after POSUTĀ POSTER (Victionary, 2023)'),
    ),
  );
}
