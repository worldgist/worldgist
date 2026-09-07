import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'] as const;

type PinKeypadProps = {
  onKey: (key: string) => void;
  onBackspace: () => void;
};

export function PinKeypad({ onKey, onBackspace }: PinKeypadProps) {
  return (
    <View style={styles.grid}>
      {KEYS.map((key, index) => {
        if (key === '') {
          return <View key={`empty-${index}`} style={styles.key} />;
        }

        const isBack = key === 'back';
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={isBack ? 'Delete' : key}
            onPress={() => {
              void Haptics.selectionAsync();
              if (isBack) {
                onBackspace();
              } else {
                onKey(key);
              }
            }}
            style={({ pressed }) => [styles.key, pressed && styles.pressed]}>
            {isBack ? (
              <Ionicons name="backspace-outline" size={26} color={AuthColors.lightText} />
            ) : (
              <Text style={styles.digit}>{key}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  key: {
    width: '31.5%',
    height: 58,
    borderRadius: 14,
    backgroundColor: AuthColors.lightFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: AuthColors.primarySoft,
  },
  digit: {
    fontSize: 24,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
});
