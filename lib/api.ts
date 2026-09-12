import type { PublicAccount } from '@/constants/accounts';
import type { ChatMessage } from '@/constants/chats';
import type { FeedTab } from '@/constants/feed';
import type { AppNotification } from '@/constants/notifications';
import { BELL_EXCLUDED_KINDS, isBellNotificationKind } from '@/constants/notifications';
import type { NewsPost } from '@/constants/news';
import { empty, fail, ok, runMutation, runQuery, withRetry, type ApiResult, type FeedPagePayload, type Paginated } from '@/lib/api-result';
import { attachNotificationActors } from '@/lib/notification-actors';
import { dbNotificationToApp } from '@/lib/realtime';
import type { FeedCursor } from '@/lib/feed-cache';
import { fetchLiveMessages } from '@/lib/live-chat';
import { insertLiveMessage } from '@/lib/send-live-message';
import { isLivePostId } from '@/lib/post-id';
import {
  createLivePost,
  deleteLivePost,
  fetchFeedPage,
  fetchPostCard,
  toggleLiveLike,
  toggleLiveRepost,
  type CreateLivePostInput,
} from '@/lib/posts-api';
import {
  acceptFriendRequest,
  acceptIncomingFromUser,
  cancelFriendRequest,
  declineFriendRequest,
  declineIncomingFromUser,
  sendFriendRequest,
  unfriendUser,
  type FriendshipState,
} from '@/lib/friends-api';
import { fetchProfileCard } from '@/lib/profile-api';
import { getSearchProvider } from '@/lib/search';
import type { HashtagSearchHit, SearchPage, TopicSearchHit } from '@/lib/search';
import { sessionUserId } from '@/lib/session';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  CACHE_TTL_SEC,
  invalidateNotificationsUnread,
  notificationsUnreadKey,
  withCache,
} from '@/lib/upstash-cache';

export type { ApiResult, Paginated } from '@/lib/api-result';
export type { CreateLivePostInput };

function asPage(
  items: NewsPost[],
  cursor: FeedCursor,
  hasMore: boolean,
  reactions?: { id: string; liked: boolean; saved: boolean }[],
): FeedPagePayload {
  return { items, nextCursor: cursor, hasMore, reactions };
}

export async function getHomeFeed(
  tab: FeedTab = 'for-you',
  cursor: FeedCursor = null,
  limit?: number,
  options?: { bypassCache?: boolean },
) {
  return runQuery(
    async () => {
      const page = await fetchFeedPage(tab, cursor, limit, options);
      return asPage(page.items, page.cursor, page.hasMore, page.reactions);
    },
    'Could not load the feed.',
    { action: 'home_feed', tab },
  );
}

export async function getForYouFeed(cursor: FeedCursor = null, limit?: number) {
  return getHomeFeed('for-you', cursor, limit);
}

export async function getFollowingFeed(cursor: FeedCursor = null, limit?: number) {
  return getHomeFeed('following', cursor, limit);
}

export async function getPost(postId: string): Promise<ApiResult<NewsPost>> {
  if (!isLivePostId(postId)) return empty();
  try {
    const post = await withRetry(() => fetchPostCard(postId));
    if (!post) return empty();
    return ok(post);
  } catch (error) {
    return fail(error, 'Could not load that post.');
  }
}

export async function createPost(_userId: string, input: CreateLivePostInput) {
  return runMutation(() => createLivePost(input), 'Could not publish that post.');
}

export async function deletePost(postId: string) {
  return runMutation(async () => {
    await deleteLivePost(postId);
    return { id: postId };
  }, 'Could not delete that post.');
}

async function setLiked(postId: string, liked: boolean) {
  const first = await toggleLiveLike(postId);
  if (first.liked === liked) return first;
  return toggleLiveLike(postId);
}

export async function likePost(postId: string) {
  return runMutation(() => setLiked(postId, true), 'Could not like that post.');
}

export async function unlikePost(postId: string) {
  return runMutation(() => setLiked(postId, false), 'Could not unlike that post.');
}

export async function repostPost(postId: string) {
  return runMutation(() => toggleLiveRepost(postId), 'Could not repost.');
}

export async function followUser(userId: string): Promise<ApiResult<FriendshipState>> {
  return runMutation(() => sendFriendRequest(userId), 'Could not send that friend request.');
}

export async function unfollowUser(userId: string): Promise<ApiResult<FriendshipState>> {
  return runMutation(() => unfriendUser(userId), 'Could not remove that friend.');
}

export async function confirmFriendRequest(requestId: string): Promise<ApiResult<FriendshipState>> {
  return runMutation(() => acceptFriendRequest(requestId), 'Could not confirm that friend request.');
}

export async function confirmFriendRequestFromUser(userId: string): Promise<ApiResult<FriendshipState>> {
  return runMutation(() => acceptIncomingFromUser(userId), 'Could not confirm that friend request.');
}

export async function deleteFriendRequest(requestId: string): Promise<ApiResult<FriendshipState>> {
  return runMutation(() => declineFriendRequest(requestId), 'Could not update that friend request.');
}

export async function deleteFriendRequestFromUser(userId: string): Promise<ApiResult<FriendshipState>> {
  return runMutation(() => declineIncomingFromUser(userId), 'Could not update that friend request.');
}

export async function cancelOutgoingFriendRequest(userId: string): Promise<ApiResult<FriendshipState>> {
  return runMutation(() => cancelFriendRequest(userId), 'Could not cancel that friend request.');
}

export async function getProfile(userId: string): Promise<ApiResult<PublicAccount>> {
  if (!userId) return empty();
  try {
    const account = await withRetry(() => fetchProfileCard(userId));
    if (!account) return empty();
    return ok(account);
  } catch (error) {
    return fail(error, 'Could not load that profile.');
  }
}

function mapNotificationRows(rows: Record<string, unknown>[]) {
  return rows.map((row) => dbNotificationToApp(row)).filter((item): item is AppNotification => Boolean(item));
}

async function listNotificationsFromTable(limit: number) {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, recipient_id, actor_id, kind, post_id, message_id, read_at, created_at, messages(conversation_id)')
    .not('kind', 'in', `(${BELL_EXCLUDED_KINDS.join(',')})`)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  const rows = (data ?? []).map((row) => {
    const record = row as Record<string, unknown>;
    const messages = record.messages as { conversation_id?: string } | null | undefined;
    return {
      ...record,
      conversation_id: messages?.conversation_id ?? null,
    };
  });
  const mapped = mapNotificationRows(rows).filter((item) => isBellNotificationKind(item.kind));
  return attachNotificationActors(mapped);
}

export async function markAllNotificationsRead() {
  if (!isSupabaseConfigured) return { updated: 0 };
  const { data, error } = await supabase.rpc('mark_all_notifications_read');
  if (!error && data) {
    const payload = data as { updated?: number };
    const userId = await sessionUserId();
    if (userId) void invalidateNotificationsUnread(userId);
    return { updated: payload.updated ?? 0 };
  }
  if (error && !isMissingRpc(error)) throw error;
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error('Sign in to continue.');
  const { error: updateError, count } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() }, { count: 'exact' })
    .eq('recipient_id', userId)
    .is('read_at', null);
  if (updateError) throw updateError;
  if (userId) void invalidateNotificationsUnread(userId);
  return { updated: count ?? 0 };
}

export async function markNotificationRead(id: string, read = true) {
  if (!isSupabaseConfigured || !isLivePostId(id)) return;
  const { error } = await supabase.rpc('mark_notification_read', { p_id: id, p_read: read });
  if (!error) {
    const userId = await sessionUserId();
    if (userId) void invalidateNotificationsUnread(userId);
    return;
  }
  if (!isMissingRpc(error)) throw error;
  const { error: updateError } = await supabase
    .from('notifications')
    .update({ read_at: read ? new Date().toISOString() : null })
    .eq('id', id);
  if (updateError) throw updateError;
  const userId = await sessionUserId();
  if (userId) void invalidateNotificationsUnread(userId);
}

export async function getUnreadNotificationCount(options?: { bypass?: boolean }) {
  if (!isSupabaseConfigured) return 0;
  const userId = await sessionUserId();
  if (!userId) return 0;
  return withCache(
    notificationsUnreadKey(userId),
    CACHE_TTL_SEC.notificationsUnread,
    async () => {
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', userId)
        .not('kind', 'in', `(${BELL_EXCLUDED_KINDS.join(',')})`)
        .is('read_at', null);
      if (error) return 0;
      return count ?? 0;
    },
    { bypass: options?.bypass },
  );
}

export async function getNotifications(limit = 20): Promise<ApiResult<Paginated<AppNotification>>> {
  return runQuery(async () => {
    if (!isSupabaseConfigured) return { items: [] as AppNotification[], nextCursor: null, hasMore: false };
    const { data, error } = await supabase.rpc('list_notifications', { p_limit: limit });
    if (error) {
      if (!isMissingRpc(error)) throw error;
      const items = await listNotificationsFromTable(limit);
      return { items, nextCursor: null, hasMore: false };
    }
    const payload = data as
      | Record<string, unknown>[]
      | { data?: Record<string, unknown>[]; nextCursor?: string | null; next_cursor?: string | null };
    const rows = Array.isArray(payload) ? payload : (payload.data ?? []);
    const mapped = mapNotificationRows(rows).filter((item) => isBellNotificationKind(item.kind));
    const items = await attachNotificationActors(mapped);
    const nextCursor = Array.isArray(payload) ? null : (payload.nextCursor ?? payload.next_cursor ?? null);
    return { items, nextCursor, hasMore: Boolean(nextCursor) };
  }, 'Could not load notifications.');
}

export async function getMessages(conversationId: string, myId: string): Promise<ApiResult<ChatMessage[]>> {
  if (!isLivePostId(conversationId) || !myId) return empty();
  return runQuery(() => fetchLiveMessages(conversationId, myId), 'Could not load messages.');
}

export async function sendMessage(input: {
  conversationId: string;
  senderId: string;
  body: string;
  mediaUrl?: string;
  mediaKind?: 'image' | 'video' | 'audio' | 'file';
  id?: string;
  clientMessageId?: string;
}) {
  return runMutation(() => insertLiveMessage(input), 'Could not send that message.');
}

export async function searchPosts(query: string, limit = 12): Promise<ApiResult<NewsPost[]>> {
  const q = query.trim();
  if (q.length < 2) return empty();
  return runQuery(async () => {
    const items = await getSearchProvider().searchPosts(q, limit);
    if (!items.length) return [] as NewsPost[];
    return items;
  }, 'Could not search posts.');
}

export async function searchUsers(query: string, limit = 12): Promise<ApiResult<PublicAccount[]>> {
  const q = query.trim();
  if (q.length < 2) return empty();
  return runQuery(async () => {
    const items = await getSearchProvider().searchUsers(q, limit);
    if (!items.length) return [] as PublicAccount[];
    return items;
  }, 'Could not search people.');
}

export async function searchHashtags(query: string, limit = 12): Promise<ApiResult<HashtagSearchHit[]>> {
  const q = query.trim();
  if (q.length < 1) return empty();
  return runQuery(async () => {
    const items = await getSearchProvider().searchHashtags(q, limit);
    if (!items.length) return [] as HashtagSearchHit[];
    return items;
  }, 'Could not search hashtags.');
}

export async function searchTopics(query: string, limit = 12): Promise<ApiResult<TopicSearchHit[]>> {
  return runQuery(async () => {
    const items = await getSearchProvider().searchTopics(query.trim(), limit);
    if (!items.length) return [] as TopicSearchHit[];
    return items;
  }, 'Could not search topics.');
}

export async function searchAll(query: string, limit = 8): Promise<ApiResult<SearchPage>> {
  const q = query.trim();
  if (q.length < 1) return empty();
  return runQuery(() => getSearchProvider().search({ query: q, limit }), 'Could not search Worldgist.');
}

export function unwrap<T>(result: ApiResult<T>, fallback?: T): T | undefined {
  if (result.status === 'success') return result.data;
  if (result.status === 'empty') return fallback;
  return fallback;
}
