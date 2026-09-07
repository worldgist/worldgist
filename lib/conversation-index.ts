import type { ChatItem } from '@/constants/chats';

type PeerConversation = {
  conversationId: string;
  chat: ChatItem;
};

const byPeer = new Map<string, PeerConversation>();

/** Keep a peer → conversation map so Message opens an existing thread instantly. */
export function syncConversationIndex(chats: ChatItem[]) {
  byPeer.clear();
  for (const chat of chats) {
    if (chat.isGroup) continue;
    const peer = chat.peerUserId?.trim();
    if (!peer || !chat.id) continue;
    byPeer.set(peer, { conversationId: chat.id, chat });
  }
}

export function rememberConversationForPeer(
  peerUserId: string,
  conversationId: string,
  chat?: Partial<ChatItem>,
) {
  const peer = peerUserId.trim();
  const id = conversationId.trim();
  if (!peer || !id) return;
  const prev = byPeer.get(peer);
  byPeer.set(peer, {
    conversationId: id,
    chat: {
      ...(prev?.chat ?? {}),
      id,
      peerUserId: peer,
      name: chat?.name ?? prev?.chat.name ?? 'Chat',
      preview: chat?.preview ?? prev?.chat.preview ?? '',
      time: chat?.time ?? prev?.chat.time ?? '',
      initials: chat?.initials ?? prev?.chat.initials ?? '?',
      color: chat?.color ?? prev?.chat.color ?? '#7B4DFF',
      verified: chat?.verified ?? prev?.chat.verified,
      avatarUri: chat?.avatarUri ?? prev?.chat.avatarUri,
      about: chat?.about ?? prev?.chat.about,
    } as ChatItem,
  });
}

export function findConversationForPeer(peerUserId?: string | null): PeerConversation | null {
  const peer = (peerUserId ?? '').trim();
  if (!peer) return null;
  return byPeer.get(peer) ?? null;
}
