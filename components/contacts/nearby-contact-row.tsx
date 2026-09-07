import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { formatDistance } from '@/lib/geo';
import type { NearbyPerson } from '@/lib/nearby-contacts-api';
import { usePeerPresence } from '@/context/realtime-context';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type NearbyContactRowProps = {
  person: NearbyPerson;
  onPress: () => void;
  onInfo?: () => void;
};

export function NearbyContactRow({ person, onPress, onInfo }: NearbyContactRowProps) {
  const { online } = usePeerPresence(person.peerUserId);
  const distance = formatDistance(person.distanceMeters);
  const subtitle = online ? `Online · ${distance}` : distance || person.locationLabel || person.handle;

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Avatar
        initials={person.initials}
        color={person.color}
        size={48}
        uri={person.avatarUri}
        verified={person.verified}
        online={online}
      />
      <View style={styles.body}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {person.name}
          </Text>
          {person.verified ? (
            <Ionicons name="checkmark-circle" size={15} color={AuthColors.primary} />
          ) : null}
        </View>
        <Text style={[styles.status, online && styles.statusOnline]} numberOfLines={1}>
          {subtitle}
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
