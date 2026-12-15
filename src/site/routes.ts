// The site is a home page plus one story page per featured project. Links that point at home sections
// stay in-page on the home page and become absolute everywhere else.

export const POSTS = [
  { slug: 'mario-kart', title: 'MarI/O Kart', kicker: 'Reinforcement learning in Mario Kart DS', path: '/projects/mario-kart/' },
  { slug: 'snake-ml', title: 'Snake-ML', kicker: 'Navigation in N dimensions, in the browser', path: '/projects/snake-ml/' },
] as const;

export type PostSlug = (typeof POSTS)[number]['slug'];

export const isHome = () => document.body.dataset.page !== 'post';

export const home = (id: string) => (isHome() ? `#${id}` : `/#${id}`);

export const post = (slug: PostSlug, anchor?: string) => `${POSTS.find((p) => p.slug === slug)!.path}${anchor ? `#${anchor}` : ''}`;
