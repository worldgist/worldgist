import type { ChatMessage, MessageStatus } from '@/constants/chats';
import { compareChatMessages } from '@/lib/chat-message-merge';

export function messageStatus(message: ChatMessage): MessageStatus {
  if (!message.fromMe) return 'sent';
  if (message.read) return 'read';
  if (message.delivered) return 'delivered';
  if (message.status === 'sending') return 'sending';
  return message.status ?? 'sent';
}

export function markMessagesRead(
  messages: ChatMessage[],
  at: string,
  seen: (createdAt: string | undefined, at: string) => boolean,
): ChatMessage[] {
  return messages.map((item) => {
    if (!item.fromMe || item.read) return item;
    if (!seen(item.createdAt, at)) return item;
    return { ...item, read: true, delivered: true, status: 'read' };
  });
}

export function markMessagesDelivered(messages: ChatMessage[], ids: string[]): ChatMessage[] {
  if (!ids.length) return messages;
  const set = new Set(ids.map((id) => id.toLowerCase()));
  return messages.map((item) => {
    if (!item.fromMe || item.read || item.delivered) return item;
    const hit =
      set.has(item.id.toLowerCase()) ||
      (item.clientMessageId ? set.has(item.clientMessageId.toLowerCase()) : false);
    if (!hit) return item;
    return { ...item, delivered: true, status: 'delivered' };
  });
}

export function markMessageSent(
  messages: ChatMessage[],
  id: string,
  patch?: Partial<ChatMessage>,
): ChatMessage[] {
  const key = id.toLowerCase();
  let changed = false;
  const mapped = messages.map((item) => {
    const hit =
      item.id.toLowerCase() === key ||
      (item.clientMessageId ? item.clientMessageId.toLowerCase() === key : false);
    if (!hit) return item;
    changed = true;
    return {
      ...item,
      ...patch,
      id: patch?.id ?? item.id,
      clientMessageId: patch?.clientMessageId ?? item.clientMessageId ?? patch?.id ?? item.id,
      seq: patch?.seq ?? item.seq,
      createdAt: patch?.createdAt ?? item.createdAt,
      status: 'sent' as const,
      delivered: false,
      read: false,
    };
  });
  if (!changed) return messages;
  return mapped.slice().sort(compareChatMessages);
}
