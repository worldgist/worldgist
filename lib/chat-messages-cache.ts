import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ChatMessage } from '@/constants/chats';

export const MESSAGE_PAGE_SIZE = 30;

const cache = new Map<string, ChatMessage[]>();
const MAX_CACHED = MESSAGE_PAGE_SIZE * 3;
const STORAGE_PREFIX = 'wg:chat-msgs:';

function storageKey(conversationId: string) {
  return `${STORAGE_PREFIX}${conversationId}`;
}

export function getCachedMessages(conversationId: string): ChatMessage[] | null {
  const hit = cache.get(conversationId);
  if (!hit) return null;
  return [...hit];
}

export function setCachedMessages(conversationId: string, messages: ChatMessage[]) {
  if (!conversationId) return;
  const slice = messages.length > MAX_CACHED ? messages.slice(messages.length - MAX_CACHED) : messages;
  cache.set(conversationId, slice);
  void AsyncStorage.setItem(storageKey(conversationId), JSON.stringify({ items: slice, savedAt: Date.now() })).catch(
    () => undefined,
  );
}

export async function readCachedMessages(conversationId: string): Promise<ChatMessage[]> {
  const mem = getCachedMessages(conversationId);
  if (mem?.length) return mem;
  try {
    const raw = await AsyncStorage.getItem(storageKey(conversationId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { items?: ChatMessage[] };
    const items = Array.isArray(parsed.items) ? parsed.items : [];
    if (items.length) cache.set(conversationId, items);
    return items;
  } catch {
    return [];
  }
}

export async function warmCachedMessages(conversationId: string) {
  await readCachedMessages(conversationId);
}
