import { CHATS } from '@/constants/chats';
import { isSupabaseConfigured } from '@/lib/supabase';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

const SEED: Record<string, number> = isSupabaseConfigured
  ? {}
  : Object.fromEntries(
      CHATS.filter((chat) => (chat.unread ?? 0) > 0).map((chat) => [chat.id, chat.unread ?? 0]),
    );

type ChatCountsValue = {
  unreadFor: (chatId: string) => number;
  totalUnread: number;
  unreadChatCount: number;
  markRead: (chatId: string) => void;
  markUnread: (chatId: string, count?: number) => void;
  markAllRead: () => void;
  addUnread: (chatId: string, count?: number) => void;
  hydrateUnread: (counts: Record<string, number>) => void;
};

const ChatCountsContext = createContext<ChatCountsValue | null>(null);

export function ChatCountsProvider({ children }: { children: ReactNode }) {
  const [unread, setUnread] = useState<Record<string, number>>(SEED);

  const unreadFor = useCallback((chatId: string) => unread[chatId] ?? 0, [unread]);

  const totalUnread = useMemo(
    () => Object.values(unread).reduce((sum, count) => sum + count, 0),
    [unread],
  );

  const unreadChatCount = useMemo(
    () => Object.values(unread).filter((count) => count > 0).length,
    [unread],
  );

  const markRead = useCallback((chatId: string) => {
    setUnread((current) => {
      if (!current[chatId]) return current;
      const next = { ...current };
      delete next[chatId];
      return next;
    });
  }, []);

  const markUnread = useCallback((chatId: string, count = 1) => {
    setUnread((current) => ({ ...current, [chatId]: Math.max(1, count) }));
  }, []);

  const markAllRead = useCallback(() => {
    setUnread({});
  }, []);

  const addUnread = useCallback((chatId: string, count = 1) => {
    setUnread((current) => ({ ...current, [chatId]: (current[chatId] ?? 0) + count }));
  }, []);

  const hydrateUnread = useCallback((counts: Record<string, number>) => {
    setUnread(counts);
  }, []);

  const value = useMemo(
    () => ({
      unreadFor,
      totalUnread,
      unreadChatCount,
      markRead,
      markUnread,
      markAllRead,
      addUnread,
      hydrateUnread,
    }),
    [unreadFor, totalUnread, unreadChatCount, markRead, markUnread, markAllRead, addUnread, hydrateUnread],
  );

  return <ChatCountsContext.Provider value={value}>{children}</ChatCountsContext.Provider>;
}

export function useChatCounts() {
  const value = useContext(ChatCountsContext);
  if (!value) throw new Error('useChatCounts must be used within ChatCountsProvider');
  return value;
}

export function badgeLabel(count: number) {
  if (count <= 0) return undefined;
  return count > 99 ? '99+' : count;
}
