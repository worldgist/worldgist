import { AuthColors } from '@/constants/auth';
import type { FriendshipStatus } from '@/lib/friends-api';
import type { SuggestedUser } from '@/lib/profile-api';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ActivityIndicator, Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';

const GAP = 10;
const PAD = 12;
const COLS = 2;
const CARD_W = (Dimensions.get('window').width - PAD * 2 - GAP) / COLS;

type FriendsMayKnowGridCardProps = {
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
  if (person.viewerFollowing) return 'friends';
  return 'none';
}

/** Facebook-style People You May Know grid tile for See all. */
export function FriendsMayKnowGridCard({
  person,
  friendStatus,
  busy = false,
  onOpen,
  onAdd,
  onRemove,
}: FriendsMayKnowGridCardProps) {
  const status = resolveStatus(person, friendStatus);
  const subtitle =
    status === 'friends'
      ? 'Friends'
      : status === 'outgoing'
        ? 'Request sent'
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

  const primaryDone = status === 'friends';

  return (
    <View style={styles.card}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={person.name}>
        <View style={styles.media}>
          {person.avatarUri ? (
            <Image source={{ uri: person.avatarUri }} style={styles.cover} contentFit="cover" />
          ) : (
            <View style={[styles.cover, { backgroundColor: person.color || AuthColors.primary }]}>
              <Text style={styles.coverInitials}>{person.initials}</Text>
            </View>
          )}
          <Pressable
            style={styles.dismiss}
            onPress={onRemove}
            hitSlop={6}
            disabled={busy}
            accessibilityLabel={`Remove ${person.name}`}>
            <Ionicons name="close" size={16} color={AuthColors.white} />
          </Pressable>
        </View>
      </Pressable>

      <Pressable style={styles.body} onPress={onOpen}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={2}>
            {person.name}
          </Text>
          {person.verified ? (
            <Ionicons name="checkmark-circle" size={14} color={AuthColors.primary} />
          ) : null}
        </View>
        <Text style={styles.sub} numberOfLines={1}>
          {subtitle}
        </Text>
      </Pressable>

      <Pressable
        style={[styles.addBtn, primaryDone && styles.addBtnDone, status === 'outgoing' && styles.cancelBtn]}
        disabled={busy || primaryDone}
        onPress={onAdd}
        accessibilityLabel={primaryLabel}>
        {busy ? (
          <ActivityIndicator
            color={primaryDone || status === 'outgoing' ? AuthColors.lightText : AuthColors.white}
            size="small"
          />
        ) : (
          <Text
            style={[
              styles.addText,
              (primaryDone || status === 'outgoing') && styles.addTextDone,
            ]}>
            {primaryLabel}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

export const FRIENDS_MAY_KNOW_CARD_WIDTH = CARD_W;

const styles = StyleSheet.create({
  card: {
    width: CARD_W,
    backgroundColor: AuthColors.white,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
    paddingBottom: 10,
  },
  media: {
    width: '100%',
    height: CARD_W * 0.95,
    position: 'relative',
  },
  cover: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverInitials: {
    fontSize: 42,
    fontWeight: '800',
    color: AuthColors.white,
  },
  dismiss: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 10,
    paddingTop: 8,
    minHeight: 52,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
  },
  name: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: AuthColors.lightText,
    lineHeight: 19,
  },
  sub: {
    marginTop: 2,
    fontSize: 12,
    color: '#65676B',
  },
  addBtn: {
    marginHorizontal: 10,
    marginTop: 8,
    height: 34,
    borderRadius: 8,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnDone: {
    backgroundColor: '#E4E6EB',
  },
  cancelBtn: {
    backgroundColor: '#E4E6EB',
  },
  addText: {
    color: AuthColors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  addTextDone: {
    color: AuthColors.lightText,
  },
});
