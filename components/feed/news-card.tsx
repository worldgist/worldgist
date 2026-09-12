import { Avatar } from '@/components/chat/avatar';
import { EngagementBar } from '@/components/feed/engagement-bar';
import { EventBlock, PollBlock } from '@/components/feed/post-blocks';
import { FeedImage } from '@/components/media/feed-image';
import { FeedVideo } from '@/components/media/feed-video';
import { AuthColors } from '@/constants/auth';
import { type NewsPost } from '@/constants/news';
import { postShareMessage, useEngagement } from '@/context/engagement-context';
import { useFeedActions } from '@/context/feed-context';
import { accountPreviewFromPost } from '@/lib/author-lite';
import { openAccount } from '@/lib/open-account';
import { isLivePostId } from '@/lib/post-id';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

type NewsCardProps = {
  post: NewsPost;
  onPress: () => void;
  readMore?: boolean;
};

function QuoteEmbed({ post }: { post: NewsPost }) {
  return (
    <View style={styles.quote}>
      <Text style={styles.quoteName} numberOfLines={1}>
        {post.source} {post.handle}
      </Text>
      {post.body || post.headline ? (
        <Text style={styles.quoteBody} numberOfLines={4}>
          {post.body || post.headline}
        </Text>
      ) : null}
      {post.video ? (
        <FeedVideo uri={post.video} poster={post.videoPoster || post.image} recyclingKey={`${post.id}-quote-video`} style={styles.quoteMedia} />
      ) : post.image ? (
        <FeedImage uri={post.image} variant="thumb" recyclingKey={`${post.id}-quote`} style={styles.quoteMedia} />
      ) : null}
    </View>
  );
}

function NewsCardInner({ post, onPress, readMore }: NewsCardProps) {
  const { isSaved, toggleSave, votePoll, isPinned, togglePin, pinnedCount } = useEngagement();
  const { deletePost, repost } = useFeedActions();
  const saved = isSaved(post.id);
  const pinned = isPinned(post.id);
  const own = post.authorId === 'me';
  const live = isLivePostId(post.id) || isLivePostId(post.repostOf?.id) || isLivePostId(post.quoteOf?.id);
  const original = post.kind === 'repost' && post.repostOf ? post.repostOf : post;
  const stacked = Boolean(
    original.featured || original.poll || original.event || original.video || !original.image || original.kind === 'quote',
  );

  function openMenu() {
    Alert.alert(post.source, undefined, [
      ...(own
        ? [
            {
              text: pinned ? 'Unpin from profile' : 'Pin to profile',
              onPress: () => {
                if (!pinned && pinnedCount >= 3) {
                  Alert.alert('Pin limit', 'You can pin up to 3 posts on your profile.');
                  return;
                }
                togglePin(post.id);
              },
            },
          ]
        : []),
      ...(live
        ? [
            {
              text: 'Repost',
              onPress: () => void repost(original.id),
            },
          ]
        : []),
      { text: saved ? 'Remove bookmark' : 'Save', onPress: () => toggleSave(post.id) },
      ...(own
        ? [
            {
              text: 'Delete post',
              style: 'destructive' as const,
              onPress: () =>
                Alert.alert('Delete post?', 'This cannot be undone.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => void deletePost(post.id) },
                ]),
            },
          ]
        : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      {pinned ? (
        <View style={styles.pinned}>
          <Ionicons name="pin" size={12} color={AuthColors.primary} />
          <Text style={styles.pinnedText}>Pinned Post</Text>
        </View>
      ) : null}
      {post.kind === 'repost' ? (
        <View style={styles.pinned}>
          <Ionicons name="repeat-outline" size={12} color={AuthColors.lightMuted} />
          <Text style={styles.repostText}>{post.source} reposted</Text>
        </View>
      ) : null}
      <View style={styles.header}>
        <Pressable onPress={() => openAccount(original.authorId, accountPreviewFromPost(original))} style={styles.author}>
          <Avatar
            initials={original.initials}
            color={original.color}
            size={40}
            uri={original.avatarUri}
            verified={original.verified}
          />
          <View style={styles.identity}>
            <View style={styles.nameRow}>
              <Text style={styles.source} numberOfLines={1}>
                {original.source}
              </Text>
              {original.verified ? (
                <Ionicons name="checkmark-circle" size={15} color={AuthColors.googleBlue} />
              ) : null}
            </View>
            <Text style={styles.handle}>
              {original.handle} · {original.time}
              {original.location ? ` · ${original.location}` : ''}
            </Text>
          </View>
        </Pressable>
        <Pressable hitSlop={8} onPress={openMenu}>
          <Ionicons name="ellipsis-horizontal" size={18} color={AuthColors.lightMuted} />
        </Pressable>
      </View>

      {stacked ? (
        <>
          {original.headline ? <Text style={styles.headline}>{original.headline}</Text> : null}
          {original.summary ? (
            <Text style={styles.summary} numberOfLines={4}>
              {original.summary}
            </Text>
          ) : null}
          {original.poll ? (
            <PollBlock poll={original.poll} onVote={(index) => votePoll(original.id, index)} />
          ) : null}
          {original.event ? <EventBlock event={original.event} /> : null}
          {original.video ? (
            <FeedVideo
              uri={original.video}
              poster={original.videoPoster || original.image}
              recyclingKey={`${original.id}-video`}
              style={styles.hero}
            />
          ) : original.image ? (
            <FeedImage uri={original.image} variant="card" recyclingKey={original.id} style={styles.hero} />
          ) : null}
          {original.quoteOf ? <QuoteEmbed post={original.quoteOf} /> : post.quoteOf ? <QuoteEmbed post={post.quoteOf} /> : null}
        </>
      ) : (
        <View style={styles.compact}>
          <View style={styles.compactCopy}>
            <Text style={styles.headline} numberOfLines={3}>
              {original.headline}
            </Text>
            <Text style={styles.summary} numberOfLines={2}>
              {original.summary}
            </Text>
            {readMore ? <Text style={styles.readMore}>Read more</Text> : null}
          </View>
          {original.video ? (
            <FeedVideo
              uri={original.video}
              poster={original.videoPoster || original.image}
              recyclingKey={`${original.id}-video-compact`}
              style={styles.thumb}
            />
          ) : original.image ? (
            <FeedImage uri={original.image} variant="thumb" recyclingKey={`${original.id}-thumb`} style={styles.thumb} />
          ) : null}
        </View>
      )}

      <View style={styles.actions}>
        <EngagementBar
          id={original.id}
          title={original.headline}
          message={postShareMessage(original)}
          likes={original.likes}
          comments={original.comments}
          shares={original.shares}
        />
      </View>
    </Pressable>
  );
}

export const NewsCard = memo(NewsCardInner);

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 4,
  },
  pressed: {
    backgroundColor: AuthColors.lightCard,
  },
  pinned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  pinnedText: {
    fontSize: 12,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  repostText: {
    fontSize: 12,
    fontWeight: '700',
    color: AuthColors.lightMuted,
  },
  quote: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: AuthColors.lightBorder,
    backgroundColor: AuthColors.lightFill,
  },
  quoteName: {
    fontSize: 13,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  quoteBody: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightText,
  },
  quoteMedia: {
    marginTop: 10,
    width: '100%',
    height: 140,
    borderRadius: 12,
    backgroundColor: AuthColors.lightCard,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  author: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  identity: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  source: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  handle: {
    marginTop: 1,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  headline: {
    marginTop: 10,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  summary: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
  },
  readMore: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  hero: {
    marginTop: 12,
    width: '100%',
    height: 190,
    borderRadius: 16,
    backgroundColor: AuthColors.lightFill,
  },
  compact: {
    marginTop: 4,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  compactCopy: {
    flex: 1,
  },
  thumb: {
    width: 92,
    height: 92,
    borderRadius: 14,
    backgroundColor: AuthColors.lightFill,
  },
  actions: {
    marginTop: 12,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
  },
});
