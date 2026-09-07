import { MyStatusThumb } from '@/components/chat/my-status-thumb';
import { SegmentedStoryRing } from '@/components/chat/segmented-story-ring';
import { StatusPreview } from '@/components/chat/status-preview';
import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import { unseenUpdates, type StatusItem } from '@/constants/chats';
import { StatusUi } from '@/constants/status-ui';
import { XColors } from '@/constants/x-ui';
import { useStatus } from '@/context/status-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

type StatusRailProps = {
  compact?: boolean;
};

function statusLabel(item: StatusItem) {
  if (item.isMe) return 'My status';
  return item.name.split(' ').filter(Boolean)[0] || item.name;
}

export function StatusRail({ compact = false }: StatusRailProps) {
  const { mine, recent, viewed, seen, openStatus, openCreate } = useStatus();
  if (!STATUS_FEATURES_ENABLED) return null;

  const others = [...recent];
  for (const item of viewed) {
    if (!others.some((row) => row.id === item.id) && item.id !== mine.id) {
      others.push(item);
    }
  }

  const playQueue = [
    ...(mine.updates.length ? [mine] : []),
    ...others.filter((item) => item.updates.length > 0),
  ];

  const items: StatusItem[] = [mine, ...others.filter((item) => item.updates.length > 0)];

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      {!compact ? (
        <View style={styles.headRow}>
          <Text style={styles.sectionTitle}>Status</Text>
          <Pressable onPress={() => router.push('/stories')} hitSlop={8}>
            <Text style={styles.seeAll}>See all</Text>
          </Pressable>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.row, compact && styles.rowCompact]}>
        {items.map((status) => {
          const unseen = unseenUpdates(status, seen).length;
          const hasUpdates = status.updates.length > 0;
          const isUnseen = hasUpdates && unseen > 0;
          const isSeen = hasUpdates && !isUnseen;
          const ringUpdateIds = [...status.updates].reverse().map((update) => update.id);

          return (
            <View key={status.id} style={styles.card}>
              <View style={styles.avatarWrap}>
                <SegmentedStoryRing
                  active={isUnseen}
                  seen={isSeen}
                  showRing={hasUpdates || status.isMe}
                  mine={status.isMe}
                  updateIds={hasUpdates ? ringUpdateIds : undefined}
                  seenIds={seen}
                  segments={hasUpdates ? status.updates.length : 1}
                  size={StatusUi.avatarSize}>
                  {status.isMe ? (
                    <MyStatusThumb
                      item={status}
                      size={StatusUi.avatarSize}
                      avatarUri={status.avatarUri}
                      onView={() => {
                        if (hasUpdates) openStatus(playQueue.length ? playQueue : [status], status.id);
                        else openCreate();
                      }}
                      onAdd={hasUpdates ? openCreate : undefined}
                    />
                  ) : (
                    <Pressable
                      onPress={() => openStatus(playQueue, status.id)}
                      accessibilityLabel={`${status.name} status`}>
                      <StatusPreview item={status} size={StatusUi.avatarSize} avatarUri={status.avatarUri} />
                    </Pressable>
                  )}
                </SegmentedStoryRing>
              </View>
              <Pressable
                onPress={() => {
                  if (status.isMe) {
                    if (hasUpdates) openStatus(playQueue.length ? playQueue : [status], status.id);
                    else openCreate();
                    return;
                  }
                  if (!hasUpdates) return;
                  openStatus(playQueue, status.id);
                }}
                style={styles.namePress}>
                <Text style={styles.name} numberOfLines={2}>
                  {statusLabel(status)}
                </Text>
              </Pressable>
            </View>
          );
        })}

        {!compact ? (
          <Pressable style={styles.card} onPress={() => router.push('/stories')} accessibilityLabel="All status">
            <View style={styles.moreBubble}>
              <Ionicons name="chevron-forward" size={22} color={XColors.textSecondary} />
            </View>
            <Text style={styles.name} numberOfLines={2}>
              More
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <View style={styles.divider} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: XColors.background,
  },
  wrapCompact: {
    paddingTop: 2,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: XColors.text,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '600',
    color: StatusUi.unseen,
  },
  row: {
    paddingHorizontal: 12,
    gap: 12,
    paddingTop: 10,
    paddingBottom: 12,
    alignItems: 'flex-start',
  },
  rowCompact: {
    paddingTop: 8,
    paddingBottom: 10,
  },
  card: {
    width: StatusUi.cardWidth,
    alignItems: 'center',
    gap: 6,
  },
  avatarWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  name: {
    width: '100%',
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '400',
    color: XColors.textSecondary,
    textAlign: 'center',
  },
  namePress: {
    width: '100%',
  },
  moreBubble: {
    width: StatusUi.avatarSize + 8,
    height: StatusUi.avatarSize + 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: XColors.borderStrong,
    backgroundColor: XColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: XColors.border,
    marginHorizontal: 16,
  },
});
