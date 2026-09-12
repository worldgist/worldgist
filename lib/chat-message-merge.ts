import type { ChatMessage } from '@/constants/chats';

function normKey(value?: string | null) {
  return typeof value === 'string' && value ? value.toLowerCase() : '';
}

function createdAtMs(message: Pick<ChatMessage, 'createdAt'>) {
  if (!message.createdAt) return 0;
  const ms = Date.parse(message.createdAt);
  return Number.isFinite(ms) ? ms : 0;
}

/** Keys used to match an optimistic bubble to its server / realtime copy. */
export function chatMessageMatchKeys(message: Pick<ChatMessage, 'id' | 'clientMessageId'>) {
  const keys = new Set<string>();
  const id = normKey(message.id);
  const client = normKey(message.clientMessageId);
  if (id) keys.add(id);
  if (client) keys.add(client);
  return keys;
}

export function findChatMessageIndex(
  messages: ChatMessage[],
  incoming: Pick<ChatMessage, 'id' | 'clientMessageId'>,
) {
  const want = chatMessageMatchKeys(incoming);
  if (!want.size) return -1;
  return messages.findIndex((item) => {
    for (const key of chatMessageMatchKeys(item)) {
      if (want.has(key)) return true;
    }
    return false;
  });
}

/**
 * Stable thread order: server seq when present, else created_at, else id.
 * Always use this after any insert / realtime / catch-up merge.
 */
export function compareChatMessages(
  a: Pick<ChatMessage, 'id' | 'seq' | 'createdAt'>,
  b: Pick<ChatMessage, 'id' | 'seq' | 'createdAt'>,
) {
  const aSeq = typeof a.seq === 'number' && Number.isFinite(a.seq) ? a.seq : null;
  const bSeq = typeof b.seq === 'number' && Number.isFinite(b.seq) ? b.seq : null;
  if (aSeq != null && bSeq != null && aSeq !== bSeq) return aSeq - bSeq;

  const aAt = createdAtMs(a);
  const bAt = createdAtMs(b);
  if (aAt !== bAt) return aAt - bAt;

  // Prefer sequenced rows ahead of unsequenced peers with the same timestamp
  // so a confirmed server copy sorts before a still-optimistic duplicate match.
  if (aSeq != null && bSeq == null) return -1;
  if (bSeq != null && aSeq == null) return 1;

  return a.id.localeCompare(b.id);
}

export function sortChatMessagesChronologically(messages: ChatMessage[]): ChatMessage[] {
  return messages.slice().sort(compareChatMessages);
}

function sameOrder(a: ChatMessage[], b: ChatMessage[]) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Insert or replace by id / clientMessageId so optimistic sends are not
 * duplicated when postgres_changes or catch-up arrives.
 * Always returns chronological order.
 */
export function upsertChatMessage(messages: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  if (!incoming?.id) return messages;
  const idx = findChatMessageIndex(messages, incoming);
  if (idx < 0) {
    return sortChatMessagesChronologically([...messages, incoming]);
  }

  const prev = messages[idx]!;
  const merged: ChatMessage = {
    ...prev,
    ...incoming,
    id: incoming.id || prev.id,
    clientMessageId: incoming.clientMessageId ?? prev.clientMessageId ?? incoming.id,
    seq: incoming.seq ?? prev.seq,
    createdAt: incoming.createdAt ?? prev.createdAt,
    // Keep a local preview URI until the uploaded URL lands.
    uri: incoming.uri || prev.uri,
    fileName: incoming.fileName ?? prev.fileName,
    fileSize: incoming.fileSize ?? prev.fileSize,
    mimeType: incoming.mimeType ?? prev.mimeType,
    duration: incoming.duration ?? prev.duration,
    expiresAt: incoming.expiresAt ?? prev.expiresAt,
    replyTo: incoming.replyTo ?? prev.replyTo,
    statusReply: incoming.statusReply ?? prev.statusReply,
    status:
      incoming.status ??
      (incoming.fromMe
        ? incoming.read
          ? 'read'
          : incoming.delivered
            ? 'delivered'
            : prev.status === 'sending'
              ? 'sent'
              : prev.status
        : prev.status),
  };

  if (
    merged.id === prev.id &&
    merged.clientMessageId === prev.clientMessageId &&
    merged.text === prev.text &&
    merged.status === prev.status &&
    merged.read === prev.read &&
    merged.delivered === prev.delivered &&
    merged.uri === prev.uri &&
    merged.createdAt === prev.createdAt &&
    merged.seq === prev.seq
  ) {
    return messages;
  }

  const next = messages.slice();
  next[idx] = merged;
  const sorted = sortChatMessagesChronologically(next);
  return sameOrder(sorted, messages) ? messages : sorted;
}

export function mergeChatMessages(local: ChatMessage[], remote: ChatMessage[]): ChatMessage[] {
  let next = local.slice();
  for (const item of remote) {
    // Avoid double-sorting every iteration — sort once at the end.
    const idx = findChatMessageIndex(next, item);
    if (idx < 0) {
      next = [...next, item];
      continue;
    }
    const prev = next[idx]!;
    const merged: ChatMessage = {
      ...prev,
      ...item,
      id: item.id || prev.id,
      clientMessageId: item.clientMessageId ?? prev.clientMessageId ?? item.id,
      seq: item.seq ?? prev.seq,
      createdAt: item.createdAt ?? prev.createdAt,
      uri: item.uri || prev.uri,
      fileName: item.fileName ?? prev.fileName,
      fileSize: item.fileSize ?? prev.fileSize,
      mimeType: item.mimeType ?? prev.mimeType,
      duration: item.duration ?? prev.duration,
      expiresAt: item.expiresAt ?? prev.expiresAt,
      replyTo: item.replyTo ?? prev.replyTo,
      statusReply: item.statusReply ?? prev.statusReply,
      status:
        item.status ??
        (item.fromMe
          ? item.read
            ? 'read'
            : item.delivered
              ? 'delivered'
              : prev.status === 'sending'
                ? 'sent'
                : prev.status
          : prev.status),
    };
    next = next.slice();
    next[idx] = merged;
  }
  return sortChatMessagesChronologically(next);
}
