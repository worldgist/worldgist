import { useAuth } from '@/context/auth-context';
import { useChatCounts } from '@/context/chat-counts-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { fetchLastSeenAt, touchOwnLastSeen } from '@/lib/last-seen';
import { presentIncomingMessagePush } from '@/lib/message-push';
import { setMessagePushMuteChecker } from '@/lib/message-push-gate';
import { recordMetric } from '@/lib/metrics';
import { onRealtimeStatus, openSharedRealtimeChannel, realtimeChannels } from '@/lib/realtime';
import { isLivePostId } from '@/lib/post-id';
import { setOpenChatForPush } from '@/lib/push';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';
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
import { AppState } from 'react-native';

type RealtimeValue = {
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  isOnline: (userId: string) => boolean;
  lastSeenAt: (userId: string) => string | null;
  watchUser: (userId: string) => () => void;
  inboxTick: number;
};

const RealtimeContext = createContext<RealtimeValue | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { addUnread } = useChatCounts();
  const { isUserBlocked, isMessageBlocked, isUserMuted } = useChatModeration();
  const isUserBlockedRef = useRef(isUserBlocked);
  const isMessageBlockedRef = useRef(isMessageBlocked);
  const isUserMutedRef = useRef(isUserMuted);
  isUserBlockedRef.current = isUserBlocked;
  isMessageBlockedRef.current = isMessageBlocked;
  isUserMutedRef.current = isUserMuted;
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [online, setOnline] = useState<Record<string, boolean>>({});
  const [seen, setSeen] = useState<Record<string, string>>({});
  const [inboxTick, setInboxTick] = useState(0);
  const activeRef = useRef(activeConversationId);
  activeRef.current = activeConversationId;

  useEffect(() => {
    setOpenChatForPush(activeConversationId);
    return () => setOpenChatForPush(null);
  }, [activeConversationId]);

  useEffect(() => {
    setMessagePushMuteChecker((conversationId, peerUserId) =>
      isUserMutedRef.current(conversationId, peerUserId),
    );
  }, []);

  const peers = useRef(new Map<string, { count: number; channel: RealtimeChannel }>());

  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) return;
    const userId = user.id;
    const mine = openSharedRealtimeChannel(realtimeChannels.presence(userId), {
      config: { presence: { key: userId } },
    });
    const publish = () => {
      void mine.track({ online: true, at: new Date().toISOString() });
      void touchOwnLastSeen(userId);
    };
    mine.subscribe((status, err) => {
      if (status === 'SUBSCRIBED' && AppState.currentState === 'active') publish();
      onRealtimeStatus('presence')(status, err);
    });
    const pulse = setInterval(() => {
      if (AppState.currentState === 'active') publish();
    }, 25_000);
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        publish();
        return;
      }
      void touchOwnLastSeen(userId);
      void mine.untrack();
    });
    return () => {
      clearInterval(pulse);
      app.remove();
      void mine.untrack();
      void supabase.removeChannel(mine);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) return;
    const recent = new Set<string>();
    const remember = (key: string) => {
      recent.add(key);
      setTimeout(() => recent.delete(key), 8_000);
    };

    const applyInbox = (row: {
      conversationId?: string;
      senderId?: string;
      id?: string;
      body?: string | null;
      mediaKind?: string | null;
      createdAt?: string;
    }) => {
      const conversationId = row.conversationId;
      if (!conversationId || !isLivePostId(conversationId)) return;
      if (activeRef.current === conversationId) return;
      const stamp = row.createdAt || row.id || String(Date.now());
      const key = `${conversationId}:${stamp}`;
      if (recent.has(key)) return;
      remember(key);
      if (row.createdAt) {
        recordMetric('realtime.latency', Date.now() - new Date(row.createdAt).getTime());
      }
      const senderId = row.senderId;
      if (
        senderId &&
        (isUserBlockedRef.current(conversationId, senderId) ||
          isMessageBlockedRef.current(conversationId, senderId))
      ) {
        return;
      }
      addUnread(conversationId, 1);
      setInboxTick((current) => current + 1);
      if (senderId && isUserMutedRef.current(conversationId, senderId)) return;
      void presentIncomingMessagePush({
        id: row.id,
        conversationId,
        senderId,
        body: row.body,
        mediaKind: row.mediaKind,
      });
    };

    const channel = openSharedRealtimeChannel(realtimeChannels.inbox(user.id), {
      config: { broadcast: { self: false } },
    })
      .on('broadcast', { event: 'inbox' }, (payload) => {
        const data = (payload.payload ?? {}) as Record<string, unknown>;
        applyInbox({
          conversationId: typeof data.conversationId === 'string' ? data.conversationId : undefined,
          senderId: typeof data.senderId === 'string' ? data.senderId : undefined,
          id: typeof data.id === 'string' ? data.id : undefined,
          body: typeof data.body === 'string' ? data.body : null,
          mediaKind: typeof data.mediaKind === 'string' ? data.mediaKind : null,
          createdAt: typeof data.createdAt === 'string' ? data.createdAt : undefined,
        });
      })
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversation_members',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const next = payload.new as {
            conversation_id?: string;
            last_message_at?: string | null;
          };
          const prev = payload.old as { last_message_at?: string | null };
          if (!next.conversation_id || !next.last_message_at) return;
          if (prev.last_message_at === next.last_message_at) return;
          applyInbox({
            conversationId: next.conversation_id,
            createdAt: next.last_message_at,
          });
        },
      )
      .subscribe(onRealtimeStatus('inbox'));
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [addUnread, user?.id]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) return;
    // Tear down any peer presence channels left after logout / account switch.
    return () => {
      for (const [, entry] of peers.current) {
        void supabase.removeChannel(entry.channel);
      }
      peers.current.clear();
      setOnline({});
      setSeen({});
      setActiveConversationId(null);
    };
  }, [user?.id]);

  const watchUser = useCallback((userId: string) => {
    if (!isSupabaseConfigured || !userId) return () => undefined;
    // Own presence is already tracked on this topic by RealtimeProvider.
    if (userId === user?.id) return () => undefined;
    const existing = peers.current.get(userId);
    if (existing) {
      existing.count += 1;
    } else {
      const channel = openSharedRealtimeChannel(realtimeChannels.presence(userId), {
        config: { presence: { key: userId } },
      });
      const remember = (iso?: string) => {
        if (!iso) return;
        setSeen((current) => {
          const prev = current[userId];
          if (prev && Date.parse(prev) >= Date.parse(iso)) return current;
          return { ...current, [userId]: iso };
        });
      };
      void fetchLastSeenAt(userId).then((at) => {
        if (at) remember(at);
      });
      const sync = () => {
        const state = channel.presenceState() as Record<string, { at?: string }[]>;
        const metas = Object.values(state).flat();
        const latest = metas
          .map((item) => item?.at)
          .filter((item): item is string => Boolean(item))
          .sort()
          .at(-1);
        if (latest) remember(latest);
        setOnline((current) => ({ ...current, [userId]: metas.length > 0 }));
      };
      channel
        .on('presence', { event: 'sync' }, sync)
        .on('presence', { event: 'join' }, sync)
        .on('presence', { event: 'leave' }, sync)
        .subscribe();
      peers.current.set(userId, { count: 1, channel });
    }
    return () => {
      const entry = peers.current.get(userId);
      if (!entry) return;
      entry.count -= 1;
      if (entry.count > 0) return;
      peers.current.delete(userId);
      void supabase.removeChannel(entry.channel);
      setOnline((current) => {
        if (!current[userId]) return current;
        const next = { ...current };
        delete next[userId];
        return next;
      });
    };
  }, [user?.id]);

  const isOnline = useCallback((userId: string) => Boolean(online[userId]), [online]);
  const lastSeenAt = useCallback((userId: string) => seen[userId] ?? null, [seen]);

  const value = useMemo(
    () => ({
      activeConversationId,
      setActiveConversationId,
      isOnline,
      lastSeenAt,
      watchUser,
      inboxTick,
    }),
    [activeConversationId, inboxTick, isOnline, lastSeenAt, watchUser],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const value = useContext(RealtimeContext);
  if (!value) throw new Error('useRealtime must be used within RealtimeProvider');
  return value;
}

export function usePeerPresence(userId?: string | null, enabled = true) {
  const { isOnline, lastSeenAt, watchUser } = useRealtime();
  useEffect(() => {
    if (!enabled || !userId || !isLivePostId(userId)) return;
    return watchUser(userId);
  }, [enabled, userId, watchUser]);
  return {
    online: Boolean(enabled && userId && isOnline(userId)),
    lastSeenAt: enabled && userId ? lastSeenAt(userId) : null,
  };
}
