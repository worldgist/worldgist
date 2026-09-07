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

function tabKey(tab: FeedTab): 'following' | 'for_you' | 'latest' {
  if (tab === 'for-you') return 'for_you';
  return tab;
}

function key(userId: string, tab: FeedTab) {
  return cacheKeys.feed(userId, tabKey(tab));
}

export async function readFeedCache(userId: string, tab: FeedTab): Promise<CachedFeed | null> {
  try {
    const raw = await AsyncStorage.getItem(key(userId, tab));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedFeed;
    if (parsed.cursor && typeof parsed.cursor !== 'string') {
      parsed.cursor = null;
    }
    if (!parsed?.items?.length) return parsed;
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
  try {
    await AsyncStorage.setItem(key(userId, tab), JSON.stringify(blob));
  } catch {
    // Best-effort cache.
  }
}

export async function clearFeedCache(userId: string, tab?: FeedTab) {
  const tabs: FeedTab[] = tab ? [tab] : ['for-you', 'following', 'latest'];
  await Promise.all(tabs.map((item) => AsyncStorage.removeItem(key(userId, item)).catch(() => undefined)));
}
