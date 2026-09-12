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
import { CACHE_TTL_MS } from '@/lib/cache-keys';
import { toSafeUserMessage } from '@/lib/errors';
import { logError } from '@/lib/log';
import { setMessagePushEnabled } from '@/lib/message-push-gate';
import { isLivePostId } from '@/lib/post-id';
import { recordMetric } from '@/lib/metrics';
import { queryKeys } from '@/lib/query-keys';
import { attachNotificationActors, mergeNotificationActor } from '@/lib/notification-actors';
import {
  dbNotificationToApp,
  notificationRowUnread,
  subscribeNotificationBell,
} from '@/lib/realtime';
import { isSupabaseConfigured } from '@/lib/supabase';
import { usePushNotifications } from '@/hooks/use-push-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
import { Alert, AppState } from 'react-native';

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

type NotificationsCache = {
  items: AppNotification[];
  unreadTotal: number;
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
  isStale: boolean;
};

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

function seedCache(): NotificationsCache {
  const items = SEED_NOTIFICATIONS.filter((item) => isBellNotificationKind(item.kind));
  return {
    items,
    unreadTotal: items.filter((item) => item.unread).length,
  };
}

function emptyCache(): NotificationsCache {
  return { items: [], unreadTotal: 0 };
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  usePushNotifications();
  const userId = user?.id;
  const key = queryKeys.notifications(userId ?? 'anon');

  const [prefs, setPrefs] = useState(ALL_PREFS);
  /** Skip optimistic unread double-count when we already applied a local mark-read. */
  const localReadRef = useRef<Set<string>>(new Set());
  const unreadRefreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unreadRefreshInflight = useRef<Promise<void> | null>(null);

  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<NotificationsCache> => {
      if (!isSupabaseConfigured || !userId) {
        return isSupabaseConfigured ? emptyCache() : seedCache();
      }
      const [list, count] = await Promise.all([
        getNotifications(40),
        // Prefer Upstash when fresh — bypass was rewriting the cache on every refetch.
        getUnreadNotificationCount(),
      ]);
      const items =
        list.status === 'success'
          ? list.data.items.filter((item) => isBellNotificationKind(item.kind))
          : [];
      localReadRef.current.clear();
      return { items, unreadTotal: count };
    },
    enabled: Boolean(userId) || !isSupabaseConfigured,
    staleTime: CACHE_TTL_MS.notifications,
    gcTime: 15 * 60_000,
    initialData: !isSupabaseConfigured ? seedCache() : undefined,
  });

  const cache = query.data ?? emptyCache();
  const items = cache.items;
  const unreadTotal = cache.unreadTotal;
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const patchCache = useCallback(
    (updater: (current: NotificationsCache) => NotificationsCache) => {
      queryClient.setQueryData<NotificationsCache>(key, (current) => updater(current ?? emptyCache()));
    },
    [key, queryClient],
  );

  const refreshUnreadTotal = useCallback(
    (mode: 'exact' | 'floor' = 'exact') => {
      if (!userId) return;
      if (unreadRefreshTimer.current) clearTimeout(unreadRefreshTimer.current);
      unreadRefreshTimer.current = setTimeout(() => {
        unreadRefreshTimer.current = null;
        if (unreadRefreshInflight.current) return;
        unreadRefreshInflight.current = (async () => {
          try {
            // Single bypass write — no prior invalidate (that caused DEL+SET storms).
            const count = await getUnreadNotificationCount({ bypass: true });
            patchCache((current) => ({
              ...current,
              unreadTotal: mode === 'floor' ? Math.max(current.unreadTotal, count) : count,
            }));
          } finally {
            unreadRefreshInflight.current = null;
          }
        })();
      }, 1200);
    },
    [patchCache, userId],
  );

  useEffect(() => {
    return () => {
      if (unreadRefreshTimer.current) clearTimeout(unreadRefreshTimer.current);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(PREFS_KEY).then((raw) => {
      if (!alive || !raw) return;
      try {
        const parsed = JSON.parse(raw) as Partial<Record<NotificationPrefKey, boolean>>;
        setPrefs((current) => {
          const next = { ...current };
          (Object.keys(ALL_PREFS) as NotificationPrefKey[]).forEach((prefKey) => {
            if (typeof parsed[prefKey] === 'boolean') next[prefKey] = parsed[prefKey]!;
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
    await queryClient.invalidateQueries({ queryKey: key });
    await query.refetch();
  }, [key, query, queryClient]);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return;

    return subscribeNotificationBell(userId, {
      onInsert: (row) => {
        if (row.kind === 'message' || !isBellNotificationKind(String(row.kind ?? ''))) return;
        const mapped = dbNotificationToApp(row);
        if (mapped) {
          patchCache((current) => ({
            ...current,
            items: current.items.some((item) => item.id === mapped.id)
              ? current.items
              : [mapped, ...current.items],
          }));
          void attachNotificationActors([mapped]).then(([enriched]) => {
            if (!enriched?.actorName && !enriched?.actorHandle) return;
            patchCache((current) => ({
              ...current,
              items: current.items.map((item) =>
                item.id === enriched.id ? mergeNotificationActor(item, enriched) : item,
              ),
            }));
          });
        }
        if (notificationRowUnread(row)) {
          patchCache((current) => ({ ...current, unreadTotal: current.unreadTotal + 1 }));
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        // Optimistic badge already updated — skip immediate remote recount.
        const createdAt = typeof row.created_at === 'string' ? row.created_at : undefined;
        if (createdAt) {
          recordMetric('realtime.latency', Date.now() - new Date(createdAt).getTime());
        }
      },
      onUpdate: (next, prev) => {
        const mapped = dbNotificationToApp(next);
        const id = typeof next.id === 'string' ? next.id : mapped?.id;
        if (mapped && isBellNotificationKind(mapped.kind)) {
          patchCache((current) => {
            const index = current.items.findIndex((item) => item.id === mapped.id);
            if (index < 0) return { ...current, items: [mapped, ...current.items] };
            const copy = current.items.slice();
            copy[index] = mergeNotificationActor(current.items[index], mapped);
            return { ...current, items: copy };
          });
        } else if (id) {
          patchCache((current) => ({
            ...current,
            items: current.items.filter((item) => item.id !== id),
          }));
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
          patchCache((current) => ({
            ...current,
            unreadTotal: Math.max(0, current.unreadTotal - 1),
          }));
        } else if (wasUnread === false && isUnread) {
          patchCache((current) => ({ ...current, unreadTotal: current.unreadTotal + 1 }));
        } else if (!knewOld) {
          // Replica identity DEFAULT often omits old row — debounce instead of hammering cache.
          refreshUnreadTotal('floor');
        }
      },
      onDelete: (row) => {
        const id = typeof row.id === 'string' ? row.id : '';
        if (!id) return;
        patchCache((current) => ({
          items: current.items.filter((item) => item.id !== id),
          unreadTotal: notificationRowUnread(row)
            ? Math.max(0, current.unreadTotal - 1)
            : current.unreadTotal,
        }));
      },
      onStatus: (status) => {
        // Avoid invalidate-on-every-SUBSCRIBE (reconnect loops rewrite Upstash every few hundred ms).
        if (status === 'SUBSCRIBED') {
          refreshUnreadTotal('floor');
        }
      },
    });
  }, [patchCache, refreshUnreadTotal, userId]);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return;
    const app = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      // Soft refresh — unread uses cache; list only if stale.
      void queryClient.invalidateQueries({ queryKey: key, refetchType: 'active' });
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations(userId) });
    });
    return () => app.remove();
  }, [key, queryClient, userId]);

  const visible = useMemo(
    () =>
      items.filter((item) => {
        if (!isBellNotificationKind(item.kind)) return false;
        const meta = KIND_META[item.kind];
        return meta ? prefs[meta.pref] : true;
      }),
    [items, prefs],
  );

  // Prefer server total so unread past the cached page still badges; respect prefs when they hide kinds.
  const unreadCount = useMemo(() => {
    const fromList = visible.filter((item) => item.unread).length;
    const hidingKinds = (Object.keys(ALL_PREFS) as NotificationPrefKey[]).some((prefKey) => {
      if (prefKey === 'messages') return false;
      return !prefs[prefKey];
    });
    if (hidingKinds) return fromList;
    return Math.max(fromList, unreadTotal);
  }, [prefs, unreadTotal, visible]);

  const markRead = useCallback(
    (id: string) => {
      const hit = itemsRef.current.find((item) => item.id === id);
      if (!hit?.unread) return;
      localReadRef.current.add(id);
      patchCache((current) => ({
        unreadTotal: Math.max(0, current.unreadTotal - 1),
        items: current.items.map((item) =>
          item.id === id && item.unread ? { ...item, unread: false } : item,
        ),
      }));
      if (isLivePostId(id) && isSupabaseConfigured) {
        void markNotificationRead(id, true).catch((error) => {
          localReadRef.current.delete(id);
          logError('api', error, { action: 'mark_notification_read' });
          patchCache((current) => ({
            unreadTotal: current.unreadTotal + 1,
            items: current.items.map((item) => (item.id === id ? { ...item, unread: true } : item)),
          }));
        });
      }
    },
    [patchCache],
  );

  const markUnread = useCallback(
    (id: string) => {
      const hit = itemsRef.current.find((item) => item.id === id);
      if (!hit || hit.unread) return;
      localReadRef.current.add(id);
      patchCache((current) => ({
        unreadTotal: current.unreadTotal + 1,
        items: current.items.map((item) =>
          item.id === id && !item.unread ? { ...item, unread: true } : item,
        ),
      }));
      if (isLivePostId(id) && isSupabaseConfigured) {
        void markNotificationRead(id, false).catch((error) => {
          localReadRef.current.delete(id);
          logError('api', error, { action: 'mark_notification_unread' });
          patchCache((current) => ({
            unreadTotal: Math.max(0, current.unreadTotal - 1),
            items: current.items.map((item) =>
              item.id === id ? { ...item, unread: false } : item,
            ),
          }));
        });
      }
    },
    [patchCache],
  );

  const markAllRead = useCallback(() => {
    const previous = itemsRef.current;
    const hadUnread = previous.some((item) => item.unread);
    if (!hadUnread && unreadTotal <= 0) return;

    patchCache((current) => ({
      unreadTotal: 0,
      items: current.items.map((item) => (item.unread ? { ...item, unread: false } : item)),
    }));
    for (const item of previous) {
      if (item.unread) localReadRef.current.add(item.id);
    }

    if (!isSupabaseConfigured || !userId) return;

    void markAllNotificationsRead()
      .then(() => getUnreadNotificationCount())
      .then((count) => {
        patchCache((current) => ({ ...current, unreadTotal: count }));
      })
      .catch((error) => {
        logError('api', error, { action: 'mark_all_notifications_read' });
        patchCache(() => ({
          items: previous,
          unreadTotal: previous.filter((item) => item.unread).length,
        }));
        localReadRef.current.clear();
        Alert.alert('Notifications', toSafeUserMessage(error, 'Could not mark notifications as read.'));
      });
  }, [patchCache, unreadTotal, userId]);

  const removeItem = useCallback(
    (id: string) => {
      const hit = itemsRef.current.find((item) => item.id === id);
      patchCache((current) => ({
        items: current.items.filter((item) => item.id !== id),
        unreadTotal: hit?.unread ? Math.max(0, current.unreadTotal - 1) : current.unreadTotal,
      }));
    },
    [patchCache],
  );

  const togglePref = useCallback((prefKey: NotificationPrefKey) => {
    setPrefs((current) => {
      const next = { ...current, [prefKey]: !current[prefKey] };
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
      isStale: query.isStale,
    }),
    [
      visible,
      prefs,
      unreadCount,
      markRead,
      markUnread,
      markAllRead,
      removeItem,
      togglePref,
      reload,
      query.isStale,
    ],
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
