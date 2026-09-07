import { HapticTab } from '@/components/haptic-tab';
import { AuthColors } from '@/constants/auth';
import { StatusUi } from '@/constants/status-ui';
import { useAuth } from '@/context/auth-context';
import { badgeLabel, useChatCounts } from '@/context/chat-counts-context';
import { useConversations } from '@/hooks/use-conversations';
import { webShadow } from '@/lib/shadow';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, Tabs } from 'expo-router';
import React, { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const unstable_settings = {
  initialRouteName: 'index',
};

function CallsFabButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel="Calls"
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      style={fabStyles.wrap}>
      <View style={fabStyles.button}>
        <Ionicons name="call" size={26} color={AuthColors.white} />
      </View>
    </Pressable>
  );
}

const fabStyles = StyleSheet.create({
  wrap: {
    top: Platform.OS === 'android' ? -14 : -18,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 58,
  },
  button: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...webShadow(AuthColors.primary, 6, 10, 0.35, 8),
  },
});

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { totalUnread, hydrateUnread } = useChatCounts();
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

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarActiveTintColor: StatusUi.header,
        tabBarInactiveTintColor: AuthColors.lightMuted,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: {
          fontSize: 11,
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
          overflow: 'visible',
          elevation: 12,
        },
      }}>
      <Tabs.Screen
        name="status"
        options={{
          title: 'Status',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'disc' : 'disc-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Contacts',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'people' : 'people-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="compose"
        options={{
          title: '',
          tabBarLabel: () => null,
          tabBarButton: () => <CallsFabButton onPress={() => router.push('/calls')} />,
          tabBarItemStyle: {
            flex: 1,
            minWidth: 72,
          },
        }}
        listeners={{
          tabPress: (event) => event.preventDefault(),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: 'Chats',
          tabBarBadge: chatBadge,
          tabBarBadgeStyle: {
            backgroundColor: AuthColors.primary,
            color: AuthColors.white,
            fontSize: 10,
            fontWeight: '700',
            minWidth: 18,
            height: 18,
            lineHeight: Platform.OS === 'android' ? 18 : 16,
            borderRadius: 9,
            top: Platform.OS === 'android' ? 1 : 0,
          },
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'chatbubble' : 'chatbubble-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={22} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
