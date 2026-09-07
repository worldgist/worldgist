import { InlineVideo } from '@/components/media/inline-video';
import { AuthColors } from '@/constants/auth';
import type { CommentAttachment } from '@/constants/comments';
import { formatClock } from '@/lib/media-format';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export function CommentMediaAction({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.action}>
      <Ionicons name={icon} size={18} color={AuthColors.primary} />
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

export function CommentMedia({
  attachment,
  compact,
  onPress,
}: {
  attachment: CommentAttachment;
  compact?: boolean;
  onPress?: () => void;
}) {
  const wrapStyle = compact ? styles.compact : styles.wrap;

  if (attachment.type === 'image') {
    return (
      <Pressable onPress={onPress} style={wrapStyle}>
        <Image source={{ uri: attachment.uri }} style={styles.media} contentFit="cover" />
      </Pressable>
    );
  }

  if (attachment.type === 'video') {
    return (
      <View style={wrapStyle}>
        <InlineVideo
          uri={attachment.uri}
          style={styles.media}
          compact={compact}
          autoPlay={!compact}
          onExpand={onPress}
        />
        {attachment.duration && !compact ? (
          <View style={styles.duration} pointerEvents="none">
            <Text style={styles.durationText}>{formatClock(attachment.duration)}</Text>
          </View>
        ) : null}
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 8,
    width: 168,
    height: 112,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: AuthColors.lightFill,
  },
  compact: {
    width: 72,
    height: 72,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: AuthColors.lightFill,
  },
  media: {
    width: '100%',
    height: '100%',
  },
  duration: {
    position: 'absolute',
    right: 8,
    top: 8,
    paddingHorizontal: 6,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(17,17,17,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationText: {
    color: AuthColors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  action: {
    flex: 1,
    height: 36,
    borderRadius: 18,
    backgroundColor: AuthColors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: AuthColors.primary,
  },
});
