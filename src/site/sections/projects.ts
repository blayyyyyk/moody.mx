import { ArrowUpRight, Star } from 'lucide';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { dateLabel, h, icon } from '../lib/dom';
import { content, type ContributionCalendar, type GitHubActivity, type GitHubProject, type SectionInfo } from '../content';
import { drawer } from '../components/ui';
import { posterSection, tape } from '../components/poster';
import { showcases } from '../features/showcase';

// repositories that have a full story above the index
const FEATURED: Record<string, string> = { marIOkart: '/projects/mario-kart/', 'snake-ml': '/projects/snake-ml/' };

const PROFILE = 'https://github.com/blayyyyyk';
const USER = 'blayyyyyk';
const LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
const external = { target: '_blank', rel: 'noopener noreferrer' };

// The year of contributions as a quilt, after the pattern collages on pp. 046–047: each level is a
// printed pattern (hatching, checks, dots, solid spot ink) rather than a shade of one colour.
function contributions(calendar: ContributionCalendar | null): HTMLElement {
  if (!calendar) {
    return h('div', { class: 'quilt' }, h('div', { class: 'empty' }, tape('Contribution history is temporarily unavailable.'), h('a', { href: `${PROFILE}?tab=overview`, ...external }, 'View the calendar on GitHub ', icon(ArrowUpRight, 14))));
  }
  const days = calendar.weeks.flatMap((week) => week.contributionDays);
  const label = (date: string) => {
    const day = days.find((item) => item.date === date);
    const count = day?.contributionCount ?? 0;
    return `${dateLabel(date)}: ${count} contribution${count === 1 ? '' : 's'}`;
  };
  const summary = `${calendar.totalContributions.toLocaleString('en')} contributions in the last year`;
  const readout = h('span', { 'aria-live': 'polite' }, summary);
  const buttons = new Map<string, HTMLButtonElement>();
  let activeDate = days.at(-1)?.date ?? '';
  const picker = h('input', { type: 'date', value: activeDate, min: days[0]?.date ?? '', max: activeDate });

  const select = (date: string, focus = false) => {
    const button = buttons.get(date);
    if (!button) return;
    buttons.get(activeDate)?.setAttribute('tabindex', '-1');
    activeDate = date;
    button.setAttribute('tabindex', '0');
    button.dataset.selected = 'true';
    buttons.forEach((other, key) => key !== date && delete other.dataset.selected);
    readout.textContent = label(date);
    picker.value = date;
    if (focus) button.focus();
  };

  const grid = h(
    'div',
    { class: 'calendar' },
    h('div', { class: 'calendar__weekdays', 'aria-hidden': 'true' }, h('span', {}, 'Mon'), h('span', {}, 'Wed'), h('span', {}, 'Fri')),
    calendar.weeks.map((week, index) => {
      const first = week.contributionDays[0];
      const month = new Date(`${first.date}T00:00:00Z`).getUTCMonth();
      const previous = calendar.weeks[index - 1]?.contributionDays[0];
      const showMonth = index === 0 || (previous && new Date(`${previous.date}T00:00:00Z`).getUTCMonth() !== month);
      return h(
        'div',
        { class: 'calendar__week', 'data-month': month % 4 },
        h('span', { class: 'calendar__month' }, showMonth ? new Date(`${first.date}T00:00:00Z`).toLocaleString('en', { month: 'short', timeZone: 'UTC' }) : ''),
        h(
          'div',
          { class: 'calendar__days' },
          week.contributionDays.map((day) => {
            const text = label(day.date);
            const button = h('button', {
              type: 'button',
              class: 'calendar__day',
              tabindex: day.date === activeDate ? 0 : -1,
              'data-level': Math.max(0, LEVELS.indexOf(day.contributionLevel)),
              'aria-label': text,
              title: text,
              style: `grid-row:${new Date(`${day.date}T00:00:00Z`).getUTCDay() + 1}`,
              onfocus: () => select(day.date),
              onclick: () => select(day.date),
              onmouseenter: () => (readout.textContent = text),
              onkeydown: (event: Event) => {
                const key = (event as KeyboardEvent).key;
                const offsets: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
                if (!(key in offsets)) return;
                event.preventDefault();
                const at = days.findIndex((item) => item.date === day.date);
                select(days[Math.max(0, Math.min(days.length - 1, at + offsets[key]))].date, true);
              },
            });
            buttons.set(day.date, button);
            return button;
          }),
        ),
      );
    }),
  );
  const scroller = h('div', { class: 'calendar__scroll', tabindex: 0, 'aria-label': 'Contribution calendar, scroll horizontally to explore the year' }, grid);
  grid.addEventListener('mouseleave', () => (readout.textContent = activeDate ? label(activeDate) : summary));
  picker.addEventListener('change', () => select(picker.value));
  requestAnimationFrame(() => (scroller.scrollLeft = scroller.scrollWidth));
  new ResizeObserver(() => (scroller.scrollLeft = scroller.scrollWidth)).observe(scroller);

  return h(
    'div',
    { class: 'quilt' },
    scroller,
    h(
      'div',
      { class: 'calendar__footer' },
      tape(readout),
      h('span', { class: 'calendar__legend', 'aria-hidden': 'true' }, tape('Less'), LEVELS.map((_, i) => h('i', { class: 'calendar__day', 'data-level': i })), tape('More')),
      h('label', { class: 'calendar__picker' }, tape('Inspect a date'), picker),
    ),
  );
}

function rewriteReadme(html: string, project: GitHubProject, path: string, branch: string): DocumentFragment {
  const clean =
    DOMPurify.sanitize(html, {
      FORBID_TAGS: ['style', 'iframe', 'object', 'embed', 'form', 'input', 'button'],
      FORBID_ATTR: ['style'],
      RETURN_DOM_FRAGMENT: true,
    }) ?? document.createDocumentFragment();
  const directory = path.slice(0, path.lastIndexOf('/') + 1);
  const ref = encodeURIComponent(branch);
  const resolve = (url: string, raw: boolean) => {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url)) return url;
    const base = raw ? `https://raw.githubusercontent.com/${project.fullName}/${ref}/` : `${project.url}/blob/${ref}/`;
    return new URL(url.replace(/^\//, ''), `${base}${url.startsWith('/') ? '' : directory}`).href;
  };
  clean.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((heading) => {
    const slug = (heading.textContent ?? '').toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
    if (slug) heading.id = `readme-${slug}`;
  });
  clean.querySelectorAll<HTMLElement>('[id]:not(h1, h2, h3, h4, h5, h6)').forEach((node) => (node.id = `readme-${node.id}`));
  clean.querySelectorAll('a[href]').forEach((link) => {
    const href = link.getAttribute('href') ?? '';
    if (href.startsWith('#')) link.setAttribute('href', `#readme-${href.slice(1)}`);
    else {
      link.setAttribute('href', resolve(href, false));
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    }
  });
  clean.querySelectorAll('img[src]').forEach((image) => {
    image.setAttribute('src', resolve(image.getAttribute('src') ?? '', true));
    image.setAttribute('loading', 'lazy');
    image.removeAttribute('srcset');
    if (!image.hasAttribute('alt')) image.setAttribute('alt', '');
  });
  clean.querySelectorAll('source').forEach((node) => node.removeAttribute('srcset'));
  clean.querySelectorAll('table').forEach((table) => {
    const wrap = document.createElement('div');
    wrap.className = 'table-scroll';
    table.replaceWith(wrap);
    wrap.append(table);
  });
  return clean;
}

function openReadme(project: GitHubProject): void {
  const sheet = drawer({ title: project.name, description: project.description ?? project.fullName, className: 'drawer--readme' });
  const area = h('div', { class: 'readme__scroll' });
  sheet.body.append(
    h('div', { class: 'drawer__bar' }, h('span', {}, 'README'), h('a', { href: project.url, ...external }, 'View repository ', icon(ArrowUpRight, 14))),
    area,
  );
  const load = async () => {
    area.replaceChildren(h('p', { class: 'empty', role: 'status' }, 'Loading README…'));
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(project.name)}/readme`);
      if (!response.ok) throw new Error('README unavailable');
      const readme: { text: string; path: string; branch: string } = await response.json();
      if (!readme.text.trim()) {
        area.replaceChildren(h('p', { class: 'empty' }, 'This repository has an empty README. ', h('a', { href: project.url, ...external }, 'Explore the repository')));
        return;
      }
      const article = h('article', { class: 'markdown' });
      article.append(rewriteReadme(await marked.parse(readme.text, { gfm: true }), project, readme.path, readme.branch));
      area.replaceChildren(article);
    } catch {
      area.replaceChildren(
        h(
          'div',
          { class: 'empty', role: 'status' },
          'The README couldn’t be loaded. ',
          h('button', { type: 'button', class: 'control', onclick: () => void load() }, 'Try again'),
          h('a', { href: `${project.url}#readme`, ...external }, 'Read on GitHub ', icon(ArrowUpRight, 14)),
        ),
      );
    }
  };
  sheet.open();
  void load();
}

function projectRow(project: GitHubProject, index: number): HTMLElement {
  return h(
    'li',
    { class: 'repo' },
    h('span', { class: 'repo__num', 'aria-hidden': 'true' }, String(index + 1).padStart(2, '0')),
    h(
      'div',
      { class: 'repo__body' },
      h('h3', { class: 'repo__name' }, project.name),
      FEATURED[project.name] ? h('a', { class: 'repo__featured', href: FEATURED[project.name] }, 'Read the full story →') : null,
      project.description ? h('p', { class: 'repo__description' }, tape(project.description)) : null,
      h(
        'div',
        { class: 'repo__meta' },
        project.language ? h('span', { class: 'repo__language' }, project.language) : null,
        project.topics.slice(0, 5).map((topic) => h('span', { class: 'repo__topic' }, topic)),
      ),
      h(
        'div',
        { class: 'repo__foot' },
        tape(['Updated ', h('time', { datetime: project.pushedAt }, dateLabel(project.pushedAt))]),
        h('span', { class: 'repo__stars', 'aria-label': `${project.stars} stars` }, icon(Star, 13), String(project.stars)),
        h('button', { type: 'button', class: 'ink-button ink-button--small', 'aria-label': `Read README for ${project.name}`, onclick: () => openReadme(project) }, 'README', icon(ArrowUpRight, 14)),
      ),
    ),
  );
}

function activityItem(event: GitHubActivity): HTMLElement {
  return h(
    'span',
    { class: 'ticker-tape__item' },
    h('b', {}, event.action),
    h('a', { href: event.url, ...external }, event.repo),
    event.detail ? h('span', {}, `“${event.detail}”`) : null,
    h('time', { datetime: event.date }, dateLabel(event.date)),
  );
}

// GitHub allows 60 unauthenticated requests an hour per visitor, so a refresh is reused for 15 minutes.
async function cachedGitHub<T>(path: string): Promise<T | null> {
  const key = `gh:${path}`;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (saved && Date.now() - saved.at < 15 * 60 * 1000) return saved.body as T;
  } catch {
    // storage unavailable: fetch every time
  }
  const response = await fetch(`https://api.github.com/${path}`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!response.ok) return null;
  const body = (await response.json()) as T;
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), body }));
  } catch {
    // quota or privacy mode: keep going without the cache
  }
  return body;
}

export function projects(section: SectionInfo): HTMLElement {
  const list = h('ol', { class: 'repos' });
  const tapeTrack = h('div', { class: 'ticker-tape__track' });
  const renderProjects = (items: GitHubProject[]) => {
    list.replaceChildren(...(items.length ? items.map(projectRow) : [h('li', { class: 'empty' }, tape('No starred projects to show yet.'), h('a', { href: `${PROFILE}?tab=repositories`, ...external }, 'Browse repositories on GitHub ', icon(ArrowUpRight, 14)))]));
  };
  // the activity runs as a ticker; the second copy only completes the loop and stays hidden from readers
  const renderActivity = (items: GitHubActivity[]) => {
    const run = () => h('span', { class: 'ticker-tape__run' }, ...(items.length ? items.map(activityItem) : [h('span', { class: 'ticker-tape__item' }, 'No recent public activity.')]));
    const copy = run();
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelectorAll('a').forEach((link) => link.setAttribute('tabindex', '-1'));
    tapeTrack.replaceChildren(run(), copy);
  };
  renderProjects(content.projects);
  renderActivity(content.activity);
  // the server's data shows immediately; public GitHub data refreshes it when the visitor's quota allows
  void (async () => {
    try {
      const repos: Array<{ name: string; full_name: string; description: string | null; html_url: string; private: boolean; owner: { login: string }; language: string | null; stargazers_count: number; pushed_at: string; topics?: string[]; default_branch: string }> | null = await cachedGitHub(`users/${USER}/starred?per_page=100`);
      if (!repos) return;
      if (repos.length >= 100) return; // more than one page: keep the server's complete list instead
      renderProjects(repos.filter((r) => !r.private && r.owner.login.toLowerCase() === USER).map((r) => ({
        name: r.name, fullName: r.full_name, description: r.description, url: r.html_url, language: r.language,
        stars: r.stargazers_count, pushedAt: r.pushed_at, topics: r.topics ?? [], branch: r.default_branch,
      })));
    } catch {
      // offline or rate limited: the server's data stays
    }
  })();
  void (async () => {
    try {
      const events: Array<{ id: string; type: string; created_at: string; repo: { name: string }; payload?: Record<string, any> }> | null = await cachedGitHub(`users/${USER}/events/public?per_page=30`);
      if (!events) return;
      renderActivity(events.slice(0, 8).map((event) => {
        const p = event.payload ?? {};
        const verbs: Record<string, string> = {
          PushEvent: 'Pushed changes', CreateEvent: `Created ${p.ref_type ?? 'repository'}`,
          DeleteEvent: `Deleted ${p.ref_type ?? 'branch'}`, WatchEvent: 'Starred repository',
          ForkEvent: 'Forked repository', PullRequestEvent: `${p.action ?? 'Updated'} pull request`,
          IssuesEvent: `${p.action ?? 'Updated'} issue`, IssueCommentEvent: 'Commented on issue',
          ReleaseEvent: 'Published release', PullRequestReviewEvent: 'Reviewed pull request',
        };
        return {
          id: event.id, repo: event.repo.name, date: event.created_at, action: verbs[event.type] ?? 'Updated repository',
          detail: p.pull_request?.title ?? p.issue?.title ?? p.release?.name ?? p.commits?.[0]?.message?.split('\n')[0] ?? null,
          url: p.pull_request?.html_url ?? p.issue?.html_url ?? p.release?.html_url ?? `https://github.com/${event.repo.name}`,
        };
      }));
    } catch {
      // keep the server's data
    }
  })();

  const title = h('h2', { class: 'proj-head__title', id: `${section.id}-title` }, 'Projects');
  const head = h(
    'div',
    { class: 'proj-head' },
    h('h3', { class: 'proj-head__bench' }, 'Everything else on the bench'),
    h(
      'p',
      { class: 'proj-head__count' },
      h('span', { class: 'proj-head__number' }, content.calendar ? content.calendar.totalContributions.toLocaleString('en') : '—'),
      h('span', { class: 'proj-head__caption' }, tape('contributions in the last year'), h('a', { href: PROFILE, ...external }, '@blayyyyyk ↗')),
    ),
  );
  const activity = h(
    'div',
    { class: 'ticker-tape', role: 'region', 'aria-label': 'Recent public GitHub activity' },
    h('span', { class: 'ticker-tape__label' }, 'Recent activity'),
    h('div', { class: 'ticker-tape__window' }, tapeTrack),
  );
  return posterSection(
    section,
    'Two features · then the bench',
    h('div', { class: 'proj-poster' }, title, showcases(), head, contributions(content.calendar), activity, h('div', { class: 'repos-head' }, h('span', {}, tape('Starred projects')), h('a', { href: PROFILE, ...external }, 'Explore on GitHub ↗')), list),
  );
}
