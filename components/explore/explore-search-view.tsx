import { Avatar } from '@/components/chat/avatar';
import { FeedPostRow } from '@/components/feed/feed-post-row';
import { TrendRow } from '@/components/explore/trend-row';
import {
  defaultExploreTrends,
  EXPLORE_SEARCH_TABS,
  type ExploreSearchTab,
} from '@/constants/explore-search';
import {
  clearRecentFeedSearches,
  getRecentFeedSearches,
  matchingPopular,
  rememberFeedSearch,
  removeFeedSearch,
} from '@/constants/feed-search';
import {
  EXPLORE_TOPICS,
  mergeExploreTopics,
  topicFromHashtag,
  topicFromSearch,
} from '@/constants/explore';
import { formatCount } from '@/constants/news';
import type { NewsPost } from '@/constants/news';
import { XColors, XTypography } from '@/constants/x-ui';
import { useSearch } from '@/hooks/use-search';
import type { SearchKind, UserSearchHit } from '@/lib/search';
import { getSearchProvider } from '@/lib/search';
import { isSupabaseConfigured } from '@/lib/supabase';
import { openAccount } from '@/lib/open-account';
import { uniqueById } from '@/lib/posts-map';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInput as TextInputType,
} from 'react-native';

function searchKindsForTab(tab: ExploreSearchTab): SearchKind[] | undefined {
  if (tab === 'people') return ['user'];
  if (tab === 'latest' || tab === 'media') return ['post'];
  return undefined;
}

function PersonResultRow({
  hit,
  onPress,
}: {
  hit: UserSearchHit;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.personRow, pressed && styles.pressed]}>
      <Avatar
        initials={hit.account.initials}
        color={hit.account.color}
        size={40}
        uri={hit.avatar ?? undefined}
        verified={hit.verified}
      />
      <View style={styles.personCopy}>
        <Text style={styles.personName} numberOfLines={1}>
          {hit.name}
        </Text>
        <Text style={styles.personHandle} numberOfLines={1}>
          {hit.handle}
        </Text>
      </View>
    </Pressable>
  );
}

function RecentRow({ term, onPress, onRemove }: { term: string; onPress: () => void; onRemove: () => void }) {
  return (
    <View style={styles.recentRow}>
      <Pressable onPress={onPress} style={styles.recentMain}>
        <Ionicons name="search-outline" size={18} color={XColors.textSecondary} />
        <Text style={styles.recentText} numberOfLines={1}>
          {term}
        </Text>
      </Pressable>
      <Pressable onPress={onRemove} hitSlop={10} style={styles.recentRemove}>
        <Ionicons name="close" size={16} color={XColors.textSecondary} />
      </Pressable>
    </View>
  );
}

export function ExploreSearchView() {
  const inputRef = useRef<TextInputType>(null);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [tab, setTab] = useState<ExploreSearchTab>('top');
  const [recent, setRecent] = useState(getRecentFeedSearches);
  const [liveTopics, setLiveTopics] = useState(EXPLORE_TOPICS);

  const q = query.trim();
  const searching = focused || Boolean(q);
  const kinds = searchKindsForTab(tab);
  const { page, loading } = useSearch(q, kinds, tab === 'top' ? 16 : 24);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let alive = true;
    void Promise.all([
      getSearchProvider().searchTopics('', 12),
      getSearchProvider().searchHashtags('', 12),
    ])
      .then(([topicHits, tagHits]) => {
        if (!alive) return;
        setLiveTopics(mergeExploreTopics(topicHits.map(topicFromSearch), tagHits.map(topicFromHashtag)));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const trends = useMemo(() => defaultExploreTrends(liveTopics), [liveTopics]);
  const popular = matchingPopular(q);

  const posts = useMemo(() => {
    const live = page.posts.map((hit) => hit.post);
    const list = uniqueById(live);
    if (tab === 'media') {
      return list.filter((item) => item.image || item.video);
    }
    if (tab === 'latest') {
      return [...list].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
    }
    return list;
  }, [page.posts, tab]);

  function submitSearch(term: string) {
    const next = term.trim();
    if (!next) return;
    rememberFeedSearch(next);
    setRecent(getRecentFeedSearches());
    setQuery(next);
    setFocused(true);
    Keyboard.dismiss();
  }

  function removeRecent(term: string) {
    removeFeedSearch(term);
    setRecent(getRecentFeedSearches());
  }

  function openTrend(trend: (typeof trends)[number]) {
    submitSearch(trend.tag ?? trend.title);
  }

  function openPost(id: string) {
    router.push({ pathname: '/news/[id]', params: { id } });
  }

  function renderTopResults() {
    const users = page.users.slice(0, 3);
    const tags = page.hashtags.slice(0, 4);
    const hasAny = users.length || tags.length || posts.length;

    if (!hasAny && !loading) {
      return <Text style={styles.empty}>No results for &quot;{q}&quot;</Text>;
    }

    return (
      <>
        {users.length ? (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>People</Text>
            {users.map((hit) => (
              <PersonResultRow
                key={hit.id}
                hit={hit}
                onPress={() => openAccount(hit.id)}
              />
            ))}
          </View>
        ) : null}
        {tags.length ? (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>Hashtags</Text>
            {tags.map((hit) => (
              <Pressable
                key={hit.id}
                onPress={() => submitSearch(`#${hit.tag}`)}
                style={({ pressed }) => [styles.tagRow, pressed && styles.pressed]}>
                <View style={styles.tagIcon}>
                  <Ionicons name="pricetag-outline" size={16} color={XColors.textSecondary} />
                </View>
                <View style={styles.tagCopy}>
                  <Text style={styles.tagTitle}>#{hit.tag}</Text>
                  <Text style={styles.tagMeta}>{formatCount(hit.posts)} posts</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
        {posts.length ? (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>Posts</Text>
            {posts.map((item) => (
              <FeedPostRow key={item.id} post={item} onPress={() => openPost(item.id)} />
            ))}
          </View>
        ) : null}
      </>
    );
  }

  function renderMediaGrid(items: NewsPost[]) {
    if (!items.length && !loading) {
      return <Text style={styles.empty}>No media matches that search.</Text>;
    }
    return (
      <View style={styles.mediaGrid}>
        {items.map((item) => {
          const uri = item.image || item.videoPoster || item.video;
          if (!uri) return null;
          return (
            <Pressable key={item.id} style={styles.mediaCell} onPress={() => openPost(item.id)}>
              <Image source={{ uri }} style={styles.mediaImage} contentFit="cover" />
              {item.video ? (
                <View style={styles.mediaPlay}>
                  <Ionicons name="play" size={14} color={XColors.background} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {!searching ? (
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Contacts</Text>
        </View>
      ) : null}
      <View style={styles.searchBar}>
        {searching ? (
          <Pressable
            onPress={() => {
              if (q) {
                setQuery('');
                return;
              }
              setFocused(false);
              inputRef.current?.blur();
              Keyboard.dismiss();
            }}
            hitSlop={10}
            style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={XColors.text} />
          </Pressable>
        ) : null}
        <View style={styles.searchField}>
          <Ionicons name="search" size={18} color={XColors.textSecondary} />
          <TextInput
            ref={inputRef}
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onSubmitEditing={() => submitSearch(query)}
            placeholder="Search contacts"
            placeholderTextColor={XColors.textSecondary}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.searchInput}
          />
          {q ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={XColors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
        {searching ? (
          <Pressable
            onPress={() => {
              setQuery('');
              setFocused(false);
              inputRef.current?.blur();
              Keyboard.dismiss();
            }}
            style={styles.cancelBtn}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        ) : null}
      </View>

      {q ? (
        <View style={styles.tabs}>
          {EXPLORE_SEARCH_TABS.map((item) => {
            const active = tab === item.id;
            return (
              <Pressable key={item.id} onPress={() => setTab(item.id)} style={styles.tab}>
                <Text style={[styles.tabLabel, active && styles.tabLabelOn]}>{item.label}</Text>
                {active ? <View style={styles.tabIndicator} /> : <View style={styles.tabIndicatorOff} />}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}>
        {!q && focused && recent.length ? (
          <View style={styles.block}>
            <View style={styles.blockHead}>
              <Text style={styles.blockTitle}>Recent</Text>
              <Pressable
                onPress={() => {
                  clearRecentFeedSearches();
                  setRecent([]);
                }}>
                <Text style={styles.clearAll}>Clear all</Text>
              </Pressable>
            </View>
            {recent.map((term) => (
              <RecentRow
                key={term}
                term={term}
                onPress={() => submitSearch(term)}
                onRemove={() => removeRecent(term)}
              />
            ))}
          </View>
        ) : null}

        {!q && focused && popular.length ? (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>Trending searches</Text>
            {popular.slice(0, 6).map((item) => (
              <Pressable
                key={item.term}
                onPress={() => submitSearch(item.term)}
                style={({ pressed }) => [styles.popularRow, pressed && styles.pressed]}>
                <Ionicons name="trending-up" size={16} color={XColors.textSecondary} />
                <View style={styles.popularCopy}>
                  <Text style={styles.popularTitle}>{item.term}</Text>
                  <Text style={styles.popularMeta}>{item.label}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}

        {!q && !focused ? (
          <View style={styles.trendsSection}>
            <View style={styles.trendsHead}>
              <Text style={styles.trendsTitle}>Trends for you</Text>
              <Pressable hitSlop={10}>
                <Ionicons name="settings-outline" size={18} color={XColors.textSecondary} />
              </Pressable>
            </View>
            {trends.map((trend) => (
              <TrendRow key={trend.id} trend={trend} onPress={() => openTrend(trend)} />
            ))}
          </View>
        ) : null}

        {q && loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={XColors.textSecondary} />
          </View>
        ) : null}

        {q && !loading && tab === 'top' ? renderTopResults() : null}

        {q && !loading && tab === 'people'
          ? page.users.length
            ? page.users.map((hit) => (
                <PersonResultRow
                  key={hit.id}
                  hit={hit}
                  onPress={() => openAccount(hit.id)}
                />
              ))
            : (
              <Text style={styles.empty}>No people match that search.</Text>
            )
          : null}

        {q && !loading && tab === 'latest'
          ? posts.length
            ? posts.map((item) => (
                <FeedPostRow key={item.id} post={item} onPress={() => openPost(item.id)} />
              ))
            : (
              <Text style={styles.empty}>No posts match that search.</Text>
            )
          : null}

        {q && !loading && tab === 'media' ? renderMediaGrid(posts) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: XColors.background,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: XColors.text,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    borderRadius: 999,
    backgroundColor: XColors.border,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: XColors.text,
    paddingVertical: 0,
  },
  cancelBtn: {
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  cancelText: {
    fontSize: 15,
    color: XColors.text,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 12,
  },
  tabLabel: {
    ...XTypography.tab,
    color: XColors.textSecondary,
  },
  tabLabelOn: {
    color: XColors.text,
  },
  tabIndicator: {
    marginTop: 12,
    width: 56,
    height: 4,
    borderRadius: 2,
    backgroundColor: XColors.text,
  },
  tabIndicatorOff: {
    marginTop: 12,
    height: 4,
  },
  content: {
    paddingBottom: 32,
  },
  trendsSection: {
    paddingTop: 4,
  },
  trendsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  trendsTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: XColors.text,
  },
  block: {
    paddingTop: 8,
  },
  blockHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  blockTitle: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    fontSize: 20,
    fontWeight: '800',
    color: XColors.text,
  },
  clearAll: {
    fontSize: 14,
    color: XColors.reply,
    fontWeight: '600',
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  recentMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recentText: {
    flex: 1,
    fontSize: 16,
    color: XColors.text,
  },
  recentRemove: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popularRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  popularCopy: {
    flex: 1,
  },
  popularTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: XColors.text,
  },
  popularMeta: {
    marginTop: 2,
    fontSize: 13,
    color: XColors.textSecondary,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  personCopy: {
    flex: 1,
    minWidth: 0,
  },
  personName: {
    ...XTypography.name,
    color: XColors.text,
  },
  personHandle: {
    marginTop: 2,
    fontSize: 14,
    color: XColors.textSecondary,
  },
  followBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: XColors.text,
  },
  followingBtn: {
    backgroundColor: XColors.background,
    borderWidth: 1,
    borderColor: XColors.borderStrong,
  },
  followText: {
    fontSize: 14,
    fontWeight: '700',
    color: XColors.background,
  },
  followingText: {
    color: XColors.text,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  tagIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: XColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagCopy: {
    flex: 1,
  },
  tagTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: XColors.text,
  },
  tagMeta: {
    marginTop: 2,
    fontSize: 13,
    color: XColors.textSecondary,
  },
  mediaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
    padding: 1,
  },
  mediaCell: {
    width: '33%',
    aspectRatio: 1,
    backgroundColor: XColors.border,
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  mediaPlay: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 20, 25, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loading: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  empty: {
    textAlign: 'center',
    color: XColors.textSecondary,
    fontSize: 15,
    lineHeight: 20,
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  pressed: {
    backgroundColor: 'rgba(15, 20, 25, 0.03)',
  },
});
