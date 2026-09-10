import type { ChatItem } from '@/constants/chats';
import { useRealtime } from '@/context/realtime-context';
import {
  findConversationInCache,
  getConversationCache,
  setConversationCache,
} from '@/lib/conversation-cache';
import { subscribeInboxRefresh } from '@/lib/inbox-refresh';
import { fetchConversations } from '@/lib/live-chat';
import { logError } from '@/lib/log';
import { sessionUserId } from '@/lib/session';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useCallback, useEffect, useState } from 'react';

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

export function useConversations(enabled = true) {
  const { inboxTick } = useRealtime();
  const [items, setItems] = useState<ChatItem[]>(() => getConversationCache());
  const [loading, setLoading] = useState(
    Boolean(isSupabaseConfigured && enabled && getConversationCache().length === 0),
  );

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured || !enabled) {
      setItems([]);
      setConversationCache([]);
      setLoading(false);
      return;
    }
    const viewerId = await sessionUserId();
    if (!viewerId) {
      setItems([]);
      setConversationCache([]);
      setLoading(false);
      return;
    }
    try {
      const next = await fetchConversations();
      setConversationCache(next);
      setItems(next);
    } catch (error) {
      if (isAuthError(error)) {
        setItems([]);
        setConversationCache([]);
        return;
      }
      logError('api', error, { action: 'conversations' });
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void reload();
  }, [inboxTick, reload]);

  useEffect(() => subscribeInboxRefresh(() => {
    void reload();
  }), [reload]);

  return { items, loading, reload };
}
