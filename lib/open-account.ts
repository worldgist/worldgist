import { accountForChat, type PublicAccount } from '@/constants/accounts';
import { isLivePostId } from '@/lib/post-id';
import {
  clearChatContactSnapshot,
  getChatContactSnapshot,
  primeChatContactSnapshot,
  type ChatContactSnapshot,
} from '@/lib/chat-contact-cache';
import type { ChatItem } from '@/constants/chats';
import {
  accountFromChatItem,
  getChatThreadSnapshot,
  primeChatThreadSnapshot,
  type ChatThreadSnapshot,
} from '@/lib/chat-thread-cache';
import { findConversationForPeer } from '@/lib/conversation-index';
import { primeProfileSnapshot } from '@/lib/profile-open-cache';
import { router } from 'expo-router';
import { Alert } from 'react-native';

export function routeParamId(value?: string | string[] | null) {
  const raw = Array.isArray(value) ? value[0] : value;
  return String(raw ?? '').trim();
}

export function openAccount(id?: string | null, preview?: PublicAccount | null) {
  if (!id) return;
  if (preview) primeProfileSnapshot(preview);
  if (id === 'me') {
    router.push('/profile');
    return;
  }
  router.navigate({ pathname: '/user/[id]', params: { id } });
}

export { primeProfileSnapshot, getProfileSnapshot, clearProfileSnapshot } from '@/lib/profile-open-cache';
export {
  accountFromChatItem,
  primeChatThreadSnapshot,
  getChatThreadSnapshot,
  chatItemFromContact,
  openChatThreadInputFromContact,
} from '@/lib/chat-thread-cache';

let openingChatThreadKey: string | null = null;
let openingChatThreadTimer: ReturnType<typeof setTimeout> | null = null;

/** Open a chat thread immediately using list/contact preview data. */
export function openChatThread(input: {
  conversationId?: string | null;
  peerUserId: string;
  chat: ChatItem;
  account?: PublicAccount | null;
  pending?: boolean;
}) {
  const peer = input.peerUserId.trim();
  if (!peer) return;

  let conversationId = input.conversationId?.trim();
  let pending = input.pending ?? !conversationId;
  let chat = input.chat;

  if (!conversationId) {
    const existing = findConversationForPeer(peer);
    if (existing) {
      conversationId = existing.conversationId;
      pending = false;
      chat = {
        ...existing.chat,
        ...chat,
        id: conversationId,
        peerUserId: peer,
        name: chat.name || existing.chat.name,
        initials: chat.initials || existing.chat.initials,
        color: chat.color || existing.chat.color,
        avatarUri: chat.avatarUri ?? existing.chat.avatarUri,
        verified: chat.verified ?? existing.chat.verified,
        about: chat.about ?? existing.chat.about,
        preview: existing.chat.preview || chat.preview,
        time: existing.chat.time || chat.time,
      };
    }
  }

  const routeId = conversationId && !pending ? conversationId : `new-${peer}`;

  if (openingChatThreadKey === routeId) return;
  openingChatThreadKey = routeId;
  if (openingChatThreadTimer) clearTimeout(openingChatThreadTimer);
  openingChatThreadTimer = setTimeout(() => {
    openingChatThreadKey = null;
    openingChatThreadTimer = null;
  }, 500);

  const primed: ChatThreadSnapshot = {
    routeId,
    peerUserId: peer,
    chat: {
      ...chat,
      id: conversationId ?? chat.id,
      peerUserId: peer,
    },
    account: input.account ?? accountFromChatItem(chat) ?? null,
    pending,
  };
  primeChatThreadSnapshot(primed);

  if (conversationId && !pending) {
    router.navigate(chatThreadParams(conversationId, peer));
    return;
  }
  router.navigate({
    pathname: '/chat/[id]',
    params: { id: routeId, peer, new: '1' },
  });
}

let openingChatInfoId: string | null = null;
let openingChatInfoTimer: ReturnType<typeof setTimeout> | null = null;

/** Chat contact sheet: shared media, calls, chat settings — not the social profile. */
export function openChatInfo(
  conversationId?: string | null,
  peerUserId?: string | null,
  preview?: Omit<ChatContactSnapshot, 'conversationId'>,
) {
  if (!conversationId) return;
  if (openingChatInfoId === conversationId) return;

  openingChatInfoId = conversationId;
  if (openingChatInfoTimer) clearTimeout(openingChatInfoTimer);
  openingChatInfoTimer = setTimeout(() => {
    openingChatInfoId = null;
    openingChatInfoTimer = null;
  }, 500);

  if (preview) {
    primeChatContactSnapshot({ conversationId, ...preview });
  }
  const peer = livePeerUserId(peerUserId, conversationId);
  router.navigate({
    pathname: '/contact/[id]',
    params: peer ? { id: conversationId, peer } : { id: conversationId },
  });
}

export { primeChatContactSnapshot, getChatContactSnapshot, clearChatContactSnapshot };

export function chatThreadParams(conversationId: string, peerUserId?: string | null) {
  const peer = livePeerUserId(peerUserId, conversationId);
  return peer
    ? { pathname: '/chat/[id]' as const, params: { id: conversationId, peer } }
    : { pathname: '/chat/[id]' as const, params: { id: conversationId } };
}

export function livePeerUserId(value?: string | null, conversationId?: string | null) {
  const id = (value ?? '').trim();
  if (!id || id === 'me' || id === conversationId || !isLivePostId(id)) return null;
  return id;
}

function seedChatProfileId(options: {
  peerUserId?: string | null;
  conversationId?: string | null;
}) {
  const seed = accountForChat(options.peerUserId || options.conversationId);
  if (!seed?.id || seed.id === options.conversationId) return null;
  return seed.id;
}

export function chatPeerProfileId(options: {
  peerUserId?: string | null;
  conversationId?: string | null;
}) {
  return livePeerUserId(options.peerUserId, options.conversationId) ?? seedChatProfileId(options);
}

async function resolveLivePeerUserId(conversationId: string) {
  const { isSupabaseConfigured, supabase } = await import('@/lib/supabase');
  if (!isSupabaseConfigured) return null;
  const { data } = await supabase.auth.getUser();
  const myId = data.user?.id;
  if (!myId) return null;
  const { fetchConversationPeer } = await import('@/lib/live-chat');
  return fetchConversationPeer(conversationId, myId);
}

/**
 * From chat surfaces: open the chat contact page (media shared, chat controls).
 * Pass social: true to open the full Worldgist profile with followers instead.
 */
export async function openChatPeerProfile(options: {
  peerUserId?: string | null;
  conversationId?: string | null;
  isGroup?: boolean;
  social?: boolean;
}) {
  if (!options.social && options.conversationId) {
    openChatInfo(options.conversationId);
    return;
  }
  if (options.isGroup) {
    openChatInfo(options.conversationId);
    return;
  }
  if (options.peerUserId === 'me') {
    router.push('/profile');
    return;
  }
  let userId = chatPeerProfileId(options);
  if (!userId && options.conversationId && isLivePostId(options.conversationId)) {
    try {
      userId = await resolveLivePeerUserId(options.conversationId);
    } catch {
      userId = null;
    }
  }
  if (userId) {
    openAccount(userId);
    return;
  }
  Alert.alert('Profile', 'This profile is not available.');
}
