import type { FeedTab } from '@/constants/feed';
import { NEWS, type NewsPost } from '@/constants/news';
import { useAuth } from '@/context/auth-context';
import { useEngagement } from '@/context/engagement-context';
import { getHomeFeed } from '@/lib/api';
import { CACHE_TTL_MS } from '@/lib/cache-keys';
import {
  peekFeedCache,
  readFeedCache,
  writeFeedCache,
  type CachedFeed,
  type FeedCursor,
} from '@/lib/feed-cache';
import { measureToNextFrame } from '@/lib/metrics';
import { queryKeys } from '@/lib/query-keys';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';

type FeedPage = {
  items: NewsPost[];
  nextCursor: FeedCursor;
  hasMore: boolean;
  reactions?: { id: string; liked: boolean; saved: boolean }[];
};

type FeedInfinite = {
  pages: FeedPage[];
  pageParams: FeedCursor[];
};

function demoPage(): FeedPage {
  return { items: [...NEWS], nextCursor: null, hasMore: false, reactions: [] };
}

function pageFromCache(cached: CachedFeed): FeedInfinite {
  return {
    pages: [
      {
        items: cached.items,
        nextCursor: cached.cursor,
        hasMore: cached.hasMore,
      },
    ],
    pageParams: [null],
  };
}

export function useHomeFeed(tab: FeedTab = 'for-you') {
  const { user } = useAuth();
  const { applyServerReactions } = useEngagement();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const key = queryKeys.feed(userId ?? 'anon', tab);
  const bypassCacheRef = useRef(false);
  const applyReactionsRef = useRef(applyServerReactions);
  applyReactionsRef.current = applyServerReactions;

  // Disk hydrate completes before we treat empty as a true cold load.
  const [diskReady, setDiskReady] = useState(() => {
    if (!userId || !isSupabaseConfigured) return true;
    return Boolean(peekFeedCache(userId, tab)?.items?.length);
  });

  // Seed React Query from memory / AsyncStorage so the shell paints with posts.
  useEffect(() => {
    if (!userId || !isSupabaseConfigured) {
      setDiskReady(true);
      return;
    }
    let alive = true;
    const mem = peekFeedCache(userId, tab);
    if (mem?.items?.length) {
      const existing = queryClient.getQueryData<FeedInfinite>(key);
      if (!existing?.pages?.length) queryClient.setQueryData(key, pageFromCache(mem));
      setDiskReady(true);
    }
    void readFeedCache(userId, tab).then((cached) => {
      if (!alive) return;
      if (cached?.items?.length) {
        const existing = queryClient.getQueryData<FeedInfinite>(key);
        if (!existing?.pages?.length) queryClient.setQueryData(key, pageFromCache(cached));
      }
      setDiskReady(true);
    });
    return () => {
      alive = false;
    };
  }, [key, queryClient, tab, userId]);

  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: async ({ pageParam }): Promise<FeedPage> => {
      if (!isSupabaseConfigured) return demoPage();
      const bypassCache = bypassCacheRef.current;
      bypassCacheRef.current = false;
      const result = await getHomeFeed(
        tab,
        pageParam as FeedCursor,
        undefined,
        bypassCache ? { bypassCache: true } : undefined,
      );
      if (result.status !== 'success' || !result.data) {
        throw new Error(result.error?.message ?? 'Could not load the feed.');
      }
      if (result.data.reactions?.length) {
        applyReactionsRef.current(result.data.reactions);
      }
      return {
        items: result.data.items,
        nextCursor: result.data.nextCursor,
        hasMore: result.data.hasMore && result.data.items.length > 0,
        reactions: result.data.reactions,
      };
    },
    initialPageParam: null as FeedCursor,
    getNextPageParam: (last) => (last.hasMore && last.nextCursor ? last.nextCursor : undefined),
    enabled: Boolean(userId) || !isSupabaseConfigured,
    staleTime: Math.min(CACHE_TTL_MS.feed, 60_000),
    gcTime: CACHE_TTL_MS.feed,
    placeholderData: () => {
      if (!userId) return undefined;
      const cached = peekFeedCache(userId, tab);
      return cached?.items?.length ? pageFromCache(cached) : undefined;
    },
  });

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;
    const first = query.data?.pages[0];
    if (!first?.items?.length) return;
    void writeFeedCache(userId, tab, {
      items: first.items,
      cursor: first.nextCursor,
      hasMore: first.hasMore,
    });
  }, [query.data?.pages, tab, userId]);

  const items = useMemo(() => {
    const pages = query.data?.pages ?? [];
    const seen = new Set<string>();
    const merged: NewsPost[] = [];
    for (const page of pages) {
      for (const post of page.items) {
        if (seen.has(post.id)) continue;
        seen.add(post.id);
        merged.push(post);
      }
    }
    return merged;
  }, [query.data?.pages]);

  useEffect(() => {
    if (!query.isSuccess || !items.length) return;
    measureToNextFrame({ screen: 'home', tab });
  }, [items.length, query.isSuccess, tab]);

  return {
    items,
    error: query.error instanceof Error ? query.error.message : query.error ? String(query.error) : null,
    // Show skeleton only after disk miss + still waiting on network.
    loading: query.isPending && items.length === 0 && diskReady,
    hydrating: query.isFetching && !query.isFetchingNextPage && items.length > 0,
    loadingMore: query.isFetchingNextPage,
    hasMore: Boolean(query.hasNextPage),
    refresh: async (options?: { bypassCache?: boolean }) => {
      if (options?.bypassCache) bypassCacheRef.current = true;
      const current = queryClient.getQueryData<FeedInfinite>(key);
      if (current?.pages?.length) {
        queryClient.setQueryData<FeedInfinite>(key, {
          pages: current.pages.slice(0, 1),
          pageParams: [null],
        });
      }
      await queryClient.refetchQueries({ queryKey: key, type: 'active' });
    },
    loadMore: async () => {
      if (!query.hasNextPage || query.isFetchingNextPage) return;
      await query.fetchNextPage();
    },
    isStale: query.isStale,
  };
}
