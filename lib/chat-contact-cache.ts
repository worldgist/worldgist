import type { PublicAccount } from '@/constants/accounts';
import type { ChatItem } from '@/constants/chats';

export type ChatContactSnapshot = {
  conversationId: string;
  chat: ChatItem;
  account?: PublicAccount | null;
};

let snapshot: ChatContactSnapshot | null = null;

/** Prime chat contact info for instant open from a thread. */
export function primeChatContactSnapshot(data: ChatContactSnapshot) {
  snapshot = data;
}

export function getChatContactSnapshot(conversationId: string) {
  if (!snapshot || snapshot.conversationId !== conversationId) return null;
  return snapshot;
}

export function clearChatContactSnapshot(conversationId?: string) {
  if (!conversationId || snapshot?.conversationId === conversationId) {
    snapshot = null;
  }
}
