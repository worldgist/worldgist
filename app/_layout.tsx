import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router/react-navigation";
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';

import { AuthGate } from '@/components/auth/auth-gate';
import { AppErrorBoundary } from '@/components/app-error-boundary';
import { StatusLayer } from '@/components/chat/status-layer';
import { CommentsSheet } from '@/components/feed/comments-sheet';
import { ShareSheet } from '@/components/feed/share-sheet';
import { InAppBannerHost } from '@/components/notifications/in-app-banner-host';
import { GoogleAnalytics } from '@/components/google-analytics';
import { SiteHead } from '@/components/site-head';
import { VercelAnalytics } from '@/components/vercel-analytics';
import { CallLogProvider } from '@/context/call-log-context';
import { StatusProvider } from '@/context/status-context';
import { NotificationsProvider } from '@/context/notifications-context';
import { ChatModerationProvider } from '@/context/chat-moderation-context';
import { ChatCountsProvider } from '@/context/chat-counts-context';
import { ContactEditProvider } from '@/context/contact-edit-context';
import { AppSettingsProvider } from '@/context/app-settings-context';
import { EngagementProvider } from '@/context/engagement-context';
import { FeedProvider } from '@/context/feed-context';
import { ProfileProvider } from '@/context/profile-context';
import { AuthProvider } from '@/context/auth-context';
import { IncomingCallProvider } from '@/context/incoming-call-context';
import { ObservabilityProvider } from '@/context/observability-context';
import { RealtimeProvider } from '@/context/realtime-context';
import { AppQueryProvider } from '@/context/query-provider';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useOutgoingMessageQueueWorker } from '@/hooks/use-outgoing-message-queue';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export const unstable_settings = {
  anchor: '(tabs)',
};

function OutgoingQueueBootstrap() {
  useOutgoingMessageQueueWorker();
  return null;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <SafeAreaProvider>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppErrorBoundary>
      <ObservabilityProvider>
      <AppQueryProvider>
        <CallLogProvider>
        <ProfileProvider>
        <EngagementProvider>
        <FeedProvider>
        <ChatModerationProvider>
        <ContactEditProvider>
        <ChatCountsProvider>
        <AppSettingsProvider>
        <AuthProvider>
        <AuthGate>
        <OutgoingQueueBootstrap />
        <RealtimeProvider>
        <IncomingCallProvider>
        <NotificationsProvider>
        <StatusProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack initialRouteName="(tabs)">
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="auth" options={{ headerShown: false }} />
          <Stack.Screen name="calls" options={{ headerShown: false }} />
          <Stack.Screen name="user" options={{ headerShown: false }} />
          <Stack.Screen name="chat" options={{ headerShown: false }} />
          <Stack.Screen name="contact" options={{ headerShown: false }} />
          <Stack.Screen name="contacts" options={{ headerShown: false }} />
          <Stack.Screen name="friends" options={{ headerShown: false }} />
          <Stack.Screen name="edit-profile" options={{ headerShown: false }} />
          <Stack.Screen name="connections/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="create-post" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="news" options={{ headerShown: false }} />
        <Stack.Screen name="stories" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
          <Stack.Screen name="setting" options={{ headerShown: false }} />
          <Stack.Screen name="settings" options={{ headerShown: false }} />
          <Stack.Screen name="account" options={{ headerShown: false }} />
          <Stack.Screen name="change-password" options={{ headerShown: false }} />
          <Stack.Screen name="download-data" options={{ headerShown: false }} />
          <Stack.Screen name="deactivate-account" options={{ headerShown: false }} />
          <Stack.Screen name="privacy" options={{ headerShown: false }} />
          <Stack.Screen name="help" options={{ headerShown: false }} />
          <Stack.Screen name="call-settings" options={{ headerShown: false }} />
        <Stack.Screen
          name="call"
          options={{ headerShown: false, animation: 'fade', presentation: 'fullScreenModal' }}
        />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        </Stack>
        <StatusBar style="auto" />
        <SiteHead />
        <VercelAnalytics />
        <GoogleAnalytics />
        </ThemeProvider>
        <InAppBannerHost />
        <CommentsSheet />
        <ShareSheet />
        <StatusLayer />
        </StatusProvider>
        </NotificationsProvider>
        </IncomingCallProvider>
        </RealtimeProvider>
        </AuthGate>
        </AuthProvider>
        </AppSettingsProvider>
        </ChatCountsProvider>
        </ContactEditProvider>
        </ChatModerationProvider>
        </FeedProvider>
        </EngagementProvider>
        </ProfileProvider>
        </CallLogProvider>
      </AppQueryProvider>
      </ObservabilityProvider>
      </AppErrorBoundary>
    </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
