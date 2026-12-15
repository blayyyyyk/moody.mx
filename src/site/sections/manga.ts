import { ArrowUpRight, BookOpen, Check, Film, LoaderCircle, Plus, Search, X } from 'lucide';
import { h, icon } from '../lib/dom';
import type { SectionInfo } from '../content';
import { scrollList } from '../components/ui';
import { posterSection, tape } from '../components/poster';

type MalKind = 'manga' | 'anime';
interface MalEntry {
  id: number;
  title: string;
  url: string;
  coverUrl: string | null;
  score: number | null;
  status: string;
  completed: number;
  total: number | null;
  revisiting: boolean;
  updatedAt: string | null;
  synopsis: string | null;
  genres: string[];
}
interface MalList { state: 'ready' | 'unavailable' | 'unconfigured'; entries: MalEntry[] }
interface MalSnapshot { username: string; manga: MalList; anime: MalList }
interface Recommendation { configured: boolean; allowance: { limit: number; remaining: number; resetsAt: number | null } }

const external = { target: '_blank', rel: 'noopener noreferrer' };
const titles = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const compare = (a: MalEntry, b: MalEntry) => (b.score ?? -1) - (a.score ?? -1) || titles.compare(a.title, b.title) || a.id - b.id;

function current(entries: MalEntry[], kind: MalKind): MalEntry | null {
  return (
    entries
      .filter((entry) => entry.status === (kind === 'manga' ? 'reading' : 'watching') || entry.revisiting)
      .sort((a, b) => (Date.parse(b.updatedAt ?? '') || 0) - (Date.parse(a.updatedAt ?? '') || 0) || compare(a, b))[0] ?? null
  );
}

const progress = (entry: MalEntry, kind: MalKind) =>
  `${entry.completed.toLocaleString('en')} / ${entry.total?.toLocaleString('en') ?? '?'} ${kind === 'manga' ? 'chapters' : 'episodes'}`;

function statusLabel(entry: MalEntry, kind: MalKind): string {
  if (entry.revisiting) return kind === 'manga' ? 'Rereading' : 'Rewatching';
  const labels: Record<string, string> = { reading: 'Reading', watching: 'Watching', on_hold: 'On hold', dropped: 'Dropped', plan_to_read: 'Plan to read', plan_to_watch: 'Plan to watch', completed: 'Completed' };
  return labels[entry.status] ?? 'On my list';
}

function cover(entry: MalEntry, large = false): HTMLElement {
  const className = large ? 'spotlight__cover' : 'mal__cover';
  const placeholder = () => h('span', { class: `${className} art-placeholder`, role: 'img', 'aria-label': `No cover available for ${entry.title}` }, icon(BookOpen, 20));
  if (!entry.coverUrl) return placeholder();
  const image = h('img', { class: className, src: entry.coverUrl, alt: `${entry.title} cover`, loading: 'lazy' });
  image.addEventListener('error', () => image.replaceWith(placeholder()));
  return image;
}

export function mangaAnime(section: SectionInfo): HTMLElement {
  let data: MalSnapshot | null = null;
  let loading = true;
  let failed = false;
  let recommendation: Recommendation | null = null;
  let pending: string | null = null;
  let message = '';
  let version = 0;

  const status = h('div', { id: 'mal-recommendation-status', role: 'status' });
  const retry = h('button', { type: 'button', class: 'control', hidden: true }, 'Retry lists');
  const list = (kind: MalKind): MalList => data?.[kind] ?? (failed ? { state: 'unavailable', entries: [] } : { state: 'ready', entries: [] });

  function column(kind: MalKind) {
    const label = kind === 'manga' ? 'Manga' : 'Anime';
    let query = '';
    let results: MalEntry[] = [];
    let searching = false;
    let error = '';
    let timer = 0;
    let controller: AbortController | null = null;
    const searchMode = () => query.trim().length >= 2;
    const count = h('span', {});
    const input = h('input', { type: 'search', maxlength: 100, placeholder: `recommend ${kind} to me`, 'aria-label': `Search ${kind} to recommend` });
    const clear = h('button', { type: 'button', 'aria-label': `Clear ${kind} search`, hidden: true }, icon(X, 16));
    const legendLeft = h('span', {});
    const legendRight = h('span', {});
    const scroller = scrollList(`${label} list`, `${label.toLowerCase()} list`);

    // periodic refreshes re-render; skip rebuilding unchanged rows so keyboard focus survives
    let signature = '';
    const render = () => {
      const mine = list(kind);
      const searchingMode = searchMode();
      const next = JSON.stringify([searchingMode, loading, mine.state, searching, error, pending, recommendation?.configured, recommendation?.allowance.remaining,
        (searchingMode ? results : mine.entries).map((entry) => [entry.id, entry.score, entry.completed, entry.status]), mine.entries.length]);
      if (next === signature) return;
      signature = next;
      input.disabled = loading;
      count.textContent = searchingMode ? 'Search MAL' : `${mine.entries.length} titles`;
      legendLeft.textContent = searchingMode ? 'Select a title to recommend' : 'My rating · highest first';
      legendRight.textContent = searchingMode ? (kind === 'manga' ? 'Plan to read' : 'Plan to watch') : 'Status / progress';
      const entries = searchingMode ? results : mine.entries;
      let node: HTMLElement;
      if (loading && !searchingMode) node = h('p', { class: 'empty', role: 'status' }, `Loading ${kind}…`);
      else if (!searchingMode && mine.state !== 'ready')
        node = h('p', { class: 'empty' }, mine.state === 'unconfigured' ? 'The MAL connection is being set up.' : `The ${kind} list is unavailable. It may be private or MAL may be offline.`);
      else if (searching) node = h('p', { class: 'empty', role: 'status' }, 'Searching MAL…');
      else if (error) node = h('p', { class: 'empty', role: 'status' }, error);
      else if (!entries.length) node = h('p', { class: 'empty' }, searchingMode ? 'No matching titles. Try another search.' : `No ${kind} on my list yet.`);
      else
        node = h(
          'ol',
          { class: 'mal__list' },
          entries.map((entry) => {
            const existing = mine.entries.some((item) => item.id === entry.id);
            const adding = pending === `${kind}:${entry.id}`;
            return h(
              'li',
              { class: 'mal__row' },
              h(
                'a',
                { class: 'mal__entry', href: entry.url, ...external },
                cover(entry),
                h('span', { class: 'mal__title' }, entry.title),
                h('span', { class: 'mal__rating', 'aria-label': entry.score === null ? 'Not rated' : `My rating: ${entry.score} out of 10` }, entry.score === null ? '—' : [String(entry.score), h('small', {}, '/10')]),
                h('span', { class: 'mal__progress' }, progress(entry, kind), entry.status !== 'completed' || entry.revisiting ? h('small', {}, statusLabel(entry, kind)) : null),
              ),
              searchingMode
                ? h(
                    'button',
                    {
                      type: 'button',
                      class: 'mal__add',
                      'aria-label': `Add ${entry.title} to plan to ${kind === 'manga' ? 'read' : 'watch'}`,
                      'aria-describedby': 'mal-recommendation-status',
                      disabled: existing || Boolean(pending) || !recommendation?.configured || recommendation.allowance.remaining === 0 || mine.state !== 'ready',
                      onclick: () => void recommend(kind, entry),
                    },
                    adding ? icon(LoaderCircle, 16, 'spin') : existing ? icon(Check, 16) : icon(Plus, 16),
                    h('span', {}, existing ? 'On my list' : adding ? 'Adding…' : 'Recommend'),
                  )
                : null,
            );
          }),
        );
      scroller.content.replaceChildren(node);
    };

    input.addEventListener('input', () => {
      query = input.value;
      clear.hidden = !query;
      clearTimeout(timer);
      controller?.abort();
      results = [];
      error = '';
      searching = searchMode();
      scroller.reset();
      render();
      if (!searching) return;
      const active = (controller = new AbortController());
      timer = window.setTimeout(async () => {
        try {
          const response = await fetch(`/api/mal/search?${new URLSearchParams({ kind, q: query.trim() })}`, { signal: active.signal });
          const body = await response.json();
          if (!response.ok) throw new Error(body.error ?? 'Search unavailable.');
          results = body.entries;
        } catch (caught) {
          if (active.signal.aborted) return;
          error = caught instanceof Error ? caught.message : 'Search unavailable.';
        }
        searching = false;
        render();
      }, 350);
    });
    clear.addEventListener('click', () => {
      input.value = '';
      input.dispatchEvent(new Event('input'));
      input.focus();
    });

    const root = h(
      'div',
      { class: `mal-panel mal-panel--${kind}` },
      h('div', { class: 'mal-panel__head' }, h('h3', {}, icon(kind === 'manga' ? BookOpen : Film, 16), label), tape(count)),
      h('label', { class: 'search-strip' }, icon(Search, 16), input, clear),
      h('div', { class: 'mal__legend' }, tape(legendLeft), tape(legendRight)),
      scroller.root,
      h('a', { class: 'mal-panel__foot', href: `https://myanimelist.net/${kind}list/TheSwiginator`, ...external }, `Full ${kind} list on MAL`, icon(ArrowUpRight, 14)),
    );
    return { root, render };
  }

  const columns = { manga: column('manga'), anime: column('anime') };
  const focusPair = h('div', { class: 'focus-pair', role: 'group', 'aria-label': 'Currently into' });

  // Editorial gallery diptych matching Publications & Project Showcases: clean hairline plates,
  // Instrument Serif titles, and monospace metadata on tape.
  function spotlight(kind: MalKind): HTMLElement {
    const label = kind === 'manga' ? 'Reading' : 'Watching';
    const num = kind === 'manga' ? '01' : '02';
    const mine = list(kind);
    const entry = current(mine.entries, kind);
    const unavailable = loading || mine.state !== 'ready';
    return h(
      'article',
      { class: `focus focus--${kind}`, 'aria-label': `Currently ${label.toLowerCase()}` },
      h(
        'header',
        { class: 'focus__head' },
        tape(`${num} · ${label}`),
        entry?.score !== null && entry?.score !== undefined ? tape(`${entry.score} / 10`, kind === 'manga' ? 'tape--accent' : '') : null,
      ),
      entry
        ? h(
            'div',
            { class: 'focus__body' },
            h('a', { class: 'focus__cover', href: entry.url, ...external, 'aria-label': `${entry.title} on MyAnimeList` }, cover(entry, true)),
            h(
              'div',
              { class: 'focus__meta' },
              h('h4', { class: 'focus__title' }, h('a', { href: entry.url, ...external }, entry.title)),
              h('p', { class: 'focus__progress' }, tape(progress(entry, kind))),
              entry.genres.length ? h('div', { class: 'tags' }, entry.genres.slice(0, 4).map((genre) => h('span', {}, genre))) : null,
              entry.synopsis ? h('p', { class: 'focus__synopsis' }, tape(entry.synopsis)) : null,
              entry.updatedAt
                ? h('p', { class: 'focus__updated' }, tape(['Updated ', h('time', { datetime: entry.updatedAt }, new Date(entry.updatedAt).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }))]))
                : null,
            ),
          )
        : h(
            'div',
            { class: 'focus__empty' },
            h('p', { class: 'focus__empty-title' }, label),
            h('p', { class: 'focus__empty-note' }, tape(unavailable ? 'Waiting for the MyAnimeList feed.' : `Nothing currently marked as ${label.toLowerCase()} on MAL.`)),
          ),
    );
  }

  let spotlightSignature = '';
  function render(): void {
    columns.manga.render();
    columns.anime.render();
    const nextSpotlight = JSON.stringify([loading, list('manga').state, list('anime').state, current(list('manga').entries, 'manga'), current(list('anime').entries, 'anime')]);
    if (nextSpotlight !== spotlightSignature) {
      spotlightSignature = nextSpotlight;
      focusPair.replaceChildren(spotlight('manga'), spotlight('anime'));
    }
    status.textContent =
      message ||
      (recommendation
        ? recommendation.configured
          ? `Recommend three titles. ${recommendation.allowance.remaining} left this hour, shared across manga, anime, and all visitors.`
          : 'Browse my lists now. Recommendations open once I connect my MAL account.'
        : 'Checking recommendation availability…');
    retry.hidden = !(failed || list('manga').state === 'unavailable' || list('anime').state === 'unavailable');
  }

  let busy = false;
  async function refresh(): Promise<void> {
    if (busy || document.hidden) return;
    busy = true;
    const requestVersion = version;
    try {
      const response = await fetch('/api/mal');
      if (!response.ok) throw new Error('MAL unavailable');
      const snapshot = await response.json();
      if (requestVersion === version) data = snapshot;
      failed = false;
    } catch {
      failed = true;
    } finally {
      busy = false;
      loading = false;
      render();
    }
  }

  async function refreshRecommendation(): Promise<void> {
    const requestVersion = version;
    try {
      const response = await fetch('/api/mal/recommend', { cache: 'no-store' });
      if (!response.ok) throw new Error('Allowance unavailable');
      const state = await response.json();
      if (requestVersion === version) recommendation = state;
    } catch {
      if (requestVersion === version) recommendation = null;
    }
    render();
  }

  async function recommend(kind: MalKind, entry: MalEntry): Promise<void> {
    if (pending) return;
    version += 1;
    pending = `${kind}:${entry.id}`;
    message = '';
    render();
    try {
      const response = await fetch('/api/mal/recommend', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, id: entry.id }) });
      const body = await response.json();
      version += 1;
      if (body.allowance) recommendation = body;
      if (!response.ok) throw new Error(body.error ?? 'Could not save this recommendation.');
      if (data) data = { ...data, [kind]: { ...data[kind], entries: [...data[kind].entries.filter((item) => item.id !== entry.id), entry].sort(compare) } };
      message = `Added “${entry.title}” to my plan to ${kind === 'manga' ? 'read' : 'watch'} list. Thank you!`;
    } catch (caught) {
      message = caught instanceof Error ? caught.message : 'Could not save this recommendation.';
    } finally {
      version += 1;
      pending = null;
      render();
    }
  }

  retry.addEventListener('click', () => {
    loading = true;
    render();
    void refresh();
  });

  render();
  void refresh();
  void refreshRecommendation();
  setInterval(() => void refresh(), 900000);
  setInterval(() => void refreshRecommendation(), 60000);
  document.addEventListener('visibilitychange', () => void refresh());

  const corners = ['Stories', 'in ink', 'and', 'motion.'];
  const stage = h(
    'div',
    { class: 'manga-stage' },
    ...corners.map((word, i) => h('span', { class: `manga-stage__corner manga-stage__corner--${i}`, 'aria-hidden': 'true' }, word)),
    h('div', { class: 'manga-stage__center' }, focusPair),
  );

  return posterSection(
    section,
    'TheSwiginator · MyAnimeList',
    h(
      'div',
      { class: 'manga-poster' },
      h('h2', { class: 'pub-heading', id: `${section.id}-title` }, 'Manga / Anime'),
      stage,
      h('div', { class: 'mal-grid' }, columns.manga.root, columns.anime.root),
      h(
        'div',
        { class: 'manga-foot' },
        tape(status),
        retry,
        h('a', { class: 'ink-button ink-button--ghost', href: 'https://myanimelist.net/profile/TheSwiginator', ...external }, 'TheSwiginator on MyAnimeList', icon(ArrowUpRight, 15)),
      ),
    ),
  );
}
