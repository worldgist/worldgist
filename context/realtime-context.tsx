import { useAuth } from '@/context/auth-context';
import { useChatCounts } from '@/context/chat-counts-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { fetchLastSeenAt, touchOwnLastSeen } from '@/lib/last-seen';
import { presentIncomingMessagePush } from '@/lib/message-push';
import { setMessagePushMuteChecker } from '@/lib/message-push-gate';
import { recordMetric } from '@/lib/metrics';
import { onRealtimeStatus, openRealtimeChannel, openSharedRealtimeChannel, realtimeChannels } from '@/lib/realtime';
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
    const channel = openRealtimeChannel(realtimeChannels.inbox(user.id))
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const row = payload.new as {
            id?: string;
            conversation_id?: string;
            sender_id?: string;
            body?: string | null;
            media_kind?: string | null;
            created_at?: string;
          };
          if (row.created_at) {
            recordMetric('realtime.latency', Date.now() - new Date(row.created_at).getTime());
          }
          // Filter client-side: `sender_id=neq.*` realtime filters are unreliable.
          if (!row.conversation_id || !row.sender_id || row.sender_id === user.id) return;
          if (activeRef.current === row.conversation_id) return;
          if (
            isUserBlockedRef.current(row.conversation_id, row.sender_id) ||
            isMessageBlockedRef.current(row.conversation_id, row.sender_id)
          ) {
            return;
          }
          addUnread(row.conversation_id, 1);
          setInboxTick((current) => current + 1);
          if (isUserMutedRef.current(row.conversation_id, row.sender_id)) return;
          void presentIncomingMessagePush({
            id: row.id,
            conversationId: row.conversation_id,
            senderId: row.sender_id,
            body: row.body,
            mediaKind: row.media_kind,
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
