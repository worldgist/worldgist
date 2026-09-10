import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { KIND_META, type AppNotification } from '@/constants/notifications';
import { mediaUrl } from '@/lib/media-url';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

type NotificationRowProps = {
  item: AppNotification;
  actorName: string;
  actorHandle: string;
  actorInitials: string;
  actorColor: string;
  actorVerified?: boolean;
  actorUri?: string;
  body: string;
  thumb?: string;
  onPress: () => void;
  onLongPress: () => void;
  onConfirmFriend?: () => void;
  onDeleteFriend?: () => void;
  friendBusy?: boolean;
};

/** Facebook-style notification row. */
export function NotificationRow({
  item,
  actorName,
  actorInitials,
  actorColor,
  actorVerified,
  actorUri,
  body,
  thumb,
  onPress,
  onLongPress,
  onConfirmFriend,
  onDeleteFriend,
  friendBusy,
}: NotificationRowProps) {
  const meta = KIND_META[item.kind];
  const friendRequest = item.kind === 'friend_request' || item.kind === 'follow';
  const showPreview =
    Boolean(item.preview) &&
    (item.kind === 'comment' || item.kind === 'reply' || item.kind === 'mention' || item.kind === 'message');

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={280}
      style={({ pressed }) => [
        styles.row,
        item.unread && styles.unread,
        pressed && styles.pressed,
      ]}>
      <View>
        <Avatar
          initials={actorInitials}
          color={actorColor}
          size={56}
          uri={actorUri}
          verified={actorVerified}
        />
        <View style={[styles.kind, { backgroundColor: meta.color }]}>
          <Ionicons name={meta.icon} size={12} color={AuthColors.white} />
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.copy} numberOfLines={3}>
          <Text style={styles.name}>{actorName}</Text>
          {` ${body}`}
        </Text>
        {showPreview ? (
          <Text style={styles.preview} numberOfLines={2}>
            {item.preview}
          </Text>
        ) : null}
        <Text style={[styles.meta, item.unread && styles.metaUnread]}>{item.time}</Text>

        {friendRequest && onConfirmFriend && onDeleteFriend ? (
          <View style={styles.friendActions}>
            <Pressable
              style={styles.confirmBtn}
              disabled={friendBusy}
              onPress={(e) => {
                e.stopPropagation?.();
                onConfirmFriend();
              }}>
              {friendBusy ? (
                <ActivityIndicator color={AuthColors.white} size="small" />
              ) : (
                <Text style={styles.confirmText}>Confirm</Text>
              )}
            </Pressable>
            <Pressable
              style={styles.deleteBtn}
              disabled={friendBusy}
              onPress={(e) => {
                e.stopPropagation?.();
                onDeleteFriend();
              }}>
              <Text style={styles.deleteText}>Delete</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {thumb ? (
        <Image
          source={{ uri: mediaUrl(thumb, 'thumb') ?? thumb }}
          style={styles.thumb}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
      ) : item.unread && !friendRequest ? (
        <View style={styles.dot} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: AuthColors.white,
  },
  unread: {
    backgroundColor: '#E7F3FF',
  },
  pressed: {
    opacity: 0.92,
  },
  kind: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: AuthColors.white,
  },
  body: {
    flex: 1,
    minWidth: 0,
    paddingTop: 2,
  },
  copy: {
    fontSize: 15,
    lineHeight: 20,
    color: AuthColors.lightText,
  },
  name: {
    fontWeight: '800',
  },
  preview: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.12)',
    backgroundColor: AuthColors.white,
    fontSize: 13,
    lineHeight: 18,
    color: '#65676B',
  },
  meta: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '600',
    color: '#65676B',
  },
  metaUnread: {
    color: AuthColors.primary,
  },
  friendActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  confirmBtn: {
    minWidth: 110,
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    color: AuthColors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  deleteBtn: {
    minWidth: 110,
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: '#E4E6EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: AuthColors.lightText,
    fontSize: 15,
    fontWeight: '700',
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: '#F0F2F5',
    alignSelf: 'center',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: AuthColors.primary,
    marginTop: 20,
  },
});
