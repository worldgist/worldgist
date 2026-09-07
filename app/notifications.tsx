import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import { NotificationRow } from '@/components/notifications/notification-row';
import { NotificationSettingsSheet } from '@/components/notifications/settings-sheet';
import { getAccount } from '@/constants/accounts';
import { AuthColors } from '@/constants/auth';
import type { AppNotification, NotificationKind } from '@/constants/notifications';
import { isPostNotificationKind } from '@/constants/notifications';
import { useNotifications } from '@/context/notifications-context';
import { useProfile } from '@/context/profile-context';
import { useStatus } from '@/context/status-context';
import { toSafeUserMessage } from '@/lib/errors';
import { openNotificationDestination } from '@/lib/open-notification';
import { initialsFromName } from '@/lib/profile-format';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'messages', label: 'Messages' },
] as const;

type TabId = (typeof TABS)[number]['id'];

const TAB_KINDS: Record<TabId, NotificationKind[] | null> = {
  all: null,
  messages: ['message'],
};

function actionCopy(item: AppNotification) {
  switch (item.kind) {
    case 'story':
      return 'posted a story';
    case 'message':
      return 'sent you a message';
    default:
      return 'sent you an update';
  }
}

function isVisibleNotification(item: AppNotification) {
  return item.kind !== 'follow' && !isPostNotificationKind(item.kind);
}

export default function NotificationsScreen() {
  const { items, unreadCount, markRead, markUnread, markAllRead, removeItem, reload } = useNotifications();
  const { profile, accountById } = useProfile();
  const { mine, recent, viewed, openStatus } = useStatus();
  const [tab, setTab] = useState<TabId>('all');
  const [query, setQuery] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const filtered = useMemo(() => {
    const kinds = TAB_KINDS[tab];
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (!isVisibleNotification(item)) return false;
      if (kinds && !kinds.includes(item.kind)) return false;
      if (!q) return true;
      const actor = accountById(item.actorId) ?? getAccount(item.actorId);
      const hay = [
        actor?.name,
        actor?.handle,
        item.preview,
        item.topicLabel,
        actionCopy(item),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [accountById, items, query, tab]);

  function actorFor(id: string) {
    if (id === 'me') return profile;
    return accountById(id) ?? getAccount(id);
  }

  async function openItem(item: AppNotification) {
    markRead(item.id);
    try {
      await openNotificationDestination(item, {
        openStatus: STATUS_FEATURES_ENABLED
          ? (actorId) => {
              const queue = [
                ...(mine.updates.length ? [mine] : []),
                ...recent,
                ...viewed.filter((story) => story.updates.length > 0),
              ];
              const start = queue.find((story) => story.id === actorId);
              if (!start) return false;
              openStatus(queue, actorId);
              return true;
            }
          : undefined,
      });
    } catch (error) {
      Alert.alert('Notifications', toSafeUserMessage(error, 'Could not open that notification.'));
    }
  }

  function onLongPress(item: AppNotification) {
    Alert.alert(actorFor(item.actorId)?.name ?? 'Notification', undefined, [
      {
        text: item.unread ? 'Mark as read' : 'Mark as unread',
        onPress: () => (item.unread ? markRead(item.id) : markUnread(item.id)),
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => removeItem(item.id),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View style={styles.headerSide}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={24} color={AuthColors.lightText} />
          </Pressable>
        </View>
        <View style={styles.headerCopy}>
          <Text style={styles.title}>Notifications</Text>
          <Text style={styles.subtitle}>
            {unreadCount ? `${unreadCount} new` : "You're all caught up"}
          </Text>
        </View>
        <View style={[styles.headerSide, styles.headerSideEnd]}>
          <Pressable
            onPress={markAllRead}
            hitSlop={8}
            style={styles.iconBtn}
            accessibilityLabel="Mark all as read"
            disabled={!unreadCount}>
            <Ionicons
              name="checkmark-done-outline"
              size={22}
              color={unreadCount ? AuthColors.primary : AuthColors.lightMuted}
            />
          </Pressable>
          <Pressable
            onPress={() => setSettingsOpen(true)}
            hitSlop={8}
            style={styles.iconBtn}
            accessibilityLabel="Notification settings">
            <Ionicons name="settings-outline" size={20} color={AuthColors.lightText} />
          </Pressable>
        </View>
      </View>

      <View style={styles.tabs}>
        {TABS.map((item) => {
          const on = tab === item.id;
          return (
            <Pressable key={item.id} onPress={() => setTab(item.id)} style={styles.tab}>
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{item.label}</Text>
              {on ? <View style={styles.tabLine} /> : <View style={styles.tabLineOff} />}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.search}>
        <Ionicons name="search" size={16} color={AuthColors.lightMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search notifications"
          placeholderTextColor={AuthColors.lightMuted}
          style={styles.searchInput}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={AuthColors.lightMuted} />
          </Pressable>
        ) : null}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <View style={styles.emptyIcon}>
              <Ionicons name="notifications-off-outline" size={28} color={AuthColors.primary} />
            </View>
            <Text style={styles.emptyTitle}>
              {query ? 'No matches' : 'No notifications yet'}
            </Text>
            <Text style={styles.empty}>
              {query
                ? 'Try a name or keyword.'
                : 'Messages and status updates will land here.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const actor = actorFor(item.actorId);
          return (
            <NotificationRow
              item={item}
              actorName={actor?.name ?? item.actorName ?? 'Someone'}
              actorHandle={actor?.handle ?? item.actorHandle ?? ''}
              actorInitials={actor?.initials ?? initialsFromName(item.actorName ?? 'Someone')}
              actorColor={actor?.color ?? AuthColors.primary}
              actorVerified={actor?.verified ?? item.actorVerified}
              actorUri={actor?.avatarUri ?? item.actorAvatar}
              body={actionCopy(item)}
              onPress={() => void openItem(item)}
              onLongPress={() => onLongPress(item)}
            />
          );
        }}
      />

      <NotificationSettingsSheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSide: {
    width: 88,
  },
  headerSideEnd: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  headerCopy: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 10,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: AuthColors.lightMuted,
    paddingBottom: 10,
  },
  tabTextOn: {
    color: AuthColors.primary,
  },
  tabLine: {
    height: 2,
    alignSelf: 'stretch',
    backgroundColor: AuthColors.primary,
    borderRadius: 1,
  },
  tabLineOff: {
    height: 2,
    alignSelf: 'stretch',
    backgroundColor: 'transparent',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 10,
    backgroundColor: AuthColors.lightFill,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: AuthColors.lightText,
    paddingVertical: 0,
  },
  list: {
    paddingBottom: 24,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 48,
    gap: 8,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: AuthColors.lightFill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  empty: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
  },
});
