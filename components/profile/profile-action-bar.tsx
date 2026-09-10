import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type ProfileActionButtonProps = {
  label: string;
  onPress: () => void;
  primary?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  accessibilityLabel?: string;
};

export function ProfileActionButton({
  label,
  onPress,
  primary,
  icon,
  disabled,
  accessibilityLabel,
}: ProfileActionButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.btn,
        primary ? styles.btnPrimary : styles.btnSecondary,
        disabled && styles.btnDisabled,
        pressed && !disabled && styles.pressed,
      ]}>
      {icon ? (
        <Ionicons name={icon} size={16} color={primary ? AuthColors.white : AuthColors.lightText} />
      ) : null}
      <Text style={[styles.btnText, primary ? styles.btnTextPrimary : styles.btnTextSecondary]}>
        {label}
      </Text>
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
      <Ionicons name={icon} size={18} color={AuthColors.lightText} />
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
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 12,
  },
  btn: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  btnPrimary: {
    backgroundColor: AuthColors.primary,
  },
  btnSecondary: {
    backgroundColor: '#E4E6EB',
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  btnTextPrimary: {
    color: AuthColors.white,
  },
  btnTextSecondary: {
    color: AuthColors.lightText,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#E4E6EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.88,
  },
});
