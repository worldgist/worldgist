import type { ChatItem } from '@/constants/chats';

let conversationCache: ChatItem[] = [];

export function getConversationCache() {
  return conversationCache;
}

export function setConversationCache(items: ChatItem[]) {
  conversationCache = items;
}

export function findConversationInCache(conversationId: string) {
  const id = conversationId.trim();
  if (!id) return null;
  return conversationCache.find((item) => item.id === id) ?? null;
}
