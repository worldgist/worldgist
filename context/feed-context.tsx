import type { NewsPost } from '@/constants/news';
import { useEngagement } from '@/context/engagement-context';
import { useDeletePostMutation, useRepostMutation } from '@/hooks/use-social-mutations';
import { useCallback, useContext, useMemo, createContext, type ReactNode } from 'react';

type FeedActions = {
  deletePost: (id: string) => Promise<void>;
  repost: (id: string) => Promise<void>;
};

const FeedActionsContext = createContext<FeedActions | null>(null);

/** Shared post actions for Home feed, profiles, and post detail. */
export function FeedProvider({ children }: { children: ReactNode }) {
  const { prependPost, removePost, getPost } = useEngagement();

  const removeLocal = useCallback(
    (id: string) => {
      removePost(id);
    },
    [removePost],
  );

  const prependLocal = useCallback(
    (post: NewsPost) => {
      prependPost(post);
    },
    [prependPost],
  );

  const findPost = useCallback((id: string) => getPost(id), [getPost]);

  const deleteMutation = useDeletePostMutation({
    snapshot: (postId) => getPost(postId),
    restore: (snapshot) => {
      const post = snapshot as NewsPost | undefined;
      if (post) prependPost(post);
    },
    removeLocal,
  });

  const repostMutation = useRepostMutation({
    prepend: prependLocal,
    remove: removeLocal,
    findPost,
  });

  const deletePost = useCallback(
    async (id: string) => {
      try {
        await deleteMutation.mutateAsync(id);
      } catch {
        // Rolled back and reported in onError.
      }
    },
    [deleteMutation],
  );

  const repost = useCallback(
    async (id: string) => {
      try {
        await repostMutation.mutateAsync(id);
      } catch {
        // Rolled back and reported in onError.
      }
    },
    [repostMutation],
  );

  const actions = useMemo<FeedActions>(() => ({ deletePost, repost }), [deletePost, repost]);

  return <FeedActionsContext.Provider value={actions}>{children}</FeedActionsContext.Provider>;
}

export function useFeedActions() {
  const value = useContext(FeedActionsContext);
  if (!value) throw new Error('useFeedActions must be used within FeedProvider');
  return value;
}
