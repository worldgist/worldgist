import { logError } from '@/lib/log';
import { recordMetric } from '@/lib/metrics';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

/** Server-side Upstash TTLs (seconds). */
export const CACHE_TTL_SEC = {
  feed: 45,
  trending: 90,
  post: 180,
  profile: 600,
  comments: 45,
  search: 90,
  news: 90,
  engagement: 30,
  counts: 300,
  notificationsUnread: 15,
} as const;

const DEV = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';

function cacheLog(event: 'HIT' | 'MISS' | 'SET' | 'DELETE' | 'ERROR', key: string, extra?: string) {
  if (!DEV) return;
  const suffix = extra ? ` ${extra}` : '';
  console.info(`[cache] ${event} ${key}${suffix}`);
}

export function normalizeSearchQuery(query: string) {
  return query.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 80);
}

export function feedCacheKey(userId: string, tab: string, cursor: string | null, limit: number) {
  const normalizedTab = tab === 'for-you' ? 'for_you' : tab;
  const cursorPart = cursor ? encodeURIComponent(cursor).slice(0, 120) : '0';
  return `feed:user:${userId}:${normalizedTab}:c:${cursorPart}:l:${limit}`;
}

export function trendingCacheKey(region = 'global', viewerId?: string | null) {
  const slug = region.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'global';
  return `trending:posts:${slug}:v:${viewerId ?? 'anon'}`;
}

export function postCacheKey(postId: string, viewerId?: string | null) {
  return `post:${postId}:v:${viewerId ?? 'anon'}`;
}

export function profileCacheKey(profileId: string, viewerId?: string | null) {
  return `user:profile:${profileId}:v:${viewerId ?? 'anon'}`;
}

export function commentsCacheKey(postId: string, page: number, limit: number, viewerId?: string | null) {
  return `post:${postId}:comments:p:${page}:l:${limit}:v:${viewerId ?? 'anon'}`;
}

export function postLikesKey(postId: string) {
  return `post:${postId}:likes`;
}

export function postRepostsKey(postId: string) {
  return `post:${postId}:reposts`;
}

export function followerCountKey(userId: string) {
  return `user:${userId}:followers_count`;
}

export function followingCountKey(userId: string) {
  return `user:${userId}:following_count`;
}

export function searchCacheKey(query: string, page: number, kind = 'all', viewerId?: string | null) {
  return `search:${normalizeSearchQuery(query)}:${kind}:p:${page}:v:${viewerId ?? 'anon'}`;
}

export function newsListKey(kind: string, page: number) {
  return `news:${kind}:p:${page}`;
}

export function notificationsUnreadKey(userId: string) {
  // Must stay under authorizeCacheKey: notifications:unread:${userId}...
  return `notifications:unread:${userId}:fb`;
}

function commentsPageFromCursor(cursor: string | null) {
  if (!cursor) return 1;
  const n = Number(cursor);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 1;
}

export { commentsPageFromCursor };

async function invokeCache<T = unknown>(body: Record<string, unknown>): Promise<T | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const { data, error } = await supabase.functions.invoke('cache', { body });
    if (error) {
      cacheLog('ERROR', String(body.key ?? body.prefix ?? ''), error.message);
      return null;
    }
    return data as T;
  } catch (error) {
    cacheLog('ERROR', String(body.key ?? body.prefix ?? ''), error instanceof Error ? error.message : '');
    logError('api', error, { action: 'upstash_cache' });
    return null;
  }
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const payload = await invokeCache<{ hit?: boolean; value?: T | null; enabled?: boolean }>({
    action: 'get',
    key,
  });
  if (!payload?.enabled) return null;
  if (payload.hit && payload.value !== undefined && payload.value !== null) {
    cacheLog('HIT', key);
    return payload.value as T;
  }
  cacheLog('MISS', key);
  return null;
}

export async function cacheSet(key: string, value: unknown, ttlSec: number): Promise<void> {
  const payload = await invokeCache<{ ok?: boolean; enabled?: boolean }>({
    action: 'set',
    key,
    value,
    ttl: ttlSec,
  });
  if (payload?.ok) cacheLog('SET', key, `ttl=${ttlSec}s`);
}

export async function cacheDel(key: string): Promise<void> {
  await invokeCache({ action: 'del', key });
  cacheLog('DELETE', key);
}

export async function cacheDelPrefix(prefix: string): Promise<void> {
  await invokeCache({ action: 'del_prefix', prefix });
  cacheLog('DELETE', `${prefix}*`);
}

/** In-flight loaders — lightweight stampede protection within one app instance. */
const inflight = new Map<string, Promise<unknown>>();

/** Cache-aside with DB fallback when Upstash is unavailable. */
export async function withCache<T>(
  key: string,
  ttlSec: number,
  loader: () => Promise<T>,
  options?: { bypass?: boolean },
): Promise<T> {
  if (!options?.bypass) {
    const hit = await cacheGet<T>(key);
    if (hit !== null) {
      recordMetric('cache.hit', 1, { key: key.slice(0, 48) });
      return hit;
    }
    recordMetric('cache.miss', 1, { key: key.slice(0, 48) });

    const pending = inflight.get(key);
    if (pending) return pending as Promise<T>;
  } else {
    inflight.delete(key);
  }

  const promise = (async () => {
    try {
      const data = await loader();
      void cacheSet(key, data, ttlSec);
      return data;
    } finally {
      inflight.delete(key);
    }
  })();

  if (!options?.bypass) inflight.set(key, promise);
  return promise;
}

export async function invalidateFeedCaches(userId: string) {
  await cacheDelPrefix(`feed:user:${userId}`);
}

export async function invalidateTrendingCaches() {
  await cacheDelPrefix('trending:');
}

export async function invalidatePostCaches(postId: string) {
  await cacheDelPrefix(`post:${postId}:v:`);
  await cacheDel(postLikesKey(postId));
  await cacheDel(postRepostsKey(postId));
  await cacheDelPrefix(`post:${postId}:comments:`);
}

export async function invalidateProfileCache(userId: string) {
  await cacheDelPrefix(`user:profile:${userId}:`);
  await cacheDel(followerCountKey(userId));
  await cacheDel(followingCountKey(userId));
}

export async function invalidateSearchCaches() {
  await cacheDelPrefix('search:');
}

export async function invalidateNotificationsUnread(userId: string) {
  await cacheDel(notificationsUnreadKey(userId));
}
