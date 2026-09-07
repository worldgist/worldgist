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

  const subtitle = item.isMe
    ? hasUpdates
      ? 'Tap + to add another status'
      : 'Tap to add status'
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
          size={52}>
          {item.isMe ? (
            <MyStatusThumb
              item={item}
              size={52}
              avatarUri={avatarUri}
              onView={onPress}
              onAdd={hasUpdates ? onAdd : onPress}
            />
          ) : (
            <Pressable onPress={onPress} accessibilityLabel={`${item.name} status`}>
              <StatusPreview item={item} size={52} avatarUri={avatarUri} />
            </Pressable>
          )}
        </SegmentedStoryRing>
      </View>
      <Pressable onPress={onPress} style={styles.copy}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {item.isMe ? 'My status' : item.name}
          </Text>
          {item.verified ? (
            <Ionicons name="checkmark-circle" size={15} color={AuthColors.primary} />
          ) : null}
        </View>
        <Text style={[styles.sub, isUnseen && !item.isMe && styles.subOn]} numberOfLines={1}>
          {subtitle}
        </Text>
      </Pressable>
      {showDivider ? <View style={styles.divider} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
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
    fontSize: 17,
    fontWeight: '700',
    color: AuthColors.lightText,
    flexShrink: 1,
  },
  sub: {
    marginTop: 2,
    fontSize: 14,
    color: AuthColors.lightMuted,
  },
  subOn: {
    color: AuthColors.lightText,
    fontWeight: '500',
  },
  divider: {
    position: 'absolute',
    left: 82,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: AuthColors.lightBorder,
  },
});
