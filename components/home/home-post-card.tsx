import { Avatar } from '@/components/chat/avatar';
import { MentionText } from '@/components/mentions/mention-text';
import { EventBlock, PollBlock } from '@/components/feed/post-blocks';
import { PostMediaBlock } from '@/components/feed/post-media-block';
import { QuoteEmbed } from '@/components/feed/quote-embed';
import { ReactionButton, ReactionSummary } from '@/components/feed/reaction-button';
import { AuthColors } from '@/constants/auth';
import { formatCount, type NewsPost } from '@/constants/news';
import { postShareLink, postShareMessage, useEngagement } from '@/context/engagement-context';
import { useFeedActions } from '@/context/feed-context';
import { useCommentCount } from '@/hooks/use-comment-count';
import { usePostSocial } from '@/hooks/use-post-social';
import { accountPreviewFromPost } from '@/lib/author-lite';
import { openAccount } from '@/lib/open-account';
import { isLivePostId } from '@/lib/post-id';
import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

type HomePostCardProps = {
  post: NewsPost;
  onPress?: () => void;
  /** When set, Comment uses this instead of the comments sheet. */
  onCommentPress?: () => void;
  /** Detail page: no bottom gap, body always expanded. */
  detail?: boolean;
};

function postBody(post: NewsPost) {
  return (post.body || post.headline || post.summary || '').trim();
}

function HomePostCardInner({ post, onPress, onCommentPress, detail }: HomePostCardProps) {
  const {
    shareCount,
    toggleSave,
    openShare,
    openComments,
    votePoll,
    isPinned,
    togglePin,
  } = useEngagement();
  const { deletePost, repost } = useFeedActions();

  const original = post.kind === 'repost' && post.repostOf ? post.repostOf : post;
  const social = usePostSocial(original.id);
  const text = postBody(original);
  const title = original.headline || text.slice(0, 80) || 'Post';
  const shareMessage = postShareMessage(original);
  const shareUrl = postShareLink(original.id);
  const saved = social.saved;
  const pinnedOnProfile = isPinned(post.id);
  const own = post.authorId === 'me';
  const live = isLivePostId(original.id);
  const likes = original.likes + (social.liked ? 1 : 0);
  const comments = useCommentCount(original.id, original.comments);
  const shares = shareCount(original.id, original.shares);

  function handleComment() {
    if (onCommentPress) {
      onCommentPress();
      return;
    }
    // Feed: open the post thread instead of a detached sheet.
    if (onPress && !detail) {
      onPress();
      return;
    }
    openComments(original.id, title);
  }

  function openMenu() {
    Alert.alert(original.source, undefined, [
      { text: saved ? 'Remove bookmark' : 'Bookmark', onPress: () => toggleSave(original.id) },
      ...(live ? [{ text: 'Repost', onPress: () => void repost(original.id) }] : []),
      ...(own
        ? [
            {
              text: pinnedOnProfile ? 'Unpin from profile' : 'Pin to profile',
              onPress: () => togglePin(post.id),
            },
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
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  const openable = Boolean(onPress) && !detail;
  const CardWrap = openable ? Pressable : View;
  const cardWrapProps = openable
    ? {
        onPress,
        accessibilityRole: 'button' as const,
        accessibilityLabel: 'Open post',
      }
    : {};

  return (
    <CardWrap style={[styles.card, detail && styles.cardDetail]} {...cardWrapProps}>
      <View style={styles.head}>
        <Pressable onPress={() => openAccount(original.authorId, accountPreviewFromPost(original))} style={styles.identity}>
          <Avatar
            initials={original.initials}
            color={original.color}
            size={42}
            uri={original.avatarUri}
            verified={original.verified}
          />
          <View style={styles.meta}>
            <Text style={styles.name} numberOfLines={1}>
              {original.source}
            </Text>
            <View style={styles.subRow}>
              <Text style={styles.time}>{original.time}</Text>
              <Text style={styles.dot}>·</Text>
              <Ionicons name="earth" size={12} color={AuthColors.lightMuted} />
            </View>
          </View>
        </Pressable>
        <Pressable onPress={openMenu} hitSlop={10} style={styles.menuBtn}>
          <Ionicons name="ellipsis-horizontal" size={18} color={AuthColors.lightMuted} />
        </Pressable>
      </View>

      {text ? (
        <MentionText text={text} mentions={original.mentions} style={styles.body} />
      ) : null}
      {original.kind === 'quote' && original.quoteOf ? (
        <View style={styles.embed}>
          <QuoteEmbed post={original.quoteOf} />
        </View>
      ) : null}
      {original.poll ? (
        <View style={styles.embed}>
          <PollBlock poll={original.poll} onVote={(index) => votePoll(original.id, index)} />
        </View>
      ) : null}
      {original.event ? (
        <View style={styles.embed}>
          <EventBlock event={original.event} />
        </View>
      ) : null}

      {/* Video keeps its own controls; image/text taps open the post. */}
      {original.video ? (
        <Pressable onPress={(e) => e.stopPropagation?.()}>
          <PostMediaBlock post={original} recyclingKey={original.id} variant="card" priority="low" />
        </Pressable>
      ) : (
        <PostMediaBlock post={original} recyclingKey={original.id} variant="card" priority="low" />
      )}

      <View style={styles.stats}>
        <ReactionSummary
          postId={original.id}
          likes={likes}
          likeCountLabel={formatCount(likes)}
        />
        <View style={styles.statsRight}>
          {comments > 0 ? (
            <Pressable onPress={handleComment} hitSlop={6}>
              <Text style={styles.statsText}>{formatCount(comments)} comments</Text>
            </Pressable>
          ) : null}
          {shares > 0 ? (
            <Text style={styles.statsText}>{formatCount(shares)} shares</Text>
          ) : null}
        </View>
      </View>

      <View style={styles.actions}>
        <ReactionButton postId={original.id} />
        <Pressable style={styles.action} onPress={handleComment}>
          <Ionicons name="chatbubble-outline" size={18} color="#65676B" />
          <Text style={styles.actionLabel}>Comment</Text>
        </Pressable>
        <Pressable
          style={styles.action}
          onPress={() =>
            openShare({
              id: original.id,
              title,
              message: shareMessage,
              url: shareUrl,
            })
          }>
          <Ionicons name="arrow-redo-outline" size={18} color="#65676B" />
          <Text style={styles.actionLabel}>Share</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={() => toggleSave(original.id)}>
          <Ionicons
            name={saved ? 'bookmark' : 'bookmark-outline'}
            size={18}
            color={saved ? AuthColors.primary : '#65676B'}
          />
          <Text style={[styles.actionLabel, saved && styles.actionOn]}>
            {saved ? 'Saved' : 'Save'}
          </Text>
        </Pressable>
      </View>
    </CardWrap>
  );
}

export const HomePostCard = memo(HomePostCardInner);

const styles = StyleSheet.create({
  card: {
    backgroundColor: AuthColors.white,
    marginBottom: 8,
    paddingTop: 12,
  },
  cardDetail: {
    marginBottom: 0,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  identity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  time: {
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  dot: {
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  menuBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 14,
    marginBottom: 10,
    fontSize: 15,
    lineHeight: 22,
    color: AuthColors.lightText,
  },
  embed: {
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  statsText: {
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  statsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actions: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: AuthColors.lightBorder,
    paddingVertical: 4,
  },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#65676B',
  },
  actionOn: {
    color: AuthColors.primary,
  },
});
