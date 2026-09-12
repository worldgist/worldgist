import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import { NotificationRow } from '@/components/notifications/notification-row';
import { NotificationSettingsSheet } from '@/components/notifications/settings-sheet';
import { getAccount } from '@/constants/accounts';
import { AuthColors } from '@/constants/auth';
import type { AppNotification, NotificationKind } from '@/constants/notifications';
import { isBellNotificationKind } from '@/constants/notifications';
import { useNotifications } from '@/context/notifications-context';
import { useProfile } from '@/context/profile-context';
import { useStatus } from '@/context/status-context';
import { confirmFriendRequestFromUser, deleteFriendRequestFromUser } from '@/lib/api';
import { authorLiteToAccountPreview, fetchAuthorsLite } from '@/lib/author-lite';
import { toSafeUserMessage } from '@/lib/errors';
import { notificationActorName } from '@/lib/notification-actors';
import { openNotificationDestination } from '@/lib/open-notification';
import { isLivePostId } from '@/lib/post-id';
import { initialsFromName } from '@/lib/profile-format';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'friends', label: 'Friends' },
] as const;

type TabId = (typeof TABS)[number]['id'];

const FRIEND_KINDS: NotificationKind[] = ['friend_request', 'friend_accept', 'follow'];

function actionCopy(item: AppNotification) {
  const others =
    item.others && item.others > 0
      ? ` and ${item.others} other${item.others === 1 ? '' : 's'}`
      : '';

  switch (item.kind) {
    case 'friend_request':
    case 'follow':
      return 'sent you a friend request.';
    case 'friend_accept':
      return 'accepted your friend request.';
    case 'like':
      return `liked your post${others}.`;
    case 'comment':
      return 'commented on your post.';
    case 'reply':
      return 'replied to your comment.';
    case 'mention':
      return 'mentioned you in a post.';
    case 'post':
      return 'shared a new post.';
    case 'story':
      return 'added to their story.';
    case 'trending':
      return item.topicLabel
        ? `· ${item.topicLabel} is trending.`
        : '· something is trending near you.';
    case 'message':
      return 'sent you a message.';
    default:
      return 'sent you an update.';
  }
}

function isVisibleNotification(item: AppNotification) {
  return isBellNotificationKind(item.kind);
}

function isFriendRequestKind(kind: NotificationKind) {
  return kind === 'friend_request' || kind === 'follow';
}

type Section = { title: string; data: AppNotification[] };

export default function NotificationsScreen() {
  const { items, unreadCount, markRead, markUnread, markAllRead, removeItem, reload, isStale } =
    useNotifications();
  const { profile, accountById, rememberAccount } = useProfile();
  const { mine, recent, viewed, openStatus } = useStatus();
  const [tab, setTab] = useState<TabId>('all');
  const [query, setQuery] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const friendInFlight = useRef(new Set<string>());

  useFocusEffect(
    useCallback(() => {
      if (isStale) void reload();
    }, [isStale, reload]),
  );

  async function onRefresh() {
    setRefreshing(true);
    try {
      await reload();
    } finally {
      setRefreshing(false);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (!isVisibleNotification(item)) return false;
      if (tab === 'unread' && !item.unread) return false;
      if (tab === 'friends' && !FRIEND_KINDS.includes(item.kind)) return false;
      if (!q) return true;
      const actor = accountById(item.actorId) ?? getAccount(item.actorId);
      const hay = [
        actor?.name,
        actor?.handle,
        item.actorName,
        item.actorHandle,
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

  const sections = useMemo((): Section[] => {
    const fresh = filtered.filter((item) => item.unread);
    const earlier = filtered.filter((item) => !item.unread);
    const out: Section[] = [];
    if (fresh.length) out.push({ title: 'New', data: fresh });
    if (earlier.length) out.push({ title: 'Earlier', data: earlier });
    return out;
  }, [filtered]);

  function actorFor(id: string) {
    if (id === 'me') return profile;
    return accountById(id) ?? getAccount(id);
  }

  useEffect(() => {
    const ids = [
      ...new Set(
        items
          .map((item) => item.actorId)
          .filter((id): id is string => Boolean(id && isLivePostId(id) && !accountById(id))),
      ),
    ];
    if (!ids.length) return;
    let cancelled = false;
    void fetchAuthorsLite(ids).then((authors) => {
      if (cancelled) return;
      for (const author of authors.values()) {
        rememberAccount(authorLiteToAccountPreview(author));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [accountById, items, rememberAccount]);

  async function onConfirmFriend(item: AppNotification) {
    if (friendInFlight.current.has(item.id)) return;
    friendInFlight.current.add(item.id);
    // Optimistic: clear the request row immediately (no spinner).
    markRead(item.id);
    removeItem(item.id);
    try {
      const result = await confirmFriendRequestFromUser(item.actorId);
      if (result.status === 'error') {
        Alert.alert('Friends', result.error?.message || 'Could not confirm that friend request.');
        void reload();
      }
    } catch (error) {
      Alert.alert('Friends', toSafeUserMessage(error, 'Could not confirm that friend request.'));
      void reload();
    } finally {
      friendInFlight.current.delete(item.id);
    }
  }

  async function onDeleteFriend(item: AppNotification) {
    if (friendInFlight.current.has(item.id)) return;
    friendInFlight.current.add(item.id);
    removeItem(item.id);
    try {
      const result = await deleteFriendRequestFromUser(item.actorId);
      if (result.status === 'error') {
        Alert.alert('Friends', result.error?.message || 'Could not delete that friend request.');
        void reload();
      }
    } catch (error) {
      Alert.alert('Friends', toSafeUserMessage(error, 'Could not delete that friend request.'));
      void reload();
    } finally {
      friendInFlight.current.delete(item.id);
    }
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
    Alert.alert(
      notificationActorName(
        item.kind,
        actorFor(item.actorId)?.handle ?? item.actorHandle,
        actorFor(item.actorId)?.name ?? item.actorName,
      ),
      undefined,
      [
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
        <Text style={styles.title}>Notifications</Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={markAllRead}
            hitSlop={8}
            style={styles.headerBtn}
            accessibilityLabel="Mark all as read"
            disabled={!unreadCount}>
            <Ionicons
              name="checkmark-done"
              size={20}
              color={unreadCount ? AuthColors.primary : '#BCC0C4'}
            />
          </Pressable>
          <Pressable
            onPress={() => setSettingsOpen(true)}
            hitSlop={8}
            style={styles.headerBtn}
            accessibilityLabel="Notification settings">
            <Ionicons name="ellipsis-horizontal" size={20} color={AuthColors.lightText} />
          </Pressable>
        </View>
      </View>

      <View style={styles.pills}>
        {TABS.map((item) => {
          const on = tab === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setTab(item.id)}
              style={[styles.pill, on && styles.pillOn]}>
              <Text style={[styles.pillText, on && styles.pillTextOn]}>{item.label}</Text>
              {item.id === 'unread' && unreadCount ? (
                <View style={[styles.pillBadge, on && styles.pillBadgeOn]}>
                  <Text style={styles.pillBadgeText}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.search}>
        <Ionicons name="search" size={16} color="#65676B" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search notifications"
          placeholderTextColor="#65676B"
          style={styles.searchInput}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color="#BCC0C4" />
          </Pressable>
        ) : null}
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.list, !filtered.length && styles.listGrow]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={AuthColors.primary}
            colors={[AuthColors.primary]}
            progressBackgroundColor={AuthColors.white}
          />
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.title === 'New' && unreadCount ? (
              <Pressable onPress={markAllRead} hitSlop={8}>
                <Text style={styles.sectionAction}>Mark all read</Text>
              </Pressable>
            ) : null}
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <View style={styles.emptyIcon}>
              <Ionicons name="notifications-off-outline" size={32} color={AuthColors.primary} />
            </View>
            <Text style={styles.emptyTitle}>
              {query ? 'No matches' : tab === 'unread' ? 'No new notifications' : 'No notifications yet'}
            </Text>
            <Text style={styles.empty}>
              {query
                ? 'Try a name or keyword.'
                : 'Likes, comments, and friend requests will show up here.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const actor = actorFor(item.actorId);
          const friendRequest = isFriendRequestKind(item.kind);
          const actorName = notificationActorName(
            item.kind,
            actor?.handle ?? item.actorHandle,
            actor?.name ?? item.actorName,
          );
          return (
            <NotificationRow
              item={item}
              actorName={actorName}
              actorHandle={actor?.handle ?? item.actorHandle ?? ''}
              actorInitials={actor?.initials ?? initialsFromName(actorName)}
              actorColor={actor?.color ?? AuthColors.primary}
              actorVerified={actor?.verified ?? item.actorVerified}
              actorUri={actor?.avatarUri ?? item.actorAvatar}
              body={actionCopy(item)}
              onPress={() => void openItem(item)}
              onLongPress={() => onLongPress(item)}
              onConfirmFriend={friendRequest ? () => void onConfirmFriend(item) : undefined}
              onDeleteFriend={friendRequest ? () => void onDeleteFriend(item) : undefined}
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
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 8,
    backgroundColor: AuthColors.white,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: AuthColors.lightText,
    paddingLeft: 4,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E4E6EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 10,
    backgroundColor: AuthColors.white,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#E4E6EB',
  },
  pillOn: {
    backgroundColor: AuthColors.primarySoft,
  },
  pillText: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  pillTextOn: {
    color: AuthColors.primary,
  },
  pillBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: '#F02849',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillBadgeOn: {
    backgroundColor: AuthColors.primary,
  },
  pillBadgeText: {
    color: AuthColors.white,
    fontSize: 12,
    fontWeight: '800',
  },
  search: {
    marginHorizontal: 12,
    marginBottom: 8,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E4E6EB',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: AuthColors.lightText,
    paddingVertical: 0,
  },
  list: {
    paddingBottom: 28,
  },
  listGrow: {
    flexGrow: 1,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    backgroundColor: AuthColors.white,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  sectionAction: {
    fontSize: 15,
    fontWeight: '600',
    color: AuthColors.primary,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 56,
    gap: 8,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F0F2F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
  },
  empty: {
    fontSize: 15,
    lineHeight: 21,
    color: '#65676B',
    textAlign: 'center',
  },
});
