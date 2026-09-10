import {
  KIND_META,
  SEED_NOTIFICATIONS,
  isBellNotificationKind,
  type AppNotification,
  type NotificationPrefKey,
} from '@/constants/notifications';
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/api';
import { useAuth } from '@/context/auth-context';
import { toSafeUserMessage } from '@/lib/errors';
import { logError } from '@/lib/log';
import { setMessagePushEnabled } from '@/lib/message-push-gate';
import { isLivePostId } from '@/lib/post-id';
import { recordMetric } from '@/lib/metrics';
import {
  dbNotificationToApp,
  notificationRowUnread,
  subscribeNotificationBell,
} from '@/lib/realtime';
import { isSupabaseConfigured } from '@/lib/supabase';
import { usePushNotifications } from '@/hooks/use-push-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Alert } from 'react-native';

const PREFS_KEY = 'wg:notification-prefs';

const ALL_PREFS: Record<NotificationPrefKey, boolean> = {
  likes: true,
  comments: true,
  mentions: true,
  posts: true,
  stories: true,
  messages: true,
  friends: true,
  trending: true,
};

type NotificationsContextValue = {
  items: AppNotification[];
  prefs: Record<NotificationPrefKey, boolean>;
  unreadCount: number;
  markRead: (id: string) => void;
  markUnread: (id: string) => void;
  markAllRead: () => void;
  removeItem: (id: string) => void;
  togglePref: (key: NotificationPrefKey) => void;
  reload: () => Promise<void>;
};

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

function seedUnread() {
  return SEED_NOTIFICATIONS.filter(
    (item) => item.unread && isBellNotificationKind(item.kind),
  ).length;
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  usePushNotifications();
  const [items, setItems] = useState<AppNotification[]>(
    isSupabaseConfigured
      ? []
      : SEED_NOTIFICATIONS.filter((item) => isBellNotificationKind(item.kind)),
  );
  const [unreadTotal, setUnreadTotal] = useState(isSupabaseConfigured ? 0 : seedUnread());
  const [prefs, setPrefs] = useState(ALL_PREFS);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const hydrateRef = useRef<() => Promise<void>>(async () => undefined);
  /** Skip optimistic unread double-count when we already applied a local mark-read. */
  const localReadRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(PREFS_KEY).then((raw) => {
      if (!alive || !raw) return;
      try {
        const parsed = JSON.parse(raw) as Partial<Record<NotificationPrefKey, boolean>>;
        setPrefs((current) => {
          const next = { ...current };
          (Object.keys(ALL_PREFS) as NotificationPrefKey[]).forEach((key) => {
            if (typeof parsed[key] === 'boolean') next[key] = parsed[key]!;
          });
          return next;
        });
      } catch {
        // keep defaults
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    setMessagePushEnabled(prefs.messages);
  }, [prefs.messages]);

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured || !user?.id) {
      if (!isSupabaseConfigured) {
        setItems(SEED_NOTIFICATIONS.filter((item) => isBellNotificationKind(item.kind)));
        setUnreadTotal(seedUnread());
      }
      return;
    }
    const [list, count] = await Promise.all([getNotifications(40), getUnreadNotificationCount()]);
    if (list.status === 'success') {
      setItems(list.data.items.filter((item) => isBellNotificationKind(item.kind)));
    }
    setUnreadTotal(count);
    localReadRef.current.clear();
  }, [user?.id]);
  hydrateRef.current = reload;

  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) {
      setItems(
        isSupabaseConfigured
          ? []
          : SEED_NOTIFICATIONS.filter((item) => isBellNotificationKind(item.kind)),
      );
      setUnreadTotal(isSupabaseConfigured ? 0 : seedUnread());
      return;
    }
    const myId = user.id;
    void hydrateRef.current();
    return subscribeNotificationBell(myId, {
      onInsert: (row) => {
        if (row.kind === 'message' || !isBellNotificationKind(String(row.kind ?? ''))) return;
        const mapped = dbNotificationToApp(row);
        if (mapped) {
          setItems((current) => (current.some((item) => item.id === mapped.id) ? current : [mapped, ...current]));
        }
        if (notificationRowUnread(row)) {
          setUnreadTotal((current) => current + 1);
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        void getUnreadNotificationCount().then(setUnreadTotal);
        const createdAt = typeof row.created_at === 'string' ? row.created_at : undefined;
        if (createdAt) {
          recordMetric('realtime.latency', Date.now() - new Date(createdAt).getTime());
        }
      },
      onUpdate: (next, prev) => {
        const mapped = dbNotificationToApp(next);
        const id = typeof next.id === 'string' ? next.id : mapped?.id;
        if (mapped && isBellNotificationKind(mapped.kind)) {
          setItems((current) => {
            const index = current.findIndex((item) => item.id === mapped.id);
            if (index < 0) return [mapped, ...current];
            const copy = current.slice();
            copy[index] = mapped;
            return copy;
          });
        } else if (id) {
          setItems((current) => current.filter((item) => item.id !== id));
        }
        if (mapped && !isBellNotificationKind(mapped.kind)) {
          return;
        }
        const knewOld = Object.keys(prev).length > 0;
        const wasUnread = knewOld ? notificationRowUnread(prev) : undefined;
        const isUnread = notificationRowUnread(next);
        const locallyMarked = id ? localReadRef.current.has(id) : false;
        if (locallyMarked && id) {
          localReadRef.current.delete(id);
          return;
        }
        if (wasUnread === true && !isUnread) {
          setUnreadTotal((current) => Math.max(0, current - 1));
        } else if (wasUnread === false && isUnread) {
          setUnreadTotal((current) => current + 1);
        } else if (!knewOld) {
          void getUnreadNotificationCount().then(setUnreadTotal);
        }
      },
      onDelete: (row) => {
        const id = typeof row.id === 'string' ? row.id : '';
        if (!id) return;
        setItems((current) => current.filter((item) => item.id !== id));
        if (notificationRowUnread(row)) {
          setUnreadTotal((current) => Math.max(0, current - 1));
        }
      },
      onStatus: (status) => {
        if (status === 'SUBSCRIBED') void hydrateRef.current();
      },
    });
  }, [user?.id]);

  const visible = useMemo(
    () =>
      items.filter((item) => {
        if (!isBellNotificationKind(item.kind)) return false;
        const meta = KIND_META[item.kind];
        return meta ? prefs[meta.pref] : true;
      }),
    [items, prefs],
  );

  // Badge matches what the Notifications list can show (not hidden likes/comments/etc.).
  const unreadCount = visible.filter((item) => item.unread).length;

  const markRead = useCallback((id: string) => {
    const hit = itemsRef.current.find((item) => item.id === id);
    if (!hit?.unread) return;
    localReadRef.current.add(id);
    setUnreadTotal((count) => Math.max(0, count - 1));
    setItems((current) =>
      current.map((item) => (item.id === id && item.unread ? { ...item, unread: false } : item)),
    );
    if (isLivePostId(id) && isSupabaseConfigured) {
      void markNotificationRead(id, true).catch((error) => {
        localReadRef.current.delete(id);
        logError('api', error, { action: 'mark_notification_read' });
        setItems((current) =>
          current.map((item) => (item.id === id ? { ...item, unread: true } : item)),
        );
        setUnreadTotal((count) => count + 1);
      });
    }
  }, []);

  const markUnread = useCallback((id: string) => {
    const hit = itemsRef.current.find((item) => item.id === id);
    if (!hit || hit.unread) return;
    localReadRef.current.add(id);
    setUnreadTotal((count) => count + 1);
    setItems((current) =>
      current.map((item) => (item.id === id && !item.unread ? { ...item, unread: true } : item)),
    );
    if (isLivePostId(id) && isSupabaseConfigured) {
      void markNotificationRead(id, false).catch((error) => {
        localReadRef.current.delete(id);
        logError('api', error, { action: 'mark_notification_unread' });
        setItems((current) =>
          current.map((item) => (item.id === id ? { ...item, unread: false } : item)),
        );
        setUnreadTotal((count) => Math.max(0, count - 1));
      });
    }
  }, []);

  const markAllRead = useCallback(() => {
    const hadUnread = itemsRef.current.some((item) => item.unread);
    if (!hadUnread && unreadTotal <= 0) return;

    const previous = itemsRef.current;
    setItems((current) => current.map((item) => (item.unread ? { ...item, unread: false } : item)));
    setUnreadTotal(0);
    for (const item of previous) {
      if (item.unread) localReadRef.current.add(item.id);
    }

    if (!isSupabaseConfigured || !user?.id) return;

    void markAllNotificationsRead()
      .then(() => getUnreadNotificationCount().then(setUnreadTotal))
      .catch((error) => {
        logError('api', error, { action: 'mark_all_notifications_read' });
        setItems(previous);
        setUnreadTotal(previous.filter((item) => item.unread).length);
        localReadRef.current.clear();
        Alert.alert('Notifications', toSafeUserMessage(error, 'Could not mark notifications as read.'));
      });
  }, [user?.id, unreadTotal]);

  const removeItem = useCallback((id: string) => {
    const hit = itemsRef.current.find((item) => item.id === id);
    if (hit?.unread) setUnreadTotal((count) => Math.max(0, count - 1));
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const togglePref = useCallback((key: NotificationPrefKey) => {
    setPrefs((current) => {
      const next = { ...current, [key]: !current[key] };
      void AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      items: visible,
      prefs,
      unreadCount,
      markRead,
      markUnread,
      markAllRead,
      removeItem,
      togglePref,
      reload,
    }),
    [visible, prefs, unreadCount, markRead, markUnread, markAllRead, removeItem, togglePref, reload],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const value = useContext(NotificationsContext);
  if (!value) {
    throw new Error('useNotifications must be used within NotificationsProvider');
  }
  return value;
}
