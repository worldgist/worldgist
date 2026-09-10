import { AuthColors } from '@/constants/auth';
import { ChatUi } from '@/constants/chat-ui';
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
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label?: string;
  value: string;
  hint?: string;
  onPress?: () => void;
  trailing?: keyof typeof Ionicons.glyphMap;
  last?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && onPress && styles.pressed, last && styles.last]}>
      <View style={[styles.iconWrap, danger && styles.iconDanger]}>
        <Ionicons name={icon} size={18} color={danger ? '#E11D48' : AuthColors.lightText} />
      </View>
      <View style={[styles.copy, last && styles.copyLast]}>
        {label ? <Text style={styles.label}>{label}</Text> : null}
        <Text style={[styles.value, danger && styles.valueDanger]}>{value}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      {trailing ? <Ionicons name={trailing} size={18} color={ChatUi.muted} /> : null}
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
        <Ionicons name={icon} size={22} color={AuthColors.lightText} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: AuthColors.white,
  },
  last: {
    marginBottom: 0,
  },
  pressed: {
    backgroundColor: ChatUi.press,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ChatUi.press,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDanger: {
    backgroundColor: '#FDE8EC',
  },
  copy: {
    flex: 1,
    minWidth: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ChatUi.divider,
    paddingBottom: 12,
  },
  copyLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  label: {
    fontSize: 12,
    color: ChatUi.muted,
    marginBottom: 2,
  },
  value: {
    fontSize: 15,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  valueDanger: {
    color: '#E11D48',
  },
  hint: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 18,
    color: ChatUi.muted,
  },
  action: {
    alignItems: 'center',
    gap: 8,
    minWidth: 72,
    flex: 1,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: ChatUi.press,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  disabled: {
    opacity: 0.4,
  },
});
