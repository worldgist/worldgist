import { HapticTab } from '@/components/haptic-tab';
import { AuthColors } from '@/constants/auth';
import { useAuth } from '@/context/auth-context';
import { badgeLabel, useChatCounts } from '@/context/chat-counts-context';
import { useNotifications } from '@/context/notifications-context';
import { useConversations } from '@/hooks/use-conversations';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React, { useEffect } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const unstable_settings = {
  initialRouteName: 'home',
};

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { totalUnread, hydrateUnread } = useChatCounts();
  const { unreadCount } = useNotifications();
  const { items: liveChats, loading } = useConversations(Boolean(user));

  const tabBarBottom = Math.max(insets.bottom, Platform.OS === 'android' ? 10 : 6);
  const tabBarHeight = 56 + tabBarBottom;

  useEffect(() => {
    if (!isSupabaseConfigured || loading) return;
    hydrateUnread(
      Object.fromEntries(
        liveChats.filter((chat) => (chat.unread ?? 0) > 0).map((chat) => [chat.id, chat.unread ?? 0]),
      ),
    );
  }, [hydrateUnread, liveChats, loading]);

  const chatBadge = badgeLabel(totalUnread);
  const notifyBadge = badgeLabel(unreadCount);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarActiveTintColor: AuthColors.primary,
        tabBarInactiveTintColor: AuthColors.lightMuted,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
          marginTop: Platform.OS === 'android' ? -2 : 0,
        },
        tabBarIconStyle: {
          marginTop: Platform.OS === 'android' ? 2 : 0,
        },
        tabBarItemStyle: {
          paddingVertical: Platform.OS === 'android' ? 4 : 2,
        },
        tabBarStyle: {
          backgroundColor: AuthColors.white,
          borderTopColor: AuthColors.lightBorder,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: tabBarHeight,
          paddingTop: Platform.OS === 'android' ? 4 : 6,
          paddingBottom: tabBarBottom,
          elevation: 12,
        },
        tabBarBadgeStyle: {
          backgroundColor: '#EF4444',
          color: AuthColors.white,
          fontSize: 10,
          fontWeight: '700',
          minWidth: 16,
          height: 16,
          lineHeight: Platform.OS === 'android' ? 16 : 14,
          borderRadius: 8,
          top: Platform.OS === 'android' ? 1 : 0,
        },
      }}>
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Friends',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'people' : 'people-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: 'Chat',
          tabBarBadge: chatBadge,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'chatbubble' : 'chatbubble-outline'} size={21} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="marketplace"
        options={{
          title: 'Marketplace',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'storefront' : 'storefront-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="notify"
        options={{
          title: 'Notifications',
          tabBarBadge: notifyBadge,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'notifications' : 'notifications-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person-circle' : 'person-circle-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="status"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="compose"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}
