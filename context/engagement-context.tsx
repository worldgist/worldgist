import { SEED_COMMENTS, type CommentAttachment, type PostComment } from '@/constants/comments';
import {
  formatCount,
  type NewsPost,
  type PostAudience,
  type PostEvent,
} from '@/constants/news';
import { PROFILE_POSTS } from '@/constants/profile';
import { REACTION_STORAGE_KEY, type ReactionKind } from '@/constants/reactions';
import { useProfile } from '@/context/profile-context';
import { bumpCommentCount } from '@/hooks/use-comment-count';
import { emptySocial, useBookmarkMutation, useLikeMutation, type SocialState } from '@/hooks/use-social-mutations';
import { queryKeys } from '@/lib/query-keys';
import { pinOwnPost, recordLiveShare } from '@/lib/posts-api';
import { isLivePostId } from '@/lib/post-id';
import { isSupabaseConfigured } from '@/lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, Platform, Share } from 'react-native';

const LOCAL_SAVED_KEY = 'wg:saved-posts';

function postShareUrl(id: string) {
  return `https://worldgist.com/p/${encodeURIComponent(id)}`;
}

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

type ShareTarget = {
  id: string;
  title: string;
  message: string;
  url: string;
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
  getReaction: (id: string) => ReactionKind | null;
  setReaction: (id: string, kind: ReactionKind | null) => void;
  shareItem: (
    id: string,
    message: string,
    options?: { silent?: boolean; url?: string },
  ) => Promise<void>;
  openShare: (input: { id: string; title?: string; message: string; url?: string }) => void;
  closeShare: () => void;
  shareTarget: ShareTarget | null;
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
  const likeMutate = likeMutation.mutate;
  const bookmarkMutate = bookmarkMutation.mutate;
  const { data: social = emptySocial() } = useQuery({
    queryKey: queryKeys.social(),
    queryFn: async () => queryClient.getQueryData<SocialState>(queryKeys.social()) ?? emptySocial(),
    initialData: emptySocial,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });

  const [loved, setLoved] = useState<Set<string>>(new Set());
  const [reactions, setReactions] = useState<Record<string, ReactionKind>>({});
  const [extraShares, setExtraShares] = useState<Record<string, number>>({});
  const [comments, setComments] = useState<PostComment[]>(SEED_COMMENTS);
  const [commentsTarget, setCommentsTarget] = useState<CommentsTarget | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const [createdPosts, setCreatedPosts] = useState<NewsPost[]>([]);
  const [pinned, setPinned] = useState<Set<string>>(
    () => new Set(PROFILE_POSTS.filter((item) => item.pinned).map((item) => item.id)),
  );

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(LOCAL_SAVED_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const ids = JSON.parse(raw) as string[];
        if (!Array.isArray(ids) || !ids.length) return;
        queryClient.setQueryData<SocialState>(queryKeys.social(), (current) => {
          const social = current ?? emptySocial();
          const saved = { ...social.saved };
          for (const id of ids) saved[id] = true;
          return { ...social, saved };
        });
      })
      .catch(() => undefined);
    void AsyncStorage.getItem(REACTION_STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const parsed = JSON.parse(raw) as Record<string, ReactionKind>;
        if (parsed && typeof parsed === 'object') {
          setReactions(parsed);
          queryClient.setQueryData<SocialState>(queryKeys.social(), (current) => {
            const social = current ?? emptySocial();
            return { ...social, reactions: { ...social.reactions, ...parsed } };
          });
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [queryClient]);

  const persistReactions = useCallback((next: Record<string, ReactionKind>) => {
    void AsyncStorage.setItem(REACTION_STORAGE_KEY, JSON.stringify(next)).catch(() => undefined);
  }, []);

  const extraComments = useMemo(() => {
    const seedIds = new Set(SEED_COMMENTS.map((item) => item.id));
    const counts: Record<string, number> = {};
    for (const comment of comments) {
      if (seedIds.has(comment.id)) continue;
      counts[comment.postId] = (counts[comment.postId] ?? 0) + 1;
    }
    return counts;
  }, [comments]);

  // Keep latest maps in refs so getters/actions stay stable — liking one post
  // must not rebuild context and re-render every feed row.
  const socialRef = useRef(social);
  socialRef.current = social;
  const reactionsRef = useRef(reactions);
  reactionsRef.current = reactions;
  const lovedRef = useRef(loved);
  lovedRef.current = loved;
  const extraCommentsRef = useRef(extraComments);
  extraCommentsRef.current = extraComments;
  const extraSharesRef = useRef(extraShares);
  extraSharesRef.current = extraShares;
  const commentsRef = useRef(comments);
  commentsRef.current = comments;
  const pinnedRef = useRef(pinned);
  pinnedRef.current = pinned;
  const createdPostsRef = useRef(createdPosts);
  createdPostsRef.current = createdPosts;
  const toggleLove = useCallback((id: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLoved((current) => toggleSet(current, id));
  }, []);

  const toggleLike = useCallback((id: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    likeMutate(id);
    setReactions((current) => {
      const next = { ...current };
      if (current[id]) {
        delete next[id];
      } else {
        next[id] = 'like';
      }
      persistReactions(next);
      queryClient.setQueryData<SocialState>(queryKeys.social(), (social) => {
        const base = social ?? emptySocial();
        return { ...base, reactions: { ...base.reactions, ...next } };
      });
      return next;
    });
  }, [likeMutate, persistReactions, queryClient]);

  const setReaction = useCallback(
    (id: string, kind: ReactionKind | null) => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const socialNow = queryClient.getQueryData<SocialState>(queryKeys.social()) ?? emptySocial();
      const currentlyLiked = Boolean(socialNow.liked[id] || socialNow.reactions?.[id]);

      setReactions((current) => {
        const previous = current[id] ?? null;
        const next = { ...current };
        if (!kind) delete next[id];
        else next[id] = kind;
        persistReactions(next);
        queryClient.setQueryData<SocialState>(queryKeys.social(), (social) => {
          const base = social ?? emptySocial();
          const reactions = { ...base.reactions };
          if (!kind) delete reactions[id];
          else reactions[id] = kind;
          return { ...base, reactions };
        });

        if (kind === 'love') {
          setLoved((lovedSet) => new Set(lovedSet).add(id));
        } else if (previous === 'love' || !kind) {
          setLoved((lovedSet) => {
            const copy = new Set(lovedSet);
            copy.delete(id);
            return copy;
          });
        }

        return next;
      });

      // Keep server like in sync: any reaction counts as liked.
      // likeMutation.onMutate toggles `liked` — only call when the server state must change.
      if (kind && !currentlyLiked) {
        likeMutate(id);
      } else if (!kind && currentlyLiked) {
        likeMutate(id);
      }
    },
    [likeMutate, persistReactions, queryClient],
  );

  const persistLocalSaved = useCallback((savedMap: Record<string, boolean>) => {
    const ids = Object.entries(savedMap)
      .filter(([, on]) => on)
      .map(([id]) => id);
    void AsyncStorage.setItem(LOCAL_SAVED_KEY, JSON.stringify(ids)).catch(() => undefined);
  }, []);

  const toggleSave = useCallback(
    (id: string) => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      bookmarkMutate(id, {
        onSuccess: (data) => {
          const nextSaved = Boolean(data.saved);
          const latest = queryClient.getQueryData<SocialState>(queryKeys.social()) ?? emptySocial();
          persistLocalSaved({ ...latest.saved, [id]: nextSaved });
        },
      });
    },
    [bookmarkMutate, persistLocalSaved, queryClient],
  );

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

  const shareItem = useCallback(
    async (id: string, message: string, options?: { silent?: boolean; url?: string }) => {
      const url = options?.url || postShareUrl(id);
      const body = message.includes(url) ? message : `${message}\n\n${url}`;
      try {
        const result = await Share.share(
          Platform.OS === 'ios' ? { message: body, url } : { message: body, title: 'Worldgist' },
        );
        if (result.action === Share.dismissedAction) return;
        setExtraShares((current) => ({ ...current, [id]: (current[id] ?? 0) + 1 }));
        if (isLivePostId(id)) void recordLiveShare(id);
        if (!options?.silent) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      } catch {
        Alert.alert('Share', 'Could not open the share sheet.');
      }
    },
    [],
  );

  const openShare = useCallback((input: { id: string; title?: string; message: string; url?: string }) => {
    const url = input.url || postShareUrl(input.id);
    setShareTarget({
      id: input.id,
      title: input.title || 'Share this post',
      message: input.message,
      url,
    });
  }, []);

  const closeShare = useCallback(() => setShareTarget(null), []);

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
      const reactions = { ...(social.reactions ?? {}) };
      for (const row of rows) {
        if (row.liked === true) liked[row.id] = true;
        else if (row.liked === false) liked[row.id] = false;
        if (row.saved === true) saved[row.id] = true;
        else if (row.saved === false) saved[row.id] = false;
      }
      return { ...social, liked, saved, reactions };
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
        createdAt: new Date().toISOString(),
        likes: 0,
        attachment,
      };
      setComments((current) => (parentId ? [...current, next] : [next, ...current]));
      bumpCommentCount(queryClient, postId, 1);
      return next;
    },
    [profile, queryClient],
  );

  const removeComment = useCallback((id: string) => {
    setComments((current) => {
      const target = current.find((item) => item.id === id);
      if (target) bumpCommentCount(queryClient, target.postId, -1);
      return current.filter((item) => item.id !== id);
    });
  }, [queryClient]);

  const replaceComment = useCallback((fromId: string, comment: PostComment) => {
    setComments((current) => current.map((item) => (item.id === fromId ? comment : item)));
  }, []);

  const value = useMemo<EngagementContextValue>(
    () => ({
      isLoved: (id) => lovedRef.current.has(id) || reactionsRef.current[id] === 'love',
      isLiked: (id) => Boolean(socialRef.current.liked[id] || reactionsRef.current[id]),
      isSaved: (id) => Boolean(socialRef.current.saved[id]),
      loveCount: (id, base) =>
        base + (lovedRef.current.has(id) || reactionsRef.current[id] === 'love' ? 1 : 0),
      likeCount: (id, base) =>
        base + (socialRef.current.liked[id] || reactionsRef.current[id] ? 1 : 0),
      commentCount: (id, base) => {
        const extras = queryClient.getQueryData<Record<string, number>>(queryKeys.commentCounts());
        return base + (extras?.[id] ?? extraCommentsRef.current[id] ?? 0);
      },
      shareCount: (id, base) => base + (extraSharesRef.current[id] ?? 0),
      toggleLove,
      toggleLike,
      toggleSave,
      getReaction: (id) => reactionsRef.current[id] ?? (socialRef.current.liked[id] ? 'like' : null),
      setReaction,
      shareItem,
      openShare,
      closeShare,
      shareTarget,
      commentsFor: (id) => commentsRef.current.filter((item) => item.postId === id),
      commentsByHandle: (handle) =>
        commentsRef.current.filter((item) => item.handle.toLowerCase() === handle.toLowerCase()),
      addComment,
      removeComment,
      replaceComment,
      toggleCommentLike: (commentId) => toggleLike(commentId),
      isCommentLiked: (commentId) => Boolean(socialRef.current.liked[commentId] || reactionsRef.current[commentId]),
      commentsTarget,
      openComments: (id, title) => setCommentsTarget({ id, title }),
      closeComments: () => setCommentsTarget(null),
      createdPosts,
      addPost,
      prependPost,
      removePost,
      replacePost,
      applyServerReactions,
      getPost: (id) => createdPostsRef.current.find((item) => item.id === id),
      votePoll,
      isPinned: (id) => pinnedRef.current.has(id),
      togglePin,
      pinnedCount: pinned.size,
      likedIds: [
        ...new Set([
          ...Object.keys(socialRef.current.liked).filter((id) => socialRef.current.liked[id]),
          ...Object.keys(reactionsRef.current),
        ]),
      ],
    }),
    [
      // Intentionally omit social/reactions/loved — feed rows subscribe per-post via usePostSocial.
      createdPosts,
      commentsTarget,
      shareTarget,
      pinned.size,
      toggleLove,
      toggleLike,
      toggleSave,
      setReaction,
      shareItem,
      openShare,
      closeShare,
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

export function postShareMessage(post: Pick<NewsPost, 'id' | 'headline' | 'summary' | 'body' | 'source'>) {
  const title = (post.headline || post.body || 'Check out this post').trim();
  const extra = post.summary && post.summary !== title ? `\n${post.summary.trim()}` : '';
  const by = post.source ? `\n— ${post.source}` : '';
  return `${title}${extra}${by}\n\nShared via Worldgist`;
}

export function postShareLink(id: string) {
  return `https://worldgist.com/p/${encodeURIComponent(id)}`;
}

export function sortPinned<T extends { id: string }>(items: T[], isPinned: (id: string) => boolean) {
  return [...items].sort((a, b) => Number(isPinned(b.id)) - Number(isPinned(a.id)));
}

export { formatCount };
