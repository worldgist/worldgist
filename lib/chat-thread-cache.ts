import type { ContactPerson } from '@/components/contacts/contact-row';
import { BLANK_ACCOUNT, type PublicAccount } from '@/constants/accounts';
import type { ChatItem } from '@/constants/chats';
import { accountFromContact } from '@/lib/contact-to-account';
import { normalizeHandle } from '@/lib/profile-format';

export type ChatThreadSnapshot = {
  routeId: string;
  peerUserId: string;
  chat: ChatItem;
  account?: PublicAccount | null;
  pending?: boolean;
};

const snapshots = new Map<string, ChatThreadSnapshot>();

function snapshotKeys(data: ChatThreadSnapshot) {
  const keys = new Set<string>();
  const peer = data.peerUserId.trim();
  const routeId = data.routeId.trim();
  const chatId = data.chat.id.trim();
  if (routeId) keys.add(routeId);
  if (peer) {
    keys.add(peer);
    keys.add(`new-${peer}`);
  }
  if (chatId) keys.add(chatId);
  return keys;
}

export function primeChatThreadSnapshot(data: ChatThreadSnapshot) {
  for (const key of snapshotKeys(data)) {
    snapshots.set(key, data);
  }
}

export function getChatThreadSnapshot(routeId?: string | null, peerUserId?: string | null) {
  const id = (routeId ?? '').trim();
  const peer = (peerUserId ?? '').trim();
  if (id && snapshots.has(id)) return snapshots.get(id)!;
  if (peer) {
    if (snapshots.has(peer)) return snapshots.get(peer)!;
    if (snapshots.has(`new-${peer}`)) return snapshots.get(`new-${peer}`)!;
  }
  return null;
}

/** Build a profile card from list/contact preview so the chat header renders instantly. */
export function accountFromChatItem(chat: ChatItem): PublicAccount | null {
  const peerId = (chat.peerUserId ?? chat.id).trim();
  if (!peerId || !chat.name.trim()) return null;
  const handle =
    chat.about?.trim() ||
    normalizeHandle(chat.name.replace(/[^A-Za-z0-9]/g, '')) ||
    `@user${peerId.replace(/-/g, '').slice(0, 8)}`;
  return {
    ...BLANK_ACCOUNT,
    id: peerId,
    supabaseId: peerId,
    name: chat.name,
    handle,
    initials: chat.initials,
    color: chat.color,
    verified: chat.verified,
    avatarUri: chat.avatarUri,
  };
}

export function chatItemFromContact(contact: ContactPerson, conversationId?: string): ChatItem {
  const peer = contact.peerUserId || contact.id;
  return {
    id: conversationId ?? peer,
    name: contact.name,
    preview: '',
    time: '',
    initials: contact.initials,
    color: contact.color,
    verified: contact.verified,
    avatarUri: contact.avatarUri,
    peerUserId: peer,
    about: contact.handle,
  };
}

export function openChatThreadInputFromContact(contact: ContactPerson, conversationId?: string) {
  const peer = contact.peerUserId || contact.id;
  return {
    conversationId,
    peerUserId: peer,
    chat: chatItemFromContact(contact, conversationId),
    account: accountFromContact(contact),
    pending: !conversationId,
  };
}
