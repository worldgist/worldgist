import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { usePeerPresence } from '@/context/realtime-context';
import { lastSeenLine } from '@/lib/last-seen';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export type ContactPerson = {
  id: string;
  peerUserId?: string;
  conversationId?: string;
  name: string;
  handle?: string;
  initials: string;
  color: string;
  avatarUri?: string;
  verified?: boolean;
  lastSeen?: string;
  source: 'chat' | 'search' | 'saved';
  customName?: string;
  savedNote?: string;
};

type ContactRowProps = {
  contact: ContactPerson;
  onPress: () => void;
  onInfo?: () => void;
};

export function ContactRow({ contact, onPress, onInfo }: ContactRowProps) {
  const peerId = contact.peerUserId || (contact.source !== 'chat' ? contact.id : undefined);
  const { online, lastSeenAt } = usePeerPresence(peerId);
  const status = online
    ? 'online'
    : lastSeenLine(lastSeenAt, contact.lastSeen) || contact.handle || 'Worldgist';

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Avatar
        initials={contact.initials}
        color={contact.color}
        size={48}
        uri={contact.avatarUri}
        verified={contact.verified}
        online={online}
      />
      <View style={styles.body}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {contact.name}
          </Text>
          {contact.verified ? (
            <Ionicons name="checkmark-circle" size={15} color={AuthColors.primary} />
          ) : null}
        </View>
        <Text style={[styles.status, online && styles.statusOnline]} numberOfLines={1}>
          {status}
        </Text>
      </View>
      {onInfo ? (
        <Pressable onPress={onInfo} hitSlop={10} style={styles.infoBtn} accessibilityLabel="Contact info">
          <Ionicons name="information-circle-outline" size={22} color={AuthColors.primary} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: AuthColors.white,
  },
  pressed: {
    backgroundColor: AuthColors.lightFill,
  },
  body: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  status: {
    marginTop: 2,
    fontSize: 14,
    color: AuthColors.lightMuted,
  },
  statusOnline: {
    color: AuthColors.success,
    fontWeight: '600',
  },
  infoBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
