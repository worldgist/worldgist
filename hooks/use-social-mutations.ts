import type { CommentAttachment, PostComment } from '@/constants/comments';
import type { NewsPost } from '@/constants/news';
import { toSafeUserMessage } from '@/lib/errors';
import { queryKeys } from '@/lib/query-keys';
import {
  createLivePost,
  deleteLivePost,
  toggleLiveBookmark,
  toggleLiveLike,
  toggleLiveRepost,
} from '@/lib/posts-api';
import { isLivePostId } from '@/lib/post-id';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';

export type SocialState = {
  liked: Record<string, boolean>;
  saved: Record<string, boolean>;
};

export function emptySocial(): SocialState {
  return {
    liked: {},
    saved: {},
  };
}

export function mutationErrorMessage(error: unknown, fallback: string) {
  return toSafeUserMessage(error, fallback);
}

function readSocial(current: SocialState | undefined): SocialState {
  return current ?? emptySocial();
}

export function useLikeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (postId: string) => {
      if (!isLivePostId(postId)) return { liked: true as boolean, local: true as const };
      return toggleLiveLike(postId);
    },
    onMutate: async (postId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.social() });
      const prev = queryClient.getQueryData<SocialState>(queryKeys.social());
      const social = readSocial(prev);
      queryClient.setQueryData<SocialState>(queryKeys.social(), {
        ...social,
        liked: { ...social.liked, [postId]: !social.liked[postId] },
      });
      return { prev };
    },
    onError: (error, _postId, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(queryKeys.social(), ctx.prev);
      Alert.alert('Like', mutationErrorMessage(error, 'Could not update that like.'));
    },
    onSuccess: (data, postId) => {
      if ('local' in data) return;
      queryClient.setQueryData<SocialState>(queryKeys.social(), (current) => {
        const social = readSocial(current);
        return { ...social, liked: { ...social.liked, [postId]: data.liked } };
      });
    },
    onSettled: (_data, _error, postId) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(postId) });
    },
  });
}

export function useBookmarkMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (postId: string) => {
      if (!isLivePostId(postId)) {
        // onMutate already flipped the optimistic value — return that.
        const social = queryClient.getQueryData<SocialState>(queryKeys.social()) ?? emptySocial();
        return { saved: Boolean(social.saved[postId]), local: true as const };
      }
      return toggleLiveBookmark(postId);
    },
    onMutate: async (postId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.social() });
      const prev = queryClient.getQueryData<SocialState>(queryKeys.social());
      const social = readSocial(prev);
      queryClient.setQueryData<SocialState>(queryKeys.social(), {
        ...social,
        saved: { ...social.saved, [postId]: !social.saved[postId] },
      });
      return { prev };
    },
    onError: (error, _postId, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(queryKeys.social(), ctx.prev);
      Alert.alert('Bookmark', mutationErrorMessage(error, 'Could not update that bookmark.'));
    },
    onSuccess: (data, postId) => {
      queryClient.setQueryData<SocialState>(queryKeys.social(), (current) => {
        const social = readSocial(current);
        return { ...social, saved: { ...social.saved, [postId]: data.saved } };
      });
    },
    onSettled: (_data, _error, postId) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(postId) });
    },
  });
}

type ReplyInput = {
  postId: string;
  text: string;
  parentId?: string;
  attachment?: CommentAttachment;
  comment: PostComment;
  userId?: string;
};

export function useReplyMutation(options: {
  removeComment: (id: string) => void;
  replaceComment: (fromId: string, comment: PostComment) => void;
}) {
  const queryClient = useQueryClient();
  const { removeComment, replaceComment } = options;
  return useMutation({
    mutationFn: async (input: ReplyInput) => {
      if (!isLivePostId(input.postId)) return { live: null as NewsPost | null };
      const media =
        input.attachment && (input.attachment.type === 'image' || input.attachment.type === 'video')
          ? [{ type: input.attachment.type as 'image' | 'video', uri: input.attachment.uri }]
          : [];
      const live = await createLivePost({
        text: input.text,
        audience: 'public',
        media,
        replyToId: input.parentId ?? input.postId,
      });
      return { live };
    },
    onError: (error, input) => {
      removeComment(input.comment.id);
      Alert.alert('Reply', mutationErrorMessage(error, 'Could not post that reply.'));
    },
    onSuccess: (data, input) => {
      if (!data.live) return;
      replaceComment(input.comment.id, {
        ...input.comment,
        id: data.live.id,
        text: data.live.body || input.comment.text,
      });
    },
    onSettled: (_data, _error, input) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(input.postId) });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

export function useDeletePostMutation(options: {
  snapshot: (postId: string) => unknown;
  restore: (snapshot: unknown) => void;
  removeLocal: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const { snapshot, restore, removeLocal } = options;
  return useMutation({
    mutationFn: async (postId: string) => {
      if (isLivePostId(postId)) await deleteLivePost(postId);
    },
    onMutate: async (postId) => {
      const prev = snapshot(postId);
      removeLocal(postId);
      return { prev };
    },
    onError: (error, _postId, ctx) => {
      if (ctx?.prev !== undefined) restore(ctx.prev);
      Alert.alert('Delete', mutationErrorMessage(error, 'Could not delete that post.'));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

export function useRepostMutation(options: {
  prepend: (post: NewsPost) => void;
  remove: (id: string) => void;
  findPost: (id: string) => NewsPost | undefined;
}) {
  const queryClient = useQueryClient();
  const { prepend, remove, findPost } = options;
  return useMutation({
    mutationFn: async (postId: string) => toggleLiveRepost(postId),
    onMutate: async (postId) => {
      const original = findPost(postId);
      const optimisticId = `optimistic-repost-${Date.now()}`;
      if (original) {
        prepend({
          ...original,
          id: optimisticId,
          kind: 'repost',
          time: 'Just now',
          headline: original.headline || original.body || 'Repost',
          repostOf: original,
          comments: 0,
          likes: 0,
          shares: original.shares,
        });
      }
      return { optimisticId, originalId: postId };
    },
    onError: (error, _postId, ctx) => {
      if (ctx?.optimisticId) remove(ctx.optimisticId);
      Alert.alert('Repost', mutationErrorMessage(error, 'Could not update that repost.'));
    },
    onSuccess: (data, _postId, ctx) => {
      if (ctx?.optimisticId) remove(ctx.optimisticId);
      if (data.reposted && data.post) {
        prepend(data.post);
      } else if (data.id) {
        remove(data.id);
      }
    },
    onSettled: (_data, _error, postId) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(postId) });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}
