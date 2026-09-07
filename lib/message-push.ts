import { findConversationInCache } from '@/lib/conversation-cache';
import { decodeFileMessageBody } from '@/lib/chat-media';
import { getChatThreadSnapshot } from '@/lib/chat-thread-cache';
import { getOpenChatForPush, presentLocalNotification } from '@/lib/push';
import { AppState } from 'react-native';

const recentIds = new Set<string>();

function rememberMessage(id: string) {
  recentIds.add(id);
  setTimeout(() => recentIds.delete(id), 45_000);
}

export function messagePushPreview(body?: string | null, mediaKind?: string | null) {
  const kind = (mediaKind ?? '').toLowerCase();
  if (kind === 'audio') return 'Voice message';
  if (kind === 'image') return 'Photo';
  if (kind === 'video') return 'Video';
  if (kind === 'file') return 'Document';
  if (kind === 'call') return 'Call';
  const text = (body ?? '').trim();
  if (text.startsWith('__wgvoice__:')) return 'Voice message';
  if (text.startsWith('__wgfile__:')) {
    return decodeFileMessageBody(text).fileName || 'Document';
  }
  return text.slice(0, 80) || 'Sent you a message';
}

function senderLabel(conversationId: string, senderId: string) {
  const cached = findConversationInCache(conversationId);
  if (cached?.name?.trim()) return cached.name.trim();
  const thread = getChatThreadSnapshot(conversationId, senderId);
  if (thread?.chat.name?.trim()) return thread.chat.name.trim();
  if (thread?.account?.name?.trim()) return thread.account.name.trim();
  return 'Someone';
}

export async function presentIncomingMessagePush(input: {
  id?: string;
  conversationId?: string;
  senderId?: string;
  body?: string | null;
  mediaKind?: string | null;
}) {
  const conversationId = input.conversationId?.trim();
  const senderId = input.senderId?.trim();
  const messageId = input.id?.trim();
  if (!conversationId || !senderId) return;
  if (messageId && recentIds.has(messageId)) return;
  if (conversationId === getOpenChatForPush()) return;
  if (AppState.currentState !== 'active') return;

  if (messageId) rememberMessage(messageId);

  const title = senderLabel(conversationId, senderId);
  const body = messagePushPreview(input.body, input.mediaKind);

  await presentLocalNotification({
    title,
    body,
    channelId: 'messages',
    data: {
      kind: 'message',
      conversationId,
      actorId: senderId,
      actorName: title,
    },
  });
}
