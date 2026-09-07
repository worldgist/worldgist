import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import type { PublicAccount } from '@/constants/accounts';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type PersonRowProps = {
  account: PublicAccount;
  onPress: () => void;
};

export function PersonRow({ account, onPress }: PersonRowProps) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Avatar
        initials={account.initials}
        color={account.color}
        size={52}
        uri={account.avatarUri}
        verified={account.verified}
      />
      <View style={styles.copy}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {account.name}
          </Text>
          {account.verified ? (
            <Ionicons name="checkmark-circle" size={15} color={AuthColors.primary} />
          ) : null}
        </View>
        <Text style={styles.handle} numberOfLines={1}>
          {account.handle}
        </Text>
        {account.bio ? (
          <Text style={styles.bio} numberOfLines={2}>
            {account.bio}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={AuthColors.lightMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  pressed: {
    backgroundColor: AuthColors.lightCard,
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
    fontSize: 16,
    fontWeight: '800',
    color: AuthColors.lightText,
    flexShrink: 1,
  },
  handle: {
    marginTop: 2,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  bio: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: AuthColors.lightText,
  },
});
