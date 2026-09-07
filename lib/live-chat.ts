import type { PublicAccount } from '@/constants/accounts';
import type { ChatItem, ChatMessage } from '@/constants/chats';
import { syncConversationIndex, rememberConversationForPeer } from '@/lib/conversation-index';
import { decodeFileMessageBody, encodeVoiceMessageBody, uploadChatMedia } from '@/lib/chat-media';
import { logError } from '@/lib/log';
import { formatLastSeen } from '@/lib/last-seen';
import { createId, timeAgo } from '@/lib/post-id';
import { initialsFromName } from '@/lib/profile-format';
import { dbMessageToChat } from '@/lib/realtime';
import { requireSession } from '@/lib/session';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';
import { utf8ToBase64, stripNullBytes, validateMessageBody } from '@/lib/validate';

function isNotConversationMember(error: { message?: string } | null | unknown) {
  const message =
    error instanceof Error
      ? error.message
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message?: unknown }).message ?? '')
        : '';
  return /not a member of this conversation/i.test(message);
}
type ConversationPeer = {
  id?: string;
  name?: string;
  handle?: string;
  initials?: string;
  color?: string;
  verified?: boolean;
  avatar?: string | null;
  last_seen_at?: string | null;
  lastReadAt?: string | null;
};

type ConversationRow = {
  id?: string;
  peer?: ConversationPeer | null;
  preview?: string | null;
  preview_kind?: string | null;
  preview_at?: string | null;
  last_from_me?: boolean | null;
  unread?: number | null;
  read?: boolean | null;
};

function conversationPreview(preview?: string | null, kind?: string | null) {
  if (kind === 'image') return preview?.trim() || 'Photo';
  if (kind === 'video') return preview?.trim() || 'Video';
  if (kind === 'audio') return 'Voice message';
  if (kind === 'file') {
    if (preview?.startsWith('__wgfile__:')) {
      return decodeFileMessageBody(preview).fileName || 'Document';
    }
    return preview?.trim() || 'Document';
  }
  if (kind === 'call') return preview?.trim() || 'Call';
  if (preview?.startsWith('__wgfile__:')) {
    return decodeFileMessageBody(preview).fileName || 'Document';
  }
  return (preview ?? '').trim() || 'No messages yet';
}

export function conversationToChatItem(row: ConversationRow): ChatItem | null {
  if (!row.id) return null;
  const name = (row.peer?.name ?? '').trim() || 'Worldgist';
  return {
    id: row.id,
    name,
    preview: conversationPreview(row.preview, row.preview_kind),
    time: timeAgo(row.preview_at) || '',
    initials: row.peer?.initials || name.slice(0, 2).toUpperCase(),
    color: row.peer?.color || '#7B4DFF',
    unread: row.unread && row.unread > 0 ? row.unread : undefined,
    verified: Boolean(row.peer?.verified),
    lastFromMe: Boolean(row.last_from_me),
    read: Boolean(row.read),
    about: row.peer?.handle,
    peerUserId: row.peer?.id,
    avatarUri: row.peer?.avatar || undefined,
    lastSeen: formatLastSeen(row.peer?.last_seen_at) || undefined,
  };
}

type MembershipRow = {
  conversation_id: string;
  last_read_at: string | null;
  conversations: {
    id: string;
    kind: string | null;
    title: string | null;
    last_message_at: string | null;
    created_at: string | null;
  } | null;
};

async function fetchConversationsFallback(viewerId: string): Promise<ChatItem[]> {
  const { data: memberships, error } = await supabase
    .from('conversation_members')
    .select('conversation_id, last_read_at, conversations!inner(id, kind, title, last_message_at, created_at)')
    .eq('user_id', viewerId)
    .limit(40);
  if (error || !memberships?.length) return [];

  const rows = memberships as unknown as MembershipRow[];
  const convIds = rows
    .filter((row) => row.conversations?.kind === 'direct')
    .map((row) => row.conversations!.id);
  if (!convIds.length) return [];

  const [{ data: peerRows }, { data: messages }] = await Promise.all([
    supabase
      .from('conversation_members')
      .select('conversation_id, user_id, last_read_at')
      .in('conversation_id', convIds)
      .neq('user_id', viewerId),
    supabase
      .from('messages')
      .select('conversation_id, body, media_kind, created_at, sender_id')
      .in('conversation_id', convIds)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  const peerIds = [...new Set((peerRows ?? []).map((row) => String(row.user_id)))];
  const { data: profiles } = peerIds.length
    ? await supabase
        .from('profiles')
        .select('id, username, display_name, full_name, avatar_url, verified')
        .in('id', peerIds)
    : { data: [] as { id: string; username: string | null; display_name: string | null; full_name: string | null; avatar_url: string | null; verified: boolean | null }[] };

  const profileById = new Map((profiles ?? []).map((row) => [row.id as string, row]));
  const peerByConv = new Map<string, ConversationPeer>();
  for (const peer of peerRows ?? []) {
    const profile = profileById.get(String(peer.user_id));
    const name = (profile?.display_name || profile?.full_name || profile?.username || 'Worldgist').trim();
    peerByConv.set(String(peer.conversation_id), {
      id: String(peer.user_id),
      name,
      handle: profile?.username ? `@${profile.username}` : undefined,
      initials: initialsFromName(name),
      color: '#7B4DFF',
      verified: Boolean(profile?.verified),
      avatar: profile?.avatar_url ?? null,
      lastReadAt: (peer as { last_read_at?: string | null }).last_read_at ?? null,
    });
  }

  const lastByConv = new Map<string, { body: string; media_kind?: string | null; created_at: string; sender_id: string }>();
  for (const message of messages ?? []) {
    const id = String((message as { conversation_id: string }).conversation_id);
    if (lastByConv.has(id)) continue;
    lastByConv.set(id, {
      body: String((message as { body?: string }).body ?? ''),
      media_kind: (message as { media_kind?: string | null }).media_kind ?? null,
      created_at: String((message as { created_at?: string }).created_at ?? ''),
      sender_id: String((message as { sender_id?: string }).sender_id ?? ''),
    });
  }

  return rows
    .map((row) => {
      const conv = row.conversations;
      if (!conv || conv.kind !== 'direct') return null;
      const last = lastByConv.get(conv.id);
      const peer = peerByConv.get(conv.id) ?? null;
      const lastAt = last?.created_at ?? conv.last_message_at ?? conv.created_at;
      const read =
        last?.sender_id === viewerId &&
        Boolean(peer?.lastReadAt && lastAt && Date.parse(peer.lastReadAt) >= Date.parse(lastAt));
      return conversationToChatItem({
        id: conv.id,
        peer,
        preview: last?.body ?? '',
        preview_kind: last?.media_kind ?? null,
        preview_at: last?.created_at ?? conv.last_message_at ?? conv.created_at,
        last_from_me: last?.sender_id === viewerId,
        unread: 0,
        read,
      });
    })
    .filter((item): item is ChatItem => Boolean(item));
}

export async function fetchConversations() {
  if (!isSupabaseConfigured) return [] as ChatItem[];
  const viewerId = await requireSession();
  const { data, error } = await supabase.rpc('list_conversations', { p_limit: 40 });
  if (!error && data) {
    const rows = Array.isArray(data) ? (data as ConversationRow[]) : [];
    const items = rows.map(conversationToChatItem).filter((item): item is ChatItem => Boolean(item));
    syncConversationIndex(items);
    return items;
  }
  if (error && !isMissingRpc(error)) {
    logError('api', error, { action: 'list_conversations' });
  }
  const items = await fetchConversationsFallback(viewerId);
  syncConversationIndex(items);
  return items;
}

export async function startDirectConversation(userId: string) {
  await requireSession();
  const { data, error } = await supabase.rpc('start_direct_conversation', { p_other_user_id: userId });
  if (error) {
    logError('api', error, { action: 'start_conversation' });
    throw error;
  }
  const id = (data as { id?: string } | null)?.id;
  if (!id) throw new Error('Could not start that chat.');
  rememberConversationForPeer(userId, id);
  return id;
}

export async function markConversationRead(conversationId: string) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.rpc('mark_conversation_read', { p_conversation_id: conversationId });
  if (!error) return;
  if (isMissingRpc(error) || isNotConversationMember(error)) {
    if (isMissingRpc(error)) {
      const viewerId = await requireSession();
      await supabase
        .from('conversation_members')
        .update({ last_read_at: new Date().toISOString() })
        .eq('conversation_id', conversationId)
        .eq('user_id', viewerId);
    }
    return;
  }
  logError('api', error, { action: 'mark_read' });
}

export async function markAllConversationsRead() {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.rpc('mark_all_conversations_read');
  if (!error) return;
  if (!isMissingRpc(error)) {
    logError('api', error, { action: 'mark_all_read' });
    return;
  }
  const viewerId = await requireSession();
  await supabase
    .from('conversation_members')
    .update({ last_read_at: new Date().toISOString() })
    .eq('user_id', viewerId);
}

export async function insertLiveMessage(input: {
  id?: string;
  conversationId: string;
  senderId?: string;
  body: string;
  mediaUrl?: string;
  mediaKind?: 'image' | 'video' | 'audio' | 'file';
  replyToId?: string;
}) {
  if (!isSupabaseConfigured) return null;
  await requireSession();
  const id = input.id ?? createId();
  const body = validateMessageBody(input.body);
  const mediaUrl = input.mediaUrl ? stripNullBytes(input.mediaUrl).slice(0, 2000) : null;
  const rpcArgs: Record<string, string | null> = {
    p_conversation_id: input.conversationId,
    p_body_b64: utf8ToBase64(body),
    p_media_url: mediaUrl,
    p_media_kind: input.mediaKind ?? null,
    p_id: id,
  };
  if (input.replyToId) {
    rpcArgs.p_reply_to_id = input.replyToId;
  }
  const { data, error } = await supabase.rpc('send_own_message', rpcArgs);
  if (error) {
    logError('api', error, { action: 'send_message' });
    throw error;
  }
  const sentId = (data as { id?: string } | null)?.id;
  return sentId || id;
}

export async function deleteLiveMessage(messageId: string, forEveryone = false) {
  if (!isSupabaseConfigured || !messageId) return;
  await requireSession();
  const { error } = await supabase.rpc('delete_own_message', {
    p_message_id: messageId,
    p_for_everyone: forEveryone,
  });
  if (error) {
    logError('api', error, { action: 'delete_message' });
    throw error;
  }
}

/** Upload a recorded voice note and persist it as an `audio` chat message. */
export async function sendVoiceNote(input: {
  conversationId: string;
  uri: string;
  duration: number;
  mimeType?: string;
  fileName?: string;
  messageId?: string;
}) {
  const messageId = input.messageId ?? createId();
  const uploaded = await uploadChatMedia({
    conversationId: input.conversationId,
    messageId,
    uri: input.uri,
    kind: 'audio',
    mimeType: input.mimeType,
    fileName: input.fileName,
  });
  await insertLiveMessage({
    id: messageId,
    conversationId: input.conversationId,
    body: encodeVoiceMessageBody({
      duration: input.duration,
      mimeType: input.mimeType ?? uploaded.mime,
    }),
    mediaUrl: uploaded.url,
    mediaKind: 'audio',
  });
  return { id: messageId, url: uploaded.url, mime: uploaded.mime, bytes: uploaded.bytes };
}

export async function fetchLiveMessages(conversationId: string, myId: string): Promise<ChatMessage[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.rpc('list_messages', {
    p_conversation_id: conversationId,
    p_limit: 50,
  });
  if (error || !data) {
    if (error && !isNotConversationMember(error)) {
      logError('api', error, { action: 'list_messages' });
    }
    return [];
  }
  const rows = ((data as { data?: Record<string, unknown>[] }).data ?? []).reverse();
  return rows
    .map((row) => dbMessageToChat(row, myId))
    .filter((item): item is ChatMessage => Boolean(item));
}

export type ConversationMediaItem = {
  id: string;
  type: 'image' | 'video' | 'file' | 'voice';
  uri: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  duration?: number;
  createdAt?: string;
  text?: string;
};

/** Shared photos, videos, files, and voice notes in a conversation. */
export async function fetchConversationMedia(
  conversationId: string,
  myId: string,
  limit = 100,
): Promise<ConversationMediaItem[]> {
  if (!isSupabaseConfigured || !conversationId) return [];

  const { data, error } = await supabase
    .from('messages')
    .select('id, body, media_url, media_kind, created_at, sender_id')
    .eq('conversation_id', conversationId)
    .is('deleted_at', null)
    .not('media_url', 'is', null)
    .in('media_kind', ['image', 'video', 'file', 'audio'])
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    if (!isNotConversationMember(error)) {
      logError('api', error, { action: 'conversation_media' });
    }
    // Fallback: filter list_messages
    const messages = await fetchLiveMessages(conversationId, myId);
    return messages
      .filter((item) => item.uri && (item.type === 'image' || item.type === 'video' || item.type === 'file' || item.type === 'voice'))
      .map((item) => ({
        id: item.id,
        type: (item.type === 'voice' ? 'voice' : item.type === 'video' ? 'video' : item.type === 'file' ? 'file' : 'image') as ConversationMediaItem['type'],
        uri: item.uri!,
        fileName: item.fileName,
        mimeType: item.mimeType,
        fileSize: item.fileSize,
        duration: item.duration,
        createdAt: item.createdAt,
        text: item.text,
      }));
  }

  return (data ?? [])
    .map((row) => {
      const mapped = dbMessageToChat(row as Record<string, unknown>, myId);
      if (!mapped?.uri) return null;
      if (mapped.type !== 'image' && mapped.type !== 'video' && mapped.type !== 'file' && mapped.type !== 'voice') {
        return null;
      }
      return {
        id: mapped.id,
        type: mapped.type,
        uri: mapped.uri,
        fileName: mapped.fileName,
        mimeType: mapped.mimeType,
        fileSize: mapped.fileSize,
        duration: mapped.duration,
        createdAt: mapped.createdAt,
        text: mapped.text,
      } satisfies ConversationMediaItem;
    })
    .filter((item): item is ConversationMediaItem => Boolean(item));
}

export async function countConversationMedia(conversationId: string, myId: string) {
  const items = await fetchConversationMedia(conversationId, myId, 200);
  return items.length;
}

async function conversationPeerId(conversationId: string, myId: string) {
  if (!isSupabaseConfigured) return null;
  const { data: rpcId, error: rpcError } = await supabase.rpc('conversation_peer_id', {
    p_conversation_id: conversationId,
  });
  if (!rpcError && typeof rpcId === 'string' && rpcId && rpcId !== myId) return rpcId;
  if (rpcError && !isMissingRpc(rpcError)) {
    logError('api', rpcError, { action: 'conversation_peer_id' });
  }
  const { data, error } = await supabase
    .from('conversation_members')
    .select('user_id')
    .eq('conversation_id', conversationId);
  if (error || !data) {
    if (error) logError('api', error, { action: 'conversation_peer' });
    return null;
  }
  return data.map((row) => row.user_id as string).find((id) => id && id !== myId) ?? null;
}

export function fetchConversationPeer(conversationId: string, myId: string) {
  return conversationPeerId(conversationId, myId);
}

export function chatItemFromPeer(conversationId: string, peerId: string, account: PublicAccount | null): ChatItem {
  return {
    id: conversationId,
    name: account?.name ?? 'Chat',
    preview: '',
    time: '',
    initials: account?.initials ?? '?',
    color: account?.color ?? '#7B4DFF',
    verified: account?.verified,
    about: account?.handle,
    peerUserId: peerId,
    avatarUri: account?.avatarUri,
  };
}

export async function fetchConversationPeerAccount(conversationId: string, myId: string) {
  const peerId = await conversationPeerId(conversationId, myId);
  if (!peerId) return null;
  const { fetchProfileCard } = await import('@/lib/profile-api');
  const account = await fetchProfileCard(peerId);
  return {
    peerId,
    account,
    chat: chatItemFromPeer(conversationId, peerId, account),
  };
}

/** Build chat contact info from a known peer when membership lookup is unavailable. */
export async function fetchChatContactFallback(conversationId: string, peerUserId: string) {
  const { fetchProfileCard } = await import('@/lib/profile-api');
  const account = await fetchProfileCard(peerUserId);
  if (!account && !peerUserId) return null;
  return {
    peerId: peerUserId,
    account,
    chat: chatItemFromPeer(conversationId, peerUserId, account),
  };
}
