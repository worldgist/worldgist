import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';
import { logError } from '@/lib/log';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';

export type PushPayload = {
  kind?: string;
  actorId?: string;
  actorName?: string;
  actorInitials?: string;
  actorColor?: string;
  actorAvatar?: string;
  postId?: string;
  conversationId?: string;
  callId?: string;
  video?: string;
};

/** Chat currently open — hide a duplicate banner for that thread. */
let openChatConversationId: string | null = null;

export function setOpenChatForPush(conversationId: string | null) {
  openChatConversationId = conversationId;
}

export function getOpenChatForPush() {
  return openChatConversationId;
}

type NotificationsModule = typeof import('expo-notifications');
type DeviceModule = typeof import('expo-device');

let notifications: NotificationsModule | null | undefined;
let device: DeviceModule | null | undefined;

const EAS_PROJECT_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message?: unknown }).message ?? '');
  }
  return '';
}

function isExpectedPushSetupError(error: unknown) {
  const message = errorMessage(error);
  return /projectId/i.test(message) || /Expo Go/i.test(message) || /not available/i.test(message);
}

function pushSupportedHere() {
  // Remote push was removed from Expo Go in SDK 53+.
  return Platform.OS !== 'web' && !isRunningInExpoGo();
}

function loadNotifications() {
  if (notifications !== undefined) return notifications;
  if (!pushSupportedHere()) {
    notifications = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    notifications = require('expo-notifications') as NotificationsModule;
  } catch {
    notifications = null;
  }
  return notifications;
}

function loadDevice() {
  if (device !== undefined) return device;
  if (Platform.OS === 'web') {
    device = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    device = require('expo-device') as DeviceModule;
  } catch {
    device = null;
  }
  return device;
}

export function isPushAvailable() {
  return Boolean(loadNotifications() && loadDevice()?.isDevice && projectId());
}

function projectId() {
  const candidates = [
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID,
    Constants.easConfig?.projectId,
    (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId,
  ];
  for (const value of candidates) {
    const id = typeof value === 'string' ? value.trim() : '';
    if (EAS_PROJECT_ID_RE.test(id)) return id;
  }
  return '';
}

export function parsePushData(value: unknown): PushPayload | null {
  if (!value || typeof value !== 'object') return null;
  const rec = value as Record<string, unknown>;
  return {
    kind: typeof rec.kind === 'string' ? rec.kind : undefined,
    actorId: typeof rec.actorId === 'string' ? rec.actorId : undefined,
    actorName: typeof rec.actorName === 'string' ? rec.actorName : undefined,
    actorInitials: typeof rec.actorInitials === 'string' ? rec.actorInitials : undefined,
    actorColor: typeof rec.actorColor === 'string' ? rec.actorColor : undefined,
    actorAvatar: typeof rec.actorAvatar === 'string' ? rec.actorAvatar : undefined,
    postId: typeof rec.postId === 'string' ? rec.postId : undefined,
    conversationId: typeof rec.conversationId === 'string' ? rec.conversationId : undefined,
    callId: typeof rec.callId === 'string' ? rec.callId : undefined,
    video: typeof rec.video === 'string' ? rec.video : undefined,
  };
}

export async function configurePush() {
  const Notifications = loadNotifications();
  if (!Notifications) return;
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const data = parsePushData(notification.request.content.data);
      if (data?.kind === 'call') {
        return {
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
          shouldShowBanner: true,
          shouldShowList: true,
        };
      }
      if (data?.kind === 'message' && AppState.currentState === 'active') {
        return {
          shouldShowAlert: false,
          shouldPlaySound: false,
          shouldSetBadge: true,
          shouldShowBanner: false,
          shouldShowList: false,
        };
      }
      const sameChat =
        data?.kind === 'message' &&
        Boolean(data.conversationId) &&
        data.conversationId === getOpenChatForPush();
      const show = !sameChat;
      return {
        shouldShowAlert: show,
        shouldPlaySound: show,
        shouldSetBadge: true,
        shouldShowBanner: show,
        shouldShowList: show,
      };
    },
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Worldgist',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
    await Notifications.setNotificationChannelAsync('messages', {
      name: 'Messages',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
      vibrationPattern: [0, 250, 250, 250],
    });
    await Notifications.setNotificationChannelAsync('calls', {
      name: 'Calls',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
      vibrationPattern: [0, 250, 250, 250],
    });
  }
}

export async function presentLocalNotification(input: {
  title: string;
  body: string;
  channelId?: 'messages' | 'calls' | 'default';
  data?: PushPayload;
}) {
  const Notifications = loadNotifications();
  if (!Notifications) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: input.title,
      body: input.body,
      sound: 'default',
      data: input.data ?? {},
      ...(Platform.OS === 'android'
        ? { android: { channelId: input.channelId ?? 'default' } }
        : {}),
    },
    trigger: null,
  });
}

export async function registerPushToken() {
  try {
    if (!pushSupportedHere() || !isSupabaseConfigured) return null;
    const id = projectId();
    // Empty app.json placeholder must never reach Expo push APIs.
    if (!id) {
      logError('api', new Error('Missing EAS projectId for push tokens'), {
        action: 'register_push_token',
      });
      return null;
    }
    const Notifications = loadNotifications();
    const Device = loadDevice();
    if (!Notifications || !Device?.isDevice) return null;
    await configurePush();
    const existing = await Notifications.getPermissionsAsync();
    let granted =
      existing.granted || existing.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
    if (!granted) {
      const asked = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      });
      granted = asked.granted || asked.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
    }
    if (!granted) return null;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
    if (!token) return null;
    const platform = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'unknown';
    const { error } = await supabase.rpc('register_own_push_token', {
      p_token: token,
      p_platform: platform,
    });
    if (error && !isMissingRpc(error) && !isExpectedPushSetupError(error)) {
      logError('api', error, { action: 'register_push_token' });
    }
    return token;
  } catch (caught) {
    if (isExpectedPushSetupError(caught)) return null;
    logError('api', caught, { action: 'register_push_token' });
    return null;
  }
}

export async function unregisterPushToken(token?: string | null) {
  if (!token || !isSupabaseConfigured) return;
  const { error } = await supabase.rpc('unregister_own_push_token', { p_token: token });
  if (error && !isMissingRpc(error)) {
    logError('api', error, { action: 'unregister_push_token' });
  }
}

let handledLaunchResponse = false;

export function subscribePushResponse(onOpen: (payload: PushPayload) => void) {
  if (!pushSupportedHere() || !projectId()) return () => undefined;
  const Notifications = loadNotifications();
  if (!Notifications) return () => undefined;
  const response = Notifications.addNotificationResponseReceivedListener((event) => {
    const payload = parsePushData(event.notification.request.content.data);
    if (payload) onOpen(payload);
  });
  if (!handledLaunchResponse) {
    handledLaunchResponse = true;
    void Notifications.getLastNotificationResponseAsync().then((last) => {
      const payload = parsePushData(last?.notification.request.content.data);
      if (payload) onOpen(payload);
    });
  }
  return () => {
    response.remove();
  };
}

/** Fires when a push arrives while the app is open (foreground). */
export function subscribePushReceived(onReceive: (payload: PushPayload) => void) {
  if (!pushSupportedHere() || !projectId()) return () => undefined;
  const Notifications = loadNotifications();
  if (!Notifications) return () => undefined;
  const received = Notifications.addNotificationReceivedListener((event) => {
    const payload = parsePushData(event.notification.request.content.data);
    if (payload) onReceive(payload);
  });
  return () => {
    received.remove();
  };
}
