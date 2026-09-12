import { Avatar } from '@/components/chat/avatar';
import type { PublicAccount } from '@/constants/accounts';
import { AuthColors } from '@/constants/auth';
import {
  WORLDGIST_SEARCHES,
  matchingHeadlines,
  matchingPopular,
  type PopularSearch,
} from '@/constants/feed-search';
import { formatCount } from '@/constants/news';
import type { NewsPost } from '@/constants/news';
import { useSearch } from '@/hooks/use-search';
import type { HashtagSearchHit, TopicSearchHit, UserSearchHit } from '@/lib/search';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

type FeedSearchProps = {
  query: string;
  recent: string[];
  onChangeQuery: (value: string) => void;
  onSubmit: (value: string) => void;
  onOpenPost: (id: string) => void;
  onOpenUser: (id: string, account?: PublicAccount) => void;
  onOpenHashtag: (tag: string) => void;
  onOpenTopic: (slug: string) => void;
  onClearRecent: () => void;
};

export function FeedSearch({
  query,
  recent,
  onChangeQuery,
  onSubmit,
  onOpenPost,
  onOpenUser,
  onOpenHashtag,
  onOpenTopic,
  onClearRecent,
}: FeedSearchProps) {
  const q = query.trim();
  const { page, loading } = useSearch(q, undefined, 6);
  const popular = matchingPopular(query);
  const headlines = matchingHeadlines(query);
  const liveHeadlines = page.posts.map((hit) => hit.post);
  const showRecent = !q && recent.length > 0;
  const showPopular = popular.length > 0;
  const showLive = q.length >= 1;

  return (
    <View style={styles.wrap}>
      <View style={styles.field}>
        <Ionicons name="search" size={20} color={AuthColors.primary} />
        <TextInput
          autoFocus
          value={query}
          onChangeText={onChangeQuery}
          onSubmitEditing={() => onSubmit(query)}
          placeholder="Search Worldgist"
          placeholderTextColor="#6F6F7C"
          selectionColor={AuthColors.primary}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect
          underlineColorAndroid="transparent"
          style={styles.input}
        />
        {query ? (
          <Pressable onPress={() => onChangeQuery('')} hitSlop={8} accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={20} color="#6F6F7C" />
          </Pressable>
        ) : null}
      </View>

      {!q ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chips}>
          {WORLDGIST_SEARCHES.map((item) => (
            <SearchChip key={item.term} item={item} onPress={() => onSubmit(item.term)} />
          ))}
        </ScrollView>
      ) : null}

      {showRecent ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Recent</Text>
            <Pressable onPress={onClearRecent} hitSlop={8}>
              <Text style={styles.clearAll}>Clear</Text>
            </Pressable>
          </View>
          {recent.map((term) => (
            <SearchRow
              key={term}
              icon="time-outline"
              title={term}
              subtitle="You searched this on Worldgist"
              onPress={() => onSubmit(term)}
            />
          ))}
        </View>
      ) : null}

      {showPopular ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{q ? 'Matching searches' : 'People search on Worldgist'}</Text>
          {popular.slice(0, 6).map((item) => (
            <SearchRow
              key={item.term}
              icon="trending-up"
              title={item.term}
              subtitle={`${item.label} on Worldgist`}
              onPress={() => onSubmit(item.term)}
            />
          ))}
        </View>
      ) : null}

      {showLive && loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={AuthColors.primary} />
        </View>
      ) : null}

      {showLive && page.users.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>People</Text>
          {page.users.map((hit) => (
            <UserHitRow key={hit.id} hit={hit} onPress={() => onOpenUser(hit.id, hit.account)} />
          ))}
        </View>
      ) : null}

      {showLive && page.hashtags.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Hashtags</Text>
          {page.hashtags.map((hit) => (
            <HashtagHitRow key={hit.id} hit={hit} onPress={() => onOpenHashtag(hit.tag)} />
          ))}
        </View>
      ) : null}

      {showLive && page.topics.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Topics</Text>
          {page.topics.map((hit) => (
            <TopicHitRow key={hit.id} hit={hit} onPress={() => onOpenTopic(hit.slug)} />
          ))}
        </View>
      ) : null}

      {liveHeadlines.length || headlines.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Stories</Text>
          {liveHeadlines.map((item) => (
            <HeadlineRow key={item.id} post={item} query={q} onPress={() => onOpenPost(item.id)} />
          ))}
          {headlines
            .filter((item) => !liveHeadlines.some((post) => post.id === item.id))
            .map((item) => (
              <HeadlineRow key={item.id} post={item} query={q} onPress={() => onOpenPost(item.id)} />
            ))}
        </View>
      ) : null}
    </View>
  );
}

function SearchChip({ item, onPress }: { item: PopularSearch; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
      <Ionicons name="search" size={13} color={AuthColors.primary} />
      <Text style={styles.chipText}>{item.term}</Text>
    </Pressable>
  );
}

function SearchRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: 'time-outline' | 'trending-up';
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={16} color={AuthColors.primary} />
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Ionicons name="arrow-up" size={16} color={AuthColors.lightMuted} style={styles.arrow} />
    </Pressable>
  );
}

function UserHitRow({ hit, onPress }: { hit: UserSearchHit; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Avatar
        initials={hit.account.initials}
        color={hit.account.color}
        size={36}
        uri={hit.avatar ?? undefined}
        verified={hit.verified}
      />
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {hit.name}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {hit.handle}
        </Text>
      </View>
    </Pressable>
  );
}

function HashtagHitRow({ hit, onPress }: { hit: HashtagSearchHit; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowIcon}>
        <Ionicons name="pricetag-outline" size={16} color={AuthColors.primary} />
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          #{hit.tag}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {formatCount(hit.posts)} posts
        </Text>
      </View>
    </Pressable>
  );
}

function TopicHitRow({ hit, onPress }: { hit: TopicSearchHit; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowIcon}>
        <Ionicons name="compass-outline" size={16} color={AuthColors.primary} />
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {hit.name.startsWith('#') ? hit.name : `#${hit.name}`}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {hit.description || `${formatCount(hit.posts)} posts`}
        </Text>
      </View>
    </Pressable>
  );
}

function HeadlineRow({
  post,
  query,
  onPress,
}: {
  post: NewsPost;
  query: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowIcon}>
        <Ionicons name="newspaper-outline" size={16} color={AuthColors.primary} />
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {post.headline}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {post.source}
          {query ? ` · matches "${query}"` : ''}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingBottom: 8,
  },
  field: {
    marginHorizontal: 20,
    marginTop: 10,
    minHeight: 54,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AuthColors.lightBorder,
    backgroundColor: AuthColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600',
    color: '#111111',
    paddingVertical: 14,
    textAlignVertical: 'center',
  },
  chips: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: AuthColors.primarySoft,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  section: {
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  sectionTitle: {
    paddingHorizontal: 8,
    marginBottom: 4,
    fontSize: 13,
    fontWeight: '800',
    color: AuthColors.lightMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  clearAll: {
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.primary,
    marginBottom: 4,
  },
  loading: {
    paddingTop: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderRadius: 12,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  rowSub: {
    marginTop: 2,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  arrow: {
    transform: [{ rotate: '45deg' }],
  },
  pressed: {
    opacity: 0.72,
  },
});
