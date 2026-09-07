import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export function WaProfileRow({
  icon,
  label,
  value,
  hint,
  onPress,
  trailing,
  last,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label?: string;
  value: string;
  hint?: string;
  onPress?: () => void;
  trailing?: keyof typeof Ionicons.glyphMap;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && onPress && styles.pressed, last && styles.last]}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={22} color={AuthColors.primary} />
      </View>
      <View style={[styles.copy, last && styles.copyLast]}>
        {label ? <Text style={styles.label}>{label}</Text> : null}
        <Text style={styles.value}>{value}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      {trailing ? <Ionicons name={trailing} size={18} color={AuthColors.primary} /> : null}
    </Pressable>
  );
}

export function WaAction({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.action, pressed && styles.pressed, disabled && styles.disabled]}
      accessibilityLabel={label}>
      <View style={styles.actionIcon}>
        <Ionicons name={icon} size={24} color={AuthColors.primary} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: AuthColors.white,
  },
  last: {
    marginBottom: 8,
  },
  pressed: {
    backgroundColor: AuthColors.lightFill,
  },
  iconWrap: {
    width: 28,
    paddingTop: 2,
    alignItems: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
    paddingBottom: 14,
  },
  copyLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  label: {
    fontSize: 13,
    color: AuthColors.lightMuted,
    marginBottom: 2,
  },
  value: {
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  hint: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: AuthColors.lightMuted,
  },
  action: {
    alignItems: 'center',
    gap: 8,
    minWidth: 72,
  },
  actionIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: AuthColors.primary,
  },
  disabled: {
    opacity: 0.4,
  },
});
