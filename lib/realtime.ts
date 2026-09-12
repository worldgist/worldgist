import type { ChatMessage } from '@/constants/chats';
import { messagePreview } from '@/constants/chats';
import type { AppNotification, NotificationKind } from '@/constants/notifications';
import { decodeFileMessageBody, decodeVoiceMessageBody } from '@/lib/chat-media';
import { parseCallMessage } from '@/lib/live-call';
import { timeAgo } from '@/lib/post-id';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
} from '@supabase/supabase-js';
import { AppState } from 'react-native';

/** Socket drops (background, Fast Refresh) are expected; do not report them. */
export function onRealtimeStatus(label: string) {
  return (status: string, err?: Error | null) => {
    if (status !== 'CHANNEL_ERROR' && status !== 'TIMED_OUT') return;
    const detail = err instanceof Error && err.message ? err.message : '';
    const soft =
      /heartbeat|timeout|closed|disconnected|network|aborted|mismatch|cannot add/i.test(detail) ||
      status === 'TIMED_OUT' ||
      AppState.currentState !== 'active';
    // Soft drops reconnect on their own — avoid flooding Metro with every channel.
    if (soft) return;
    if (__DEV__) {
      console.warn(`[realtime] ${label} ${status}${detail ? `: ${detail}` : ''}`);
    }
  };
}

/**
 * supabase-js reuses channels by topic. Calling `.on('postgres_changes'|'presence')`
 * after `subscribe()` throws: "cannot add … callbacks … after subscribe()".
 * Use a unique topic for postgres_changes so React remounts never hit a joined channel.
 */
export function openRealtimeChannel(
  baseTopic: string,
  params?: Parameters<typeof supabase.channel>[1],
): RealtimeChannel {
  const topic = `${baseTopic}:${Math.random().toString(36).slice(2, 10)}`;
  return supabase.channel(topic, params);
}

/**
 * Shared-topic channel (presence). Evict any prior instance first so remounts
 * can safely bind listeners again.
 */
export function openSharedRealtimeChannel(
  topic: string,
  params?: Parameters<typeof supabase.channel>[1],
): RealtimeChannel {
  const full = topic.startsWith('realtime:') ? topic : `realtime:${topic}`;
  for (const channel of [...supabase.getChannels()]) {
    if (channel.topic !== full) continue;
    try {
      // Sync-evict so channel() does not return a still-joined instance.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase.realtime as any)._remove?.(channel);
    } catch {
      // ignore
    }
    void supabase.removeChannel(channel);
  }
  return supabase.channel(topic, params);
}

/**
 * Broadcast without the deprecated send()→REST fallback warning.
 * Uses the WebSocket when the channel is joined and connected; otherwise httpSend().
 */
export function broadcastSend(
  channel: RealtimeChannel,
  event: string,
  payload: Record<string, unknown>,
) {
  const canPush = channel.state === 'joined' && supabase.realtime.isConnected();
  const run = canPush
    ? channel.send({ type: 'broadcast', event, payload })
    : channel.httpSend(event, payload);
  return Promise.resolve(run).catch(() => undefined);
}

export const realtimeChannels = {
  timeline: (userId: string) => `wg:timeline:${userId}`,
  notifications: (userId: string) => `wg:notifications:${userId}`,
  inbox: (userId: string) => `wg:inbox:${userId}`,
  status: (userId: string) => `wg:status:${userId}`,
  presence: (userId: string) => `wg:presence:${userId}`,
  typing: (conversationId: string) => `wg:typing:${conversationId}`,
  conversation: (conversationId: string) => `wg:messages:${conversationId}`,
  calls: (userId: string) => `wg:calls:${userId}`,
  replies: (postId: string) => `wg:replies:${postId}`,
  post: (postId: string) => `wg:post:${postId}`,
} as const;


type DbNotification = {
  id?: string;
  recipient_id?: string;
  actor_id?: string | null;
  kind?: string;
  post_id?: string | null;
  message_id?: string | null;
  conversation_id?: string | null;
  read_at?: string | null;
  created_at?: string;
};

function mapKind(kind: string | undefined): NotificationKind | null {
  switch (kind) {
    case 'like':
    case 'comment':
    case 'reply':
    case 'mention':
    case 'follow':
    case 'friend_request':
    case 'friend_accept':
    case 'post':
    case 'story':
    case 'message':
    case 'trending':
      return kind;
    case 'repost':
    case 'quote':
      return 'post';
    case 'report':
      return 'trending';
    case 'call':
      return null;
    default:
      return null;
  }
}

export function notificationRowUnread(row: Record<string, unknown> | DbNotification | null | undefined) {
  if (!row) return false;
  return !row.read_at;
}

type NotificationHandlers = {
  onInsert: (row: Record<string, unknown>) => void;
  onUpdate: (next: Record<string, unknown>, prev: Record<string, unknown>) => void;
  onDelete: (row: Record<string, unknown>) => void;
  onStatus?: (status: string) => void;
};

export function subscribeNotificationBell(userId: string, handlers: NotificationHandlers) {
  if (!isSupabaseConfigured || !userId) return () => undefined;
  const channel: RealtimeChannel = openRealtimeChannel(realtimeChannels.notifications(userId))
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `recipient_id=eq.${userId}`,
      },
      (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
        if (payload.eventType === 'INSERT' && payload.new) {
          handlers.onInsert(payload.new as Record<string, unknown>);
          return;
        }
        if (payload.eventType === 'UPDATE' && payload.new) {
          handlers.onUpdate(payload.new as Record<string, unknown>, (payload.old ?? {}) as Record<string, unknown>);
          return;
        }
        if (payload.eventType === 'DELETE') {
          const row = (payload.old ?? payload.new ?? {}) as Record<string, unknown>;
          if (row.id) handlers.onDelete(row);
        }
      },
    )
    .subscribe((status, err) => {
      onRealtimeStatus('notifications')(status, err);
      handlers.onStatus?.(status);
    });
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function dbNotificationToApp(row: DbNotification | Record<string, unknown>): AppNotification | null {
  const kind = mapKind(typeof row.kind === 'string' ? row.kind : undefined);
  if (!kind || typeof row.id !== 'string' || !row.id) return null;
  const actor = row.actor_id;
  const created = row.created_at;
  const record = row as Record<string, unknown>;
  const conversationId =
    typeof record.conversation_id === 'string' && record.conversation_id
      ? record.conversation_id
      : undefined;
  const messageId = typeof row.message_id === 'string' && row.message_id ? row.message_id : undefined;
  const requestId =
    typeof record.request_id === 'string' && record.request_id
      ? record.request_id
      : typeof (record.payload as { request_id?: string } | undefined)?.request_id === 'string'
        ? (record.payload as { request_id: string }).request_id
        : undefined;
  const payload =
    record.payload && typeof record.payload === 'object'
      ? (record.payload as Record<string, unknown>)
      : null;
  const commentId =
    typeof record.comment_id === 'string'
      ? record.comment_id
      : typeof payload?.comment_id === 'string'
        ? payload.comment_id
        : undefined;
  const parentCommentId =
    typeof record.parent_comment_id === 'string'
      ? record.parent_comment_id
      : typeof payload?.parent_comment_id === 'string'
        ? payload.parent_comment_id
        : undefined;
  const replyId =
    typeof record.reply_id === 'string'
      ? record.reply_id
      : typeof payload?.reply_id === 'string'
        ? payload.reply_id
        : undefined;
  const rootPostId =
    typeof record.root_post_id === 'string'
      ? record.root_post_id
      : typeof payload?.root_post_id === 'string'
        ? payload.root_post_id
        : undefined;
  return {
    id: row.id,
    kind,
    actorId: typeof actor === 'string' && actor ? actor : 'worldgist',
    actorName: typeof record.actor_name === 'string' ? record.actor_name : undefined,
    actorHandle: typeof record.actor_handle === 'string' ? record.actor_handle : undefined,
    actorAvatar: typeof record.actor_avatar === 'string' ? record.actor_avatar : undefined,
    actorVerified: record.actor_verified === true,
    time: timeAgo(typeof created === 'string' ? created : null) || 'Now',
    unread: !row.read_at,
    postId: rootPostId ?? (typeof row.post_id === 'string' ? row.post_id : undefined),
    commentId,
    parentCommentId,
    replyId:
      replyId ??
      (rootPostId && kind === 'reply' && typeof row.post_id === 'string' ? row.post_id : undefined),
    chatId: conversationId,
    messageId,
    requestId,
  };
}

type DbMessage = {
  id?: string;
  conversation_id?: string;
  sender_id?: string;
  body?: string | null;
  media_url?: string | null;
  media_kind?: string | null;
  reply_to_id?: string | null;
  client_message_id?: string | null;
  seq?: number | string | null;
  created_at?: string;
  read?: boolean | null;
  reply_id?: string | null;
  reply_body?: string | null;
  reply_sender_id?: string | null;
  reply_media_kind?: string | null;
  status_reply_id?: string | null;
  status_reply_status_id?: string | null;
  status_reply_kind?: string | null;
  status_reply_body?: string | null;
  status_reply_uri?: string | null;
  status_reply_color?: string | null;
  status_reply_author_name?: string | null;
};

function replyPreviewFromRow(row: DbMessage | Record<string, unknown>, myId: string) {
  const replyId = typeof row.reply_id === 'string' ? row.reply_id : typeof row.reply_to_id === 'string' ? row.reply_to_id : '';
  if (!replyId) return undefined;
  const replyBody = typeof row.reply_body === 'string' ? row.reply_body : '';
  const replyMedia = typeof row.reply_media_kind === 'string' ? row.reply_media_kind : undefined;
  const replySender = typeof row.reply_sender_id === 'string' ? row.reply_sender_id : '';
  const replyType =
    replyMedia === 'image'
      ? 'image'
      : replyMedia === 'video'
        ? 'video'
        : replyMedia === 'audio'
          ? 'voice'
          : replyMedia === 'file'
            ? 'file'
            : 'text';
  const fileMeta = replyType === 'file' ? decodeFileMessageBody(replyBody) : null;
  const voiceMeta = replyType === 'voice' ? decodeVoiceMessageBody(replyBody) : null;
  const text = fileMeta ? fileMeta.text : voiceMeta ? voiceMeta.text : replyBody;
  return {
    id: replyId,
    text: messagePreview({
      text,
      type: replyType,
      fileName: fileMeta?.fileName,
      call: undefined,
    }),
    fromMe: replySender === myId,
  };
}

function statusReplyFromRow(row: DbMessage | Record<string, unknown>) {
  const id =
    typeof row.status_reply_status_id === 'string'
      ? row.status_reply_status_id
      : typeof row.status_reply_id === 'string'
        ? row.status_reply_id
        : '';
  if (!id) return undefined;
  const kind = typeof row.status_reply_kind === 'string' ? row.status_reply_kind : 'text';
  const type = kind === 'video' ? 'video' : kind === 'image' ? 'image' : 'text';
  return {
    id,
    type: type as 'text' | 'image' | 'video',
    text: typeof row.status_reply_body === 'string' ? row.status_reply_body : '',
    uri: typeof row.status_reply_uri === 'string' ? row.status_reply_uri : undefined,
    color: typeof row.status_reply_color === 'string' && row.status_reply_color ? row.status_reply_color : '#7B4DFF',
    authorName: typeof row.status_reply_author_name === 'string' ? row.status_reply_author_name : undefined,
  };
}

export function dbMessageToChat(row: DbMessage | Record<string, unknown>, myId: string): ChatMessage | null {
  if (typeof row.id !== 'string' || !row.id) return null;
  const media = typeof row.media_kind === 'string' ? row.media_kind : undefined;
  const call = parseCallMessage(media, typeof row.media_url === 'string' ? row.media_url : null, typeof row.body === 'string' ? row.body : null, row.sender_id === myId);
  const type =
    media === 'call' || call
      ? 'call'
      : media === 'image'
        ? 'image'
        : media === 'video'
          ? 'video'
          : media === 'audio'
            ? 'voice'
            : media === 'file'
              ? 'file'
              : 'text';
  const created = typeof row.created_at === 'string' ? row.created_at : null;
  const fromMe = row.sender_id === myId;
  const rawBody = typeof row.body === 'string' ? row.body : '';
  const fileMeta = type === 'file' ? decodeFileMessageBody(rawBody) : null;
  const voiceMeta = type === 'voice' ? decodeVoiceMessageBody(rawBody) : null;
  const read = fromMe ? row.read === true : undefined;
  const clientMessageId =
    typeof row.client_message_id === 'string' && row.client_message_id
      ? row.client_message_id
      : row.id;
  const seqRaw = row.seq;
  const seq =
    typeof seqRaw === 'number'
      ? seqRaw
      : typeof seqRaw === 'string' && seqRaw.trim()
        ? Number(seqRaw)
        : undefined;
  return {
    id: row.id,
    clientMessageId,
    seq: typeof seq === 'number' && Number.isFinite(seq) ? seq : undefined,
    text: fileMeta ? fileMeta.text : voiceMeta ? voiceMeta.text : rawBody,
    fromMe,
    time: timeAgo(created) || 'Now',
    createdAt: created ?? undefined,
    read,
    delivered: read ? true : fromMe ? false : undefined,
    status: fromMe ? (read ? 'read' : 'sent') : undefined,
    replyTo: replyPreviewFromRow(row, myId),
    statusReply: statusReplyFromRow(row),
    type,
    uri: typeof row.media_url === 'string' && type !== 'call' ? row.media_url : undefined,
    duration: voiceMeta?.duration,
    fileName: fileMeta?.fileName,
    fileSize: fileMeta?.fileSize,
    mimeType: fileMeta?.mimeType ?? voiceMeta?.mimeType,
    fileText: fileMeta?.fileText,
    call,
  };
}
