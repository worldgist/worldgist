import type { ChatMessage, MessageStatus } from '@/constants/chats';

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
  const set = new Set(ids);
  return messages.map((item) => {
    if (!item.fromMe || item.read || item.delivered) return item;
    if (!set.has(item.id)) return item;
    return { ...item, delivered: true, status: 'delivered' };
  });
}

export function markMessageSent(messages: ChatMessage[], id: string): ChatMessage[] {
  return messages.map((item) =>
    item.id === id ? { ...item, status: 'sent' as const, delivered: false, read: false } : item,
  );
}
