import { BrandLogo } from '@/components/brand-logo';
import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

type AuthHeaderProps = {
  variant?: 'onDark' | 'onLight' | 'brand';
  showBack?: boolean;
};

export function AuthHeader({ variant = 'brand', showBack = true }: AuthHeaderProps) {
  const iconColor = variant === 'onDark' ? AuthColors.white : AuthColors.lightText;

  return (
    <View style={styles.row}>
      {showBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.back}>
          <Ionicons name="arrow-back" size={22} color={iconColor} />
        </Pressable>
      ) : (
        <View style={styles.back} />
      )}
      <BrandLogo size="sm" />
      <View style={styles.back} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    minHeight: 44,
  },
  back: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
