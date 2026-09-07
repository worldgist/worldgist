import { Avatar } from '@/components/chat/avatar';
import { StatusPreview } from '@/components/chat/status-preview';
import { AuthColors } from '@/constants/auth';
import type { StatusItem } from '@/constants/chats';
import { StatusUi } from '@/constants/status-ui';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

type MyStatusThumbProps = {
  item: StatusItem;
  size?: number;
  avatarUri?: string;
  onView?: () => void;
  onAdd?: () => void;
};

export function statusAddButtonMetrics(size: number) {
  const badge = Math.max(24, Math.round(size * 0.36));
  const icon = Math.max(16, Math.round(badge * 0.58));
  return { badge, icon };
}

type StatusAddButtonProps = {
  size: number;
  onPress: () => void;
};

export function StatusAddButton({ size, onPress }: StatusAddButtonProps) {
  const { badge, icon } = statusAddButtonMetrics(size);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel="Add another status"
      style={({ pressed }) => [
        styles.addBtn,
        {
          width: badge,
          height: badge,
          borderRadius: badge / 2,
          right: Math.round(-badge * 0.12),
          bottom: Math.round(-badge * 0.12),
        },
        pressed && styles.addBtnPressed,
      ]}>
      <Ionicons name="add" size={icon} color={AuthColors.white} />
    </Pressable>
  );
}

/** Own status circle: preview when posted, profile + plus when empty. */
export function MyStatusThumb({ item, size = 52, avatarUri, onView, onAdd }: MyStatusThumbProps) {
  const hasUpdates = item.updates.length > 0;

  if (!hasUpdates) {
    const content = (
      <Avatar
        initials={item.initials}
        color={item.color}
        size={size}
        uri={avatarUri ?? item.avatarUri}
        plus
        plusColor={StatusUi.add}
      />
    );
    if (onView) {
      return (
        <Pressable onPress={onView} accessibilityLabel="Add status">
          {content}
        </Pressable>
      );
    }
    return content;
  }

  const preview = (
    <StatusPreview item={item} size={size} avatarUri={avatarUri ?? item.avatarUri} />
  );

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      {onView ? (
        <Pressable
          onPress={onView}
          accessibilityLabel="View my status"
          style={[styles.previewClip, { width: size, height: size, borderRadius: size / 2 }]}>
          {preview}
        </Pressable>
      ) : (
        <View style={[styles.previewClip, { width: size, height: size, borderRadius: size / 2 }]}>{preview}</View>
      )}
      {onAdd ? <StatusAddButton size={size} onPress={onAdd} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
  },
  previewClip: {
    overflow: 'hidden',
  },
  addBtn: {
    position: 'absolute',
    zIndex: 4,
    backgroundColor: StatusUi.add,
    borderWidth: 2.5,
    borderColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  addBtnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
