import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import type { FriendshipStatus } from '@/lib/friends-api';
import type { SuggestedUser } from '@/lib/profile-api';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

type FriendsSuggestCardProps = {
  person: SuggestedUser;
  friendStatus?: FriendshipStatus;
  busy?: boolean;
  onOpen: () => void;
  onAdd: () => void;
  onRemove: () => void;
};

function resolveStatus(person: SuggestedUser, friendStatus?: FriendshipStatus): FriendshipStatus {
  if (friendStatus) return friendStatus;
  if (person.friendStatus) return person.friendStatus;
  // One-way follow is not a confirmed friendship — still show Add friend.
  return 'none';
}

/** Facebook-style People You May Know card (Add friend / Cancel request / Confirm). */
export function FriendsSuggestCard({
  person,
  friendStatus,
  busy = false,
  onOpen,
  onAdd,
  onRemove,
}: FriendsSuggestCardProps) {
  const status = resolveStatus(person, friendStatus);
  const subtitle =
    status === 'friends'
      ? 'Friends'
      : status === 'outgoing'
        ? 'Friend request sent'
        : status === 'incoming'
          ? 'Wants to be your friend'
          : person.handle || 'Suggested for you';

  const primaryLabel =
    status === 'friends'
      ? 'Friends'
      : status === 'outgoing'
        ? 'Cancel request'
        : status === 'incoming'
          ? 'Confirm'
          : 'Add friend';

  const primaryIcon: keyof typeof Ionicons.glyphMap =
    status === 'friends'
      ? 'checkmark'
      : status === 'outgoing'
        ? 'person-remove'
        : status === 'incoming'
          ? 'checkmark'
          : 'person-add';

  const primaryDone = status === 'friends';
  const primaryMuted = status === 'outgoing' || primaryDone;
  const secondaryLabel = status === 'incoming' ? 'Delete' : 'Remove';

  return (
    <View style={styles.card}>
      <Pressable style={styles.top} onPress={onOpen}>
        <Avatar
          initials={person.initials}
          color={person.color}
          size={72}
          uri={person.avatarUri}
          verified={person.verified}
        />
        <View style={styles.copy}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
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
          style={[styles.primaryBtn, primaryMuted && styles.primaryBtnDone]}
          disabled={busy || primaryDone}
          onPress={onAdd}>
          {busy ? (
            <ActivityIndicator
              color={primaryMuted ? AuthColors.lightText : AuthColors.white}
              size="small"
            />
          ) : (
            <>
              <Ionicons
                name={primaryIcon}
                size={16}
                color={primaryMuted ? AuthColors.lightText : AuthColors.white}
              />
              <Text style={[styles.primaryText, primaryMuted && styles.primaryTextDone]}>
                {primaryLabel}
              </Text>
            </>
          )}
        </Pressable>
        <Pressable style={styles.secondaryBtn} disabled={busy} onPress={onRemove}>
          <Text style={styles.secondaryText}>{secondaryLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: AuthColors.white,
    borderRadius: 12,
    padding: 12,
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
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  sub: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 17,
    color: '#65676B',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  primaryBtn: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    backgroundColor: AuthColors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnDone: {
    backgroundColor: '#E4E6EB',
  },
  primaryText: {
    color: AuthColors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  primaryTextDone: {
    color: AuthColors.lightText,
  },
  secondaryBtn: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#E4E6EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    color: AuthColors.lightText,
    fontSize: 14,
    fontWeight: '700',
  },
});
