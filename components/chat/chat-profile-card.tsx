import { Avatar } from '@/components/chat/avatar';
import { accountForChat, type PublicAccount } from '@/constants/accounts';
import { AuthColors } from '@/constants/auth';
import { type ChatItem } from '@/constants/chats';
import { usePeerPresence } from '@/context/realtime-context';
import { formatLastSeen, lastSeenLine } from '@/lib/last-seen';
import { openChatInfo } from '@/lib/open-account';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type ChatProfileCardProps = {
  chat: ChatItem;
  account?: PublicAccount | null;
};

function openChatContact(chat: ChatItem) {
  openChatInfo(chat.id, chat.peerUserId);
}

export function ChatProfileCard({ chat, account: liveAccount }: ChatProfileCardProps) {
  const account = liveAccount ?? accountForChat(chat.peerUserId ?? chat.id);
  const { online, lastSeenAt } = usePeerPresence(
    chat.isGroup ? undefined : (chat.peerUserId ?? account?.supabaseId ?? account?.id),
  );
  const name = account?.name ?? chat.name;
  const handle = account?.handle ?? chat.about;
  const mediaCount = chat.mediaCount ?? 0;
  const status = chat.isGroup
    ? 'Group chat'
    : online
      ? 'Online'
      : lastSeenLine(lastSeenAt, chat.lastSeen)
        ? `Last seen ${formatLastSeen(lastSeenAt) || chat.lastSeen}`
        : 'Tap for chat info';

  return (
    <Pressable onPress={() => openChatContact(chat)} style={styles.card}>
      <Avatar
        initials={account?.initials ?? chat.initials}
        color={account?.color ?? chat.color}
        size={72}
        uri={account?.avatarUri ?? chat.avatarUri}
        group={chat.isGroup}
        verified={account?.verified ?? chat.verified}
      />
      <View style={styles.nameRow}>
        <Text style={styles.name}>{name}</Text>
        {account?.verified || chat.verified ? (
          <Ionicons name="checkmark-circle" size={18} color={AuthColors.googleBlue} />
        ) : null}
      </View>
      {handle ? <Text style={styles.handle}>{handle}</Text> : null}
      <Text style={styles.status}>{status}</Text>

      <View style={styles.chips}>
        <View style={styles.chip}>
          <Ionicons name="images-outline" size={14} color={AuthColors.primary} />
          <Text style={styles.chipText}>
            {mediaCount > 0 ? `${mediaCount} shared` : 'Shared media'}
          </Text>
        </View>
        <View style={styles.chip}>
          <Ionicons name="call-outline" size={14} color={AuthColors.primary} />
          <Text style={styles.chipText}>Calls</Text>
        </View>
        <View style={styles.chip}>
          <Ionicons name="shield-checkmark-outline" size={14} color={AuthColors.primary} />
          <Text style={styles.chipText}>Privacy</Text>
        </View>
      </View>

      <View style={styles.viewBtn}>
        <Text style={styles.viewText}>{chat.isGroup ? 'View group info' : 'View chat info'}</Text>
      </View>
      <Text style={styles.hint}>Photos, files, and chat settings</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingTop: 8,
    paddingBottom: 18,
  },
  nameRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  name: {
    fontSize: 20,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
  },
  handle: {
    marginTop: 2,
    fontSize: 15,
    color: AuthColors.lightMuted,
  },
  status: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
  chips: {
    marginTop: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: AuthColors.primarySoft,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  viewBtn: {
    marginTop: 16,
    height: 40,
    minWidth: 160,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: AuthColors.lightBorder,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AuthColors.white,
  },
  viewText: {
    fontSize: 14,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  hint: {
    marginTop: 10,
    fontSize: 12,
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
});
