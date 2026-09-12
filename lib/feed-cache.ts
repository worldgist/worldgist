import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FeedTab } from '@/constants/feed';
import { CACHE_TTL_MS, cacheKeys } from '@/lib/cache-keys';
import type { NewsPost } from '@/constants/news';

export type FeedCursor = string | null;

export type CachedFeed = {
  tab: FeedTab;
  items: NewsPost[];
  cursor: FeedCursor;
  hasMore: boolean;
  savedAt: number;
};

const memory = new Map<string, CachedFeed>();

function tabKey(tab: FeedTab): 'following' | 'for_you' | 'latest' {
  if (tab === 'for-you') return 'for_you';
  return tab;
}

function key(userId: string, tab: FeedTab) {
  return cacheKeys.feed(userId, tabKey(tab));
}

/** Sync memory hit for first paint — never wait on AsyncStorage. */
export function peekFeedCache(userId: string, tab: FeedTab): CachedFeed | null {
  return memory.get(key(userId, tab)) ?? null;
}

export async function readFeedCache(userId: string, tab: FeedTab): Promise<CachedFeed | null> {
  const mem = peekFeedCache(userId, tab);
  if (mem?.items?.length) return mem;
  try {
    const raw = await AsyncStorage.getItem(key(userId, tab));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedFeed;
    if (parsed.cursor && typeof parsed.cursor !== 'string') {
      parsed.cursor = null;
    }
    if (!parsed?.items?.length) return parsed ?? null;
    memory.set(key(userId, tab), parsed);
    return parsed;
  } catch {
    return null;
  }
}

export function isFeedCacheFresh(cache: CachedFeed | null) {
  if (!cache) return false;
  return Date.now() - cache.savedAt < CACHE_TTL_MS.feed;
}

export async function writeFeedCache(userId: string, tab: FeedTab, value: Omit<CachedFeed, 'tab' | 'savedAt'>) {
  const blob: CachedFeed = { ...value, tab, savedAt: Date.now() };
  memory.set(key(userId, tab), blob);
  try {
    await AsyncStorage.setItem(key(userId, tab), JSON.stringify(blob));
  } catch {
    // Best-effort cache.
  }
}

export async function clearFeedCache(userId: string, tab?: FeedTab) {
  const tabs: FeedTab[] = tab ? [tab] : ['for-you', 'following', 'latest'];
  for (const item of tabs) memory.delete(key(userId, item));
  await Promise.all(tabs.map((item) => AsyncStorage.removeItem(key(userId, item)).catch(() => undefined)));
}

/** Warm memory from disk so the next screen mount paints without a skeleton. */
export async function warmFeedCache(userId: string, tab: FeedTab = 'for-you') {
  await readFeedCache(userId, tab);
}
