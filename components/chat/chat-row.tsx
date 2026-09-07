import { AuthColors } from '@/constants/auth';
import { ChatUi } from '@/constants/chat-ui';
import type { ChatItem } from '@/constants/chats';
import { useChatCounts } from '@/context/chat-counts-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { useContactEdit } from '@/context/contact-edit-context';
import { usePeerPresence } from '@/context/realtime-context';
import { openChatInfo } from '@/lib/open-account';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from './avatar';
import { DeleteConversationSheet } from './delete-conversation-sheet';

type ChatRowProps = {
  chat: ChatItem;
  onPress: () => void;
};

export function ChatRow({ chat, onPress }: ChatRowProps) {
  const { deleteConversation } = useChatModeration();
  const { markRead, markUnread } = useChatCounts();
  const { displayName } = useContactEdit();
  const { online } = usePeerPresence(!chat.isGroup ? chat.peerUserId : undefined);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const name = displayName(chat.name, chat.id, chat.peerUserId);

  function openMenu() {
    Alert.alert(name, undefined, [
      {
        text: 'Chat info',
        onPress: () => openChatInfo(chat.id, chat.peerUserId, { chat }),
      },
      {
        text: chat.unread ? 'Mark as read' : 'Mark as unread',
        onPress: () => (chat.unread ? markRead(chat.id) : markUnread(chat.id)),
      },
      {
        text: 'Delete conversation',
        style: 'destructive',
        onPress: () => setDeleteOpen(true),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <>
      <Pressable
        onPress={onPress}
        onLongPress={openMenu}
        delayLongPress={280}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <Avatar
          initials={chat.initials}
          color={chat.color}
          size={52}
          uri={chat.avatarUri}
          ring={false}
          group={chat.isGroup}
          online={online}
          verified={chat.verified}
        />

        <View style={styles.body}>
          <View style={styles.top}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>
                {name}
              </Text>
              {chat.verified ? (
                <Ionicons name="checkmark-circle" size={15} color={AuthColors.primary} />
              ) : null}
            </View>
            <Text style={[styles.time, chat.unread ? styles.timeUnread : null]}>{chat.time}</Text>
          </View>

          <View style={styles.bottom}>
            <View style={styles.previewRow}>
              {chat.lastFromMe ? (
                <Ionicons
                  name={chat.read ? 'checkmark-done' : 'checkmark'}
                  size={16}
                  color={chat.read ? ChatUi.tickRead : ChatUi.tickSent}
                />
              ) : null}
              {chat.hasPhoto ? (
                <Ionicons name="camera-outline" size={14} color={AuthColors.lightMuted} />
              ) : null}
              <Text style={[styles.preview, chat.unread ? styles.previewUnread : null]} numberOfLines={1}>
                {chat.preview}
              </Text>
            </View>
            <View style={styles.meta}>
              {chat.pinned ? <Ionicons name="pin" size={14} color={AuthColors.lightMuted} /> : null}
              {chat.unread ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{chat.unread > 99 ? '99+' : chat.unread}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </Pressable>
      <DeleteConversationSheet
        visible={deleteOpen}
        name={name}
        group={Boolean(chat.isGroup)}
        onClose={() => setDeleteOpen(false)}
        onDelete={(scope) => deleteConversation(chat.id, scope)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 12,
    paddingRight: 16,
    paddingVertical: 10,
    backgroundColor: AuthColors.white,
  },
  pressed: {
    backgroundColor: AuthColors.lightFill,
  },
  body: {
    flex: 1,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
    paddingBottom: 12,
    paddingTop: 2,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nameRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    flexShrink: 1,
    fontSize: 17,
    fontWeight: '400',
    color: AuthColors.lightText,
  },
  time: {
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  timeUnread: {
    color: AuthColors.primary,
    fontWeight: '600',
  },
  bottom: {
    marginTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  previewRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  preview: {
    flex: 1,
    fontSize: 14,
    color: AuthColors.lightMuted,
  },
  previewUnread: {
    color: AuthColors.lightText,
    fontWeight: '500',
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: AuthColors.white,
    fontSize: 11,
    fontWeight: '700',
  },
});
