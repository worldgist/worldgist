import { HomeCompose } from '@/components/home/home-compose';
import { HomeHeader } from '@/components/home/home-header';
import { HomePostCard } from '@/components/home/home-post-card';
import { HomeStories } from '@/components/home/home-stories';
import { FeedSearch } from '@/components/feed/feed-search';
import { FeedSkeleton } from '@/components/feed/feed-skeleton';
import { PullToRefreshHost, usePullToRefresh } from '@/components/feed/pull-to-refresh';
import { AuthColors } from '@/constants/auth';
import { FEED_LIST, type FeedTab } from '@/constants/feed';
import {
  clearRecentFeedSearches,
  getRecentFeedSearches,
  rememberFeedSearch,
} from '@/constants/feed-search';
import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import type { NewsPost } from '@/constants/news';
import { useAuth } from '@/context/auth-context';
import { useEngagement } from '@/context/engagement-context';
import {
  FEED_VIDEO_VIEWABILITY,
  FeedVideoProvider,
  useFeedVideo,
} from '@/context/feed-video-context';
import { useStatus } from '@/context/status-context';
import { useHomeFeed } from '@/hooks/use-home-feed';
import { openAccount } from '@/lib/open-account';
import { sessionUserId } from '@/lib/session';
import { isSupabaseConfigured } from '@/lib/supabase';
import { invalidateFeedCaches } from '@/lib/upstash-cache';
import { FlashList, type FlashListRef, type ListRenderItem } from '@shopify/flash-list';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function feedItemType(item: NewsPost) {
  const media = item.kind === 'repost' && item.repostOf ? item.repostOf : item;
  if (media.video) return 'video';
  if (media.image) return 'image';
  if (media.poll || media.event) return 'rich';
  return 'text';
}

function HomeFeedList() {
  const { user } = useAuth();
  const { createdPosts } = useEngagement();
  const { reload: reloadStories } = useStatus();
  const feedVideo = useFeedVideo();
  const [tab] = useState<FeedTab>('for-you');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState(getRecentFeedSearches);
  const [refreshing, setRefreshing] = useState(false);
  const listRef = useRef<FlashListRef<NewsPost>>(null);

  const { items, loading, hydrating, loadingMore, hasMore, error, refresh, loadMore } = useHomeFeed(tab);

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

  useFocusEffect(
    useCallback(() => {
      setRecent(getRecentFeedSearches());
    }, []),
  );

  const onRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      if (isSupabaseConfigured) {
        const viewerId = user?.id || (await sessionUserId());
        if (viewerId) void invalidateFeedCaches(viewerId);
      }
      await Promise.all([
        refresh({ bypassCache: true }),
        STATUS_FEATURES_ENABLED ? reloadStories() : Promise.resolve(),
      ]);
      listRef.current?.scrollToTop({ animated: true });
    } finally {
      setRefreshing(false);
    }
  }, [refresh, refreshing, reloadStories, user?.id]);

  const pull = usePullToRefresh({
    refreshing,
    onRefresh,
    enabled: !searching,
  });

  const openPost = useCallback((id: string) => {
    router.push({ pathname: '/news/[id]', params: { id } });
  }, []);

  const renderItem = useCallback<ListRenderItem<NewsPost>>(
    ({ item }) => <HomePostCard post={item} onPress={() => openPost(item.id)} />,
    [openPost],
  );

  const keyExtractor = useCallback((item: NewsPost) => item.id, []);

  const onEndReached = useCallback(() => {
    if (!hasMore || loading || loadingMore || refreshing || hydrating) return;
    void loadMore();
  }, [hasMore, hydrating, loadMore, loading, loadingMore, refreshing]);

  const viewabilityConfig = useRef(FEED_VIDEO_VIEWABILITY).current;
  const onViewableItemsChanged = feedVideo?.onViewableItemsChanged;

  const listHeader = useMemo(
    () => (
      <View>
        <HomeCompose />
        <HomeStories />
        {hydrating && feed.length > 0 ? (
          <View style={styles.hydrateBar} accessibilityLabel="Updating feed">
            <ActivityIndicator size="small" color={AuthColors.primary} />
            <Text style={styles.hydrateText}>Updating…</Text>
          </View>
        ) : null}
        {error ? (
          <Pressable style={styles.errorBanner} onPress={() => void onRefresh()}>
            <Text style={styles.errorText}>{error} · Tap to retry</Text>
          </Pressable>
        ) : null}
      </View>
    ),
    [error, feed.length, hydrating, onRefresh],
  );

  const listEmpty = useMemo(
    () =>
      loading ? (
        <FeedSkeleton />
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Welcome home</Text>
          <Text style={styles.emptySub}>Share an update or add friends to fill your feed.</Text>
        </View>
      ),
    [loading],
  );

  const listFooter = useMemo(
    () =>
      loadingMore ? (
        <View style={styles.footer}>
          <ActivityIndicator color={AuthColors.primary} />
        </View>
      ) : (
        <View style={styles.footerSpacer} />
      ),
    [loadingMore],
  );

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
          onOpenUser={(id, account) => openAccount(id, account)}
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
      <PullToRefreshHost
        indicator={pull.indicator}
        touch={pull.touch}
        header={<HomeHeader searching={false} onToggleSearch={() => setSearching(true)} />}>
        <FlashList
          ref={listRef}
          data={feed}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          getItemType={feedItemType}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={listEmpty}
          ListFooterComponent={listFooter}
          refreshing={refreshing}
          onRefresh={() => void onRefresh()}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void onRefresh()}
              tintColor={AuthColors.primary}
              colors={[AuthColors.primary]}
              progressBackgroundColor={AuthColors.white}
            />
          }
          onScroll={pull.onScroll}
          scrollEventThrottle={16}
          onEndReached={onEndReached}
          onEndReachedThreshold={FEED_LIST.onEndReachedThreshold}
          drawDistance={FEED_LIST.drawDistance}
          viewabilityConfig={viewabilityConfig}
          onViewableItemsChanged={onViewableItemsChanged}
          contentContainerStyle={feed.length ? undefined : styles.flexGrow}
          style={styles.list}
        />
      </PullToRefreshHost>
    </SafeAreaView>
  );
}

export default function HomeScreen() {
  return (
    <FeedVideoProvider>
      <HomeFeedList />
    </FeedVideoProvider>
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
  hydrateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    backgroundColor: AuthColors.white,
  },
  hydrateText: {
    fontSize: 12,
    fontWeight: '600',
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
