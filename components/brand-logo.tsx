import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

type BrandLogoProps = {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  variant?: 'onDark' | 'onLight' | 'brand';
};

const SIZES = {
  xs: { width: 96, height: 28 },
  sm: { width: 118, height: 46 },
  md: { width: 176, height: 96 },
  lg: { width: 220, height: 124 },
} as const;

export function BrandLogo({ size = 'md', variant = 'brand' }: BrandLogoProps) {
  const image = (
    <Image
      source={require('@/assets/images/logo.png')}
      style={SIZES[size]}
      contentFit="contain"
      accessibilityLabel="Worldgist"
    />
  );

  if (variant === 'onDark') {
    return <View style={styles.onDark}>{image}</View>;
  }

  return image;
}

const styles = StyleSheet.create({
  onDark: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
