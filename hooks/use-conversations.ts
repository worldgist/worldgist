import type { ChatItem } from '@/constants/chats';
import { useAuth } from '@/context/auth-context';
import { useRealtime } from '@/context/realtime-context';
import { CACHE_TTL_MS } from '@/lib/cache-keys';
import {
  findConversationInCache,
  getConversationCache,
  peekConversationCache,
  readConversationCache,
  setConversationCache,
} from '@/lib/conversation-cache';
import { subscribeInboxRefresh } from '@/lib/inbox-refresh';
import { fetchConversations } from '@/lib/live-chat';
import { queryKeys } from '@/lib/query-keys';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

export { findConversationInCache };

function isAuthError(error: unknown) {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : error && typeof error === 'object' && 'message' in error
          ? String((error as { message?: unknown }).message ?? '')
          : '';
  return message === 'Sign in to continue.';
}

const CONVERSATIONS_STALE_MS = Math.min(CACHE_TTL_MS.profile, 60_000);

export function useConversations(enabled = true) {
  const { user } = useAuth();
  const { inboxTick } = useRealtime();
  const queryClient = useQueryClient();
  const userId = user?.id;
  const key = queryKeys.conversations(userId ?? 'anon');
  const [diskReady, setDiskReady] = useState(() => {
    if (!userId) return true;
    return peekConversationCache(userId).length > 0;
  });

  useEffect(() => {
    if (!enabled || !userId || !isSupabaseConfigured) {
      setDiskReady(true);
      return;
    }
    let alive = true;
    const mem = peekConversationCache(userId);
    if (mem.length) {
      queryClient.setQueryData(key, mem);
      setDiskReady(true);
    }
    void readConversationCache(userId).then((items) => {
      if (!alive) return;
      if (items.length) {
        const existing = queryClient.getQueryData<ChatItem[]>(key);
        if (!existing?.length) queryClient.setQueryData(key, items);
      }
      setDiskReady(true);
    });
    return () => {
      alive = false;
    };
  }, [enabled, key, queryClient, userId]);

  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<ChatItem[]> => {
      if (!isSupabaseConfigured) return [];
      try {
        const next = await fetchConversations();
        setConversationCache(next, userId);
        return next;
      } catch (error) {
        if (isAuthError(error)) {
          setConversationCache([], userId);
          return [];
        }
        throw error;
      }
    },
    enabled: Boolean(enabled && isSupabaseConfigured && userId),
    staleTime: CONVERSATIONS_STALE_MS,
    gcTime: 30 * 60_000,
    placeholderData: () => {
      if (!userId) return undefined;
      const cached = peekConversationCache(userId);
      return cached.length ? cached : undefined;
    },
  });

  const tickSeen = useRef(inboxTick);
  useEffect(() => {
    if (!enabled || !userId) return;
    if (tickSeen.current === inboxTick) return;
    tickSeen.current = inboxTick;
    void queryClient.invalidateQueries({ queryKey: key });
  }, [enabled, inboxTick, key, queryClient, userId]);

  useEffect(() => {
    if (!enabled || !userId) return;
    return subscribeInboxRefresh(() => {
      void queryClient.invalidateQueries({ queryKey: key });
    });
  }, [enabled, key, queryClient, userId]);

  const reload = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: key });
    await queryClient.refetchQueries({ queryKey: key });
  }, [key, queryClient]);

  const items = query.data ?? getConversationCache();
  const loading = query.isPending && items.length === 0 && diskReady;

  return { items, loading, reload, isStale: query.isStale, refetch: query.refetch };
}
