import { AuthColors } from '@/constants/auth';
import { StyleSheet, View } from 'react-native';

export function PinDots({ pin, error = false }: { pin: string; error?: boolean }) {
  return (
    <View style={styles.dots}>
      {Array.from({ length: 4 }).map((_, index) => {
        const filled = index < pin.length;
        return (
          <View
            key={index}
            style={[
              styles.dotBox,
              filled && styles.dotBoxFilled,
              error && styles.dotBoxError,
            ]}>
            {filled ? <View style={[styles.dot, error && styles.dotError]} /> : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 14,
  },
  dotBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 1.4,
    borderColor: AuthColors.lightBorder,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AuthColors.white,
  },
  dotBoxFilled: {
    borderColor: AuthColors.primary,
    backgroundColor: AuthColors.primarySoft,
  },
  dotBoxError: {
    borderColor: '#EF4444',
    backgroundColor: '#FEE2E2',
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: AuthColors.primary,
  },
  dotError: {
    backgroundColor: '#EF4444',
  },
});
