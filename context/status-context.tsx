import {
  CHATS,
  MY_STATUS,
  RECENT_STATUSES,
  VIEWED_STATUSES,
  unseenUpdates,
  type StatusItem,
  type StatusUpdate,
} from '@/constants/chats';
import { useAuth } from '@/context/auth-context';
import { useProfile } from '@/context/profile-context';
import { mediaDurationSeconds } from '@/lib/media-format';
import { pickFromLibrary } from '@/lib/pick-media';
import type { StatusMediaDraft } from '@/components/chat/status-media-preview';
import { onRealtimeStatus, openRealtimeChannel, realtimeChannels } from '@/lib/realtime';
import {
  createLiveStatus,
  fetchStatusFeed,
  fetchStatusViewers,
  replyToStatus,
  toggleStatusLike,
  viewLiveStatus,
  type StatusViewerPerson,
} from '@/lib/status-api';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

const SEED_SEEN = new Set(VIEWED_STATUSES.flatMap((item) => item.updates.map((update) => update.id)));

type StatusContextValue = {
  mine: StatusItem;
  recent: StatusItem[];
  viewed: StatusItem[];
  seen: Set<string>;
  queue: StatusItem[] | null;
  queueStartUpdateIndex: number;
  cameraOpen: boolean;
  composerOpen: boolean;
  createOpen: boolean;
  viewersOpen: boolean;
  mediaPreviewOpen: boolean;
  mediaPreviewDraft: StatusMediaDraft | null;
  mediaPreviewIndex: number;
  mediaPreviewTotal: number;
  mediaPreviewPosting: boolean;
  openStatus: (items: StatusItem[], startId?: string, startUpdateIndex?: number) => void;
  closeStatus: () => void;
  markSeen: (userId: string, updateId: string) => void;
  addStatus: (update: Omit<StatusUpdate, 'id' | 'time'>) => Promise<void>;
  openCamera: () => void;
  openComposer: () => void;
  openCreate: () => void;
  openGallery: (kind?: 'images' | 'videos') => Promise<void>;
  queueStatusMedia: (drafts: StatusMediaDraft[]) => void;
  closeMediaPreview: () => void;
  sendMediaPreview: (caption: string) => Promise<void>;
  closeCamera: () => void;
  closeComposer: () => void;
  closeCreate: () => void;
  openViewers: (statusId?: string | null) => void;
  closeViewers: () => void;
  reload: () => Promise<void>;
  viewers: StatusViewerPerson[];
  viewersLoading: boolean;
  replyToStatusUpdate: (authorId: string, statusId: string, text: string) => Promise<string | null>;
  toggleLike: (statusId: string) => Promise<void>;
};

const StatusContext = createContext<StatusContextValue | null>(null);

function seedViewers(updateCount: number): StatusViewerPerson[] {
  return CHATS.filter((chat) => !chat.isGroup)
    .slice(0, Math.min(6, Math.max(2, updateCount * 3)))
    .map((chat, index) => ({
      id: chat.id,
      name: chat.name,
      initials: chat.initials,
      color: chat.color,
      time: index === 0 ? 'Just now' : `${index + 1}m ago`,
    }));
}

export function StatusProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { profile } = useProfile();
  const live = Boolean(isSupabaseConfigured && user?.id);
  const [mine, setMine] = useState<StatusItem>(MY_STATUS);
  const [recent, setRecent] = useState<StatusItem[]>(isSupabaseConfigured ? [] : RECENT_STATUSES);
  const [viewed, setViewed] = useState<StatusItem[]>(isSupabaseConfigured ? [] : VIEWED_STATUSES);
  const [seen, setSeen] = useState<Set<string>>(isSupabaseConfigured ? new Set() : SEED_SEEN);
  const [queue, setQueue] = useState<StatusItem[] | null>(null);
  const [queueStartUpdateIndex, setQueueStartUpdateIndex] = useState(0);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [mediaPreviewQueue, setMediaPreviewQueue] = useState<StatusMediaDraft[]>([]);
  const [mediaPreviewIndex, setMediaPreviewIndex] = useState(0);
  const [mediaPreviewPosting, setMediaPreviewPosting] = useState(false);
  const [viewersStatusId, setViewersStatusId] = useState<string | null>(null);
  const [liveViewers, setLiveViewers] = useState<StatusViewerPerson[]>([]);
  const [viewersLoading, setViewersLoading] = useState(false);
  const hydrateRef = useRef<() => Promise<void>>(async () => undefined);

  const decorateMine = useCallback(
    (item: StatusItem): StatusItem => ({
      ...item,
      isMe: true,
      id: user?.id || item.id,
      name: profile.name || item.name,
      initials: profile.initials || item.initials,
      color: profile.color || item.color,
      avatarUri: profile.avatarUri || item.avatarUri,
    }),
    [profile.avatarUri, profile.color, profile.initials, profile.name, user?.id],
  );

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured || !user?.id) return;
    const feed = await fetchStatusFeed(user.id);
    if (!feed) return;
    setMine(decorateMine(feed.mine));
    setRecent(feed.recent);
    setViewed(feed.viewed);
    setSeen(new Set(feed.seen));
  }, [decorateMine, user?.id]);
  hydrateRef.current = reload;

  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) {
      setMine(decorateMine(MY_STATUS));
      setRecent(isSupabaseConfigured ? [] : RECENT_STATUSES);
      setViewed(isSupabaseConfigured ? [] : VIEWED_STATUSES);
      setSeen(isSupabaseConfigured ? new Set() : SEED_SEEN);
      return;
    }
    const channel = openRealtimeChannel(realtimeChannels.status(user.id))
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'status_updates',
          filter: `author_id=eq.${user.id}`,
        },
        () => {
          void hydrateRef.current();
        },
      )
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') void hydrateRef.current();
        onRealtimeStatus('status')(status, err);
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) return;
    // Only listen while the viewers sheet is open — not for the whole app session.
    if (!viewersOpen || !viewersStatusId) return;
    const statusId = viewersStatusId;
    const channel = openRealtimeChannel(`${realtimeChannels.status(user.id)}:views:${statusId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'status_views',
          filter: `status_id=eq.${statusId}`,
        },
        (payload) => {
          const row = payload.new as { status_id?: string; viewer_id?: string };
          if (!row.status_id || row.viewer_id === user.id) return;
          setMine((current) => ({
            ...current,
            updates: current.updates.map((item) =>
              item.id === row.status_id ? { ...item, viewCount: (item.viewCount ?? 0) + 1 } : item,
            ),
          }));
          void fetchStatusViewers(statusId).then((next) => {
            setLiveViewers(next);
          });
        },
      )
      .subscribe(onRealtimeStatus('status-views'));
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user?.id, viewersOpen, viewersStatusId]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) return;
    // Like counts: only while viewing status UI (viewer sheet or status player open).
    if (!viewersOpen && !queue) return;
    const mineIds = new Set(mine.updates.map((item) => item.id).filter(Boolean));
    if (!mineIds.size) return;
    const channel = openRealtimeChannel(`${realtimeChannels.status(user.id)}:likes`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'status_likes' },
        (payload) => {
          const row = (payload.new ?? payload.old) as { status_id?: string };
          if (!row.status_id || !mineIds.has(row.status_id)) return;
          const delta = payload.eventType === 'INSERT' ? 1 : payload.eventType === 'DELETE' ? -1 : 0;
          if (!delta) return;
          setMine((current) => ({
            ...current,
            updates: current.updates.map((item) =>
              item.id === row.status_id
                ? { ...item, likeCount: Math.max(0, (item.likeCount ?? 0) + delta) }
                : item,
            ),
          }));
        },
      )
      .subscribe(onRealtimeStatus('status-likes'));
    return () => {
      void supabase.removeChannel(channel);
    };
    // Intentionally omit mine.updates identity — only re-bind when UI opens/closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue, user?.id, viewersOpen]);

  useEffect(() => {
    if (!viewersOpen || !live) return;
    let alive = true;
    setViewersLoading(true);
    void fetchStatusViewers(viewersStatusId)
      .then((next) => {
        if (alive) setLiveViewers(next);
      })
      .finally(() => {
        if (alive) setViewersLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [live, viewersOpen, viewersStatusId, mine.updates.length]);

  const openStatus = useCallback((items: StatusItem[], startId?: string, startUpdateIndex = 0) => {
    const ready = items.filter((item) => item.updates.length > 0);
    if (!ready.length) return;
    const startIdx = Math.max(0, startUpdateIndex);
    if (!startId) {
      setQueueStartUpdateIndex(startIdx);
      setQueue(ready);
      return;
    }
    const index = ready.findIndex((item) => item.id === startId);
    setQueueStartUpdateIndex(startIdx);
    setQueue(index >= 0 ? ready.slice(index) : ready);
  }, []);

  const closeStatus = useCallback(() => {
    setQueue(null);
    setQueueStartUpdateIndex(0);
  }, []);

  const markSeen = useCallback(
    (userId: string, updateId: string) => {
      setSeen((current) => {
        if (current.has(updateId)) return current;
        const next = new Set(current);
        next.add(updateId);
        setRecent((list) => {
          const userItem = list.find((item) => item.id === userId);
          if (!userItem || userItem.isMe) return list;
          if (unseenUpdates(userItem, next).length > 0) return list;
          setViewed((viewedList) =>
            viewedList.some((item) => item.id === userId)
              ? viewedList
              : [{ ...userItem, viewed: true, time: 'Just now' }, ...viewedList],
          );
          return list.filter((item) => item.id !== userId);
        });
        return next;
      });
      if (live) void viewLiveStatus(updateId);
    },
    [live],
  );

  const addStatus = useCallback(
    async (update: Omit<StatusUpdate, 'id' | 'time'>) => {
      if (!live) {
        const next: StatusUpdate = { ...update, id: `me-${Date.now()}`, time: 'Just now' };
        setMine((current) => decorateMine({ ...current, time: 'Just now', updates: [next, ...current.updates] }));
        return;
      }
      const saved = await createLiveStatus({
        type: update.type,
        text: update.text,
        uri: update.uri,
        color: update.color,
        duration: update.duration,
      });
      setMine((current) =>
        decorateMine({
          ...current,
          time: 'Just now',
          updates: [saved, ...current.updates.filter((item) => item.id !== saved.id)],
        }),
      );
    },
    [decorateMine, live],
  );

  const openGallery = useCallback(
    async (kind: 'images' | 'videos' = 'images') => {
      const assets = await pickFromLibrary([kind], true, 6);
      if (!assets.length) return;
      const drafts: StatusMediaDraft[] = assets.map((asset) => {
        const isVideo = kind === 'videos' || asset.type === 'video';
        return {
          type: isVideo ? 'video' : 'image',
          uri: asset.uri,
          duration: isVideo ? mediaDurationSeconds(asset.duration) : undefined,
        };
      });
      setMediaPreviewQueue(drafts);
      setMediaPreviewIndex(0);
      setMediaPreviewPosting(false);
    },
    [],
  );

  const queueStatusMedia = useCallback((drafts: StatusMediaDraft[]) => {
    if (!drafts.length) return;
    setMediaPreviewQueue(drafts);
    setMediaPreviewIndex(0);
    setMediaPreviewPosting(false);
  }, []);

  const closeMediaPreview = useCallback(() => {
    setMediaPreviewQueue([]);
    setMediaPreviewIndex(0);
    setMediaPreviewPosting(false);
  }, []);

  const sendMediaPreview = useCallback(
    async (caption: string) => {
      const draft = mediaPreviewQueue[mediaPreviewIndex];
      if (!draft || mediaPreviewPosting) return;
      setMediaPreviewPosting(true);
      try {
        await addStatus({
          type: draft.type,
          uri: draft.uri,
          text: caption,
          color: '#111827',
          duration: draft.duration,
        });
        const nextIndex = mediaPreviewIndex + 1;
        if (nextIndex < mediaPreviewQueue.length) {
          setMediaPreviewIndex(nextIndex);
        } else {
          setMediaPreviewQueue([]);
          setMediaPreviewIndex(0);
        }
      } finally {
        setMediaPreviewPosting(false);
      }
    },
    [addStatus, mediaPreviewIndex, mediaPreviewPosting, mediaPreviewQueue],
  );

  const replyToStatusUpdate = useCallback(
    async (authorId: string, statusId: string, text: string) => {
      if (!text.trim()) return null;
      if (!live) {
        return authorId;
      }
      const result = await replyToStatus(statusId, text);
      return result?.conversationId ?? null;
    },
    [live],
  );

  const toggleLike = useCallback(
    async (statusId: string) => {
      if (!statusId) return;
      if (!live) {
        setRecent((list) =>
          list.map((item) => ({
            ...item,
            updates: item.updates.map((update) =>
              update.id === statusId
                ? {
                    ...update,
                    likedByMe: !update.likedByMe,
                    likeCount: Math.max(0, (update.likeCount ?? 0) + (update.likedByMe ? -1 : 1)),
                  }
                : update,
            ),
          })),
        );
        setViewed((list) =>
          list.map((item) => ({
            ...item,
            updates: item.updates.map((update) =>
              update.id === statusId
                ? {
                    ...update,
                    likedByMe: !update.likedByMe,
                    likeCount: Math.max(0, (update.likeCount ?? 0) + (update.likedByMe ? -1 : 1)),
                  }
                : update,
            ),
          })),
        );
        return;
      }
      const result = await toggleStatusLike(statusId);
      if (!result) return;
      const patch = (update: StatusUpdate) =>
        update.id === statusId
          ? { ...update, likedByMe: result.liked, likeCount: result.likeCount }
          : update;
      setRecent((list) => list.map((item) => ({ ...item, updates: item.updates.map(patch) })));
      setViewed((list) => list.map((item) => ({ ...item, updates: item.updates.map(patch) })));
      setQueue((current) =>
        current
          ? current.map((item) => ({
              ...item,
              updates: item.updates.map(patch),
            }))
          : current,
      );
    },
    [live],
  );

  const viewers = live ? liveViewers : seedViewers(mine.updates.length);

  const value = useMemo<StatusContextValue>(
    () => ({
      mine: decorateMine(mine),
      recent,
      viewed,
      seen,
      queue,
      queueStartUpdateIndex,
      cameraOpen,
      composerOpen,
      createOpen,
      viewersOpen,
      mediaPreviewOpen: mediaPreviewQueue.length > 0,
      mediaPreviewDraft: mediaPreviewQueue[mediaPreviewIndex] ?? null,
      mediaPreviewIndex,
      mediaPreviewTotal: mediaPreviewQueue.length,
      mediaPreviewPosting,
      openStatus,
      closeStatus,
      markSeen,
      addStatus,
      openCamera: () => setCameraOpen(true),
      openComposer: () => setComposerOpen(true),
      openCreate: () => setCreateOpen(true),
      openGallery,
      queueStatusMedia,
      closeMediaPreview,
      sendMediaPreview,
      closeCamera: () => setCameraOpen(false),
      closeComposer: () => setComposerOpen(false),
      closeCreate: () => setCreateOpen(false),
      openViewers: (statusId?: string | null) => {
        setViewersStatusId(statusId ?? null);
        setViewersOpen(true);
      },
      closeViewers: () => {
        setViewersOpen(false);
        setViewersStatusId(null);
      },
      reload,
      viewers,
      viewersLoading,
      replyToStatusUpdate,
      toggleLike,
    }),
    [
      addStatus,
      cameraOpen,
      closeMediaPreview,
      closeStatus,
      composerOpen,
      createOpen,
      decorateMine,
      markSeen,
      mediaPreviewIndex,
      mediaPreviewPosting,
      mediaPreviewQueue,
      mine,
      openGallery,
      openStatus,
      queue,
      queueStartUpdateIndex,
      queueStatusMedia,
      recent,
      reload,
      replyToStatusUpdate,
      seen,
      sendMediaPreview,
      toggleLike,
      viewed,
      viewers,
      viewersLoading,
      viewersOpen,
    ],
  );

  return <StatusContext.Provider value={value}>{children}</StatusContext.Provider>;
}

export function useStatus() {
  const value = useContext(StatusContext);
  if (!value) throw new Error('useStatus must be used within StatusProvider');
  return value;
}
