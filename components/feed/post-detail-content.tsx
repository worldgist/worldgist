import { Avatar } from '@/components/chat/avatar';
import { MentionText } from '@/components/mentions/mention-text';
import { EngagementBar } from '@/components/feed/engagement-bar';
import { EventBlock, PollBlock } from '@/components/feed/post-blocks';
import { PostMediaBlock } from '@/components/feed/post-media-block';
import { QuoteEmbed } from '@/components/feed/quote-embed';
import { AuthColors } from '@/constants/auth';
import type { NewsPost } from '@/constants/news';
import { postShareMessage, useEngagement } from '@/context/engagement-context';
import { useFeedActions } from '@/context/feed-context';
import { accountPreviewFromPost } from '@/lib/author-lite';
import { openAccount } from '@/lib/open-account';
import { isLivePostId } from '@/lib/post-id';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

function postBody(post: NewsPost) {
  return (post.body || post.headline || post.summary || '').trim();
}

type PostDetailContentProps = {
  post: NewsPost;
  likeDelta?: number;
  repostDelta?: number;
  onReply?: () => void;
};

export function PostDetailContent({ post, likeDelta = 0, repostDelta = 0, onReply }: PostDetailContentProps) {
  const { isSaved, toggleSave, isPinned, togglePin, votePoll } = useEngagement();
  const { deletePost, repost } = useFeedActions();
  const saved = isSaved(post.id);
  const pinned = isPinned(post.id);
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
              text: pinned ? 'Unpin from profile' : 'Pin to profile',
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
    <View style={styles.wrap}>
      {post.kind === 'repost' ? (
        <View style={styles.repostBanner}>
          <Ionicons name="repeat" size={13} color={AuthColors.lightMuted} />
          <Text style={styles.repostText}>{post.source} reposted</Text>
        </View>
      ) : null}

      <View style={styles.authorRow}>
        <Pressable onPress={() => openAccount(original.authorId, accountPreviewFromPost(original))} hitSlop={6}>
          <Avatar
            initials={original.initials}
            color={original.color}
            size={44}
            uri={original.avatarUri}
            verified={original.verified}
          />
        </Pressable>
        <View style={styles.authorMeta}>
          <Pressable onPress={() => openAccount(original.authorId, accountPreviewFromPost(original))}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{original.source}</Text>
              {original.verified ? (
                <Ionicons name="checkmark-circle" size={15} color={AuthColors.googleBlue} />
              ) : null}
            </View>
            <Text style={styles.handle}>{original.handle}</Text>
          </Pressable>
        </View>
        <Pressable onPress={openMenu} hitSlop={10} style={styles.menuBtn}>
          <Ionicons name="ellipsis-horizontal" size={18} color={AuthColors.lightMuted} />
        </Pressable>
      </View>

      {text ? <MentionText text={text} mentions={original.mentions} style={styles.text} /> : null}

      {original.kind === 'quote' && original.quoteOf ? <QuoteEmbed post={original.quoteOf} /> : null}

      {original.poll ? (
        <PollBlock poll={original.poll} onVote={(index) => votePoll(original.id, index)} />
      ) : null}
      {original.event ? <EventBlock event={original.event} /> : null}

      <PostMediaBlock post={original} recyclingKey={original.id} variant="full" priority="high" />

      <Text style={styles.metaLine}>
        {original.time}
        {original.location ? ` · ${original.location}` : ''}
      </Text>

      <View style={styles.engagement}>
        <EngagementBar
          variant="x"
          id={original.id}
          title={original.headline || text.slice(0, 80) || 'Post'}
          message={shareMessage}
          likes={original.likes + likeDelta}
          comments={original.comments}
          shares={original.shares + repostDelta}
          onReply={onReply}
          onRepost={live ? () => void repost(original.id) : undefined}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  repostBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    paddingLeft: 54,
  },
  repostText: {
    fontSize: 12,
    fontWeight: '700',
    color: AuthColors.lightMuted,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  authorMeta: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  handle: {
    marginTop: 1,
    fontSize: 14,
    color: AuthColors.lightMuted,
  },
  followBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: AuthColors.lightBorder,
    backgroundColor: AuthColors.lightText,
  },
  followingBtn: {
    backgroundColor: AuthColors.white,
    borderColor: AuthColors.lightBorder,
  },
  followText: {
    fontSize: 13,
    fontWeight: '800',
    color: AuthColors.white,
  },
  followingText: {
    color: AuthColors.lightText,
  },
  menuBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    marginTop: 12,
    fontSize: 17,
    lineHeight: 24,
    color: AuthColors.lightText,
  },
  metaLine: {
    marginTop: 12,
    fontSize: 14,
    color: AuthColors.lightMuted,
  },
  engagement: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: AuthColors.lightBorder,
  },
});
