import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { KIND_META, type AppNotification } from '@/constants/notifications';
import { mediaUrl } from '@/lib/media-url';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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
};

export function NotificationRow({
  item,
  actorName,
  actorHandle,
  actorInitials,
  actorColor,
  actorVerified,
  actorUri,
  body,
  thumb,
  onPress,
  onLongPress,
}: NotificationRowProps) {
  const meta = KIND_META[item.kind];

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
          size={48}
          uri={actorUri}
          verified={actorVerified}
        />
        <View style={[styles.kind, { backgroundColor: meta.color }]}>
          <Ionicons name={meta.icon} size={10} color={AuthColors.white} />
        </View>
      </View>
      <View style={styles.body}>
        <Text style={styles.copy} numberOfLines={3}>
          <Text style={styles.name}>{actorName}</Text>
          {` ${body}`}
        </Text>
        {item.preview ? (
          <Text style={styles.preview} numberOfLines={2}>
            {item.preview}
          </Text>
        ) : null}
        <Text style={styles.meta}>
          {item.time}
          {item.unread ? ' · New' : ''}
          {` · ${actorHandle}`}
        </Text>
      </View>
      {thumb ? (
        <Image source={{ uri: mediaUrl(thumb, 'thumb') ?? thumb }} style={styles.thumb} contentFit="cover" cachePolicy="memory-disk" />
      ) : item.unread ? (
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
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  unread: {
    backgroundColor: AuthColors.primarySoft,
  },
  pressed: {
    backgroundColor: AuthColors.lightCard,
  },
  kind: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: AuthColors.white,
  },
  body: {
    flex: 1,
    minWidth: 0,
    paddingTop: 1,
  },
  copy: {
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightText,
  },
  name: {
    fontWeight: '800',
  },
  preview: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: AuthColors.lightMuted,
  },
  meta: {
    marginTop: 4,
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: AuthColors.lightFill,
    alignSelf: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: AuthColors.primary,
    marginTop: 18,
  },
});
