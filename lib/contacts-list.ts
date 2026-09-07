import type { ContactPerson } from '@/components/contacts/contact-row';
import type { ChatItem } from '@/constants/chats';
import type { SavedContact } from '@/lib/contacts-api';
import { initialsFromName } from '@/lib/profile-format';

export function savedContactToPerson(row: SavedContact): ContactPerson {
  return {
    id: row.id,
    peerUserId: row.id,
    conversationId: row.conversation_id ?? undefined,
    name: row.name,
    handle: row.handle,
    initials: row.initials || initialsFromName(row.name),
    color: row.color || '#7B4DFF',
    avatarUri: row.avatar ?? undefined,
    verified: row.verified,
    source: 'saved',
    savedNote: row.note ?? undefined,
    customName: row.custom_name ?? undefined,
  };
}

export function chatToContactPerson(
  chat: ChatItem,
  displayName: (fallback: string, conversationId?: string | null, peerUserId?: string | null) => string,
): ContactPerson | null {
  if (chat.isGroup) return null;
  const peer = chat.peerUserId || chat.id;
  return {
    id: peer,
    peerUserId: peer,
    conversationId: chat.id,
    name: displayName(chat.name, chat.id, peer),
    initials: chat.initials,
    color: chat.color,
    avatarUri: chat.avatarUri,
    verified: chat.verified,
    lastSeen: chat.lastSeen,
    source: 'chat',
  };
}

export function mergeSavedAndChatContacts(
  saved: SavedContact[],
  chats: ChatItem[],
  displayName: (fallback: string, conversationId?: string | null, peerUserId?: string | null) => string,
): ContactPerson[] {
  const byPeer = new Map<string, ContactPerson>();

  for (const row of saved) {
    byPeer.set(row.id, savedContactToPerson(row));
  }

  for (const chat of chats) {
    const contact = chatToContactPerson(chat, displayName);
    if (!contact) continue;
    const peer = contact.peerUserId || contact.id;
    const existing = byPeer.get(peer);
    if (!existing) {
      byPeer.set(peer, contact);
      continue;
    }
    byPeer.set(peer, {
      ...existing,
      conversationId: existing.conversationId || contact.conversationId,
      lastSeen: contact.lastSeen ?? existing.lastSeen,
      avatarUri: existing.avatarUri || contact.avatarUri,
      verified: existing.verified ?? contact.verified,
      source: existing.source === 'saved' ? 'saved' : contact.source,
    });
  }

  return [...byPeer.values()];
}
