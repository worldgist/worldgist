/** Canonical web SEO for https://www.worldgist.app */
export const SITE_URL = 'https://www.worldgist.app';
export const SITE_NAME = 'Worldgist';
export const SITE_TAGLINE = 'Connect · Share · Belong';
export const SITE_DESCRIPTION =
  'Worldgist is a social network for chat, stories, friends, and video calls. Connect with people, share updates, and belong to communities that matter.';
export const SITE_KEYWORDS =
  'Worldgist, social network, chat, messaging, stories, friends, video calls, community';

export function absoluteUrl(path = '/') {
  if (!path || path === '/') return SITE_URL;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function pageTitle(segment?: string) {
  if (!segment) return `${SITE_NAME} — ${SITE_TAGLINE}`;
  return `${segment} · ${SITE_NAME}`;
}
