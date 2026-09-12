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
  name: string;
  handle: string;
};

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
  focus?: { commentId?: string; replyId?: string; onCommentLayout?: (commentId: string, y: number) => void },
) {
  const {
    commentsFor,
    addComment,
    removeComment,
    replaceComment,
    toggleCommentLike,
    isCommentLiked,
  } = useEngagement();
  const { user } = useAuth();
  const replyMutation = useReplyMutation({ removeComment, replaceComment });
  const mention = useMentionInput('');
  const draft = mention.text;
  const setDraft = mention.setText;
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<CommentAttachment | null>(null);
  const [viewer, setViewer] = useState<CommentAttachment | null>(null);
  const [remote, setRemote] = useState<PostComment[]>([]);
  const [highlightId, setHighlightId] = useState<string | undefined>(
    focus?.replyId ?? focus?.commentId,
  );

  const local = postId ? commentsFor(postId) : [];
  const comments = useMemo(() => {
    const seen = new Set(local.map((item) => item.id));
    return [...local, ...remote.filter((item) => !seen.has(item.id))];
  }, [local, remote]);
  const roots = useMemo(() => comments.filter((item) => !item.parentId), [comments]);
  const repliesByParent = useMemo(() => {
    const map: Record<string, PostComment[]> = {};
    for (const item of comments) {
      if (!item.parentId) continue;
      map[item.parentId] = [...(map[item.parentId] ?? []), item];
    }
    return map;
  }, [comments]);

  useEffect(() => {
    if (!active || !postId) {
      setDraft('');
      setReplyTo(null);
      setExpanded(new Set());
      setPending(null);
      setRemote([]);
      return;
    }
    if (!isLivePostId(postId)) return;
    let alive = true;
    void (async () => {
      const tree = await fetchReplyTree(postId);
      if (!alive) return;
      const rootIdSet = new Set(tree.rootIds);
      const mapped = tree.items.map((post) => {
        const base = commentFromPost(post, postId);
        // Nested replies point at a root comment, not the original post.
        if (post.replyToId && rootIdSet.has(post.replyToId)) {
          return { ...base, parentId: post.replyToId, postId };
        }
        return { ...base, postId };
      });
      setRemote(mapped);
    })();
    return () => {
      alive = false;
    };
  }, [active, postId]);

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
    setReplyTo({ rootId, name: comment.name, handle: comment.handle });
    setExpanded((current) => new Set(current).add(rootId));
  }

  function send() {
    if (!postId) return;
    if (!draft.trim() && !pending) return;
    const text = draft;
    const attachment = pending ?? undefined;
    const parentId = replyTo?.rootId;
    const comment = addComment(postId, text, parentId, attachment);
    setDraft('');
    setPending(null);
    if (replyTo) {
      setExpanded((current) => new Set(current).add(replyTo.rootId));
    }
    setReplyTo(null);
    if (!comment) return;
    replyMutation.mutate({
      postId,
      text,
      parentId,
      attachment,
      comment,
      userId: user?.id,
    });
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
    isCommentLiked,
    toggleCommentLike,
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
  onBeforeProfileNavigate?: () => void;
  focusCommentId?: string;
  highlightReplyId?: string;
  onCommentLayout?: (commentId: string, y: number) => void;
  children: ReactNode;
};

export function PostThreadRoot({
  postId,
  active = true,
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
  });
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
        const hiddenCount = Math.max(0, replies.length - 1);
        return (
          <View
            key={comment.id}
            onLayout={(event) => {
              thread.onCommentLayout?.(comment.id, event.nativeEvent.layout.y);
            }}>
            <CommentRow
              comment={comment}
              liked={thread.isCommentLiked(comment.id)}
              replyCount={replies.length}
              highlighted={thread.highlightId === comment.id}
              onLike={() => thread.toggleCommentLike(comment.id)}
              onReply={() => thread.startReply(comment)}
              onProfile={() => thread.openCommentProfile(comment)}
              onOpenAttachment={thread.openAttachment}
            />
            {showReplies
              ? replies.map((reply) => (
                  <View
                    key={reply.id}
                    onLayout={(event) => {
                      // Nested y is relative to this thread group — approximate with parent y.
                      thread.onCommentLayout?.(
                        reply.id,
                        event.nativeEvent.layout.y,
                      );
                    }}>
                    <CommentRow
                      comment={reply}
                      nested
                      liked={thread.isCommentLiked(reply.id)}
                      highlighted={thread.highlightId === reply.id}
                      onLike={() => thread.toggleCommentLike(reply.id)}
                      onReply={() => thread.startReply(reply)}
                      onProfile={() => thread.openCommentProfile(reply)}
                      onOpenAttachment={thread.openAttachment}
                    />
                  </View>
                ))
              : replies.slice(0, 1).map((reply) => (
                  <CommentRow
                    key={reply.id}
                    comment={reply}
                    nested
                    liked={thread.isCommentLiked(reply.id)}
                    highlighted={thread.highlightId === reply.id}
                    onLike={() => thread.toggleCommentLike(reply.id)}
                    onReply={() => thread.startReply(reply)}
                    onProfile={() => thread.openCommentProfile(reply)}
                    onOpenAttachment={thread.openAttachment}
                  />
                ))}
            {replies.length > 1 && !showReplies ? (
              <Pressable
                onPress={() => thread.setExpanded((current) => new Set(current).add(comment.id))}
                style={[styles.moreReplies, facebookStyle && styles.moreRepliesFb]}>
                <View style={styles.moreLine} />
                <Text style={styles.moreText}>
                  View {hiddenCount} more {hiddenCount === 1 ? 'reply' : 'replies'}
                </Text>
              </Pressable>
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
                <Pressable onPress={thread.send} style={styles.fbSend} hitSlop={6}>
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
  moreReplies: {
    marginLeft: 46,
    marginBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  moreRepliesFb: {
    marginLeft: 44,
    marginTop: 2,
    marginBottom: 8,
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
