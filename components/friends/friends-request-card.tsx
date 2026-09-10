import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import type { FriendRequestPerson } from '@/lib/friends-api';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

type FriendsRequestCardProps = {
  person: FriendRequestPerson;
  busy?: boolean;
  onOpen: () => void;
  onConfirm: () => void;
  onDelete: () => void;
};

/** Facebook-style incoming friend request row. */
export function FriendsRequestCard({
  person,
  busy = false,
  onOpen,
  onConfirm,
  onDelete,
}: FriendsRequestCardProps) {
  const subtitle =
    person.handle?.trim() || 'Wants to be your friend';

  return (
    <View style={styles.card}>
      <Pressable style={styles.top} onPress={onOpen} accessibilityRole="button">
        <Avatar
          initials={person.initials}
          color={person.color}
          size={84}
          uri={person.avatarUri}
          verified={person.verified}
        />
        <View style={styles.copy}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={2}>
              {person.name}
            </Text>
            {person.verified ? (
              <Ionicons name="checkmark-circle" size={16} color={AuthColors.primary} />
            ) : null}
          </View>
          <Text style={styles.sub} numberOfLines={2}>
            {subtitle}
          </Text>
        </View>
      </Pressable>

      <View style={styles.actions}>
        <Pressable
          style={styles.confirmBtn}
          disabled={busy}
          onPress={onConfirm}
          accessibilityLabel={`Confirm ${person.name}`}>
          {busy ? (
            <ActivityIndicator color={AuthColors.white} size="small" />
          ) : (
            <Text style={styles.confirmText}>Confirm</Text>
          )}
        </Pressable>
        <Pressable
          style={styles.deleteBtn}
          disabled={busy}
          onPress={onDelete}
          accessibilityLabel={`Delete request from ${person.name}`}>
          <Text style={styles.deleteText}>Delete</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: AuthColors.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  copy: {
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
    fontSize: 17,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  sub: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 18,
    color: '#65676B',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  confirmBtn: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    color: AuthColors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  deleteBtn: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#E4E6EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: AuthColors.lightText,
    fontSize: 15,
    fontWeight: '700',
  },
});
