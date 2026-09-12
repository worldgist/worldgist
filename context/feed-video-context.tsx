import type { NewsPost } from '@/constants/news';
import { Image } from 'expo-image';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { ViewToken } from 'react-native';

type FeedVideoContextValue = {
  /** Post id whose player may mount and play. */
  activeId: string | null;
  /** Nearby posts — poster prefetch only, no video download. */
  warmIds: ReadonlySet<string>;
  /** User tapped play on a specific post (sticky until scrolled away). */
  requestPlay: (postId: string) => void;
  /** Drive active/warm from list viewability. */
  onViewableItemsChanged: (info: { viewableItems: ViewToken[]; changed: ViewToken[] }) => void;
  isActive: (postId: string) => boolean;
  isWarm: (postId: string) => boolean;
};

const FeedVideoContext = createContext<FeedVideoContextValue | null>(null);

export function videoPostId(post: NewsPost): string | null {
  const original = post.kind === 'repost' && post.repostOf ? post.repostOf : post;
  return original.video ? original.id : null;
}

function posterFor(post: NewsPost) {
  const original = post.kind === 'repost' && post.repostOf ? post.repostOf : post;
  return original.videoPoster || (original.image && original.image !== original.video ? original.image : undefined);
}

export function FeedVideoProvider({ children }: { children: ReactNode }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [warmIds, setWarmIds] = useState<ReadonlySet<string>>(() => new Set());
  const userPinnedRef = useRef<string | null>(null);
  const postsByIdRef = useRef<Map<string, NewsPost>>(new Map());

  const requestPlay = useCallback((postId: string) => {
    userPinnedRef.current = postId;
    setActiveId(postId);
  }, []);

  const onViewableItemsChanged = useCallback(
    (info: { viewableItems: ViewToken[]; changed: ViewToken[] }) => {
      const viewable = info.viewableItems
        .filter((token) => token.isViewable && token.item)
        .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));

      const videoTokens: { id: string; index: number; poster?: string }[] = [];
      for (const token of viewable) {
        const post = token.item as NewsPost;
        const id = videoPostId(post);
        if (!id) continue;
        postsByIdRef.current.set(id, post);
        videoTokens.push({ id, index: token.index ?? 0, poster: posterFor(post) });
      }

      const pinned = userPinnedRef.current;
      const pinnedStillVisible = pinned ? videoTokens.some((item) => item.id === pinned) : false;
      if (pinned && !pinnedStillVisible) {
        userPinnedRef.current = null;
      }

      const nextActive =
        (pinnedStillVisible && pinned) ||
        videoTokens[0]?.id ||
        null;

      const warm = new Set<string>();
      if (videoTokens.length > 1) {
        for (const item of videoTokens.slice(1, 3)) warm.add(item.id);
      }
      // Also warm the next feed index after the active video if present in changed tokens.
      const activeIndex = videoTokens.find((item) => item.id === nextActive)?.index;
      if (activeIndex != null) {
        for (const token of info.changed) {
          const post = token.item as NewsPost | undefined;
          if (!post || token.index == null) continue;
          const id = videoPostId(post);
          if (id && token.index === activeIndex + 1) warm.add(id);
        }
      }

      setActiveId((current) => (current === nextActive ? current : nextActive));
      setWarmIds((current) => {
        if (current.size === warm.size && [...warm].every((id) => current.has(id))) return current;
        return warm;
      });

      // Prefetch posters for active + warm only — never the video bytes.
      for (const item of videoTokens) {
        if (item.id !== nextActive && !warm.has(item.id)) continue;
        if (item.poster) void Image.prefetch(item.poster);
      }
    },
    [],
  );

  const value = useMemo<FeedVideoContextValue>(
    () => ({
      activeId,
      warmIds,
      requestPlay,
      onViewableItemsChanged,
      isActive: (postId: string) => activeId === postId,
      isWarm: (postId: string) => warmIds.has(postId),
    }),
    [activeId, onViewableItemsChanged, requestPlay, warmIds],
  );

  return <FeedVideoContext.Provider value={value}>{children}</FeedVideoContext.Provider>;
}

export function useFeedVideo() {
  return useContext(FeedVideoContext);
}

/** FlatList / FlashList viewability knobs — majority of cell in view. */
export const FEED_VIDEO_VIEWABILITY = {
  itemVisiblePercentThreshold: 55,
  minimumViewTime: 120,
} as const;
