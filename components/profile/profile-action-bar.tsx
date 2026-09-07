import { XColors } from '@/constants/x-ui';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type ProfileActionButtonProps = {
  label: string;
  onPress: () => void;
  active?: boolean;
  accessibilityLabel?: string;
};

export function ProfileActionButton({
  label,
  onPress,
  active,
  accessibilityLabel,
}: ProfileActionButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.pill,
        active && styles.pillActive,
        pressed && styles.pressed,
      ]}>
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
    </Pressable>
  );
}

type ProfileIconButtonProps = {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  accessibilityLabel: string;
};

export function ProfileIconButton({ icon, onPress, accessibilityLabel }: ProfileIconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
      <Ionicons name={icon} size={18} color={XColors.text} />
    </Pressable>
  );
}

type ProfileActionBarProps = {
  children: ReactNode;
};

export function ProfileActionBar({ children }: ProfileActionBarProps) {
  return <View style={styles.bar}>{children}</View>;
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    flex: 1,
    paddingBottom: 8,
  },
  pill: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: XColors.borderStrong,
    backgroundColor: XColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: XColors.background,
  },
  pillText: {
    fontSize: 14,
    fontWeight: '700',
    color: XColors.text,
  },
  pillTextActive: {
    color: XColors.text,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: XColors.borderStrong,
    backgroundColor: XColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.82,
  },
});
