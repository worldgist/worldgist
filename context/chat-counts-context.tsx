import { CHATS } from '@/constants/chats';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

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

function compactUnread(counts: Record<string, number>) {
  const next: Record<string, number> = {};
  for (const [id, count] of Object.entries(counts)) {
    if (count > 0) next[id] = count;
  }
  return next;
}

export function ChatCountsProvider({ children }: { children: ReactNode }) {
  const [unread, setUnread] = useState<Record<string, number>>(SEED);
  /** Cleared locally until the conversation list catch-up agrees (or a new message arrives). */
  const clearedRef = useRef<Set<string>>(new Set());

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
    clearedRef.current.add(chatId);
    setUnread((current) => {
      if (!current[chatId]) return current;
      const next = { ...current };
      delete next[chatId];
      return next;
    });
  }, []);

  const markUnread = useCallback((chatId: string, count = 1) => {
    clearedRef.current.delete(chatId);
    setUnread((current) => ({ ...current, [chatId]: Math.max(1, count) }));
  }, []);

  const markAllRead = useCallback(() => {
    setUnread((current) => {
      clearedRef.current = new Set(Object.keys(current));
      return {};
    });
  }, []);

  const addUnread = useCallback((chatId: string, count = 1) => {
    clearedRef.current.delete(chatId);
    setUnread((current) => ({ ...current, [chatId]: (current[chatId] ?? 0) + count }));
  }, []);

  const hydrateUnread = useCallback((counts: Record<string, number>) => {
    setUnread((current) => {
      const cleared = clearedRef.current;
      const next: Record<string, number> = {};
      const ids = new Set([...Object.keys(current), ...Object.keys(counts)]);
      for (const id of ids) {
        const server = counts[id] ?? 0;
        const local = current[id] ?? 0;
        if (cleared.has(id)) {
          if (server <= 0) cleared.delete(id);
          continue;
        }
        const value = Math.max(server, local);
        if (value > 0) next[id] = value;
      }
      const compact = compactUnread(next);
      const same =
        Object.keys(compact).length === Object.keys(current).length &&
        Object.entries(compact).every(([id, value]) => current[id] === value);
      return same ? current : compact;
    });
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
