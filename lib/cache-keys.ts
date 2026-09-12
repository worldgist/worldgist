export const CACHE_TTL_MS = {
  /** Local disk feed can stay paint-worthy for a while; network always revalidates. */
  feed: 30 * 60_000,
  post: 45_000,
  profile: 5 * 60_000,
  notifications: 45_000,
  trending: 2 * 60_000,
} as const;

export const CACHE_TTL_MAX_MS = 5 * 60_000;

export const cacheKeys = {
  feed: (userId: string, tab: 'following' | 'for_you' | 'latest' | 'for-you' = 'following') => {
    const normalized = tab === 'for-you' ? 'for_you' : tab;
    if (normalized === 'following') return `feed:user:${userId}`;
    return `feed:user:${userId}:${normalized}`;
  },
  post: (postId: string) => `post:${postId}`,
  profile: (userId: string) => `profile:${userId}`,
  notifications: (userId: string) => `notifications:${userId}`,
  trending: (region = 'global') => {
    const slug = region.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'global';
    return `trending:${slug}`;
  },
} as const;
