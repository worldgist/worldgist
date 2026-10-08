import type { FeedTab } from '@/constants/feed';
import { LIVE_FEED_PAGE_SIZE } from '@/constants/feed';
import type { NewsPost, PostAudience } from '@/constants/news';
import type { FeedCursor } from '@/lib/feed-cache';
import { withRetry } from '@/lib/api-result';
import { logError } from '@/lib/log';
import { isTimeoutError } from '@/lib/errors';
import { mediaInsertRow, preparePostMedia } from '@/lib/media';
import { startTimer } from '@/lib/metrics';
import { createId } from '@/lib/post-id';
import { mapPostCard, uniqueById, type PostCardJson } from '@/lib/posts-map';
import { requireSession, sessionUserId } from '@/lib/session';
import { isBrokenRpc, isMissingRpc, isSupabaseConfigured, rpcTimed, supabase, timeoutError } from '@/lib/supabase';
import {
  CACHE_TTL_SEC,
  commentsCacheKey,
  commentsPageFromCursor,
  feedCacheKey,
  invalidateFeedCaches,
  invalidatePostCaches,
  invalidateProfileCache,
  invalidateTrendingCaches,
  postCacheKey,
  newsListKey,
  trendingCacheKey,
  withCache,
} from '@/lib/upstash-cache';
import { utf8ToBase64, validatePostBody, validatePostLocation } from '@/lib/validate';

export type CreateLivePostInput = {
  text: string;
  audience: PostAudience;
  location?: string;
  media: { type: 'image' | 'video'; uri: string }[];
  replyToId?: string;
  quoteOfId?: string;
};

// Worldgist Feed API: home_feed reads a precomputed timeline cache (fan-out-on-write
// for normal accounts, celebrity outbox + fan-out-on-read above 10k followers),
// then a short-TTL page cache. It does not rebuild the whole feed on each open.
const FEED_RPC_MS = 8_000;
let skipHomeFeedUntil = 0;

function emptyFeedPage(cursor: FeedCursor = null) {
  return {
    items: [] as ReturnType<typeof mapPostCard>[],
    hasMore: false,
    cursor,
    reactions: [] as { id: string; liked: boolean; saved: boolean }[],
  };
}

function packFeed(cards: PostCardJson[], viewerId: string | null, cursor: FeedCursor, hasMore: boolean) {
  const mapped = cards.filter(Boolean).map((card) => mapPostCard(card, viewerId));
  return {
    items: mapped,
    hasMore,
    cursor,
    reactions: cards.filter(Boolean).map((card) => ({
      id: card.id,
      liked: Boolean(card.viewer_liked),
      saved: Boolean(card.viewer_bookmarked),
    })),
  };
}

async function fetchFeedFromTable(limit: number, viewerId: string | null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FEED_RPC_MS);
  try {
    const { data, error } = await supabase
      .from('posts')
      .select('id')
      .is('deleted_at', null)
      .in('kind', ['post', 'quote'])
      .order('created_at', { ascending: false })
      .limit(limit)
      .abortSignal(controller.signal);
    if (error) throw error;
    const ids = (data ?? []).map((row) => row.id as string).filter(Boolean);
    if (!ids.length) return emptyFeedPage();
    const cards = await rpcTimed('post_cards', { p_ids: ids }, FEED_RPC_MS);
    if (cards.error || !cards.data) return emptyFeedPage();
    return packFeed(cards.data as PostCardJson[], viewerId, null, ids.length >= limit);
  } catch (error) {
    if (controller.signal.aborted || isTimeoutError(error)) throw timeoutError();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchFeedPage(
  tab: FeedTab,
  cursor: FeedCursor = null,
  limit = LIVE_FEED_PAGE_SIZE,
  options?: { bypassCache?: boolean },
) {
  if (!isSupabaseConfigured) return emptyFeedPage(cursor);
  const done = startTimer();
  const rpcTab = tab === 'for-you' ? 'for_you' : tab;
  const viewerId = await sessionUserId();
  const useRpc = Date.now() >= skipHomeFeedUntil;

  const loadFeed = async () => {
    if (useRpc) {
      try {
        const { data, error } = await rpcTimed(
          'home_feed',
          { p_tab: rpcTab, p_cursor: cursor, p_limit: limit },
          FEED_RPC_MS,
        );
        if (!error && data) {
          const payload = data as { data?: PostCardJson[]; nextCursor?: string | null; next_cursor?: string | null };
          const cards = (payload.data ?? []).filter(Boolean);
          done('feed.generate', { tab: rpcTab, source: 'home_feed' });
          return packFeed(cards, viewerId, payload.nextCursor ?? payload.next_cursor ?? null, Boolean(payload.nextCursor ?? payload.next_cursor));
        }
      } catch (caught) {
        if (isTimeoutError(caught)) skipHomeFeedUntil = Date.now() + 45_000;
      }
    }

    try {
      const page = await fetchFeedFromTable(limit, viewerId);
      done('feed.generate', { tab: rpcTab, source: 'posts' });
      return page;
    } catch {
      done('feed.generate', { tab: rpcTab, source: 'failed' });
      return emptyFeedPage(cursor);
    }
  };

  if (viewerId) {
    const key = feedCacheKey(viewerId, rpcTab, cursor, limit);
    return withCache(key, CACHE_TTL_SEC.feed, loadFeed, { bypass: options?.bypassCache });
  }
  return loadFeed();
}

export async function fetchPostCard(postId: string) {
  if (!isSupabaseConfigured) return null;
  const viewerId = await sessionUserId();

  return withCache(postCacheKey(postId, viewerId), CACHE_TTL_SEC.post, async () => {
    const cached = await withRetry(async () => supabase.rpc('cached_post_card', { p_post_id: postId }));
    if (!cached.error && cached.data) {
      return mapPostCard(cached.data as PostCardJson, viewerId);
    }
    const { data, error } = await supabase.rpc('post_card', { p_post_id: postId });
    if (error || !data) return null;
    return mapPostCard(data as PostCardJson, viewerId);
  });
}

export async function fetchReplies(postId: string, cursor: FeedCursor = null, limit = 20) {
  if (!isSupabaseConfigured) return { items: [], nextCursor: null as FeedCursor };
  const viewerId = await sessionUserId();
  const pageNum = commentsPageFromCursor(cursor);
  const key = commentsCacheKey(postId, pageNum, limit, viewerId);

  return withCache(key, CACHE_TTL_SEC.comments, async () => {
    const page = await supabase.rpc('list_replies_page', {
      p_post_id: postId,
      p_cursor: cursor,
      p_limit: limit,
    });
    if (!page.error && page.data) {
      const payload = page.data as { data?: PostCardJson[]; nextCursor?: string | null; next_cursor?: string | null };
      const cards = (payload.data ?? []).filter(Boolean);
      return {
        items: cards.map((card) => mapPostCard(card, viewerId)),
        nextCursor: payload.nextCursor ?? payload.next_cursor ?? null,
      };
    }

    const { data, error } = await supabase.rpc('list_replies', { p_post_id: postId });
    if (error || !data) return { items: [], nextCursor: null as FeedCursor };
    const items = (data as { items?: PostCardJson[] }).items ?? [];
    return {
      items: items.filter(Boolean).map((card) => mapPostCard(card, viewerId)),
      nextCursor: null as FeedCursor,
    };
  });
}

/** One RPC for root replies + nested replies (avoids N+1 on comment sheet open). */
export async function fetchReplyTree(postId: string, limit = 40) {
  if (!isSupabaseConfigured) return { items: [] as ReturnType<typeof mapPostCard>[], rootIds: [] as string[] };
  const viewerId = await sessionUserId();

  const tree = await supabase.rpc('list_reply_tree', { p_post_id: postId, p_limit: limit });
  if (!tree.error && tree.data) {
    const payload = tree.data as { data?: PostCardJson[]; root_ids?: string[] };
    const cards = (payload.data ?? []).filter(Boolean);
    const rootIds = (payload.root_ids ?? []).filter(Boolean);
    return {
      items: cards.map((card) => mapPostCard(card, viewerId)),
      rootIds,
    };
  }

  // Fallback: one page of roots only (no per-root nested fan-out).
  const page = await fetchReplies(postId, null, limit);
  return { items: page.items, rootIds: page.items.map((item) => item.id) };
}

const POST_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asPostId(value?: string | null) {
  if (!value) return null;
  const id = String(value).replace(/\0/g, '').trim();
  return POST_ID.test(id) ? id : null;
}

function asAudience(value: CreateLivePostInput['audience']): PostAudience {
  if (value === 'followers' || value === 'private') return value;
  return 'public';
}

export async function createLivePost(input: CreateLivePostInput) {
  const userId = await requireSession();
  const body = validatePostBody(input.text);
  const location = validatePostLocation(input.location);
  const audience = asAudience(input.audience);
  const replyToId = asPostId(input.replyToId);
  const quoteOfId = asPostId(input.quoteOfId);

  let id = createId();
  const { data, error } = await supabase.rpc('create_own_post', {
    p_body_b64: utf8ToBase64(body),
    p_audience: audience,
    p_location: location,
    p_reply_to_id: replyToId,
    p_quote_of_id: quoteOfId,
  });
  if (!error && data && typeof data === 'object' && 'id' in data && typeof (data as { id?: unknown }).id === 'string') {
    id = (data as { id: string }).id;
  } else if (error) {
    logError('database', error, { action: 'create_post' });
    throw error;
  } else {
    throw new Error('Could not publish that post.');
  }

  const uploaded = [];
  for (let index = 0; index < input.media.length; index += 1) {
    uploaded.push(await preparePostMedia(userId, id, input.media[index], index));
  }
  const authorId = await sessionUserId();
  // Text-only comments: return immediately so the thread can swap the optimistic
  // row. The card is warmed in the background.
  if (replyToId && uploaded.length === 0) {
    if (authorId) {
      void invalidateFeedCaches(authorId);
      void invalidateTrendingCaches();
    }
    void invalidatePostCaches(replyToId);
    void fetchPostCard(id);
    return {
      id,
      source: 'You',
      handle: '',
      authorId: 'me',
      initials: '',
      color: '#7B4DFF',
      time: 'Just now',
      headline: body,
      summary: '',
      body,
      category: 'nigeria',
      likes: 0,
      comments: 0,
      shares: 0,
      kind: 'reply',
      replyToId,
      createdAt: new Date().toISOString(),
    } satisfies NewsPost;
  }

  if (uploaded.length) {
    const { error: mediaError } = await supabase.from('post_media').insert(
      uploaded.map((item) => mediaInsertRow(id, item)),
    );
    if (mediaError) {
      logError('upload', mediaError, { action: 'post_media' });
      const fallback = await supabase.from('post_media').insert(
        uploaded.map((item) => ({
          post_id: id,
          kind: item.kind,
          url: item.url,
          sort_order: item.sort_order,
        })),
      );
      if (fallback.error) {
        logError('database', fallback.error, { action: 'post_media_fallback' });
        throw mediaError;
      }
    }
    await supabase.from('posts').update({ media_count: uploaded.length }).eq('id', id);
    void invalidatePostCaches(id);
  }

  const viewerId = await sessionUserId();
  const { data: cardData, error: cardError } = await supabase.rpc('post_card', { p_post_id: id });
  const post =
    !cardError && cardData
      ? mapPostCard(cardData as PostCardJson, viewerId)
      : await fetchPostCard(id);
  if (!post) throw new Error('Post created but could not be loaded.');
  if (authorId) {
    void invalidateFeedCaches(authorId);
    void invalidateTrendingCaches();
  }
  if (replyToId) void invalidatePostCaches(replyToId);
  return post;
}

export async function toggleLiveLike(postId: string) {
  const commentLike = await supabase.rpc('toggle_comment_like', { p_comment_id: postId });
  if (!commentLike.error && commentLike.data && typeof commentLike.data === 'object') {
    void invalidatePostCaches(postId);
    return commentLike.data as { liked: boolean; like_count: number };
  }
  const { data, error } = await supabase.rpc('toggle_post_like', { p_post_id: postId });
  if (error) {
    logError('api', error, { action: 'like', commentError: commentLike.error?.message });
    throw error;
  }
  void invalidatePostCaches(postId);
  return data as { liked: boolean; like_count: number };
}

export async function toggleLiveBookmark(postId: string) {
  const { data, error } = await supabase.rpc('toggle_post_bookmark', { p_post_id: postId });
  if (error) {
    logError('api', error, { action: 'bookmark' });
    throw error;
  }
  return data as { saved: boolean };
}

export async function recordLiveShare(postId: string) {
  const { data, error } = await supabase.rpc('record_post_share', { p_post_id: postId });
  if (error) {
    logError('api', error, { action: 'share' });
    throw error;
  }
  return data as { share_count: number };
}

export async function toggleLiveRepost(postId: string) {
  const { data, error } = await supabase.rpc('toggle_repost', { p_post_id: postId });
  if (error) {
    logError('api', error, { action: 'repost' });
    throw error;
  }
  void invalidatePostCaches(postId);
  const payload = data as { reposted: boolean; id: string; post?: PostCardJson };
  const viewerId = await sessionUserId();
  return {
    reposted: payload.reposted,
    id: payload.id,
    post: payload.post ? mapPostCard(payload.post, viewerId) : null,
  };
}

export async function deleteLivePost(postId: string) {
  const { error } = await supabase.rpc('delete_post', { p_post_id: postId });
  if (error) {
    logError('api', error, { action: 'delete_post' });
    throw error;
  }
  void invalidatePostCaches(postId);
  void invalidateTrendingCaches();
  const authorId = await sessionUserId();
  if (authorId) void invalidateFeedCaches(authorId);
}

export async function toggleLiveFollow(userId: string) {
  const { data, error } = await supabase.rpc('toggle_follow', { p_user_id: userId });
  if (error) {
    logError('api', error, { action: 'follow' });
    throw error;
  }
  // Profile UI updates locally; avoid blowing the whole feed cache on a follow.
  void invalidateProfileCache(userId);
  return data as { following: boolean };
}

export type BrowseKind = 'latest' | 'for_you' | 'photos' | 'videos' | 'sports' | 'trending' | 'news';

function asPostCards(data: unknown): PostCardJson[] {
  if (Array.isArray(data)) return data.filter(Boolean) as PostCardJson[];
  if (data && typeof data === 'object') {
    const payload = data as { data?: unknown; items?: unknown };
    if (Array.isArray(payload.data)) return payload.data.filter(Boolean) as PostCardJson[];
    if (Array.isArray(payload.items)) return payload.items.filter(Boolean) as PostCardJson[];
  }
  return [];
}

function packedBrowse(cards: PostCardJson[], viewerId: string | null) {
  const unique = uniqueById(cards.filter((card) => Boolean(card?.id)));
  return {
    items: unique.map((card) => mapPostCard(card, viewerId)),
    reactions: unique.map((card) => ({
      id: card.id,
      liked: Boolean(card.viewer_liked),
      saved: Boolean(card.viewer_bookmarked),
    })),
  };
}

async function fetchRankedPostsFromTable(limit: number, viewerId: string | null) {
  const { data, error } = await supabase
    .from('posts')
    .select('id')
    .is('deleted_at', null)
    .in('kind', ['post', 'quote'])
    .order('rank_score', { ascending: false })
    .limit(limit);
  if (error || !data?.length) {
    const page = await fetchFeedFromTable(limit, viewerId);
    return { items: uniqueById(page.items), reactions: page.reactions };
  }
  const ids = data.map((row) => row.id as string).filter(Boolean);
  const cards = await rpcTimed('post_cards', { p_ids: ids }, FEED_RPC_MS);
  if (cards.error || !cards.data) return { items: [] as ReturnType<typeof mapPostCard>[], reactions: [] };
  return packedBrowse(asPostCards(cards.data), viewerId);
}

export async function fetchBrowsePage(kind: BrowseKind = 'latest', limit = 12) {
  if (!isSupabaseConfigured) {
    return { items: [] as ReturnType<typeof mapPostCard>[], reactions: [] as { id: string; liked: boolean; saved: boolean }[] };
  }
  const viewerId = await sessionUserId();

  if (kind === 'trending') {
    try {
      const key = trendingCacheKey('global', viewerId);
      const cached = await withCache(key, CACHE_TTL_SEC.trending, async () => {
        const trending = await rpcTimed(
          'trending_feed',
          { p_region: 'global', p_cursor: null, p_limit: limit },
          FEED_RPC_MS,
        );
        const cards = asPostCards(trending.data);
        if (!trending.error && cards.length) return packedBrowse(cards, viewerId);
        return null;
      });
      if (cached) return cached;
    } catch {
      // browse_posts / table fallback below
    }
  }

  if (kind === 'latest' || kind === 'for_you') {
    const newsKind = kind === 'for_you' ? 'for_you' : 'latest';
    const key = newsListKey(newsKind, 1);
    try {
      const cached = await withCache(`${key}:v:${viewerId ?? 'anon'}:l:${limit}`, CACHE_TTL_SEC.news, async () => {
        const { data, error } = await rpcTimed('browse_posts', { p_kind: kind, p_limit: limit }, FEED_RPC_MS);
        const cards = asPostCards(data);
        if (!error && cards.length) return packedBrowse(cards, viewerId);
        return null;
      });
      if (cached) return cached;
    } catch {
      // table / feed fallback below
    }
  }

  try {
    const { data, error } = await rpcTimed('browse_posts', { p_kind: kind, p_limit: limit }, FEED_RPC_MS);
    const cards = asPostCards(data);
    if (!error && cards.length) return packedBrowse(cards, viewerId);
    if (error && !isBrokenRpc(error) && !isTimeoutError(error) && !isMissingRpc(error)) {
      logError('api', error, { action: 'browse_posts' });
    }
  } catch (error) {
    if (!isTimeoutError(error)) logError('api', error, { action: 'browse_posts' });
  }

  try {
    if (kind === 'trending') {
      const ranked = await fetchRankedPostsFromTable(limit, viewerId);
      if (ranked.items.length) return ranked;
    }
    const tab = kind === 'for_you' ? 'for-you' : 'latest';
    const page = await fetchFeedPage(tab, null, limit);
    const items =
      kind === 'photos'
        ? uniqueById(page.items.filter((item) => Boolean(item.image)))
        : kind === 'videos'
          ? uniqueById(page.items.filter((item) => Boolean(item.video)))
          : uniqueById(page.items);
    return { items, reactions: page.reactions };
  } catch {
    return { items: [], reactions: [] };
  }
}

export async function fetchBrowsePosts(kind: BrowseKind = 'latest', limit = 12) {
  const page = await fetchBrowsePage(kind, limit);
  return page.items;
}

export type ProfileActivityKind = 'posts' | 'replies' | 'reposts' | 'media' | 'likes';

async function cardsForIds(ids: string[], viewerId: string | null) {
  if (!ids.length) return [] as ReturnType<typeof mapPostCard>[];
  const { data, error } = await supabase.rpc('post_cards', { p_ids: ids });
  if (error || !data) return [];
  const cards = Array.isArray(data) ? (data as PostCardJson[]) : [];
  return cards.filter(Boolean).map((card) => mapPostCard(card, viewerId));
}

async function fetchProfilePostsFallback(
  userId: string,
  kind: ProfileActivityKind,
  viewerId: string | null,
  limit: number,
) {
  let ids: string[] = [];
  if (kind === 'likes') {
    const { data, error } = await supabase
      .from('likes')
      .select('post_id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) return { items: [] as ReturnType<typeof mapPostCard>[], nextCursor: null as FeedCursor };
    ids = (data ?? []).map((row) => row.post_id as string).filter(Boolean);
  } else {
    let query = supabase
      .from('posts')
      .select('id')
      .eq('author_id', userId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (kind === 'posts') query = query.in('kind', ['post', 'quote']);
    else if (kind === 'reposts') query = query.eq('kind', 'repost');
    else if (kind === 'replies') query = query.eq('kind', 'reply');
    else query = query.in('kind', ['post', 'quote']).gt('media_count', 0);
    const { data, error } = await query;
    if (error) return { items: [] as ReturnType<typeof mapPostCard>[], nextCursor: null as FeedCursor };
    ids = (data ?? []).map((row) => row.id as string).filter(Boolean);
  }
  return { items: await cardsForIds(ids, viewerId), nextCursor: null as FeedCursor };
}

export async function fetchProfilePosts(
  userId: string,
  kind: ProfileActivityKind = 'posts',
  cursor: FeedCursor = null,
  limit = 20,
) {
  if (!isSupabaseConfigured) {
    return { items: [] as ReturnType<typeof mapPostCard>[], nextCursor: null as FeedCursor };
  }
  const viewerId = await sessionUserId();
  const { data, error } = await supabase.rpc('profile_posts', {
    p_user_id: userId,
    p_kind: kind,
    p_cursor: cursor,
    p_limit: limit,
  });
  if (!error && data) {
    const payload = data as { data?: PostCardJson[]; nextCursor?: string | null; next_cursor?: string | null };
    const cards = (payload.data ?? []).filter(Boolean);
    return {
      items: cards.map((card) => mapPostCard(card, viewerId)),
      nextCursor: payload.nextCursor ?? payload.next_cursor ?? null,
    };
  }
  if (error && !isBrokenRpc(error)) {
    logError('api', error, { action: 'profile_posts' });
  }
  return fetchProfilePostsFallback(userId, kind, viewerId, limit);
}

export async function pinOwnPost(postId: string | null) {
  if (!isSupabaseConfigured) return null;
  await requireSession();
  const { data, error } = await supabase.rpc('pin_own_post', { p_post_id: postId });
  if (error) {
    logError('api', error, { action: 'pin_own_post' });
    throw error;
  }
  return (data as { pinned_post_id?: string | null } | null)?.pinned_post_id ?? null;
}
