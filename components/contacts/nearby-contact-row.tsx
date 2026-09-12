import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { formatDistance } from '@/lib/geo';
import type { NearbyPerson } from '@/lib/nearby-contacts-api';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type NearbyContactRowProps = {
  person: NearbyPerson;
  onPress: () => void;
  onInfo?: () => void;
};

export function NearbyContactRow({ person, onPress, onInfo }: NearbyContactRowProps) {
  // No per-row presence subscription — open the profile/chat for live status.
  const distance = formatDistance(person.distanceMeters);
  const subtitle = distance || person.locationLabel || person.handle;

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Avatar
        initials={person.initials}
        color={person.color}
        size={48}
        uri={person.avatarUri}
        verified={person.verified}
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
        <Text style={styles.status} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {onInfo ? (
        <Pressable onPress={onInfo} hitSlop={8} style={styles.info}>
          <Ionicons name="information-circle-outline" size={22} color={AuthColors.lightMuted} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  pressed: {
    opacity: 0.85,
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
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.lightText,
    flexShrink: 1,
  },
  status: {
    marginTop: 2,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  info: {
    padding: 4,
  },
});
