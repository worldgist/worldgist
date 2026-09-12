import { ChatRow } from '@/components/chat/chat-row';
import { AuthColors } from '@/constants/auth';
import { ChatUi } from '@/constants/chat-ui';
import { CHATS, messagePreview, type ChatItem } from '@/constants/chats';
import { useAuth } from '@/context/auth-context';
import { useCallLog } from '@/context/call-log-context';
import { useChatCounts } from '@/context/chat-counts-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { useContactEdit } from '@/context/contact-edit-context';
import { useConversations } from '@/hooks/use-conversations';
import { callToMessage } from '@/lib/call-format';
import { markAllConversationsRead } from '@/lib/live-chat';
import { openChatThread } from '@/lib/open-account';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
] as const;

type Filter = (typeof FILTERS)[number]['id'];

export default function ChatsScreen() {
  const { user } = useAuth();
  const { liveCallForChat } = useCallLog();
  const { isDeleted, isUserBlocked, isMessageBlocked } = useChatModeration();
  const { displayName } = useContactEdit();
  const { unreadFor, markAllRead, hydrateUnread } = useChatCounts();
  const { items: liveChats, loading, isStale, refetch } = useConversations(Boolean(user));
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  useFocusEffect(
    useCallback(() => {
      // Paint from TanStack / memory cache; network only when stale.
      if (isStale) void refetch();
    }, [isStale, refetch]),
  );

  const source = isSupabaseConfigured ? liveChats : CHATS;

  useEffect(() => {
    if (!isSupabaseConfigured || loading) return;
    hydrateUnread(
      Object.fromEntries(
        liveChats.filter((chat) => (chat.unread ?? 0) > 0).map((chat) => [chat.id, chat.unread ?? 0]),
      ),
    );
  }, [hydrateUnread, liveChats, loading]);

  const visibleUnread = useMemo(
    () =>
      source.reduce((sum, chat) => {
        if (
          isDeleted(chat.id) ||
          isUserBlocked(chat.id, chat.peerUserId) ||
          isMessageBlocked(chat.id, chat.peerUserId)
        ) {
          return sum;
        }
        return sum + unreadFor(chat.id);
      }, 0),
    [isDeleted, isMessageBlocked, isUserBlocked, source, unreadFor],
  );

  const chats = useMemo(() => {
    const q = query.trim().toLowerCase();
    return source
      .filter((chat) => {
        if (chat.isGroup || isDeleted(chat.id)) return false;
        const unread = unreadFor(chat.id);
        if (
          filter === 'unread' &&
          (unread <= 0 ||
            isUserBlocked(chat.id, chat.peerUserId) ||
            isMessageBlocked(chat.id, chat.peerUserId))
        ) {
          return false;
        }
        const live = liveCallForChat(chat.id);
        const preview = live ? messagePreview(callToMessage(live)) : chat.preview;
        const shownName = displayName(chat.name, chat.id, chat.peerUserId);
        if (!q) return true;
        return (
          shownName.toLowerCase().includes(q) ||
          chat.name.toLowerCase().includes(q) ||
          preview.toLowerCase().includes(q) ||
          chat.preview.toLowerCase().includes(q)
        );
      })
      .map((chat) => {
        const live = liveCallForChat(chat.id);
        const blockedUser = isUserBlocked(chat.id, chat.peerUserId);
        const blockedMessages = isMessageBlocked(chat.id, chat.peerUserId);
        if (live) {
          return {
            ...chat,
            preview: messagePreview(callToMessage(live)),
            time: live.time,
            lastFromMe: live.type === 'outgoing',
            hasPhoto: false,
          };
        }
        if (blockedUser) return { ...chat, preview: 'You blocked this account', unread: undefined };
        if (blockedMessages) return { ...chat, preview: 'Messages blocked', unread: undefined };
        const unread = unreadFor(chat.id);
        return { ...chat, unread: unread > 0 ? unread : undefined };
      });
  }, [filter, isDeleted, isMessageBlocked, isUserBlocked, liveCallForChat, displayName, query, source, unreadFor]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <FlatList
        data={chats}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <Text style={styles.pageTitle}>Chats</Text>
              <View style={styles.actions}>
                <Pressable
                  hitSlop={8}
                  style={styles.iconBtn}
                  onPress={() => {
                    if (visibleUnread > 0) {
                      markAllRead();
                      void markAllConversationsRead();
                    }
                  }}
                  accessibilityLabel="More options">
                  <Ionicons name="ellipsis-horizontal" size={20} color={AuthColors.lightText} />
                </Pressable>
                <Pressable
                  hitSlop={8}
                  style={styles.iconBtnFilled}
                  onPress={() => router.push('/(tabs)/explore')}
                  accessibilityLabel="New message">
                  <Ionicons name="create-outline" size={20} color={AuthColors.lightText} />
                </Pressable>
              </View>
            </View>

            <View style={styles.search}>
              <Ionicons name="search" size={18} color={ChatUi.muted} />
              <TextInput
                placeholder="Search Messenger"
                placeholderTextColor={ChatUi.muted}
                value={query}
                onChangeText={setQuery}
                style={styles.searchInput}
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabs}>
              {FILTERS.map((item) => {
                const active = filter === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setFilter(item.id)}
                    style={[styles.chip, active && styles.chipOn]}>
                    <Text style={[styles.chipText, active && styles.chipTextOn]}>
                      {item.id === 'unread' && visibleUnread > 0
                        ? `Unread · ${visibleUnread}`
                        : item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        }
        renderItem={({ item }: { item: ChatItem }) => (
          <ChatRow
            chat={item}
            onPress={() =>
              openChatThread({
                conversationId: item.id,
                peerUserId: item.peerUserId ?? item.id,
                chat: item,
                pending: false,
              })
            }
          />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={AuthColors.primary} />
              <Text style={[styles.empty, { marginTop: 12 }]}>Updating chats…</Text>
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIcon}>
                <Ionicons name="chatbubbles-outline" size={32} color={AuthColors.primary} />
              </View>
              <Text style={styles.emptyTitle}>No chats yet</Text>
              <Text style={styles.empty}>
                {isSupabaseConfigured
                  ? 'Message someone from Friends or their profile.'
                  : 'No chats match that search.'}
              </Text>
            </View>
          )
        }
        contentContainerStyle={styles.list}
      />
      <Pressable
        style={styles.fab}
        onPress={() => router.push('/(tabs)/explore')}
        accessibilityLabel="New message">
        <Ionicons name="pencil" size={22} color={AuthColors.white} />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.white,
  },
  list: {
    paddingBottom: 88,
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 8,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ChatUi.press,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnFilled: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ChatUi.press,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    marginHorizontal: 12,
    marginTop: 2,
    marginBottom: 10,
    height: 40,
    borderRadius: 20,
    backgroundColor: ChatUi.press,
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
  pageTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: AuthColors.lightText,
    paddingLeft: 4,
  },
  tabs: {
    paddingHorizontal: 12,
    paddingBottom: 8,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: ChatUi.press,
  },
  chipOn: {
    backgroundColor: AuthColors.primarySoft,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  chipTextOn: {
    color: AuthColors.primary,
  },
  emptyBox: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 48,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  empty: {
    marginTop: 8,
    textAlign: 'center',
    color: ChatUi.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: ChatUi.send,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: AuthColors.primary,
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
});
