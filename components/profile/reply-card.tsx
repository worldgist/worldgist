import { Avatar } from '@/components/chat/avatar';
import { MentionText } from '@/components/mentions/mention-text';
import { EngagementBar } from '@/components/feed/engagement-bar';
import type { PublicAccount } from '@/constants/accounts';
import type { ProfileReply } from '@/constants/profile';
import { XColors, XSpacing, XTypography } from '@/constants/x-ui';
import { useFeedActions } from '@/context/feed-context';
import { isLivePostId } from '@/lib/post-id';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type ReplyCardProps = {
  account: PublicAccount;
  reply: ProfileReply & { postId?: string };
  onPress?: () => void;
  onProfile?: () => void;
};

export function ReplyCard({ account, reply, onPress, onProfile }: ReplyCardProps) {
  const { repost } = useFeedActions();
  const engagementId = reply.postId ?? `reply-${reply.id}`;
  const live = reply.postId ? isLivePostId(reply.postId) : false;
  const shareMessage = `${account.name}: ${reply.text}`;

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.reply, pressed && styles.pressed]}>
      <Pressable onPress={onProfile} hitSlop={6}>
        <Avatar
          initials={account.initials}
          color={account.color}
          size={XSpacing.avatarSize}
          uri={account.avatarUri}
          verified={account.verified}
        />
      </Pressable>
      <View style={styles.replyBody}>
        <View style={styles.replyTop}>
          <Pressable onPress={onProfile} style={styles.names}>
            <Text style={styles.replyName}>{account.name}</Text>
            {account.verified ? (
              <Ionicons name="checkmark-circle" size={15} color={XColors.reply} style={styles.verified} />
            ) : null}
            <Text style={styles.replyHandle}>
              {account.handle} · {reply.time}
            </Text>
          </Pressable>
        </View>
        <Text style={styles.replyTo}>Replying to {reply.replyTo}</Text>
        {reply.text ? <MentionText text={reply.text} style={styles.replyText} /> : null}
        <EngagementBar
          variant="x"
          id={engagementId}
          title={reply.text}
          message={shareMessage}
          likes={reply.likes}
          comments={reply.comments}
          shares={0}
          onReply={() => {
            if (reply.postId) {
              router.push({ pathname: '/news/[id]', params: { id: reply.postId } });
            } else {
              onPress?.();
            }
          }}
          onRepost={live && reply.postId ? () => void repost(reply.postId!) : undefined}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  reply: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: XSpacing.screenPadding,
    paddingVertical: XSpacing.rowPaddingV,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
    backgroundColor: XColors.background,
  },
  pressed: {
    backgroundColor: 'rgba(15, 20, 25, 0.03)',
  },
  replyBody: {
    flex: 1,
    minWidth: 0,
  },
  replyTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  names: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    minWidth: 0,
  },
  replyName: {
    ...XTypography.name,
    color: XColors.text,
  },
  verified: {
    marginHorizontal: 2,
  },
  replyHandle: {
    ...XTypography.meta,
    color: XColors.textSecondary,
    marginLeft: 4,
  },
  replyTo: {
    marginTop: 2,
    fontSize: 13,
    color: XColors.textSecondary,
  },
  replyText: {
    marginTop: 4,
    ...XTypography.postText,
    color: XColors.text,
  },
});
