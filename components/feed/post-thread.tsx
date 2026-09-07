import { MediaViewer } from '@/components/chat/media-viewer';
import { CommentRow } from '@/components/feed/comment-row';
import { CommentMedia, CommentMediaAction } from '@/components/feed/comment-media';
import { MentionSuggestions } from '@/components/mentions/mention-suggestions';
import { AuthColors } from '@/constants/auth';
import type { CommentAttachment, PostComment } from '@/constants/comments';
import { getAccountByHandle } from '@/constants/accounts';
import { useEngagement } from '@/context/engagement-context';
import { useAuth } from '@/context/auth-context';
import { useReplyMutation } from '@/hooks/use-social-mutations';
import { useMentionInput } from '@/hooks/use-mention-input';
import { useRepliesRealtime } from '@/hooks/use-realtime-channels';
import { isLivePostId } from '@/lib/post-id';
import { fetchPostCard, fetchReplies } from '@/lib/posts-api';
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

function usePostThreadState(postId: string | undefined, active: boolean, onBeforeProfileNavigate?: () => void) {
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
    void fetchReplies(postId).then((page) => {
      if (!alive) return;
      setRemote(page.items.map((post) => ({ ...commentFromPost(post), postId })));
    });
    return () => {
      alive = false;
    };
  }, [active, postId]);

  useRepliesRealtime(active ? postId : undefined, (replyId) => {
    if (!postId) return;
    void fetchPostCard(replyId).then((post) => {
      if (!post) return;
      const comment = { ...commentFromPost(post), postId };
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
    const account = getAccountByHandle(comment.handle);
    openAccount(account?.id);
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
  };
}

type PostThreadRootProps = {
  postId: string;
  active?: boolean;
  onBeforeProfileNavigate?: () => void;
  children: ReactNode;
};

export function PostThreadRoot({ postId, active = true, onBeforeProfileNavigate, children }: PostThreadRootProps) {
  const thread = usePostThreadState(postId, active, onBeforeProfileNavigate);
  return <PostThreadContext.Provider value={thread}>{children}</PostThreadContext.Provider>;
}

export function PostThreadList() {
  const thread = usePostThreadContext();

  if (thread.roots.length === 0) {
    return <Text style={styles.empty}>Be the first to reply.</Text>;
  }

  return (
    <>
      {thread.roots.map((comment) => {
        const replies = thread.repliesByParent[comment.id] ?? [];
        const showReplies = thread.expanded.has(comment.id) || replies.length <= 1;
        return (
          <View key={comment.id}>
            <CommentRow
              comment={comment}
              liked={thread.isCommentLiked(comment.id)}
              replyCount={replies.length}
              onLike={() => thread.toggleCommentLike(comment.id)}
              onReply={() => thread.startReply(comment)}
              onProfile={() => thread.openCommentProfile(comment)}
              onOpenAttachment={thread.openAttachment}
            />
            {showReplies
              ? replies.map((reply) => (
                  <CommentRow
                    key={reply.id}
                    comment={reply}
                    nested
                    liked={thread.isCommentLiked(reply.id)}
                    onLike={() => thread.toggleCommentLike(reply.id)}
                    onReply={() => thread.startReply(reply)}
                    onProfile={() => thread.openCommentProfile(reply)}
                    onOpenAttachment={thread.openAttachment}
                  />
                ))
              : replies.slice(0, 1).map((reply) => (
                  <CommentRow
                    key={reply.id}
                    comment={reply}
                    nested
                    liked={thread.isCommentLiked(reply.id)}
                    onLike={() => thread.toggleCommentLike(reply.id)}
                    onReply={() => thread.startReply(reply)}
                    onProfile={() => thread.openCommentProfile(reply)}
                    onOpenAttachment={thread.openAttachment}
                  />
                ))}
            {replies.length > 1 && !thread.expanded.has(comment.id) ? (
              <Pressable
                onPress={() => thread.setExpanded((current) => new Set(current).add(comment.id))}
                style={styles.moreReplies}>
                <View style={styles.moreLine} />
                <Text style={styles.moreText}>View {replies.length} replies</Text>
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
  paddingBottom?: number;
};

export const PostThreadComposer = forwardRef(function PostThreadComposer(
  { showMediaBar = true, paddingBottom = 0 }: PostThreadComposerProps,
  ref: Ref<PostThreadComposerHandle>,
) {
  const inputRef = useRef<TextInput>(null);
  const thread = usePostThreadContext();

  useImperativeHandle(ref, () => ({
    focus: () => {
      setTimeout(() => inputRef.current?.focus(), 50);
    },
  }));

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
  onBeforeProfileNavigate?: () => void;
};

export function PostThreadPanel({
  postId,
  active = true,
  listMaxHeight,
  showMediaBar = true,
  onBeforeProfileNavigate,
}: PostThreadPanelProps) {
  const insets = useSafeAreaInsets();

  return (
    <PostThreadRoot postId={postId} active={active} onBeforeProfileNavigate={onBeforeProfileNavigate}>
      <ScrollView
        style={listMaxHeight ? { maxHeight: listMaxHeight } : undefined}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled">
        <PostThreadList />
      </ScrollView>
      <PostThreadComposer showMediaBar={showMediaBar} paddingBottom={Math.max(insets.bottom, 12)} />
      <PostThreadViewer />
    </PostThreadRoot>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  empty: {
    textAlign: 'center',
    color: AuthColors.lightMuted,
    paddingVertical: 28,
  },
  moreReplies: {
    marginLeft: 46,
    marginBottom: 4,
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
    color: AuthColors.primary,
  },
  composerWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: AuthColors.lightBorder,
    backgroundColor: AuthColors.white,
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
});
