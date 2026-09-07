import { Avatar } from '@/components/chat/avatar';
import { DocumentCard } from '@/components/chat/document-card';
import { MentionText } from '@/components/mentions/mention-text';
import { CommentMedia } from '@/components/feed/comment-media';
import { AuthColors } from '@/constants/auth';
import type { CommentAttachment, PostComment } from '@/constants/comments';
import { formatCount } from '@/constants/news';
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
  liked,
  replyCount,
  nested,
  onLike,
  onReply,
  onProfile,
  onOpenAttachment,
}: {
  comment: PostComment;
  liked: boolean;
  replyCount?: number;
  nested?: boolean;
  onLike: () => void;
  onReply: () => void;
  onProfile: () => void;
  onOpenAttachment: (attachment: CommentAttachment) => void;
}) {
  return (
    <View style={[styles.row, nested && styles.nested]}>
      <Pressable onPress={onProfile}>
        <Avatar initials={comment.initials} color={comment.color} size={nested ? 30 : 36} />
      </Pressable>
      <View style={styles.body}>
        <Pressable onPress={onProfile} style={styles.meta}>
          <Text style={styles.name}>{comment.name}</Text>
          <Text style={styles.handleText}>
            {comment.handle} · {comment.time}
          </Text>
        </Pressable>
        {comment.text ? (
          <MentionText text={comment.text} mentions={comment.mentions} style={styles.text} />
        ) : null}
        {comment.attachment ? (
          <AttachmentPreview
            attachment={comment.attachment}
            onOpen={() => onOpenAttachment(comment.attachment!)}
          />
        ) : null}
        <View style={styles.rowActions}>
          <Pressable onPress={onLike} style={styles.love}>
            <Ionicons
              name={liked ? 'heart' : 'heart-outline'}
              size={14}
              color={liked ? '#E11D48' : AuthColors.lightMuted}
            />
            <Text style={[styles.loveCount, liked && styles.loveOn]}>
              {formatCount(comment.likes + (liked ? 1 : 0))}
            </Text>
          </Pressable>
          <Pressable onPress={onReply} hitSlop={8} style={styles.replyBtn}>
            <Ionicons name="arrow-undo-outline" size={14} color={AuthColors.lightMuted} />
            <Text style={styles.replyLabel}>
              Reply{replyCount ? ` · ${replyCount}` : ''}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 10,
  },
  nested: {
    marginLeft: 36,
    paddingVertical: 8,
  },
  body: {
    flex: 1,
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    fontSize: 14,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  handleText: {
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  text: {
    marginTop: 4,
    fontSize: 15,
    lineHeight: 21,
    color: AuthColors.lightText,
  },
  fileWrap: {
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  rowActions: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  love: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  loveCount: {
    fontSize: 12,
    fontWeight: '600',
    color: AuthColors.lightMuted,
  },
  loveOn: {
    color: '#E11D48',
  },
  replyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  replyLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: AuthColors.lightMuted,
  },
});
