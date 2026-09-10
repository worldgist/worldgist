import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

type CallControlProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label?: string;
  active?: boolean;
  muted?: boolean;
  accept?: boolean;
  end?: boolean;
  onPress: () => void;
};

export function CallControl({ icon, label, active, muted, accept, end, onPress }: CallControlProps) {
  const size = end || accept ? 72 : 58;
  const iconSize = end || accept ? 30 : 22;

  return (
    <Pressable
      onPress={() => {
        if (Platform.OS !== 'web') {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
        }
        onPress();
      }}
      style={styles.wrap}>
      <View
        style={[
          styles.circle,
          { width: size, height: size, borderRadius: size / 2 },
          active && styles.active,
          muted && styles.muted,
          accept && styles.accept,
          end && styles.end,
        ]}>
        <Ionicons
          name={icon}
          size={iconSize}
          color={active ? AuthColors.lightText : AuthColors.white}
          style={end ? styles.endIcon : undefined}
        />
      </View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 8,
    minWidth: 64,
  },
  circle: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: {
    backgroundColor: AuthColors.white,
  },
  muted: {
    backgroundColor: '#EF4444',
  },
  accept: {
    backgroundColor: '#22C55E',
  },
  end: {
    backgroundColor: '#EF4444',
  },
  endIcon: {
    transform: [{ rotate: '135deg' }],
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.78)',
  },
});
