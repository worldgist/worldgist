import { Avatar } from '@/components/chat/avatar';
import { DocumentCard } from '@/components/chat/document-card';
import { MentionText } from '@/components/mentions/mention-text';
import { CommentMedia } from '@/components/feed/comment-media';
import { AuthColors } from '@/constants/auth';
import type { CommentAttachment, PostComment } from '@/constants/comments';
import { formatCount } from '@/constants/news';
import { useCommentLike } from '@/hooks/use-comment-like';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

function AttachmentPreview({
  attachment,
  onOpen,
}: {
  attachment: CommentAttachment;
  onOpen: () => void;
}) {
  if (attachment.type === 'file') {
    return (
      <View style={styles.fileWrap}>
        <DocumentCard
          fileName={attachment.fileName}
          mimeType={attachment.mimeType}
          fileSize={attachment.fileSize}
          text={attachment.textPreview}
          onPress={onOpen}
        />
      </View>
    );
  }

  return <CommentMedia attachment={attachment} onPress={onOpen} />;
}

export function CommentRow({
  comment,
  liked: likedOverride,
  replyCount,
  nested,
  highlighted,
  onLike,
  onReply,
  onProfile,
  onOpenAttachment,
  onLayout,
}: {
  comment: PostComment;
  liked?: boolean;
  replyCount?: number;
  nested?: boolean;
  highlighted?: boolean;
  onLike?: () => void;
  onReply: () => void;
  onProfile: () => void;
  onOpenAttachment: (attachment: CommentAttachment) => void;
  onLayout?: (commentId: string, y: number, height: number) => void;
}) {
  const commentLike = useCommentLike(comment);
  const liked = likedOverride ?? commentLike.liked;
  const likeTotal = commentLike.likeTotal;
  const hasText = Boolean(comment.text?.trim());
  const hasAttachment = Boolean(comment.attachment);

  function handleLike() {
    commentLike.toggle();
    onLike?.();
  }

  return (
    <View
      style={[styles.row, nested && styles.nested, highlighted && styles.highlighted]}
      onLayout={(event) => {
        onLayout?.(comment.id, event.nativeEvent.layout.y, event.nativeEvent.layout.height);
      }}>
      <Pressable onPress={onProfile} hitSlop={4}>
        <Avatar
          initials={comment.initials}
          color={comment.color}
          size={nested ? 28 : 36}
          uri={comment.avatarUri}
          verified={comment.verified}
        />
      </Pressable>

      <View style={styles.content}>
        {(hasText || !hasAttachment) && (
          <View style={[styles.bubble, highlighted && styles.bubbleHighlighted]}>
            <Pressable onPress={onProfile}>
              <Text style={styles.name}>{comment.name}</Text>
            </Pressable>
            {comment.replyToName ? (
              <Text style={styles.replyTo} numberOfLines={1}>
                Replying to {comment.replyToHandle || comment.replyToName}
              </Text>
            ) : null}
            {hasText ? (
              <MentionText text={comment.text} mentions={comment.mentions} style={styles.text} />
            ) : null}
          </View>
        )}

        {hasAttachment ? (
          <View style={[styles.attachWrap, hasText && styles.attachAfterText]}>
            {!hasText ? (
              <Pressable onPress={onProfile} style={styles.attachName}>
                <Text style={styles.name}>{comment.name}</Text>
              </Pressable>
            ) : null}
            <AttachmentPreview
              attachment={comment.attachment!}
              onOpen={() => onOpenAttachment(comment.attachment!)}
            />
          </View>
        ) : null}

        <View style={styles.metaRow}>
          <Text style={styles.time}>{comment.time}</Text>
          <Text style={styles.metaDot}>·</Text>
          <Pressable
            onPress={handleLike}
            disabled={commentLike.busy}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={liked ? 'Unlike comment' : 'Like comment'}
            style={styles.likeHit}>
            <Text style={[styles.metaAction, liked && styles.metaLiked]}>{liked ? 'Liked' : 'Like'}</Text>
          </Pressable>
          <Text style={styles.metaDot}>·</Text>
          <Pressable
            onPress={onReply}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Reply to comment">
            <Text style={styles.metaAction}>
              Reply{replyCount && replyCount > 0 ? ` · ${replyCount}` : ''}
            </Text>
          </Pressable>
          {likeTotal > 0 ? (
            <Pressable
              onPress={handleLike}
              disabled={commentLike.busy}
              style={styles.likePill}
              accessibilityRole="button"
              accessibilityLabel={liked ? 'Unlike comment' : 'Like comment'}>
              <View style={styles.likeIcon}>
                <Ionicons name="thumbs-up" size={9} color={AuthColors.white} />
              </View>
              <Text style={styles.likeCount}>{formatCount(likeTotal)}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 6,
  },
  nested: {
    marginLeft: 0,
    paddingVertical: 4,
  },
  highlighted: {
    borderRadius: 12,
    backgroundColor: 'rgba(24, 119, 242, 0.08)',
    marginHorizontal: -6,
    paddingHorizontal: 6,
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
  bubble: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: AuthColors.lightFill,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  bubbleHighlighted: {
    backgroundColor: '#E7F3FF',
  },
  name: {
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.lightText,
    marginBottom: 2,
  },
  replyTo: {
    fontSize: 12,
    fontWeight: '600',
    color: AuthColors.lightMuted,
    marginBottom: 4,
  },
  text: {
    fontSize: 15,
    lineHeight: 20,
    color: AuthColors.lightText,
  },
  attachWrap: {
    alignSelf: 'flex-start',
    maxWidth: '92%',
  },
  attachAfterText: {
    marginTop: 6,
  },
  attachName: {
    marginBottom: 4,
    paddingHorizontal: 4,
  },
  fileWrap: {
    marginTop: 2,
    alignSelf: 'flex-start',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 4,
    marginTop: 4,
  },
  time: {
    fontSize: 12,
    fontWeight: '600',
    color: AuthColors.lightMuted,
  },
  metaDot: {
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  likeHit: {
    minWidth: 36,
    minHeight: 28,
    justifyContent: 'center',
  },
  metaAction: {
    fontSize: 12,
    fontWeight: '700',
    color: AuthColors.lightMuted,
  },
  metaLiked: {
    color: AuthColors.primary,
  },
  likePill: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  likeIcon: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  likeCount: {
    fontSize: 12,
    fontWeight: '600',
    color: AuthColors.lightMuted,
  },
});
