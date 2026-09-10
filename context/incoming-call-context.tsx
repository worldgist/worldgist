import { useAuth } from '@/context/auth-context';
import { fetchLiveCall, mapLiveCall, peerForViewer, type LiveCall } from '@/lib/live-call';
import { onRealtimeStatus, openRealtimeChannel, realtimeChannels } from '@/lib/realtime';
import { openCallScreen } from '@/lib/start-call';
import { resetOpenedCallPush } from '@/lib/open-call-push';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import * as Haptics from 'expo-haptics';
import { usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { AppState } from 'react-native';

type IncomingCallsValue = {
  openIncomingCall: (call: LiveCall) => void;
};

const IncomingCallsContext = createContext<IncomingCallsValue | null>(null);

export function IncomingCallProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const activeCall = useRef<string | null>(null);

  const openIncomingCall = useCallback(
    (call: LiveCall) => {
      if (!user?.id) return;
      if (activeCall.current === call.id) return;
      if (pathRef.current?.includes('/call')) return;
      activeCall.current = call.id;
      const peer = peerForViewer(call, user.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      openCallScreen({
        callId: call.id,
        name: peer?.name || 'Worldgist user',
        initials: peer?.initials || 'WG',
        color: peer?.color || '#7B4DFF',
        video: call.kind === 'video',
        incoming: true,
        chatId: call.conversationId,
        avatar: peer?.avatar || '',
      });
    },
    [user?.id],
  );

  useEffect(() => {
    if (!pathname?.includes('/call')) {
      activeCall.current = null;
      resetOpenedCallPush();
    }
  }, [pathname]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) return;
    const userId = user.id;

    async function openRinging() {
      const since = new Date(Date.now() - 45_000).toISOString();
      const { data } = await supabase
        .from('calls')
        .select('id')
        .eq('callee_id', userId)
        .eq('status', 'ringing')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (typeof data?.id !== 'string') return;
      const row = await fetchLiveCall(data.id);
      if (row && row.status === 'ringing') openIncomingCall(row);
    }

    void openRinging();
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') void openRinging();
    });

    const channel = openRealtimeChannel(realtimeChannels.calls(userId))
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'calls',
          filter: `callee_id=eq.${userId}`,
        },
        (payload) => {
          const mapped = mapLiveCall(payload.new as Record<string, unknown>);
          if (!mapped || mapped.status !== 'ringing') return;
          void fetchLiveCall(mapped.id).then((row) => openIncomingCall(row ?? mapped));
        },
      )
      .subscribe(onRealtimeStatus('calls'));
    return () => {
      app.remove();
      void supabase.removeChannel(channel);
    };
  }, [openIncomingCall, user?.id]);

  const value = useMemo(() => ({ openIncomingCall }), [openIncomingCall]);
  return <IncomingCallsContext.Provider value={value}>{children}</IncomingCallsContext.Provider>;
}

export function useIncomingCalls() {
  const value = useContext(IncomingCallsContext);
  if (!value) throw new Error('useIncomingCalls must be used within IncomingCallProvider');
  return value;
}
