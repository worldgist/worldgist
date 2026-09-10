import { HomeCompose } from '@/components/home/home-compose';
import { HomeHeader } from '@/components/home/home-header';
import { HomePostCard } from '@/components/home/home-post-card';
import { HomeStories } from '@/components/home/home-stories';
import { FeedSearch } from '@/components/feed/feed-search';
import { FeedSkeleton } from '@/components/feed/feed-skeleton';
import { AuthColors } from '@/constants/auth';
import { FEED_LIST, type FeedTab } from '@/constants/feed';
import {
  clearRecentFeedSearches,
  getRecentFeedSearches,
  rememberFeedSearch,
} from '@/constants/feed-search';
import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import { NEWS, type NewsPost } from '@/constants/news';
import { useAuth } from '@/context/auth-context';
import { useEngagement } from '@/context/engagement-context';
import { useStatus } from '@/context/status-context';
import { getHomeFeed } from '@/lib/api';
import type { FeedCursor } from '@/lib/feed-cache';
import { openAccount } from '@/lib/open-account';
import { sessionUserId } from '@/lib/session';
import { isSupabaseConfigured } from '@/lib/supabase';
import { invalidateFeedCaches } from '@/lib/upstash-cache';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const { user } = useAuth();
  const { createdPosts } = useEngagement();
  const { reload: reloadStories } = useStatus();
  const [tab] = useState<FeedTab>('for-you');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState(getRecentFeedSearches);
  const [items, setItems] = useState<NewsPost[]>([]);
  const [cursor, setCursor] = useState<FeedCursor>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const feed = useMemo(() => {
    const seen = new Set<string>();
    const merged: NewsPost[] = [];
    for (const post of [...createdPosts, ...items]) {
      if (seen.has(post.id)) continue;
      seen.add(post.id);
      merged.push(post);
    }
    return merged;
  }, [createdPosts, items]);

  const loadPage = useCallback(
    async (
      mode: 'replace' | 'append',
      nextCursor: FeedCursor = null,
      options?: { bypassCache?: boolean },
    ) => {
      if (!isSupabaseConfigured) {
        setItems([...NEWS]);
        setCursor(null);
        setHasMore(false);
        setLoading(false);
        setLoadingMore(false);
        setError(null);
        return;
      }

      if (mode === 'replace') setError(null);
      const result = await getHomeFeed(tab, nextCursor, undefined, options);
      if (result.status !== 'success' || !result.data) {
        if (mode === 'replace') {
          setItems([...NEWS]);
          setError(result.error?.message ?? null);
        }
        setHasMore(false);
        return;
      }

      const page = result.data;
      setItems((current) => (mode === 'append' ? [...current, ...page.items] : page.items));
      setCursor(page.nextCursor);
      setHasMore(page.hasMore && page.items.length > 0);
    },
    [tab],
  );

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void loadPage('replace').finally(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [loadPage, user?.id]);

  useFocusEffect(
    useCallback(() => {
      setRecent(getRecentFeedSearches());
    }, []),
  );

  async function onRefresh() {
    setRefreshing(true);
    try {
      if (isSupabaseConfigured) {
        const viewerId = user?.id || (await sessionUserId());
        if (viewerId) await invalidateFeedCaches(viewerId);
      }
      await Promise.all([
        loadPage('replace', null, { bypassCache: true }),
        STATUS_FEATURES_ENABLED ? reloadStories() : Promise.resolve(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }

  async function onEndReached() {
    if (!hasMore || loading || loadingMore || refreshing || !cursor) return;
    setLoadingMore(true);
    await loadPage('append', cursor);
    setLoadingMore(false);
  }

  function openPost(id: string) {
    router.push({ pathname: '/news/[id]', params: { id } });
  }

  function submitSearch(value: string) {
    const next = value.trim();
    if (next.length < 2) return;
    rememberFeedSearch(next);
    setRecent(getRecentFeedSearches());
    setQuery(next);
  }

  if (searching) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <StatusBar style="dark" />
        <HomeHeader searching onToggleSearch={() => setSearching(false)} />
        <FeedSearch
          query={query}
          recent={recent}
          onChangeQuery={setQuery}
          onSubmit={submitSearch}
          onOpenPost={openPost}
          onOpenUser={(id) => openAccount(id)}
          onOpenHashtag={(tag) => {
            const value = tag.startsWith('#') ? tag : `#${tag}`;
            setQuery(value);
            submitSearch(value);
          }}
          onOpenTopic={(slug) => setQuery(slug)}
          onClearRecent={() => {
            clearRecentFeedSearches();
            setRecent([]);
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <HomeHeader searching={false} onToggleSearch={() => setSearching(true)} />
      <FlatList
        data={feed}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <HomePostCard post={item} onPress={() => openPost(item.id)} />}
        ListHeaderComponent={
          <View>
            <HomeCompose />
            <HomeStories />
            {error ? (
              <Pressable style={styles.errorBanner} onPress={() => void onRefresh()}>
                <Text style={styles.errorText}>{error} · Tap to retry</Text>
              </Pressable>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <FeedSkeleton />
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Welcome home</Text>
              <Text style={styles.emptySub}>Share an update or add friends to fill your feed.</Text>
            </View>
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <ActivityIndicator color={AuthColors.primary} />
            </View>
          ) : (
            <View style={styles.footerSpacer} />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={AuthColors.primary}
            colors={[AuthColors.primary]}
            progressBackgroundColor={AuthColors.white}
          />
        }
        onEndReached={() => void onEndReached()}
        onEndReachedThreshold={FEED_LIST.onEndReachedThreshold}
        initialNumToRender={FEED_LIST.initialNumToRender}
        maxToRenderPerBatch={FEED_LIST.maxToRenderPerBatch}
        windowSize={FEED_LIST.windowSize}
        updateCellsBatchingPeriod={FEED_LIST.updateCellsBatchingPeriod}
        removeClippedSubviews
        contentContainerStyle={feed.length ? undefined : styles.flexGrow}
        style={styles.list}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.lightFill,
  },
  list: {
    flex: 1,
    backgroundColor: AuthColors.lightFill,
  },
  flexGrow: {
    flexGrow: 1,
  },
  empty: {
    paddingHorizontal: 28,
    paddingTop: 48,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: AuthColors.lightText,
    marginBottom: 8,
  },
  emptySub: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    color: AuthColors.lightMuted,
  },
  errorBanner: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FEF3C7',
  },
  errorText: {
    fontSize: 13,
    color: '#92400E',
  },
  footer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  footerSpacer: {
    height: 24,
  },
});
