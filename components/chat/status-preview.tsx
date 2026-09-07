import { Avatar } from '@/components/chat/avatar';
import { FeedImage } from '@/components/media/feed-image';
import { AuthColors } from '@/constants/auth';
import { type StatusItem } from '@/constants/chats';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

type StatusPreviewProps = {
  item: StatusItem;
  size?: number;
  avatarUri?: string;
};

export function StatusPreview({ item, size = 52, avatarUri }: StatusPreviewProps) {
  const latest = item.updates[0];
  const radius = size / 2;

  if (!latest) {
    return (
      <Avatar
        initials={item.initials}
        color={item.color}
        size={size}
        uri={avatarUri ?? item.avatarUri}
      />
    );
  }

  if (latest.type === 'image' && latest.uri) {
    return (
      <View style={[styles.clip, { width: size, height: size, borderRadius: radius }]}>
        <FeedImage
          uri={latest.uri}
          variant="thumb"
          recyclingKey={latest.id}
          style={{ width: size, height: size, borderRadius: radius }}
          priority="normal"
        />
      </View>
    );
  }

  if (latest.type === 'video' && latest.uri) {
    const fallbackUri = avatarUri ?? item.avatarUri;
    return (
      <View
        style={[
          styles.clip,
          styles.videoClip,
          { width: size, height: size, borderRadius: radius, backgroundColor: latest.color || '#111827' },
        ]}>
        {fallbackUri ? (
          <FeedImage
            uri={fallbackUri}
            variant="thumb"
            recyclingKey={`${latest.id}-poster`}
            style={[StyleSheet.absoluteFill, { opacity: 0.45 }]}
            priority="low"
          />
        ) : null}
        <Ionicons name="play" size={Math.max(14, size * 0.28)} color={AuthColors.white} />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.textCard,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: latest.color || AuthColors.primary,
        },
      ]}>
      <Text style={styles.textPreview} numberOfLines={3}>
        {(latest.text ?? 'Status').trim()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
    backgroundColor: AuthColors.lightFill,
  },
  videoClip: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
  },
  textCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  textPreview: {
    color: AuthColors.white,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 13,
  },
});
