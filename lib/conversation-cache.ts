import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ChatItem } from '@/constants/chats';

const STORAGE_PREFIX = 'wg:inbox:';
const memoryByUser = new Map<string, ChatItem[]>();
let conversationCache: ChatItem[] = [];
let activeUserId: string | null = null;

function storageKey(userId: string) {
  return `${STORAGE_PREFIX}${userId}`;
}

export function getConversationCache() {
  return conversationCache;
}

export function setConversationCache(items: ChatItem[], userId?: string | null) {
  conversationCache = items;
  if (userId) {
    activeUserId = userId;
    memoryByUser.set(userId, items);
    void AsyncStorage.setItem(storageKey(userId), JSON.stringify({ items, savedAt: Date.now() })).catch(
      () => undefined,
    );
  } else if (activeUserId) {
    memoryByUser.set(activeUserId, items);
    void AsyncStorage.setItem(storageKey(activeUserId), JSON.stringify({ items, savedAt: Date.now() })).catch(
      () => undefined,
    );
  }
}

export function peekConversationCache(userId?: string | null): ChatItem[] {
  if (userId && memoryByUser.has(userId)) return memoryByUser.get(userId) ?? [];
  return conversationCache;
}

export async function readConversationCache(userId: string): Promise<ChatItem[]> {
  const mem = memoryByUser.get(userId);
  if (mem?.length) {
    conversationCache = mem;
    activeUserId = userId;
    return mem;
  }
  try {
    const raw = await AsyncStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { items?: ChatItem[] };
    const items = Array.isArray(parsed.items) ? parsed.items : [];
    conversationCache = items;
    activeUserId = userId;
    memoryByUser.set(userId, items);
    return items;
  } catch {
    return [];
  }
}

export async function warmConversationCache(userId: string) {
  await readConversationCache(userId);
}

export function findConversationInCache(conversationId: string) {
  const id = conversationId.trim();
  if (!id) return null;
  return conversationCache.find((item) => item.id === id) ?? null;
}

export async function clearConversationCache(userId?: string | null) {
  conversationCache = [];
  if (userId) {
    memoryByUser.delete(userId);
    await AsyncStorage.removeItem(storageKey(userId)).catch(() => undefined);
  }
}
