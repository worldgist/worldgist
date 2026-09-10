import { AuthColors } from '@/constants/auth';
import { useNotifications } from '@/context/notifications-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

export function BellButton({ color, compact }: { color?: string; compact?: boolean }) {
  const { unreadCount } = useNotifications();
  const iconColor = color ?? (unreadCount ? AuthColors.primary : AuthColors.lightText);
  const scale = useRef(new Animated.Value(1)).current;
  const previous = useRef(unreadCount);
  const label = unreadCount > 9 ? '9+' : String(unreadCount);

  useEffect(() => {
    if (unreadCount > previous.current) {
      scale.setValue(1);
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.2, duration: 90, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: true }),
      ]).start();
    }
    previous.current = unreadCount;
  }, [scale, unreadCount]);

  return (
    <Pressable
      hitSlop={8}
      style={[styles.iconBtn, compact && styles.iconBtnCompact]}
      accessibilityLabel={
        unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'
      }
      onPress={() => router.push('/(tabs)/notify')}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <Ionicons
          name={unreadCount ? 'notifications' : 'notifications-outline'}
          size={compact ? 18 : 22}
          color={iconColor}
        />
        {unreadCount > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{label}</Text>
          </View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  iconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnCompact: {
    width: 36,
    height: 36,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: AuthColors.white,
    lineHeight: 11,
  },
});
