import { Avatar } from '@/components/chat/avatar';
import { MediaViewer } from '@/components/chat/media-viewer';
import { CommentRow } from '@/components/feed/comment-row';
import { CommentMedia, CommentMediaAction } from '@/components/feed/comment-media';
import { MentionSuggestions } from '@/components/mentions/mention-suggestions';
import { AuthColors } from '@/constants/auth';
import type { CommentAttachment, PostComment } from '@/constants/comments';
import { BLANK_ACCOUNT, getAccountByHandle } from '@/constants/accounts';
import { useEngagement } from '@/context/engagement-context';
import { useAuth } from '@/context/auth-context';
import { useProfile } from '@/context/profile-context';
import { useReplyMutation } from '@/hooks/use-social-mutations';
import { useMentionInput } from '@/hooks/use-mention-input';
import { useRepliesRealtime } from '@/hooks/use-realtime-channels';
import { isLivePostId } from '@/lib/post-id';
import { fetchPostCard, fetchReplyTree } from '@/lib/posts-api';
import { commentFromPost } from '@/lib/posts-map';
import { isTextDocument, readTextDocument } from '@/lib/file-kind';
import { formatBytes, formatClock } from '@/lib/media-format';
import { openAccount } from '@/lib/open-account';
import { pickDocuments, pickFromLibrary } from '@/lib/pick-media';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ReplyTarget = {
  rootId: string;
  /** The comment or reply this message is aimed at. */
  commentId: string;
  name: string;
  handle: string;
  /** True when replying under an existing reply (not the top-level comment). */
  nested: boolean;
};

export type PostThreadSort = 'relevant' | 'newest' | 'all';

export type PostThreadComposerHandle = {
  focus: () => void;
};

type ThreadContextValue = ReturnType<typeof usePostThreadState>;

const PostThreadContext = createContext<ThreadContextValue | null>(null);

function usePostThreadContext() {
  const value = useContext(PostThreadContext);
  if (!value) throw new Error('Post thread components must be used within PostThreadRoot');
  return value;
}

function mediaDuration(raw?: number | null) {
  if (!raw) return undefined;
  return Math.max(1, Math.round(raw > 180 ? raw / 1000 : raw));
}

function commentTimeValue(comment: PostComment) {
  if (comment.createdAt) {
    const ms = Date.parse(comment.createdAt);
    if (Number.isFinite(ms)) return ms;
  }
  // Stable fallback for seed/local rows without timestamps.
  return comment.id;
}

function sortComments(items: PostComment[], mode: PostThreadSort, forReplies = false) {
  const copy = [...items];
  copy.sort((a, b) => {
    if (forReplies || mode === 'all') {
      // Thread replies / "All comments": oldest → newest (Facebook).
      const ta = commentTimeValue(a);
      const tb = commentTimeValue(b);
      if (ta < tb) return -1;
      if (ta > tb) return 1;
      return a.id.localeCompare(b.id);
    }
    if (mode === 'newest') {
      const ta = commentTimeValue(a);
      const tb = commentTimeValue(b);
      if (ta > tb) return -1;
      if (ta < tb) return 1;
      return b.id.localeCompare(a.id);
    }
    // Most relevant: likes, then newest.
    if (b.likes !== a.likes) return b.likes - a.likes;
    const ta = commentTimeValue(a);
    const tb = commentTimeValue(b);
    if (ta > tb) return -1;
    if (ta < tb) return 1;
    return b.id.localeCompare(a.id);
  });
  return copy;
}

/** Flatten reply-to-reply under the top-level comment (Facebook-style). */
function arrangeCommentThread(comments: PostComment[], postId: string, sort: PostThreadSort) {
  const byId = new Map(comments.map((item) => [item.id, item]));

  function findRootId(comment: PostComment): string | null {
    let current: PostComment | undefined = comment;
    const seen = new Set<string>();
    while (current?.parentId) {
      if (seen.has(current.id)) return null;
      seen.add(current.id);
      if (current.parentId === postId) return null;
      const parent = byId.get(current.parentId);
      if (!parent) {
        // Parent not in this payload — avoid hiding the reply under a missing id.
        return null;
      }
      if (!parent.parentId || parent.parentId === postId) return parent.id;
      current = parent;
    }
    return null;
  }

  const roots: PostComment[] = [];
  const repliesByParent: Record<string, PostComment[]> = {};

  for (const comment of comments) {
    const rootId = findRootId(comment);
    if (!rootId) {
      roots.push(comment.parentId ? { ...comment, parentId: undefined } : comment);
      continue;
    }

    const directParent = comment.parentId ? byId.get(comment.parentId) : undefined;
    const replyToOther =
      directParent && directParent.id !== rootId
        ? { replyToName: directParent.name, replyToHandle: directParent.handle }
        : {};

    const nested: PostComment = {
      ...comment,
      parentId: rootId,
      ...replyToOther,
    };
    repliesByParent[rootId] = [...(repliesByParent[rootId] ?? []), nested];
  }

  // Drop accidental root duplicates that also appear as nested.
  const nestedIds = new Set(Object.values(repliesByParent).flatMap((rows) => rows.map((row) => row.id)));
  const uniqueRoots = roots.filter((row) => !nestedIds.has(row.id));

  const sortedRoots = sortComments(uniqueRoots, sort);
  const sortedReplies: Record<string, PostComment[]> = {};
  for (const root of sortedRoots) {
    sortedReplies[root.id] = sortComments(repliesByParent[root.id] ?? [], 'all', true);
  }
  return { roots: sortedRoots, repliesByParent: sortedReplies };
}

function attachmentFromAsset(
  asset: ImagePicker.ImagePickerAsset,
  kind?: 'image' | 'video',
): CommentAttachment {
  const isVideo = kind === 'video' || asset.type === 'video';
  return {
    type: isVideo ? 'video' : 'image',
    uri: asset.uri,
    fileName: asset.fileName ?? (isVideo ? 'Video' : 'Photo'),
    fileSize: asset.fileSize,
    mimeType: asset.mimeType,
    duration: isVideo ? mediaDuration(asset.duration) : undefined,
  };
}

function usePostThreadState(
  postId: string | undefined,
  active: boolean,
  onBeforeProfileNavigate?: () => void,
  focus?: {
    commentId?: string;
    replyId?: string;
    onCommentLayout?: (commentId: string, y: number) => void;
  },
  sort: PostThreadSort = 'relevant',
) {
  const {
    commentsFor,
    addComment,
    removeComment,
    replaceComment,
    applyServerReactions,
  } = useEngagement();
  const { user } = useAuth();
  const replyMutation = useReplyMutation({ removeComment, replaceComment });
  const mention = useMentionInput('');
  const draft = mention.text;
  const setDraft = mention.setText;
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [pending, setPending] = useState<CommentAttachment | null>(null);
  const [viewer, setViewer] = useState<CommentAttachment | null>(null);
  const [remote, setRemote] = useState<PostComment[]>([]);
  const [outgoing, setOutgoing] = useState<PostComment[]>([]);
  const [highlightId, setHighlightId] = useState<string | undefined>(
    focus?.replyId ?? focus?.commentId,
  );

  const local = postId ? commentsFor(postId) : [];
  const comments = useMemo(() => {
    const seen = new Set<string>();
    const merged: PostComment[] = [];
    for (const item of [...outgoing, ...local, ...remote]) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      merged.push(item);
    }
    return merged;
  }, [local, outgoing, remote]);

  const { roots, repliesByParent } = useMemo(() => {
    if (!postId) return { roots: [] as PostComment[], repliesByParent: {} as Record<string, PostComment[]> };
    const arranged = arrangeCommentThread(comments, postId, sort);
    const outgoingIds = new Set(outgoing.map((item) => item.id));
    if (!outgoingIds.size) return arranged;
    const pinnedRoots = [
      ...arranged.roots.filter((item) => !outgoingIds.has(item.id)),
      ...arranged.roots.filter((item) => outgoingIds.has(item.id)),
    ];
    const pinnedReplies: Record<string, PostComment[]> = {};
    for (const root of pinnedRoots) {
      const replies = arranged.repliesByParent[root.id] ?? [];
      pinnedReplies[root.id] = [
        ...replies.filter((item) => !outgoingIds.has(item.id)),
        ...replies.filter((item) => outgoingIds.has(item.id)),
      ];
    }
    return { roots: pinnedRoots, repliesByParent: pinnedReplies };
  }, [comments, outgoing, postId, sort]);

  useEffect(() => {
    if (!active || !postId) {
      setDraft('');
      setReplyTo(null);
      setExpanded(new Set());
      setPending(null);
      setRemote([]);
      setOutgoing([]);
      return;
    }
    if (!isLivePostId(postId)) return;
    let alive = true;
    void (async () => {
      const tree = await fetchReplyTree(postId);
      if (!alive) return;
      const rootIdSet = new Set(tree.rootIds);
      applyServerReactions(
        tree.items
          .filter((post) => post.viewerLiked)
          .map((post) => ({
            id: post.id,
            liked: true,
          })),
      );
      const mapped = tree.items.map((post) => {
        const base = commentFromPost(post, postId);
        if (!post.replyToId || post.replyToId === postId) {
          return { ...base, parentId: undefined, postId };
        }
        // Prefer attaching under the known root when the server says so.
        if (rootIdSet.has(post.replyToId)) {
          return { ...base, parentId: post.replyToId, postId };
        }
        // Reply-to-reply: keep the direct parent so we can flatten under the root.
        return { ...base, parentId: post.replyToId, postId };
      });
      // Prefer server root order when present.
      if (tree.rootIds.length) {
        const order = new Map(tree.rootIds.map((id, index) => [id, index]));
        mapped.sort((a, b) => {
          const ai = order.has(a.id) ? order.get(a.id)! : Number.MAX_SAFE_INTEGER;
          const bi = order.has(b.id) ? order.get(b.id)! : Number.MAX_SAFE_INTEGER;
          if (ai !== bi) return ai - bi;
          return 0;
        });
      }
      setRemote(mapped);
    })();
    return () => {
      alive = false;
    };
  }, [active, applyServerReactions, postId, setDraft]);

  useEffect(() => {
    const focusId = focus?.commentId;
    if (!focusId) return;
    setExpanded((current) => new Set(current).add(focusId));
    setHighlightId(focus?.replyId ?? focusId);
    const timer = setTimeout(() => setHighlightId(undefined), 3500);
    return () => clearTimeout(timer);
  }, [focus?.commentId, focus?.replyId, comments.length]);

  useRepliesRealtime(active ? postId : undefined, (replyId) => {
    if (!postId) return;
    void fetchPostCard(replyId).then((post) => {
      if (!post) return;
      const comment = {
        ...commentFromPost(post, postId),
        parentId:
          post.replyToId && post.replyToId !== postId ? post.replyToId : undefined,
        postId,
      };
      if (post.authorId === 'me') return;
      setRemote((current) => (current.some((item) => item.id === comment.id) ? current : [...current, comment]));
    });
  });

  function startReply(comment: PostComment) {
    const rootId = comment.parentId ?? comment.id;
    setReplyTo({
      rootId,
      commentId: comment.id,
      name: comment.name,
      handle: comment.handle,
      nested: Boolean(comment.parentId),
    });
    setExpanded((current) => new Set(current).add(rootId));
  }

  function send() {
    if (!postId) return;
    if (!draft.trim() && !pending) return;
    const text = draft;
    const attachment = pending ?? undefined;
    const parentId = replyTo?.commentId;
    const target = replyTo;
    const comment = addComment(postId, text, parentId, attachment);
    setDraft('');
    setPending(null);
    if (target) {
      setExpanded((current) => new Set(current).add(target.rootId));
    }
    setReplyTo(null);
    if (!comment) return;
    const optimistic =
      target?.nested
        ? {
            ...comment,
            replyToName: target.name,
            replyToHandle: target.handle,
          }
        : comment;
    if (optimistic !== comment) {
      replaceComment(comment.id, optimistic);
    }
    setOutgoing((current) => [optimistic, ...current.filter((item) => item.id !== optimistic.id)]);
    replyMutation.mutate(
      {
        postId,
        text,
        parentId,
        attachment,
        comment: optimistic,
        userId: user?.id,
      },
      {
        onSuccess: (data) => {
          if (!data.live) return;
          setOutgoing((current) =>
            current.map((item) =>
              item.id === optimistic.id ? { ...item, id: data.live!.id, text: data.live!.body || item.text } : item,
            ),
          );
        },
        onError: () => {
          setOutgoing((current) => current.filter((item) => item.id !== optimistic.id));
        },
      },
    );
  }

  async function pickLibrary(mediaTypes: ('images' | 'videos')[]) {
    const assets = await pickFromLibrary(mediaTypes, false);
    const asset = assets[0];
    if (!asset) return;
    setPending(attachmentFromAsset(asset, mediaTypes[0] === 'videos' ? 'video' : 'image'));
  }

  async function capture(kind: 'image' | 'video') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Camera', 'Allow camera access to take a photo or video.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: [kind === 'video' ? 'videos' : 'images'],
      quality: 0.85,
      videoMaxDuration: 60,
    });
    if (result.canceled || !result.assets[0]) return;
    setPending(attachmentFromAsset(result.assets[0], kind));
  }

  function openCameraMenu() {
    Alert.alert('Camera', 'Add a photo or video to this comment.', [
      { text: 'Take photo', onPress: () => void capture('image') },
      { text: 'Record video', onPress: () => void capture('video') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function pickDocument() {
    const assets = await pickDocuments(false);
    const asset = assets[0];
    if (!asset) return;
    const textPreview = isTextDocument(asset.name, asset.mimeType)
      ? ((await readTextDocument(asset.uri)) ?? undefined)
      : undefined;
    setPending({
      type: 'file',
      uri: asset.uri,
      fileName: asset.name,
      fileSize: asset.size,
      mimeType: asset.mimeType ?? undefined,
      textPreview,
    });
  }

  async function openAttachment(attachment: CommentAttachment) {
    if (attachment.type === 'file' && !attachment.textPreview) {
      try {
        await Linking.openURL(attachment.uri);
      } catch {
        Alert.alert('File', 'Could not open this document.');
      }
      return;
    }
    setViewer(attachment);
  }

  function openCommentProfile(comment: PostComment) {
    onBeforeProfileNavigate?.();
    const preview = {
      ...BLANK_ACCOUNT,
      id: comment.authorId || getAccountByHandle(comment.handle)?.id || comment.handle,
      supabaseId: comment.authorId && comment.authorId !== 'me' ? comment.authorId : undefined,
      name: comment.name,
      handle: comment.handle,
      initials: comment.initials,
      color: comment.color,
      verified: Boolean(comment.verified),
      avatarUri: comment.avatarUri,
    };
    openAccount(preview.supabaseId || preview.id, preview);
  }

  return {
    draft,
    setDraft,
    replyTo,
    setReplyTo,
    pending,
    setPending,
    viewer,
    setViewer,
    roots,
    repliesByParent,
    expanded,
    setExpanded,
    startReply,
    send,
    pickLibrary,
    openCameraMenu,
    pickDocument,
    openAttachment,
    openCommentProfile,
    canSend: Boolean(draft.trim() || pending),
    mention,
    highlightId,
    focusCommentId: focus?.commentId,
    onCommentLayout: focus?.onCommentLayout,
  };
}

type PostThreadRootProps = {
  postId: string;
  active?: boolean;
  sort?: PostThreadSort;
  onBeforeProfileNavigate?: () => void;
  focusCommentId?: string;
  highlightReplyId?: string;
  onCommentLayout?: (commentId: string, y: number) => void;
  children: ReactNode;
};

export function PostThreadRoot({
  postId,
  active = true,
  sort = 'relevant',
  onBeforeProfileNavigate,
  focusCommentId,
  highlightReplyId,
  onCommentLayout,
  children,
}: PostThreadRootProps) {
  const thread = usePostThreadState(postId, active, onBeforeProfileNavigate, {
    commentId: focusCommentId,
    replyId: highlightReplyId,
    onCommentLayout,
  }, sort);
  return <PostThreadContext.Provider value={thread}>{children}</PostThreadContext.Provider>;
}

export function PostThreadList({ facebookStyle = false }: { facebookStyle?: boolean }) {
  const thread = usePostThreadContext();

  if (thread.roots.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Ionicons name="chatbubbles-outline" size={40} color={AuthColors.lightBorder} />
        <Text style={styles.emptyTitle}>No comments yet</Text>
        <Text style={styles.empty}>Be the first to comment.</Text>
      </View>
    );
  }

  return (
    <>
      {thread.roots.map((comment) => {
        const replies = thread.repliesByParent[comment.id] ?? [];
        const forceExpand =
          thread.focusCommentId === comment.id ||
          replies.some((reply) => reply.id === thread.focusCommentId || reply.id === thread.highlightId);
        const showReplies =
          forceExpand || thread.expanded.has(comment.id) || replies.length <= 1;
        const visibleReplies = showReplies ? replies : replies.slice(0, 1);
        const hiddenCount = Math.max(0, replies.length - visibleReplies.length);
        return (
          <View
            key={comment.id}
            style={styles.threadGroup}
            onLayout={(event) => {
              thread.onCommentLayout?.(comment.id, event.nativeEvent.layout.y);
            }}>
            <CommentRow
              comment={comment}
              replyCount={replies.length}
              highlighted={thread.highlightId === comment.id}
              onReply={() => thread.startReply(comment)}
              onProfile={() => thread.openCommentProfile(comment)}
              onOpenAttachment={thread.openAttachment}
            />
            {visibleReplies.length ? (
              <View style={[styles.repliesCol, facebookStyle && styles.repliesColFb]}>
                <View style={styles.repliesRail} />
                <View style={styles.repliesList}>
                  {visibleReplies.map((reply) => (
                    <View
                      key={reply.id}
                      onLayout={(event) => {
                        thread.onCommentLayout?.(reply.id, event.nativeEvent.layout.y);
                      }}>
                      <CommentRow
                        comment={reply}
                        nested
                        highlighted={thread.highlightId === reply.id}
                        onReply={() => thread.startReply(reply)}
                        onProfile={() => thread.openCommentProfile(reply)}
                        onOpenAttachment={thread.openAttachment}
                      />
                    </View>
                  ))}
                  {hiddenCount > 0 ? (
                    <Pressable
                      onPress={() => thread.setExpanded((current) => new Set(current).add(comment.id))}
                      style={styles.moreReplies}>
                      <View style={styles.moreLine} />
                      <Text style={styles.moreText}>
                        View {hiddenCount} more {hiddenCount === 1 ? 'reply' : 'replies'}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>
        );
      })}
    </>
  );
}

type PostThreadComposerProps = {
  showMediaBar?: boolean;
  facebookStyle?: boolean;
  paddingBottom?: number;
};

export const PostThreadComposer = forwardRef(function PostThreadComposer(
  { showMediaBar = true, facebookStyle = false, paddingBottom = 0 }: PostThreadComposerProps,
  ref: Ref<PostThreadComposerHandle>,
) {
  const inputRef = useRef<TextInput>(null);
  const thread = usePostThreadContext();
  const { profile } = useProfile();

  useImperativeHandle(ref, () => ({
    focus: () => {
      setTimeout(() => inputRef.current?.focus(), 50);
    },
  }));

  if (facebookStyle) {
    return (
      <View style={[styles.composerWrap, styles.composerWrapFb, { paddingBottom }]}>
        {thread.replyTo ? (
          <View style={styles.replyBar}>
            <Text style={styles.replyBarText} numberOfLines={1}>
              Replying to {thread.replyTo.name}
            </Text>
            <Pressable onPress={() => thread.setReplyTo(null)} hitSlop={8}>
              <Ionicons name="close" size={16} color={AuthColors.lightMuted} />
            </Pressable>
          </View>
        ) : null}

        {thread.pending ? (
          <View style={styles.pending}>
            {thread.pending.type === 'file' ? (
              <View style={styles.pendingFile}>
                <Ionicons name="document-text" size={16} color={AuthColors.primary} />
                <View style={styles.pendingCopy}>
                  <Text style={styles.pendingName} numberOfLines={1}>
                    {thread.pending.fileName}
                  </Text>
                </View>
              </View>
            ) : (
              <CommentMedia attachment={thread.pending} compact />
            )}
            <Pressable onPress={() => thread.setPending(null)} hitSlop={8} style={styles.pendingClear}>
              <Ionicons name="close" size={14} color={AuthColors.lightText} />
            </Pressable>
          </View>
        ) : null}

        <MentionSuggestions
          visible={thread.mention.showSuggestions}
          loading={thread.mention.loading}
          items={thread.mention.suggestions}
          onPick={thread.mention.pickMention}
        />

        <View style={styles.fbComposer}>
          <Avatar
            initials={profile.initials}
            color={profile.color}
            size={36}
            uri={profile.avatarUri}
          />
          <View style={styles.fbInputWrap}>
            <TextInput
              ref={inputRef}
              value={thread.draft}
              onChangeText={thread.mention.onChangeText}
              onSelectionChange={thread.mention.onSelectionChange}
              placeholder={
                thread.replyTo ? `Reply to ${thread.replyTo.name}...` : 'Write a comment...'
              }
              placeholderTextColor={AuthColors.lightMuted}
              style={styles.fbInput}
              multiline
            />
            <View style={styles.fbTools}>
              <Pressable
                hitSlop={6}
                onPress={() => void thread.pickLibrary(['images'])}
                style={styles.fbTool}>
                <Ionicons name="camera-outline" size={20} color={AuthColors.lightMuted} />
              </Pressable>
              <Pressable
                hitSlop={6}
                onPress={() => {
                  thread.mention.insertAtSymbol();
                  inputRef.current?.focus();
                }}
                style={styles.fbTool}>
                <Ionicons name="happy-outline" size={20} color={AuthColors.lightMuted} />
              </Pressable>
              {thread.canSend ? (
                <Pressable
                  onPress={thread.send}
                  accessibilityRole="button"
                  accessibilityLabel="Send comment"
                  style={styles.fbSend}
                  hitSlop={6}>
                  <Ionicons name="send" size={16} color={AuthColors.primary} />
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.composerWrap, { paddingBottom }]}>
      {thread.replyTo ? (
        <View style={styles.replyBar}>
          <Text style={styles.replyBarText} numberOfLines={1}>
            Replying to {thread.replyTo.handle}
          </Text>
          <Pressable onPress={() => thread.setReplyTo(null)} hitSlop={8}>
            <Ionicons name="close" size={16} color={AuthColors.lightMuted} />
          </Pressable>
        </View>
      ) : null}

      {thread.pending ? (
        <View style={styles.pending}>
          {thread.pending.type === 'file' ? (
            <View style={styles.pendingFile}>
              <Ionicons name="document-text" size={16} color={AuthColors.primary} />
              <View style={styles.pendingCopy}>
                <Text style={styles.pendingName} numberOfLines={1}>
                  {thread.pending.fileName}
                </Text>
                {thread.pending.textPreview ? (
                  <Text style={styles.pendingPreview} numberOfLines={2}>
                    {thread.pending.textPreview}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : (
            <>
              <CommentMedia attachment={thread.pending} compact />
              <View style={styles.pendingCopy}>
                <Text style={styles.pendingName} numberOfLines={1}>
                  {thread.pending.type === 'video' ? 'Video ready' : 'Photo ready'}
                </Text>
                <Text style={styles.pendingPreview} numberOfLines={1}>
                  {[
                    thread.pending.fileName,
                    thread.pending.type === 'video' && thread.pending.duration
                      ? formatClock(thread.pending.duration)
                      : formatBytes(thread.pending.fileSize),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            </>
          )}
          <Pressable onPress={() => thread.setPending(null)} hitSlop={8} style={styles.pendingClear}>
            <Ionicons name="close" size={14} color={AuthColors.lightText} />
          </Pressable>
        </View>
      ) : null}

      {showMediaBar ? (
        <View style={styles.mediaBar}>
          <CommentMediaAction
            icon="at"
            label="Mention"
            onPress={() => {
              thread.mention.insertAtSymbol();
              inputRef.current?.focus();
            }}
          />
          <CommentMediaAction
            icon="image-outline"
            label="Photo"
            onPress={() => void thread.pickLibrary(['images'])}
          />
          <CommentMediaAction
            icon="videocam-outline"
            label="Video"
            onPress={() => void thread.pickLibrary(['videos'])}
          />
          <CommentMediaAction icon="camera-outline" label="Camera" onPress={thread.openCameraMenu} />
          <CommentMediaAction
            icon="document-text-outline"
            label="File"
            onPress={() => void thread.pickDocument()}
          />
        </View>
      ) : null}

      <MentionSuggestions
        visible={thread.mention.showSuggestions}
        loading={thread.mention.loading}
        items={thread.mention.suggestions}
        onPick={thread.mention.pickMention}
      />

      <View style={styles.composer}>
        <TextInput
          ref={inputRef}
          value={thread.draft}
          onChangeText={thread.mention.onChangeText}
          onSelectionChange={thread.mention.onSelectionChange}
          placeholder={
            thread.pending
              ? thread.pending.type === 'video'
                ? 'Add a caption to your video...'
                : thread.pending.type === 'image'
                  ? 'Add a caption to your photo...'
                  : 'Post your reply...'
              : thread.replyTo
                ? `Reply to ${thread.replyTo.name}...`
                : 'Post your reply...'
          }
          placeholderTextColor={AuthColors.lightMuted}
          style={styles.input}
          multiline
        />
        <Pressable
          onPress={thread.send}
          disabled={!thread.canSend}
          accessibilityRole="button"
          accessibilityLabel="Send comment"
          style={[styles.send, !thread.canSend && styles.sendOff]}>
          <Ionicons name="send" size={16} color={AuthColors.white} />
        </Pressable>
      </View>
    </View>
  );
});

export function PostThreadViewer() {
  const thread = usePostThreadContext();
  return (
    <MediaViewer
      message={
        thread.viewer
          ? {
              uri: thread.viewer.uri,
              type: thread.viewer.type,
              text: thread.viewer.fileName ?? '',
              fileName: thread.viewer.fileName,
              fileText: thread.viewer.textPreview,
            }
          : null
      }
      onClose={() => thread.setViewer(null)}
    />
  );
}

type PostThreadPanelProps = {
  postId: string;
  active?: boolean;
  listMaxHeight?: number;
  showMediaBar?: boolean;
  facebookStyle?: boolean;
  onBeforeProfileNavigate?: () => void;
};

export function PostThreadPanel({
  postId,
  active = true,
  listMaxHeight,
  showMediaBar,
  facebookStyle = false,
  onBeforeProfileNavigate,
}: PostThreadPanelProps) {
  const insets = useSafeAreaInsets();
  const mediaBar = showMediaBar ?? !facebookStyle;

  return (
    <PostThreadRoot postId={postId} active={active} onBeforeProfileNavigate={onBeforeProfileNavigate}>
      <ScrollView
        style={facebookStyle ? styles.flexList : listMaxHeight ? { maxHeight: listMaxHeight } : undefined}
        contentContainerStyle={[styles.listContent, facebookStyle && styles.listContentFb]}
        keyboardShouldPersistTaps="handled">
        <PostThreadList facebookStyle={facebookStyle} />
      </ScrollView>
      <PostThreadComposer
        facebookStyle={facebookStyle}
        showMediaBar={mediaBar}
        paddingBottom={facebookStyle ? 8 : Math.max(insets.bottom, 12)}
      />
      <PostThreadViewer />
    </PostThreadRoot>
  );
}

const styles = StyleSheet.create({
  flexList: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  listContentFb: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 20,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  empty: {
    textAlign: 'center',
    color: AuthColors.lightMuted,
    fontSize: 14,
  },
  threadGroup: {
    marginBottom: 4,
  },
  repliesCol: {
    flexDirection: 'row',
    marginTop: 2,
    marginLeft: 18,
    paddingLeft: 10,
  },
  repliesColFb: {
    marginLeft: 16,
  },
  repliesRail: {
    width: 2,
    borderRadius: 1,
    backgroundColor: AuthColors.lightBorder,
    marginRight: 10,
    marginTop: 4,
    marginBottom: 8,
  },
  repliesList: {
    flex: 1,
    minWidth: 0,
  },
  moreReplies: {
    marginTop: 2,
    marginBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  moreLine: {
    width: 22,
    height: 1,
    backgroundColor: AuthColors.lightBorder,
  },
  moreText: {
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.lightMuted,
  },
  composerWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: AuthColors.lightBorder,
    backgroundColor: AuthColors.white,
  },
  composerWrapFb: {
    borderTopColor: AuthColors.lightFill,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: AuthColors.lightCard,
  },
  replyBarText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: AuthColors.primary,
  },
  pending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  pendingFile: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: AuthColors.lightFill,
  },
  pendingCopy: {
    flex: 1,
    minWidth: 0,
  },
  pendingName: {
    fontSize: 13,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  pendingPreview: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: AuthColors.lightMuted,
  },
  pendingClear: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: AuthColors.lightFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 90,
    borderRadius: 21,
    backgroundColor: AuthColors.lightFill,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: AuthColors.lightText,
  },
  send: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendOff: {
    opacity: 0.4,
  },
  fbComposer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 4,
  },
  fbInputWrap: {
    flex: 1,
    minHeight: 40,
    borderRadius: 20,
    backgroundColor: AuthColors.lightFill,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 4,
  },
  fbInput: {
    flex: 1,
    maxHeight: 100,
    paddingVertical: 8,
    paddingRight: 8,
    fontSize: 15,
    color: AuthColors.lightText,
  },
  fbTools: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 4,
  },
  fbTool: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fbSend: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
