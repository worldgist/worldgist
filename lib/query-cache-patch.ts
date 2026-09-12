import type { NewsPost } from '@/constants/news';
import type { InfiniteData, QueryClient } from '@tanstack/react-query';

type FeedPage = {
  items: NewsPost[];
  nextCursor: string | null;
  hasMore: boolean;
};

type FeedInfinite = InfiniteData<FeedPage, string | null>;

function mapPostTree(post: NewsPost, postId: string, patch: (item: NewsPost) => NewsPost): NewsPost {
  let next = post.id === postId ? patch(post) : post;
  if (next.repostOf?.id === postId) {
    next = { ...next, repostOf: patch(next.repostOf) };
  }
  if (next.quoteOf?.id === postId) {
    next = { ...next, quoteOf: patch(next.quoteOf) };
  }
  return next;
}

/** Update one post everywhere it appears in feed infinite queries (no refetch). */
export function patchFeedPosts(
  queryClient: QueryClient,
  postId: string,
  patch: (item: NewsPost) => NewsPost,
) {
  queryClient.setQueriesData<FeedInfinite>({ queryKey: ['feed'] }, (current) => {
    if (!current?.pages?.length) return current;
    let changed = false;
    const pages = current.pages.map((page) => {
      let pageChanged = false;
      const items = page.items.map((item) => {
        const next = mapPostTree(item, postId, patch);
        if (next !== item) pageChanged = true;
        return next;
      });
      if (!pageChanged) return page;
      changed = true;
      return { ...page, items };
    });
    return changed ? { ...current, pages } : current;
  });
}

export function removeFeedPost(queryClient: QueryClient, postId: string) {
  queryClient.setQueriesData<FeedInfinite>({ queryKey: ['feed'] }, (current) => {
    if (!current?.pages?.length) return current;
    let changed = false;
    const pages = current.pages.map((page) => {
      const items = page.items.filter((item) => item.id !== postId);
      if (items.length === page.items.length) return page;
      changed = true;
      return { ...page, items };
    });
    return changed ? { ...current, pages } : current;
  });
}

export function patchPostQuery(
  queryClient: QueryClient,
  postId: string,
  patch: (item: NewsPost) => NewsPost,
) {
  queryClient.setQueryData<NewsPost>(['post', postId], (current) =>
    current ? patch(current) : current,
  );
}

/** Optimistic like count nudge on cached post cards. */
export function patchPostLikeCount(queryClient: QueryClient, postId: string, delta: 1 | -1) {
  const apply = (item: NewsPost) => ({
    ...item,
    likes: Math.max(0, item.likes + delta),
  });
  patchFeedPosts(queryClient, postId, apply);
  patchPostQuery(queryClient, postId, apply);
}

export function patchPostCommentCount(queryClient: QueryClient, postId: string, delta: number) {
  const apply = (item: NewsPost) => ({
    ...item,
    comments: Math.max(0, item.comments + delta),
  });
  patchFeedPosts(queryClient, postId, apply);
  patchPostQuery(queryClient, postId, apply);
}

export function patchPostShareCount(queryClient: QueryClient, postId: string, delta: number) {
  const apply = (item: NewsPost) => ({
    ...item,
    shares: Math.max(0, item.shares + delta),
  });
  patchFeedPosts(queryClient, postId, apply);
  patchPostQuery(queryClient, postId, apply);
}

/** Sync lookup for post detail first paint (feed / post query cache). */
export function findCachedPost(queryClient: QueryClient, postId: string): NewsPost | undefined {
  if (!postId) return undefined;
  const direct = queryClient.getQueryData<NewsPost>(['post', postId]);
  if (direct?.id === postId) return direct;

  const feeds = queryClient.getQueriesData<FeedInfinite>({ queryKey: ['feed'] });
  for (const [, data] of feeds) {
    if (!data?.pages?.length) continue;
    for (const page of data.pages) {
      for (const item of page.items) {
        if (item.id === postId) return item;
        if (item.repostOf?.id === postId) return item.repostOf;
        if (item.quoteOf?.id === postId) return item.quoteOf;
      }
    }
  }
  return undefined;
}
