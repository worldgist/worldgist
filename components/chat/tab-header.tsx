import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { type ReactNode } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

type TabHeaderProps = {
  onSearch?: () => void;
  onSettings?: () => void;
  actions?: ReactNode;
};

export function TabHeader({ onSearch, onSettings, actions }: TabHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.actions}>
        {actions ?? (
          <>
            <Pressable
              hitSlop={8}
              style={styles.iconBtn}
              onPress={onSearch}
              accessibilityLabel="Search">
              <Ionicons name="search" size={22} color={AuthColors.lightText} />
            </Pressable>
            <Pressable
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityLabel="Settings"
              onPress={
                onSettings ??
                (() =>
                  Alert.alert('More', undefined, [
                    { text: 'Settings', onPress: onSettings },
                    { text: 'Cancel', style: 'cancel' },
                  ]))
              }>
              <Ionicons
                name={onSettings ? 'settings-outline' : 'ellipsis-vertical'}
                size={20}
                color={AuthColors.lightText}
              />
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 2,
    paddingBottom: 4,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
