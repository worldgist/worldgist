import { SEED_COMMENTS, type CommentAttachment, type PostComment } from '@/constants/comments';
import {
  formatCount,
  type NewsPost,
  type PostAudience,
  type PostEvent,
} from '@/constants/news';
import { PROFILE_POSTS } from '@/constants/profile';
import { useProfile } from '@/context/profile-context';
import { emptySocial, useBookmarkMutation, useLikeMutation, type SocialState } from '@/hooks/use-social-mutations';
import { queryKeys } from '@/lib/query-keys';
import { pinOwnPost, recordLiveShare } from '@/lib/posts-api';
import { isLivePostId } from '@/lib/post-id';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, Share } from 'react-native';

type CreatedMedia = {
  type: 'image' | 'video';
  uri: string;
};

type AddPostInput = {
  text: string;
  audience: PostAudience;
  location?: string;
  media: CreatedMedia[];
  poll?: string[];
  event?: PostEvent;
};

type CommentsTarget = {
  id: string;
  title: string;
};

type EngagementContextValue = {
  isLoved: (id: string) => boolean;
  isLiked: (id: string) => boolean;
  isSaved: (id: string) => boolean;
  loveCount: (id: string, base: number) => number;
  likeCount: (id: string, base: number) => number;
  commentCount: (id: string, base: number) => number;
  shareCount: (id: string, base: number) => number;
  toggleLove: (id: string) => void;
  toggleLike: (id: string) => void;
  toggleSave: (id: string) => void;
  shareItem: (id: string, message: string) => Promise<void>;
  commentsFor: (id: string) => PostComment[];
  commentsByHandle: (handle: string) => PostComment[];
  addComment: (postId: string, text: string, parentId?: string, attachment?: CommentAttachment) => PostComment | void;
  removeComment: (id: string) => void;
  replaceComment: (fromId: string, comment: PostComment) => void;
  toggleCommentLike: (commentId: string) => void;
  isCommentLiked: (commentId: string) => boolean;
  commentsTarget: CommentsTarget | null;
  openComments: (id: string, title: string) => void;
  closeComments: () => void;
  createdPosts: NewsPost[];
  addPost: (input: AddPostInput) => void;
  prependPost: (post: NewsPost) => void;
  removePost: (id: string) => void;
  replacePost: (fromId: string, post: NewsPost) => void;
  applyServerReactions: (rows: { id: string; liked?: boolean; saved?: boolean }[]) => void;
  getPost: (id: string) => NewsPost | undefined;
  votePoll: (postId: string, optionIndex: number) => void;
  isPinned: (id: string) => boolean;
  togglePin: (id: string) => void;
  pinnedCount: number;
  likedIds: string[];
};

const EngagementContext = createContext<EngagementContextValue | null>(null);

function toggleSet(current: Set<string>, id: string) {
  const next = new Set(current);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export function loveBase(likes: number) {
  return Math.max(1, Math.round(likes * 0.38));
}

export function EngagementProvider({ children }: { children: ReactNode }) {
  const { profile } = useProfile();
  const queryClient = useQueryClient();
  const likeMutation = useLikeMutation();
  const bookmarkMutation = useBookmarkMutation();
  const { data: social = emptySocial() } = useQuery({
    queryKey: queryKeys.social(),
    queryFn: async () => queryClient.getQueryData<SocialState>(queryKeys.social()) ?? emptySocial(),
    initialData: emptySocial,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const [loved, setLoved] = useState<Set<string>>(new Set());
  const [extraShares, setExtraShares] = useState<Record<string, number>>({});
  const [comments, setComments] = useState<PostComment[]>(SEED_COMMENTS);
  const [commentLikes, setCommentLikes] = useState<Set<string>>(new Set());
  const [commentsTarget, setCommentsTarget] = useState<CommentsTarget | null>(null);
  const [createdPosts, setCreatedPosts] = useState<NewsPost[]>([]);
  const [pinned, setPinned] = useState<Set<string>>(
    () => new Set(PROFILE_POSTS.filter((item) => item.pinned).map((item) => item.id)),
  );

  const extraComments = useMemo(() => {
    const seedIds = new Set(SEED_COMMENTS.map((item) => item.id));
    const counts: Record<string, number> = {};
    for (const comment of comments) {
      if (seedIds.has(comment.id)) continue;
      counts[comment.postId] = (counts[comment.postId] ?? 0) + 1;
    }
    return counts;
  }, [comments]);

  const toggleLove = useCallback((id: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLoved((current) => toggleSet(current, id));
  }, []);

  const toggleLike = useCallback((id: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    likeMutation.mutate(id);
  }, [likeMutation]);

  const toggleSave = useCallback((id: string) => {
    bookmarkMutation.mutate(id);
  }, [bookmarkMutation]);

  const togglePin = useCallback((id: string) => {
    setPinned((current) => {
      const removing = current.has(id);
      if (removing) {
        const next = new Set(current);
        next.delete(id);
        if (isSupabaseConfigured) void pinOwnPost(null).catch(() => undefined);
        return next;
      }
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (isSupabaseConfigured) void pinOwnPost(id).catch(() => undefined);
      return new Set([id]);
    });
  }, []);

  const shareItem = useCallback(async (id: string, message: string) => {
    try {
      await Share.share({ message });
      setExtraShares((current) => ({ ...current, [id]: (current[id] ?? 0) + 1 }));
      if (isLivePostId(id)) void recordLiveShare(id);
    } catch {
      Alert.alert('Share', 'Could not open the share sheet.');
    }
  }, []);

  const addPost = useCallback((input: AddPostInput) => {
    const photo = input.media.find((item) => item.type === 'image');
    const video = input.media.find((item) => item.type === 'video');
    const headline =
      input.event?.title ||
      input.text.split('\n')[0] ||
      (input.poll ? 'Poll' : '');
    const summary = input.text.includes('\n')
      ? input.text.split('\n').slice(1).join('\n').trim()
      : input.event
        ? [input.event.date, input.event.place].filter(Boolean).join(' · ')
        : '';
    const next: NewsPost = {
      id: `mine-post-${Date.now()}`,
      source: profile.name,
      handle: profile.handle,
      authorId: 'me',
      initials: profile.initials,
      color: profile.color,
      verified: profile.verified,
      time: 'Just now',
      headline,
      summary: summary === headline ? '' : summary,
      body: input.text,
      image: photo?.uri,
      video: video?.uri,
      location: input.location,
      audience: input.audience,
      poll: input.poll
        ? { options: input.poll, votes: input.poll.map(() => 0) }
        : undefined,
      event: input.event,
      category: 'nigeria',
      featured: true,
      likes: 0,
      comments: 0,
      shares: 0,
    };
    setCreatedPosts((current) => [next, ...current]);
  }, [profile]);

  const prependPost = useCallback((post: NewsPost) => {
    setCreatedPosts((current) => [post, ...current.filter((item) => item.id !== post.id)]);
  }, []);

  const removePost = useCallback((id: string) => {
    setCreatedPosts((current) => current.filter((item) => item.id !== id));
  }, []);

  const replacePost = useCallback((fromId: string, post: NewsPost) => {
    setCreatedPosts((current) => {
      const without = current.filter((item) => item.id !== fromId && item.id !== post.id);
      return [post, ...without];
    });
  }, []);

  const applyServerReactions = useCallback((rows: { id: string; liked?: boolean; saved?: boolean }[]) => {
    queryClient.setQueryData<SocialState>(queryKeys.social(), (current) => {
      const social = current ?? emptySocial();
      const liked = { ...social.liked };
      const saved = { ...social.saved };
      for (const row of rows) {
        if (row.liked === true) liked[row.id] = true;
        else if (row.liked === false) liked[row.id] = false;
        if (row.saved === true) saved[row.id] = true;
        else if (row.saved === false) saved[row.id] = false;
      }
      return { ...social, liked, saved };
    });
  }, [queryClient]);

  const votePoll = useCallback((postId: string, optionIndex: number) => {
    setCreatedPosts((current) =>
      current.map((post) => {
        if (post.id !== postId || !post.poll || post.poll.votedIndex != null) return post;
        return {
          ...post,
          poll: {
            ...post.poll,
            votedIndex: optionIndex,
            votes: post.poll.votes.map((value, index) => (index === optionIndex ? value + 1 : value)),
          },
        };
      }),
    );
  }, []);

  const addComment = useCallback(
    (postId: string, text: string, parentId?: string, attachment?: CommentAttachment) => {
      const trimmed = text.trim();
      if (!trimmed && !attachment) return;
      const next: PostComment = {
        id: `mine-${Date.now()}`,
        postId,
        parentId,
        name: profile.name,
        handle: profile.handle,
        initials: profile.initials,
        color: profile.color,
        text: trimmed,
        time: 'Just now',
        likes: 0,
        attachment,
      };
      setComments((current) => (parentId ? [...current, next] : [next, ...current]));
      return next;
    },
    [profile],
  );

  const removeComment = useCallback((id: string) => {
    setComments((current) => current.filter((item) => item.id !== id));
  }, []);

  const replaceComment = useCallback((fromId: string, comment: PostComment) => {
    setComments((current) => current.map((item) => (item.id === fromId ? comment : item)));
  }, []);

  const value = useMemo<EngagementContextValue>(
    () => ({
      isLoved: (id) => loved.has(id),
      isLiked: (id) => Boolean(social.liked[id]),
      isSaved: (id) => Boolean(social.saved[id]),
      loveCount: (id, base) => base + (loved.has(id) ? 1 : 0),
      likeCount: (id, base) => base + (social.liked[id] ? 1 : 0),
      commentCount: (id, base) => base + (extraComments[id] ?? 0),
      shareCount: (id, base) => base + (extraShares[id] ?? 0),
      toggleLove,
      toggleLike,
      toggleSave,
      shareItem,
      commentsFor: (id) => comments.filter((item) => item.postId === id),
      commentsByHandle: (handle) =>
        comments.filter((item) => item.handle.toLowerCase() === handle.toLowerCase()),
      addComment,
      removeComment,
      replaceComment,
      toggleCommentLike: (commentId) => setCommentLikes((current) => toggleSet(current, commentId)),
      isCommentLiked: (commentId) => commentLikes.has(commentId),
      commentsTarget,
      openComments: (id, title) => setCommentsTarget({ id, title }),
      closeComments: () => setCommentsTarget(null),
      createdPosts,
      addPost,
      prependPost,
      removePost,
      replacePost,
      applyServerReactions,
      getPost: (id) => createdPosts.find((item) => item.id === id),
      votePoll,
      isPinned: (id) => pinned.has(id),
      togglePin,
      pinnedCount: pinned.size,
      likedIds: Object.keys(social.liked).filter((id) => social.liked[id]),
    }),
    [
      loved,
      social,
      extraShares,
      extraComments,
      comments,
      commentLikes,
      commentsTarget,
      createdPosts,
      pinned,
      toggleLove,
      toggleLike,
      toggleSave,
      shareItem,
      addComment,
      removeComment,
      replaceComment,
      addPost,
      prependPost,
      removePost,
      replacePost,
      applyServerReactions,
      votePoll,
      togglePin,
    ],
  );

  return <EngagementContext.Provider value={value}>{children}</EngagementContext.Provider>;
}

export function useEngagement() {
  const value = useContext(EngagementContext);
  if (!value) throw new Error('useEngagement must be used within EngagementProvider');
  return value;
}

export function postShareMessage(post: Pick<NewsPost, 'headline' | 'summary' | 'body'>) {
  const title = post.headline || post.body;
  const extra = post.summary && post.summary !== title ? `\n\n${post.summary}` : '';
  return `${title}${extra}\n\nWorldgist`;
}

export function sortPinned<T extends { id: string }>(items: T[], isPinned: (id: string) => boolean) {
  return [...items].sort((a, b) => Number(isPinned(b.id)) - Number(isPinned(a.id)));
}

export { formatCount };
