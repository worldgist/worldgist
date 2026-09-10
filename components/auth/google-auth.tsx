import { AuthColors } from '@/constants/auth';
import { webShadow } from '@/lib/shadow';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type GoogleAuthProps = {
  label: string;
  onPress?: () => void;
  theme?: 'dark' | 'light';
};

export function GoogleAuth({ label, onPress, theme = 'light' }: GoogleAuthProps) {
  const muted = theme === 'dark' ? AuthColors.darkMuted : AuthColors.lightMuted;
  const line = theme === 'dark' ? AuthColors.darkBorder : AuthColors.lightBorder;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={[styles.line, { backgroundColor: line }]} />
        <Text style={[styles.label, { color: muted }]}>{label}</Text>
        <View style={[styles.line, { backgroundColor: line }]} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
        onPress={onPress}
        style={({ pressed }) => [styles.google, pressed && styles.pressed]}>
        <Image
          source={require('@/assets/images/google-3d-logo.png')}
          style={styles.logo}
          contentFit="contain"
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  line: {
    flex: 1,
    height: 1,
  },
  label: {
    fontSize: 13,
  },
  google: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EDEDED',
    ...webShadow('#4285F4', 6, 10, 0.22, 5),
  },
  pressed: {
    opacity: 0.85,
    transform: [{ translateY: 1 }],
  },
  logo: {
    width: 34,
    height: 34,
  },
});
