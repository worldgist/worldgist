import { AuthColors } from '@/constants/auth';
import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

type AuthButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
};

export function AuthButton({ label, onPress, disabled = false, busy = false }: AuthButtonProps) {
  const locked = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={locked}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        locked && styles.disabled,
        pressed && !locked && styles.pressed,
      ]}>
      {busy ? <ActivityIndicator color={AuthColors.white} /> : <Text style={styles.label}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    alignSelf: 'stretch',
    height: 56,
    borderRadius: 14,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    backgroundColor: AuthColors.primaryDark,
  },
  label: {
    color: AuthColors.white,
    fontSize: 17,
    fontWeight: '700',
  },
});
