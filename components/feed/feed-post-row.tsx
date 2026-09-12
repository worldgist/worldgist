import { Avatar } from '@/components/chat/avatar';
import { MentionText } from '@/components/mentions/mention-text';
import { EngagementBar } from '@/components/feed/engagement-bar';
import { EventBlock, PollBlock } from '@/components/feed/post-blocks';
import { PostMediaBlock } from '@/components/feed/post-media-block';
import { QuoteEmbed } from '@/components/feed/quote-embed';
import { type NewsPost } from '@/constants/news';
import { XColors, XSpacing, XTypography } from '@/constants/x-ui';
import { postShareMessage, useEngagement } from '@/context/engagement-context';
import { useFeedActions } from '@/context/feed-context';
import { accountPreviewFromPost } from '@/lib/author-lite';
import { openAccount } from '@/lib/open-account';
import { isLivePostId } from '@/lib/post-id';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

type FeedPostRowProps = {
  post: NewsPost;
  onPress: () => void;
  showPinned?: boolean;
};

function postBody(post: NewsPost) {
  return (post.body || post.headline || post.summary || '').trim();
}

function FeedPostRowInner({ post, onPress, showPinned }: FeedPostRowProps) {
  const { isSaved, toggleSave, isPinned, togglePin, votePoll } = useEngagement();
  const { deletePost, repost } = useFeedActions();
  const saved = isSaved(post.id);
  const pinnedOnProfile = isPinned(post.id);
  const own = post.authorId === 'me';
  const live = isLivePostId(post.id);
  const original = post.kind === 'repost' && post.repostOf ? post.repostOf : post;
  const text = postBody(original);
  const shareMessage = postShareMessage(original);

  function openMenu() {
    Alert.alert(original.source, undefined, [
      { text: saved ? 'Remove bookmark' : 'Bookmark', onPress: () => toggleSave(post.id) },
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
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button">
      {showPinned ? (
        <View style={styles.pinnedBanner}>
          <Ionicons name="pin" size={12} color={XColors.textSecondary} />
          <Text style={styles.pinnedText}>Pinned</Text>
        </View>
      ) : null}
      {post.kind === 'repost' ? (
        <View style={styles.repostBanner}>
          <Ionicons name="repeat" size={12} color={XColors.textSecondary} />
          <Text style={styles.repostText}>{post.source} reposted</Text>
        </View>
      ) : null}

      <View style={styles.main}>
        <Pressable onPress={() => openAccount(original.authorId, accountPreviewFromPost(original))} hitSlop={6} style={styles.avatarCol}>
          <Avatar
            initials={original.initials}
            color={original.color}
            size={XSpacing.avatarSize}
            uri={original.avatarUri}
            verified={original.verified}
          />
        </Pressable>

        <View style={styles.body}>
          <View style={styles.head}>
            <Pressable onPress={() => openAccount(original.authorId, accountPreviewFromPost(original))} style={styles.names} hitSlop={4}>
              <Text style={styles.name} numberOfLines={1}>
                {original.source}
              </Text>
              {original.verified ? (
                <Ionicons name="checkmark-circle" size={15} color={XColors.reply} style={styles.verified} />
              ) : null}
              <Text style={styles.handle} numberOfLines={1}>
                {original.handle}
              </Text>
              <Text style={styles.dot}>·</Text>
              <Text style={styles.time}>{original.time}</Text>
            </Pressable>
            <Pressable onPress={openMenu} hitSlop={10} style={styles.menuBtn}>
              <Ionicons name="ellipsis-horizontal" size={16} color={XColors.textSecondary} />
            </Pressable>
          </View>

          {text ? <MentionText text={text} mentions={original.mentions} style={styles.text} /> : null}

          {original.kind === 'quote' && original.quoteOf ? <QuoteEmbed post={original.quoteOf} /> : null}

          {original.poll ? (
            <PollBlock poll={original.poll} onVote={(index) => votePoll(original.id, index)} />
          ) : null}
          {original.event ? <EventBlock event={original.event} /> : null}

          <Pressable onPress={(e) => e.stopPropagation?.()}>
            <PostMediaBlock post={original} recyclingKey={original.id} />
          </Pressable>

          <EngagementBar
            variant="x"
            id={original.id}
            title={original.headline || text.slice(0, 80) || 'Post'}
            message={shareMessage}
            likes={original.likes}
            comments={original.comments}
            shares={original.shares}
            onReply={() => router.push({ pathname: '/news/[id]', params: { id: original.id } })}
            onRepost={live ? () => void repost(original.id) : undefined}
          />
        </View>
      </View>
    </Pressable>
  );
}

export const FeedPostRow = memo(FeedPostRowInner);

const styles = StyleSheet.create({
  row: {
    backgroundColor: XColors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
    paddingVertical: XSpacing.rowPaddingV,
  },
  pressed: {
    backgroundColor: 'rgba(15, 20, 25, 0.03)',
  },
  repostBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: XSpacing.screenPadding,
    paddingLeft: 60,
    marginBottom: 2,
  },
  pinnedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: XSpacing.screenPadding,
    paddingLeft: 60,
    marginBottom: 2,
  },
  pinnedText: {
    fontSize: 13,
    fontWeight: '400',
    color: XColors.textSecondary,
  },
  repostText: {
    fontSize: 13,
    fontWeight: '400',
    color: XColors.textSecondary,
  },
  main: {
    flexDirection: 'row',
    paddingHorizontal: XSpacing.screenPadding,
    gap: 12,
  },
  avatarCol: {
    paddingTop: 2,
  },
  body: {
    flex: 1,
    minWidth: 0,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  names: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    minWidth: 0,
  },
  name: {
    ...XTypography.name,
    color: XColors.text,
    flexShrink: 1,
  },
  verified: {
    marginHorizontal: 2,
  },
  handle: {
    ...XTypography.meta,
    color: XColors.textSecondary,
    marginLeft: 4,
    flexShrink: 1,
  },
  dot: {
    color: XColors.textSecondary,
    fontSize: 15,
    marginHorizontal: 2,
  },
  time: {
    ...XTypography.meta,
    color: XColors.textSecondary,
  },
  menuBtn: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -2,
  },
  text: {
    marginTop: 4,
    ...XTypography.postText,
    color: XColors.text,
  },
});
