import type { AppNotification } from '@/constants/notifications';
import { isPostNotificationKind } from '@/constants/notifications';
import { chatThreadParams, openAccount } from '@/lib/open-account';
import { isLivePostId } from '@/lib/post-id';
import { resolveNotificationPostTarget } from '@/lib/resolve-notification-post';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { router } from 'expo-router';

async function conversationFromMessage(messageId: string) {
  if (!isSupabaseConfigured || !isLivePostId(messageId)) return null;
  const { data, error } = await supabase
    .from('messages')
    .select('conversation_id')
    .eq('id', messageId)
    .maybeSingle();
  if (error || !data?.conversation_id) return null;
  return String(data.conversation_id);
}

type OpenNotificationOptions = {
  openStatus?: (actorId: string) => boolean;
};

/**
 * Navigate to the best destination for a notification.
 * Caller is responsible for marking the item read.
 */
export async function openNotificationDestination(
  item: AppNotification,
  options: OpenNotificationOptions = {},
) {
  if (item.kind === 'message') {
    let chatId = item.chatId;
    if (!chatId && item.messageId) {
      chatId = (await conversationFromMessage(item.messageId)) ?? undefined;
    }
    if (chatId) {
      router.push(chatThreadParams(chatId, item.actorId));
      return;
    }
    openAccount(item.actorId);
    return;
  }

  if (item.kind === 'story') {
    if (options.openStatus?.(item.actorId)) return;
    openAccount(item.actorId);
    return;
  }

  if (isPostNotificationKind(item.kind) || item.postId) {
    if (item.postId) {
      const target = await resolveNotificationPostTarget(item);
      if (target?.postId) {
        router.push({
          pathname: '/news/[id]',
          params: {
            id: target.postId,
            ...(target.focusCommentId ? { commentId: target.focusCommentId } : {}),
            ...(target.highlightReplyId ? { replyId: target.highlightReplyId } : {}),
          },
        });
        return;
      }
    }
    if (item.actorId) {
      openAccount(item.actorId);
      return;
    }
    router.push('/notifications');
    return;
  }

  if (item.actorId) {
    openAccount(item.actorId);
    return;
  }

  router.push('/notifications');
}
