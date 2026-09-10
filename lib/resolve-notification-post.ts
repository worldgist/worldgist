import type { AppNotification } from '@/constants/notifications';
import { fetchPostCard } from '@/lib/posts-api';
import { isLivePostId } from '@/lib/post-id';
import { getNewsById } from '@/constants/news';

export type NotificationPostTarget = {
  postId: string;
  /** Comment to scroll to (parent comment for replies; the comment itself for top-level comments). */
  focusCommentId?: string;
  /** Nested reply to highlight under the focused comment. */
  highlightReplyId?: string;
};

/**
 * Resolve where a post-related notification should open (Facebook-style).
 * Reply notifications store the reply post id — walk up to the root feed post and
 * focus the parent comment (the one before the reply).
 */
export async function resolveNotificationPostTarget(
  item: AppNotification,
): Promise<NotificationPostTarget | null> {
  const storedRoot = item.postId;
  if (!storedRoot) return null;

  if (item.parentCommentId || item.commentId) {
    return {
      postId: storedRoot,
      focusCommentId: item.parentCommentId ?? item.commentId,
      highlightReplyId: item.replyId,
    };
  }

  if (!isLivePostId(storedRoot)) {
    // Seed / offline: postId is already the root feed id when comment ids are absent.
    return { postId: storedRoot };
  }

  const start = await fetchPostCard(storedRoot);
  if (!start) {
    const seeded = getNewsById(storedRoot);
    return seeded ? { postId: storedRoot } : { postId: storedRoot };
  }

  // Liked / opened a root post directly.
  if (!start.replyToId) {
    return { postId: start.id };
  }

  // start is a comment or nested reply.
  const replyId = start.id;
  const immediateParentId = start.replyToId;
  const parent = await fetchPostCard(immediateParentId);

  if (!parent) {
    return { postId: immediateParentId, focusCommentId: replyId };
  }

  // Parent is the root post → this notification is a top-level comment.
  if (!parent.replyToId) {
    return {
      postId: parent.id,
      focusCommentId: replyId,
    };
  }

  // Parent is a comment → focus that comment, highlight the new reply (Facebook).
  let rootId = parent.replyToId;
  let cursor = await fetchPostCard(rootId);
  let safety = 0;
  while (cursor?.replyToId && safety < 12) {
    rootId = cursor.replyToId;
    cursor = await fetchPostCard(rootId);
    safety += 1;
  }
  if (cursor?.id) rootId = cursor.id;

  return {
    postId: rootId,
    focusCommentId: parent.id,
    highlightReplyId: replyId,
  };
}
