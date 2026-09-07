import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import type { PublicAccount } from '@/constants/accounts';
import { XColors } from '@/constants/x-ui';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

type MentionSuggestionsProps = {
  visible: boolean;
  loading?: boolean;
  items: PublicAccount[];
  onPick: (account: PublicAccount) => void;
};

export function MentionSuggestions({ visible, loading, items, onPick }: MentionSuggestionsProps) {
  if (!visible) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Ionicons name="at" size={16} color={XColors.reply} />
        <Text style={styles.headText}>Mention someone</Text>
        {loading ? <ActivityIndicator size="small" color={XColors.textSecondary} /> : null}
      </View>
      {items.length ? (
        <ScrollView keyboardShouldPersistTaps="always" style={styles.list}>
          {items.map((item) => (
            <Pressable
              key={item.supabaseId || item.id}
              onPress={() => onPick(item)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <Avatar
                initials={item.initials}
                color={item.color}
                size={36}
                uri={item.avatarUri}
                verified={item.verified}
              />
              <View style={styles.copy}>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {item.verified ? (
                    <Ionicons name="checkmark-circle" size={14} color={XColors.reply} />
                  ) : null}
                </View>
                <Text style={styles.handle} numberOfLines={1}>
                  {item.handle}
                </Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      ) : loading ? null : (
        <Text style={styles.empty}>No accounts match that @mention.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: XColors.border,
    backgroundColor: AuthColors.white,
    maxHeight: 220,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  headText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: XColors.textSecondary,
  },
  list: {
    maxHeight: 180,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pressed: {
    backgroundColor: 'rgba(15, 20, 25, 0.04)',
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
    fontSize: 15,
    fontWeight: '700',
    color: XColors.text,
  },
  handle: {
    marginTop: 1,
    fontSize: 14,
    color: XColors.textSecondary,
  },
  empty: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    fontSize: 14,
    color: XColors.textSecondary,
  },
});
