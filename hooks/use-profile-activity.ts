import type { NewsPost } from '@/constants/news';
import type { ProfileReply } from '@/constants/profile';
import type { FeedCursor } from '@/lib/feed-cache';
import { fetchProfilePosts, type ProfileActivityKind } from '@/lib/posts-api';
import { logError } from '@/lib/log';
import { isLivePostId } from '@/lib/post-id';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useCallback, useEffect, useState } from 'react';

function replyFromPost(post: NewsPost): ProfileReply & { postId?: string } {
  return {
    id: post.id,
    time: post.time,
    replyTo: post.quoteOf?.handle || post.mentions?.[0]?.handle || 'a post',
    text: post.body || post.headline,
    likes: post.likes,
    comments: post.comments,
    postId: post.replyToId || post.id,
  };
}

async function fetchKind(userId: string, kind: ProfileActivityKind) {
  return fetchProfilePosts(userId, kind);
}

export function useProfileActivity(userId?: string | null) {
  const liveId = userId && isLivePostId(userId) ? userId : null;
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [replies, setReplies] = useState<NewsPost[]>([]);
  const [reposts, setReposts] = useState<NewsPost[]>([]);
  const [media, setMedia] = useState<NewsPost[]>([]);
  const [likes, setLikes] = useState<NewsPost[]>([]);
  const [cursors, setCursors] = useState<Partial<Record<ProfileActivityKind, FeedCursor>>>({});
  const [loading, setLoading] = useState(Boolean(liveId && isSupabaseConfigured));
  const [loadingMore, setLoadingMore] = useState<ProfileActivityKind | null>(null);

  const load = useCallback(async () => {
    if (!liveId || !isSupabaseConfigured) {
      setPosts([]);
      setReplies([]);
      setReposts([]);
      setMedia([]);
      setLikes([]);
      setCursors({});
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [nextPosts, nextReplies, nextReposts, nextMedia, nextLikes] = await Promise.all([
        fetchKind(liveId, 'posts'),
        fetchKind(liveId, 'replies'),
        fetchKind(liveId, 'reposts'),
        fetchKind(liveId, 'media'),
        fetchKind(liveId, 'likes'),
      ]);
      setPosts(nextPosts.items);
      setReplies(nextReplies.items);
      setReposts(nextReposts.items);
      setMedia(nextMedia.items);
      setLikes(nextLikes.items);
      setCursors({
        posts: nextPosts.nextCursor,
        replies: nextReplies.nextCursor,
        reposts: nextReposts.nextCursor,
        media: nextMedia.nextCursor,
        likes: nextLikes.nextCursor,
      });
    } catch (error) {
      logError('api', error, { action: 'profile_activity' });
    } finally {
      setLoading(false);
    }
  }, [liveId]);

  const loadMore = useCallback(
    async (kind: ProfileActivityKind) => {
      if (!liveId || !isSupabaseConfigured) return;
      const cursor = cursors[kind];
      if (!cursor || loadingMore) return;
      setLoadingMore(kind);
      try {
        const page = await fetchProfilePosts(liveId, kind, cursor);
        const merge = (prev: NewsPost[]) => {
          const seen = new Set(prev.map((item) => item.id));
          return [...prev, ...page.items.filter((item) => !seen.has(item.id))];
        };
        if (kind === 'posts') setPosts((prev) => merge(prev));
        if (kind === 'replies') setReplies((prev) => merge(prev));
        if (kind === 'reposts') setReposts((prev) => merge(prev));
        if (kind === 'media') setMedia((prev) => merge(prev));
        if (kind === 'likes') setLikes((prev) => merge(prev));
        setCursors((prev) => ({ ...prev, [kind]: page.nextCursor }));
      } catch (error) {
        logError('api', error, { action: 'profile_activity_more', kind });
      } finally {
        setLoadingMore(null);
      }
    },
    [cursors, liveId, loadingMore],
  );

  useEffect(() => {
    void load();
  }, [load]);

  return {
    live: Boolean(liveId),
    loading,
    loadingMore,
    posts,
    replies,
    reposts,
    media,
    likes,
    cursors,
    replyItems: replies.map(replyFromPost),
    reload: load,
    loadMore,
  };
}

export type { ProfileActivityKind };
