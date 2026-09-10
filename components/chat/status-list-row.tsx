import { MyStatusThumb } from '@/components/chat/my-status-thumb';
import { SegmentedStoryRing } from '@/components/chat/segmented-story-ring';
import { StatusPreview } from '@/components/chat/status-preview';
import { AuthColors } from '@/constants/auth';
import { unseenUpdates, type StatusItem } from '@/constants/chats';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useMemo } from 'react';

type StatusListRowProps = {
  item: StatusItem;
  seen: Set<string>;
  avatarUri?: string;
  onPress: () => void;
  onAdd?: () => void;
  onViewers?: () => void;
  showDivider?: boolean;
};

export function StatusListRow({
  item,
  seen,
  avatarUri,
  onPress,
  onAdd,
  onViewers,
  showDivider = true,
}: StatusListRowProps) {
  const unseen = unseenUpdates(item, seen).length;
  const hasUpdates = item.updates.length > 0;
  const isUnseen = hasUpdates && unseen > 0;
  const isSeen = hasUpdates && !isUnseen;
  const ringUpdateIds = useMemo(
    () => [...item.updates].reverse().map((update) => update.id),
    [item.updates],
  );

  const views = item.updates.reduce((sum, update) => sum + (update.viewCount ?? 0), 0);
  const subtitle = item.isMe
    ? hasUpdates
      ? views > 0
        ? `${views} ${views === 1 ? 'view' : 'views'} · Tap to view`
        : 'Tap to view your story'
      : 'Add to your story'
    : item.time;

  return (
    <View style={styles.row}>
      <View style={styles.thumbCol}>
        <SegmentedStoryRing
          active={isUnseen}
          seen={isSeen}
          showRing={item.isMe || hasUpdates}
          mine={item.isMe}
          updateIds={hasUpdates ? ringUpdateIds : undefined}
          seenIds={seen}
          segments={hasUpdates ? item.updates.length : 1}
          size={56}>
          {item.isMe ? (
            <MyStatusThumb
              item={item}
              size={56}
              avatarUri={avatarUri}
              onView={onPress}
              onAdd={hasUpdates ? onAdd : onPress}
            />
          ) : (
            <Pressable onPress={onPress} accessibilityLabel={`${item.name} story`}>
              <StatusPreview item={item} size={56} avatarUri={avatarUri} />
            </Pressable>
          )}
        </SegmentedStoryRing>
      </View>
      <Pressable onPress={onPress} style={styles.copy}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {item.isMe ? 'Your story' : item.name}
          </Text>
          {item.verified ? (
            <Ionicons name="checkmark-circle" size={15} color={AuthColors.primary} />
          ) : null}
        </View>
        <Text style={[styles.sub, isUnseen && !item.isMe && styles.subOn]} numberOfLines={1}>
          {subtitle}
        </Text>
      </Pressable>
      {item.isMe && hasUpdates && onViewers ? (
        <Pressable
          onPress={onViewers}
          hitSlop={8}
          style={styles.viewersBtn}
          accessibilityLabel="See who viewed">
          <Ionicons name="eye-outline" size={20} color="#65676B" />
        </Pressable>
      ) : null}
      {showDivider ? <View style={styles.divider} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    position: 'relative',
  },
  thumbCol: {
    overflow: 'visible',
  },
  copy: {
    flex: 1,
    minWidth: 0,
    paddingBottom: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
    flexShrink: 1,
  },
  sub: {
    marginTop: 2,
    fontSize: 13,
    color: '#65676B',
  },
  subOn: {
    color: AuthColors.lightText,
    fontWeight: '600',
  },
  viewersBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F2F5',
  },
  divider: {
    position: 'absolute',
    left: 82,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E4E6EB',
  },
});
