import { ArrowUpRight, Check, Disc3, LoaderCircle, MicVocal, Music2, Plus, Search, X } from 'lucide';
import { h, icon } from '../lib/dom';
import type { SectionInfo } from '../content';
import { scrollList } from '../components/ui';
import { posterSection, tape } from '../components/poster';
import { turntable } from '../components/turntable';

interface MusicTrack {
  id: string;
  uri: string;
  name: string;
  artist: string;
  album: string;
  image: string | null;
  url: string;
  durationMs: number;
  playedAt?: string;
}
interface MusicArtist { name: string; image: string | null; url: string }
interface MusicSnapshot {
  recent: MusicTrack[];
  topTrack: MusicTrack | null;
  topArtist: MusicArtist | null;
  favoritesUnavailable: boolean;
  nowPlaying: MusicTrack | null;
  updatedAt: string;
}
interface QueueAllowance { limit: number; remaining: number; resetsAt: number | null }

const external = { target: '_blank', rel: 'noopener noreferrer' };

function artwork(src: string | null | undefined, alt: string, className: string): HTMLElement {
  const placeholder = () => h('span', { class: `${className} art-placeholder` }, icon(Music2, 20));
  if (!src) return placeholder();
  const image = h('img', { class: className, src, alt, loading: 'lazy' });
  image.addEventListener('error', () => image.replaceWith(placeholder()));
  return image;
}

const duration = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

export function music(section: SectionInfo): HTMLElement {
  let data: MusicSnapshot | null = null;
  let loading = true;
  let error = '';
  let configured = true;
  let query = '';
  let results: MusicTrack[] = [];
  let searching = false;
  let searchError = '';
  let queueMessage = '';
  let queuing: string | null = null;
  let queued: string | null = null;
  let allowance: QueueAllowance | null = null;
  let allowanceError = false;
  let allowanceVersion = 0;
  let retryAt = 0;
  const searchMode = () => query.trim().length >= 2;

  const input = h('input', {
    type: 'search',
    placeholder: 'recommend me three songs',
    maxlength: 100,
    'aria-label': 'Search Spotify for a song to add to Blake’s queue',
    'aria-describedby': 'music-queue-allowance',
  });
  const clear = h('button', { type: 'button', class: 'icon-button', 'aria-label': 'Clear search', hidden: true }, icon(X, 16));
  const listTitle = h('h3', {});
  const listMeta = h('span', {});
  const list = scrollList('Recently played tracks', 'music list');
  const allowanceText = h('span', { id: 'music-queue-allowance', class: 'music__allowance' });
  const footerText = h('span', {});
  const topTrack = h('div', { class: 'favorite__body' });
  const topArtist = h('div', { class: 'favorite__body' });
  const topTrackMeta = h('span', {}, 'Past 4 weeks');
  const topArtistMeta = h('span', {}, 'Past 4 weeks');
  const player = turntable();
  const nowLabel = h('span', { class: 'now__label' });
  const nowBody = h('div', { class: 'now__body' });

  // the feed refreshes every 30 seconds; rebuilding unchanged rows would drop keyboard focus
  let listSignature = '';
  function renderList(): void {
    const searchingMode = searchMode();
    const signature = JSON.stringify([searchingMode, loading, configured, error, searching, searchError, queuing, queued, allowance?.remaining, allowanceError,
      (searchingMode ? results : data?.recent ?? []).map((track) => `${track.id}-${track.playedAt ?? ''}`)]);
    if (signature === listSignature) return;
    listSignature = signature;
    listTitle.textContent = searchingMode ? 'Add to my queue' : 'Recently played';
    listMeta.textContent = searchingMode ? 'Spotify search' : 'Latest first';
    const tracks = searchingMode ? results : data?.recent ?? [];
    const emptyText = loading ? 'Loading listening history…' : !configured ? 'The listening feed is waiting for Blake to connect Spotify.' : error && !data ? error : 'No recent tracks to show yet.';
    const viewport = list.root.querySelector('.scroll-list__viewport')!;
    viewport.setAttribute('aria-label', searchingMode ? 'Search results' : 'Recently played tracks');
    viewport.setAttribute('aria-busy', String(searchingMode ? searching : loading));
    if (searchingMode && (searching || searchError || !results.length)) {
      list.content.replaceChildren(h('p', { class: 'empty', role: 'status' }, searching ? 'Searching Spotify…' : searchError || 'No tracks found. Try a different title or artist.'));
      return;
    }
    if (!tracks.length) {
      list.content.replaceChildren(h('p', { class: 'empty' }, emptyText));
      return;
    }
    const blocked = Boolean(queuing) || !allowance || allowance.remaining === 0 || allowanceError;
    list.content.replaceChildren(
      h(
        'ol',
        { class: 'tracks' },
        tracks.map((track, index) =>
          h(
            'li',
            { class: 'track', 'data-key': `${track.id}-${track.playedAt ?? index}` },
            h(
              'a',
              { class: 'track__link', href: track.url, ...external, 'aria-label': `${track.name} by ${track.artist} on Spotify` },
              artwork(track.image, '', 'track__art'),
              h('span', { class: 'track__title', title: track.name }, track.name),
              h('span', { class: 'track__artist', title: track.artist }, track.artist),
              h('span', { class: 'track__time' }, duration(track.durationMs)),
            ),
            searchingMode
              ? h(
                  'button',
                  {
                    type: 'button',
                    class: 'icon-button',
                    disabled: blocked,
                    'aria-describedby': 'music-queue-allowance',
                    'aria-label': `Add ${track.name} by ${track.artist} to Blake’s queue`,
                    onclick: () => void addToQueue(track),
                  },
                  queuing === track.id ? icon(LoaderCircle, 16, 'spin') : queued === track.id ? icon(Check, 16) : icon(Plus, 16),
                )
              : null,
          ),
        ),
      ),
    );
  }

  function renderFooter(): void {
    const reset = allowance?.remaining === 0 && allowance.resetsAt ? ` Next slot at ${new Date(allowance.resetsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : '';
    allowanceText.textContent = `3 songs per hour, shared by everyone.${allowanceError ? ' Availability unavailable; retrying…' : allowance ? ` ${allowance.remaining} left.` : ' Checking availability…'}${reset}`;
    footerText.textContent =
      queueMessage ||
      (searchMode()
        ? 'Pick a track with +. An active Spotify player is needed.'
        : error && data
          ? 'Refresh interrupted. Showing the last received tracks.'
          : data
            ? 'Listening feed · refreshes every 30 seconds'
            : 'Connected listening, straight from Spotify.');
  }

  function renderFavorites(): void {
    const cached = data?.favoritesUnavailable;
    topTrackMeta.textContent = `Past 4 weeks${cached && data?.topTrack ? ' · cached' : ''}`;
    topArtistMeta.textContent = `Past 4 weeks${cached && data?.topArtist ? ' · cached' : ''}`;
    if (data?.topTrack) {
      const t = data.topTrack;
      topTrack.replaceChildren(
        h('a', { class: 'favorite__link', href: t.url, ...external }, h('div', { class: 'favorite__frame' }, artwork(t.image, `${t.album} album cover`, 'favorite__art')), h('div', { class: 'favorite__copy' }, h('h4', {}, t.name), h('p', {}, t.album), h('p', {}, t.artist))),
      );
    } else {
      topTrack.replaceChildren(h('div', { class: 'favorite__empty' }, artwork(null, '', 'favorite__empty-art'), h('p', {}, loading ? 'Finding the repeat favorite…' : !configured ? 'A favorite on repeat, once connected.' : error || cached ? 'Top track temporarily unavailable.' : 'Not enough listening history yet.')));
    }
    if (data?.topArtist) {
      const a = data.topArtist;
      topArtist.replaceChildren(h('a', { class: 'favorite__link', href: a.url, ...external }, h('div', { class: 'favorite__frame' }, artwork(a.image, a.name, 'favorite__art')), h('div', { class: 'favorite__copy' }, h('h4', {}, a.name))));
    } else {
      topArtist.replaceChildren(h('div', { class: 'favorite__empty' }, artwork(null, '', 'favorite__empty-art'), h('p', {}, loading ? 'Finding the current favorite…' : !configured ? 'The artist in heavy rotation, once connected.' : error || cached ? 'Top artist temporarily unavailable.' : 'Not enough listening history yet.')));
    }
  }

  function renderNowPlaying(): void {
    const now = error ? null : data?.nowPlaying ?? null;
    player.setTrack(now);
    nowLabel.textContent = error && data ? 'Playback unavailable' : now ? 'Playing now' : data ? 'Between tracks' : 'On rotation';
    nowBody.replaceChildren(
      now
        ? h(
            'a',
            { class: 'now__track', href: now.url, ...external },
            h('strong', { class: 'now__title' }, now.name),
            h('span', { class: 'now__artist' }, now.artist),
          )
        : h(
            'div',
            { class: 'now__idle' },
            h('strong', { class: 'now__title' }, error && data ? 'Spotify reconnecting' : 'On my wavelength'),
            h('p', { class: 'now__artist' }, tape(error && data ? 'Waiting for Spotify to reconnect.' : data ? 'A little quiet right now — drop a track into the queue below.' : 'A few favorites, recent spins, and a shared listening queue.')),
          ),
    );
  }

  const renderAll = () => {
    input.disabled = !configured || loading;
    renderList();
    renderFooter();
    renderFavorites();
    renderNowPlaying();
  };

  let pending = false;
  async function refresh(): Promise<void> {
    if (document.hidden || pending || Date.now() < retryAt) return;
    pending = true;
    try {
      const response = await fetch('/api/spotify');
      const body = await response.json();
      if (!response.ok) {
        configured = body.configured !== false;
        retryAt = Date.now() + Math.max(30, Number(response.headers.get('retry-after')) || 30) * 1000;
        throw new Error(body.error);
      }
      data = body;
      error = '';
      configured = true;
    } catch (caught) {
      error = caught instanceof Error && caught.message ? caught.message : 'Could not refresh Spotify.';
    } finally {
      pending = false;
      loading = false;
      renderAll();
    }
  }

  let allowancePending = false;
  async function refreshAllowance(): Promise<void> {
    if (document.hidden || allowancePending) return;
    const version = allowanceVersion;
    allowancePending = true;
    try {
      const response = await fetch('/api/spotify/queue');
      if (!response.ok) throw new Error('Queue allowance unavailable');
      const body = await response.json();
      if (version === allowanceVersion) {
        allowance = body.allowance;
        allowanceError = false;
      }
    } catch {
      if (version === allowanceVersion) allowanceError = true;
    } finally {
      allowancePending = false;
      renderFooter();
      if (searchMode()) renderList();
    }
  }

  async function addToQueue(track: MusicTrack): Promise<void> {
    if (queuing || !allowance || allowance.remaining === 0 || allowanceError) return;
    queuing = track.id;
    queueMessage = '';
    queued = null;
    renderList();
    renderFooter();
    try {
      const response = await fetch('/api/spotify/queue', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uri: track.uri }) });
      const body = await response.json();
      allowanceVersion += 1;
      if (body.allowance) {
        allowance = body.allowance;
        allowanceError = false;
      }
      if (!response.ok) throw new Error(body.error);
      queued = track.id;
      queueMessage = `Added “${track.name}” to Blake’s queue.`;
    } catch (caught) {
      queueMessage = caught instanceof Error && caught.message ? caught.message : 'Could not add this track. Try again.';
    } finally {
      queuing = null;
      renderList();
      renderFooter();
    }
  }

  let searchTimer = 0;
  let searchController: AbortController | null = null;
  input.addEventListener('input', () => {
    query = input.value;
    clear.hidden = !query;
    clearTimeout(searchTimer);
    searchController?.abort();
    results = [];
    searchError = '';
    queueMessage = '';
    queued = null;
    searching = searchMode() && configured;
    list.reset();
    renderList();
    renderFooter();
    if (!searching) return;
    const controller = (searchController = new AbortController());
    searchTimer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/spotify/search?q=${encodeURIComponent(query.trim())}`, { signal: controller.signal });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        results = body.tracks;
      } catch (caught) {
        if (controller.signal.aborted) return;
        searchError = caught instanceof Error && caught.message ? caught.message : 'Search failed. Try again.';
      }
      searching = false;
      renderList();
    }, 350);
  });
  clear.addEventListener('click', () => {
    input.value = '';
    input.dispatchEvent(new Event('input'));
    input.focus();
  });

  renderAll();
  void refresh();
  void refreshAllowance();
  setInterval(() => void refresh(), 30000);
  setInterval(() => void refreshAllowance(), 30000);
  document.addEventListener('visibilitychange', () => {
    void refresh();
    void refreshAllowance();
  });

  // Editorial exhibition layout matching Publications & Project Showcases: four thin serif words
  // anchor the corners around the wireframe turntable on open ground, with live status and fine print below.
  const corners = ['What’s', 'spinning', 'on the', 'deck?'];
  const stage = h(
    'div',
    { class: 'music-stage' },
    ...corners.map((word, i) => h('span', { class: `music-stage__corner music-stage__corner--${i}`, 'aria-hidden': 'true' }, word)),
    h('div', { class: 'music-stage__player' }, player.root),
  );
  const foot = h(
    'div',
    { class: 'music-foot' },
    h('p', { class: 'music-foot__kicker' }, tape('Live from Spotify'), tape(nowLabel, 'tape--accent'), tape('Shared queue')),
    nowBody,
    h('a', { class: 'ink-button ink-button--ghost', href: 'https://open.spotify.com/', ...external }, 'Listen on Spotify', icon(ArrowUpRight, 16)),
  );
  const fine = h(
    'div',
    { class: 'music-fine' },
    h(
      'div',
      { class: 'music-fine__history' },
      h('label', { class: 'search-strip' }, icon(Search, 16), input, clear),
      h('div', { class: 'fine-label' }, tape(listTitle), tape(listMeta)),
      list.root,
      h('p', { class: 'music-fine__status', role: 'status', 'aria-live': 'polite' }, tape([allowanceText, ' ', footerText])),
    ),
    h('div', { class: 'music-fine__favorite' }, h('div', { class: 'fine-label' }, tape([icon(Disc3, 14), ' Top track']), tape(topTrackMeta)), topTrack),
    h('div', { class: 'music-fine__favorite' }, h('div', { class: 'fine-label' }, tape([icon(MicVocal, 14), ' Top artist']), tape(topArtistMeta)), topArtist),
  );
  return posterSection(
    section,
    'Live from Spotify',
    h('div', { class: 'music-poster' }, h('h2', { class: 'pub-heading', id: `${section.id}-title` }, 'Music'), stage, foot, fine),
  );
}
