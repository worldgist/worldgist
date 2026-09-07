import { CALLS, CHATS, type CallItem } from '@/constants/chats';
import { SEED_CALL_IDS, chatIdForCall } from '@/lib/call-format';
import { isSupabaseConfigured } from '@/lib/supabase';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

type LogCallInput = Omit<CallItem, 'id' | 'time'> & {
  id?: string;
  time?: string;
};

type CallLogContextValue = {
  recents: CallItem[];
  logCall: (input: LogCallInput) => void;
  removeCall: (id: string) => void;
  clearRecents: () => void;
  callsForChat: (chatId: string) => CallItem[];
  liveCallForChat: (chatId: string) => CallItem | undefined;
};

const CallLogContext = createContext<CallLogContextValue | null>(null);

function withChatId(item: CallItem): CallItem {
  return { ...item, chatId: chatIdForCall(item) };
}

export function CallLogProvider({ children }: { children: ReactNode }) {
  const [recents, setRecents] = useState<CallItem[]>(() =>
    isSupabaseConfigured ? [] : CALLS.map(withChatId),
  );

  const logCall = useCallback((input: LogCallInput) => {
    const chatId = input.chatId ?? CHATS.find((chat) => chat.name === input.name)?.id;
    const next: CallItem = {
      ...input,
      id: input.id ?? String(Date.now()),
      time: input.time ?? 'Now',
      chatId,
    };
    setRecents((current) => [next, ...current]);
  }, []);

  const removeCall = useCallback((id: string) => {
    setRecents((current) => current.filter((item) => item.id !== id));
  }, []);

  const clearRecents = useCallback(() => setRecents([]), []);

  const callsForChat = useCallback(
    (chatId: string) => recents.filter((item) => item.chatId === chatId),
    [recents],
  );

  const liveCallForChat = useCallback(
    (chatId: string) => recents.find((item) => item.chatId === chatId && !SEED_CALL_IDS.has(item.id)),
    [recents],
  );

  const value = useMemo(
    () => ({ recents, logCall, removeCall, clearRecents, callsForChat, liveCallForChat }),
    [recents, logCall, removeCall, clearRecents, callsForChat, liveCallForChat],
  );

  return <CallLogContext.Provider value={value}>{children}</CallLogContext.Provider>;
}

export function useCallLog() {
  const value = useContext(CallLogContext);
  if (!value) {
    throw new Error('useCallLog must be used within CallLogProvider');
  }
  return value;
}
