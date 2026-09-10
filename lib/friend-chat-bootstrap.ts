import { ensureContact } from '@/lib/contacts-api';
import { setConversationCache } from '@/lib/conversation-cache';
import { bumpInboxRefresh } from '@/lib/inbox-refresh';
import { fetchConversations, startDirectConversation } from '@/lib/live-chat';
import { logError } from '@/lib/log';
import { isLivePostId } from '@/lib/post-id';
import { isSupabaseConfigured } from '@/lib/supabase';

/**
 * After a friend request is accepted, create/open the DM and refresh Chats
 * so the new friend shows up in the inbox immediately.
 */
export async function bootstrapFriendChat(
  peerUserId: string,
  options?: { displayName?: string },
): Promise<string | null> {
  if (!isSupabaseConfigured || !isLivePostId(peerUserId)) return null;
  try {
    await ensureContact({
      contactUserId: peerUserId,
      displayName: options?.displayName,
      source: 'manual',
    });
    const conversationId = await startDirectConversation(peerUserId);
    const next = await fetchConversations();
    setConversationCache(next);
    bumpInboxRefresh();
    return conversationId;
  } catch (error) {
    logError('api', error, { action: 'bootstrap_friend_chat' });
    bumpInboxRefresh();
    return null;
  }
}
