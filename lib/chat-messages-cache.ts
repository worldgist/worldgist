import type { ChatMessage } from '@/constants/chats';

const cache = new Map<string, ChatMessage[]>();

export function getCachedMessages(conversationId: string): ChatMessage[] | null {
  const hit = cache.get(conversationId);
  if (!hit) return null;
  return [...hit];
}

export function setCachedMessages(conversationId: string, messages: ChatMessage[]) {
  if (!conversationId) return;
  cache.set(conversationId, messages);
}
