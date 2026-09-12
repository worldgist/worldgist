import { AttachSheet } from '@/components/chat/attach-sheet';
import { Avatar } from '@/components/chat/avatar';
import { CameraCapture } from '@/components/chat/camera-capture';
import { ChatWallpaper } from '@/components/chat/chat-wallpaper';
import { EmojiPicker } from '@/components/chat/emoji-picker';
import { MediaViewer } from '@/components/chat/media-viewer';
import { MessageBubble } from '@/components/chat/message-bubble';
import { TypingIndicator } from '@/components/chat/typing-indicator';
import { VoiceRecorder } from '@/components/chat/voice-recorder';
import { accountForChat, type PublicAccount } from '@/constants/accounts';
import { AuthColors } from '@/constants/auth';
import { ChatUi } from '@/constants/chat-ui';
import { CHATS, MESSAGES, messagePreview, type ChatItem, type ChatMessage } from '@/constants/chats';
import { useCallLog } from '@/context/call-log-context';
import { useAuth } from '@/context/auth-context';
import { useChatCounts } from '@/context/chat-counts-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { useAppSettings, type DisappearAfter } from '@/context/app-settings-context';
import { useContactEdit } from '@/context/contact-edit-context';
import { useRealtime, usePeerPresence } from '@/context/realtime-context';
import { useConversationRealtime } from '@/hooks/use-realtime-channels';
import { useOutgoingQueueEvents } from '@/hooks/use-outgoing-message-queue';
import { encodeFileMessageBody, encodeVoiceMessageBody, type ChatMediaKind } from '@/lib/chat-media';
import {
  mergeChatMessages,
  sortChatMessagesChronologically,
  upsertChatMessage,
} from '@/lib/chat-message-merge';
import {
  applyDisappearExpiry,
  chatDisappearLabel,
  expiresAtForNewMessage,
  filterExpiredMessages,
  getChatDisappearing,
} from '@/lib/chat-privacy';
import { isTextDocument, readTextDocument } from '@/lib/file-kind';
import { toSafeUserMessage } from '@/lib/errors';
import { logError } from '@/lib/log';
import { SEED_CALL_IDS, callToMessage } from '@/lib/call-format';
import { fetchConversationPeerAccount, fetchLiveMessagesPage, deleteLiveMessage, markConversationRead, startDirectConversation } from '@/lib/live-chat';
import {
  cancelOutgoingMessage,
  enqueueOutgoingMessage,
  ensureOutgoingQueueLoaded,
  peekOutgoingForConversation,
  type OutgoingQueueEvent,
} from '@/lib/outgoing-message-queue';
import {
  markMessageSent,
  markMessagesDelivered,
  markMessagesRead,
} from '@/lib/message-status';
import { lastSeenLine } from '@/lib/last-seen';
import { canSeeLastSeen } from '@/lib/privacy';
import { getCachedMessages, readCachedMessages, setCachedMessages } from '@/lib/chat-messages-cache';
import {
  accountFromChatItem,
  getChatThreadSnapshot,
  livePeerUserId,
  openChatInfo,
  primeChatThreadSnapshot,
  routeParamId,
} from '@/lib/open-account';
import { pickDocuments, pickFromLibrary } from '@/lib/pick-media';
import { createId, isLivePostId } from '@/lib/post-id';
import { startCall } from '@/lib/start-call';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  Alert,
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
const AUTO_REPLIES = [
  'Got it 👍',
  "I'm with you on that.",
  'Say more!',
  'Haha true 😂',
  'On it.',
];

function liveChatFallback(id: string, peer?: PublicAccount | null): ChatItem {
  return {
    id,
    name: peer?.name ?? 'Chat',
    preview: '',
    time: '',
    initials: peer?.initials ?? '?',
    color: peer?.color ?? '#7B4DFF',
    verified: peer?.verified,
    about: peer?.handle,
    peerUserId: peer?.id,
    avatarUri: peer?.avatarUri,
  };
}

function messageMediaKind(type?: ChatMessage['type']): ChatMediaKind | undefined {
  if (type === 'image') return 'image';
  if (type === 'video') return 'video';
  if (type === 'voice') return 'audio';
  if (type === 'file') return 'file';
  return undefined;
}

function liveMessageBody(message: ChatMessage) {
  if (message.type === 'file') {
    return encodeFileMessageBody({
      fileName: message.fileName,
      mimeType: message.mimeType,
      fileSize: message.fileSize,
      fileText: message.fileText,
      caption: message.text,
    });
  }
  if (message.type === 'voice') {
    return encodeVoiceMessageBody({
      duration: message.duration,
      mimeType: message.mimeType,
    });
  }
  return message.text || '';
}

function messageSeenByPeer(createdAt: string | undefined, at: string) {
  if (!createdAt) return true;
  const sent = Date.parse(createdAt);
  const seen = Date.parse(at);
  if (Number.isNaN(sent) || Number.isNaN(seen)) return true;
  return sent <= seen + 2000;
}

function placeCall(
  chat: { id: string; name: string; initials: string; color: string; isGroup?: boolean; avatarUri?: string },
  video: boolean,
) {
  void startCall({
    name: chat.name,
    initials: chat.initials,
    color: chat.color,
    video,
    group: chat.isGroup,
    chatId: chat.id,
    avatar: chat.avatarUri,
  });
}

export default function ChatThreadScreen() {
  const params = useLocalSearchParams<{ id: string; peer?: string; new?: string }>();
  const id = routeParamId(params.id);
  const paramPeer = livePeerUserId(routeParamId(params.peer), id);
  const isPendingNew = routeParamId(params.new) === '1' || id.startsWith('new-');
  const threadSnapshot = getChatThreadSnapshot(id, paramPeer ?? undefined);
  const initialSeededAccount =
    threadSnapshot?.account ??
    (threadSnapshot?.chat ? accountFromChatItem(threadSnapshot.chat) : null);
  const routeConversationId = isPendingNew ? null : isLivePostId(id) ? id : null;
  const [resolvedConversationId, setResolvedConversationId] = useState<string | null>(routeConversationId);
  const conversationId = resolvedConversationId;
  const [stablePeerAccount, setStablePeerAccount] = useState<PublicAccount | null>(initialSeededAccount);
  const [stableChat, setStableChat] = useState<ChatItem | null>(threadSnapshot?.chat ?? null);
  const seedChat = CHATS.find((item) => item.id === id || item.id === conversationId);
  const liveId = Boolean(conversationId);
  const cachedMessages = conversationId ? getCachedMessages(conversationId) : null;
  const seed = useMemo(
    () => cachedMessages ?? (conversationId ? MESSAGES[conversationId] ?? [] : []),
    [cachedMessages, conversationId],
  );
  const { user } = useAuth();
  const { setActiveConversationId } = useRealtime();
  const { recents } = useCallLog();
  const {
    isMessageBlocked,
    isUserBlocked,
    isDeleted,
    unblockMessages,
    unblockUser,
    restoreConversation,
  } = useChatModeration();
  const { displayName } = useContactEdit();
  const { markRead } = useChatCounts();
  const { settings } = useAppSettings();
  const [disappearing, setDisappearing] = useState<DisappearAfter>(settings.disappearing);
  const disappearingRef = useRef(disappearing);
  disappearingRef.current = disappearing;
  const [peerUserId, setPeerUserId] = useState<string | null>(
    paramPeer ?? threadSnapshot?.peerUserId ?? initialSeededAccount?.id ?? null,
  );
  const [fetchedPeerProfile, setFetchedPeerProfile] = useState<PublicAccount | null>(null);
  const peerProfile = fetchedPeerProfile ?? stablePeerAccount;
  const messagesBlocked = isMessageBlocked(conversationId ?? id ?? '', peerUserId);
  const userBlocked = isUserBlocked(conversationId ?? id ?? '', peerUserId);
  const conversationGone = conversationId ? isDeleted(conversationId) : false;
  const restrictionRef = useRef({ messagesBlocked: false, userBlocked: false });
  restrictionRef.current = { messagesBlocked, userBlocked };
  const chat = seedChat
    ? seedChat
    : stableChat
      ? { ...stableChat, id: conversationId ?? stableChat.id, peerUserId: peerUserId ?? stableChat.peerUserId }
      : liveId && conversationId
        ? { ...liveChatFallback(conversationId, peerProfile), peerUserId: peerUserId ?? peerProfile?.id ?? paramPeer }
        : undefined;
  const [messages, setMessages] = useState<ChatMessage[]>(seed);
  const visibleMessages = useMemo(() => filterExpiredMessages(messages), [messages]);
  const [draft, setDraft] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showAttach, setShowAttach] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [recording, setRecording] = useState(false);
  const [viewer, setViewer] = useState<ChatMessage | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [lastSeen, setLastSeen] = useState(chat?.lastSeen ?? 'recently');
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [olderCursor, setOlderCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreOlder, setHasMoreOlder] = useState(true);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const replyIndex = useRef(0);
  const typingStartRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingEndRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chatIdRef = useRef<string | undefined>(undefined);
  const openingInfoRef = useRef(false);
  const sendReadRef = useRef<() => void>(() => {});
  const sendDeliveredRef = useRef<(ids: string[]) => void>(() => {});
  const stickToBottomRef = useRef(true);
  const scrollYRef = useRef(0);
  const contentHeightRef = useRef(0);
  const pendingPrependRef = useRef(false);
  const loadingOlderRef = useRef(false);

  useEffect(() => {
    if (routeConversationId) {
      setResolvedConversationId(routeConversationId);
    }
  }, [routeConversationId]);

  useEffect(() => {
    const snap = getChatThreadSnapshot(id, paramPeer ?? undefined);
    const seeded =
      snap?.account ?? (snap?.chat ? accountFromChatItem(snap.chat) : null);
    setPeerUserId(paramPeer ?? snap?.peerUserId ?? seeded?.id ?? null);
    if (seeded) setStablePeerAccount(seeded);
    if (snap?.chat) setStableChat(snap.chat);
    setFetchedPeerProfile(null);
  }, [id, paramPeer]);

  useEffect(() => {
    if (!conversationId || !messages.length) return;
    setCachedMessages(conversationId, messages);
  }, [conversationId, messages]);

  // Cold start: hydrate transcript from disk while network catch-up runs.
  useEffect(() => {
    if (!conversationId) return;
    let alive = true;
    void readCachedMessages(conversationId).then((disk) => {
      if (!alive || !disk.length) return;
      setMessages((current) => {
        if (current.length) return mergeChatMessages(current, disk);
        return sortChatMessagesChronologically(disk);
      });
    });
    return () => {
      alive = false;
    };
  }, [conversationId]);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      let alive = true;
      void getChatDisappearing(id, settings.disappearing).then((value) => {
        if (alive) setDisappearing(value);
      });
      return () => {
        alive = false;
      };
    }, [id, settings.disappearing]),
  );

  useEffect(() => {
    const tick = setInterval(() => {
      setMessages((current) => {
        const next = filterExpiredMessages(current);
        return next.length === current.length ? current : next;
      });
    }, 15_000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    const extras = recents
      .filter((item) => item.chatId === id && !SEED_CALL_IDS.has(item.id))
      .map(callToMessage)
      .reverse();
    const switched = chatIdRef.current !== id;
    chatIdRef.current = id;
    if (switched) {
      setMessages([...seed, ...extras]);
      setIsTyping(false);
      setReplyingTo(null);
      setLastSeen(chat?.lastSeen ?? 'recently');
      setOlderCursor(null);
      setHasMoreOlder(true);
      stickToBottomRef.current = true;
      return;
    }
    setMessages((current) => {
      const have = new Set(current.map((item) => item.id));
      const add = extras.filter((item) => !have.has(item.id));
      return add.length ? [...current, ...add] : current;
    });
  }, [chat?.lastSeen, id, recents, seed]);

  useEffect(() => {
    const timeout = setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 80);
    return () => clearTimeout(timeout);
  }, [id]);

  useEffect(() => {
    return () => {
      if (typingStartRef.current) clearTimeout(typingStartRef.current);
      if (typingEndRef.current) clearTimeout(typingEndRef.current);
    };
  }, []);

  useEffect(() => {
    if (!id || conversationGone) return;
    if (!conversationId) return;
    markRead(conversationId);
    if (liveId) {
      // One conversation-level pointer write — covers all older unread messages.
      void markConversationRead(conversationId).then(() => sendReadRef.current());
    }
  }, [conversationGone, conversationId, id, liveId, markRead]);

  useEffect(() => {
    if (!isPendingNew || !paramPeer || !user?.id) return;
    let alive = true;
    void startDirectConversation(paramPeer)
      .then((createdId) => {
        if (!alive) return;
        restoreConversation(createdId);
        setResolvedConversationId(createdId);
        setStablePeerAccount((account) => {
          setStableChat((current) => {
            const next = current
              ? { ...current, id: createdId, peerUserId: paramPeer }
              : liveChatFallback(createdId, account);
            primeChatThreadSnapshot({
              routeId: createdId,
              peerUserId: paramPeer,
              chat: next,
              account,
              pending: false,
            });
            return next;
          });
          return account;
        });
      })
      .catch((error) => {
        if (!alive) return;
        Alert.alert('Message', toSafeUserMessage(error, 'Could not open that chat.'));
        router.back();
      });
    return () => {
      alive = false;
    };
  }, [isPendingNew, paramPeer, restoreConversation, user?.id]);

  const onPeerRead = useCallback((at: string) => {
    setMessages((current) => markMessagesRead(current, at, messageSeenByPeer));
  }, []);

  const onPeerDelivered = useCallback((messageIds: string[]) => {
    setMessages((current) => markMessagesDelivered(current, messageIds));
  }, []);

  const onMessageDeleted = useCallback((messageId: string) => {
    setMessages((current) => current.filter((item) => item.id !== messageId));
  }, []);

  const onLiveMessage = useCallback((incoming: ChatMessage) => {
    if (
      !incoming.fromMe &&
      (restrictionRef.current.userBlocked || restrictionRef.current.messagesBlocked)
    ) {
      return;
    }
    const timed = applyDisappearExpiry([incoming], disappearingRef.current)[0] ?? incoming;
    setMessages((current) => upsertChatMessage(current, timed));
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    if (id && conversationId && !incoming.fromMe) {
      void markConversationRead(conversationId, incoming.id).then(() => sendReadRef.current());
      sendDeliveredRef.current?.([incoming.id]);
    }
  }, [conversationId, id]);

  const loadedAtRef = useRef(0);
  const skipFirstReadyRef = useRef(true);

  const catchUpMessages = useCallback(() => {
    if (!conversationId || !user?.id) return;
    // Newest page only — merge by id / clientMessageId; keep already-loaded older history.
    void fetchLiveMessagesPage(conversationId, user.id).then((page) => {
      loadedAtRef.current = Date.now();
      if (!page.messages.length) return;
      const timed = applyDisappearExpiry(page.messages, disappearingRef.current);
      setMessages((current) => sortChatMessagesChronologically(mergeChatMessages(current, timed)));
      // Only refresh the "load older" cursor when we have not walked history yet.
      setOlderCursor((current) => current ?? page.nextCursor);
      if (!page.nextCursor) setHasMoreOlder(false);
    });
  }, [conversationId, user?.id]);

  const onRealtimeReady = useCallback(() => {
    if (skipFirstReadyRef.current) {
      skipFirstReadyRef.current = false;
      return;
    }
    catchUpMessages();
  }, [catchUpMessages]);

  const loadOlderMessages = useCallback(() => {
    if (!conversationId || !user?.id || !olderCursor || !hasMoreOlder) return;
    if (loadingOlderRef.current) return;
    loadingOlderRef.current = true;
    setLoadingOlder(true);
    pendingPrependRef.current = true;
    void fetchLiveMessagesPage(conversationId, user.id, olderCursor)
      .then((page) => {
        const timed = applyDisappearExpiry(page.messages, disappearingRef.current);
        setMessages((current) => {
          const merged = mergeChatMessages(current, timed);
          return merged.length === current.length
            ? current
            : sortChatMessagesChronologically(merged);
        });
        setOlderCursor(page.nextCursor);
        setHasMoreOlder(Boolean(page.nextCursor));
        if (!timed.length) {
          pendingPrependRef.current = false;
        }
      })
      .catch((error) => {
        pendingPrependRef.current = false;
        logError('api', error, { action: 'list_messages_older' });
      })
      .finally(() => {
        loadingOlderRef.current = false;
        setLoadingOlder(false);
      });
  }, [conversationId, hasMoreOlder, olderCursor, user?.id]);

  const onThreadScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      scrollYRef.current = contentOffset.y;
      const fromBottom = contentSize.height - layoutMeasurement.height - contentOffset.y;
      stickToBottomRef.current = fromBottom < 100;
      if (contentOffset.y < 72) loadOlderMessages();
    },
    [loadOlderMessages],
  );

  const onThreadContentSizeChange = useCallback((_w: number, height: number) => {
    const prev = contentHeightRef.current;
    contentHeightRef.current = height;
    if (pendingPrependRef.current && prev > 0) {
      const delta = height - prev;
      pendingPrependRef.current = false;
      if (delta > 0) {
        listRef.current?.scrollToOffset({ offset: scrollYRef.current + delta, animated: false });
      }
      return;
    }
    if (stickToBottomRef.current) {
      listRef.current?.scrollToEnd({ animated: false });
    }
  }, []);

  const [chatFocused, setChatFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setChatFocused(true);
      if (liveId && conversationId) setActiveConversationId(conversationId);
      return () => {
        setChatFocused(false);
        setActiveConversationId(null);
      };
    }, [conversationId, liveId, setActiveConversationId]),
  );

  const {
    peerTyping,
    sendTyping,
    sendRead,
    sendDelivered,
    broadcastMessage,
    live: liveChat,
  } = useConversationRealtime(conversationId ?? undefined, {
    onMessage: onLiveMessage,
    onPeerRead,
    onPeerDelivered,
    onMessageDeleted,
    onReady: onRealtimeReady,
    enabled: chatFocused,
  });
  const broadcastMessageRef = useRef(broadcastMessage);
  broadcastMessageRef.current = broadcastMessage;

  const onOutgoingQueueEvent = useCallback(
    (event: OutgoingQueueEvent) => {
      if (event.type === 'patch') {
        setMessages((current) =>
          current.map((item) =>
            item.clientMessageId === event.clientMessageId || item.id === event.clientMessageId
              ? { ...item, ...event.patch }
              : item,
          ),
        );
        return;
      }
      if (event.type === 'sent') {
        setMessages((current) =>
          markMessageSent(current, event.clientMessageId, {
            id: event.message.id,
            clientMessageId: event.message.clientMessageId,
            seq: event.message.seq,
            createdAt: event.message.createdAt,
            uri: event.message.uri,
          }),
        );
        broadcastMessageRef.current(event.message);
        return;
      }
      if (event.type === 'failed') {
        setMessages((current) =>
          current.filter(
            (item) =>
              item.clientMessageId !== event.clientMessageId && item.id !== event.clientMessageId,
          ),
        );
        Alert.alert('Message', toSafeUserMessage(event.error, 'Could not send that message.'));
      }
    },
    [],
  );
  useOutgoingQueueEvents(liveChat ? conversationId ?? undefined : undefined, onOutgoingQueueEvent);

  useEffect(() => {
    if (!liveChat || !conversationId) return;
    let alive = true;
    void ensureOutgoingQueueLoaded().then(() => {
      if (!alive) return;
      const pending = peekOutgoingForConversation(conversationId);
      if (!pending.length) return;
      setMessages((current) => sortChatMessagesChronologically(mergeChatMessages(current, pending)));
    });
    return () => {
      alive = false;
    };
  }, [conversationId, liveChat]);

  sendReadRef.current = sendRead;
  sendDeliveredRef.current = sendDelivered;
  const { online: peerOnline, lastSeenAt: peerLastSeenAt } = usePeerPresence(
    chatFocused ? peerUserId : undefined,
  );

  useFocusEffect(
    useCallback(() => {
      if (!liveChat || !conversationId || !user?.id) return;
      if (!loadedAtRef.current) return;
      if (Date.now() - loadedAtRef.current < 15_000) return;
      catchUpMessages();
    }, [catchUpMessages, conversationId, liveChat, user?.id]),
  );

  useEffect(() => {
    if (!liveId || !conversationId || !user?.id) return;
    let alive = true;
    skipFirstReadyRef.current = true;
    loadedAtRef.current = 0;
    setOlderCursor(null);
    setHasMoreOlder(true);
    stickToBottomRef.current = true;
    void fetchLiveMessagesPage(conversationId, user.id).then((page) => {
      if (!alive) return;
      loadedAtRef.current = Date.now();
      if (!page.messages.length) {
        setOlderCursor(null);
        setHasMoreOlder(false);
        return;
      }
      const timed = applyDisappearExpiry(page.messages, disappearingRef.current);
      setMessages((current) => {
        const pending = current.filter(
          (item) => item.status === 'sending' || item.type === 'call',
        );
        const queued = peekOutgoingForConversation(conversationId);
        return sortChatMessagesChronologically(
          mergeChatMessages(timed, [...pending, ...queued]),
        );
      });
      setOlderCursor(page.nextCursor);
      setHasMoreOlder(Boolean(page.nextCursor));
    });
    void fetchConversationPeerAccount(conversationId, user.id)
      .then((hit) => {
        if (!alive || !hit) return;
        setPeerUserId(hit.peerId);
        if (hit.account) {
          setFetchedPeerProfile(hit.account);
          setStablePeerAccount(hit.account);
        }
        if (hit.chat) setStableChat(hit.chat);
      })
      .catch((error) => {
        if (!alive) return;
        logError('api', error, { action: 'conversation_peer' });
      });
    return () => {
      alive = false;
    };
  }, [conversationId, liveId, user?.id]);

  if (!chat) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.missing}>Chat not found.</Text>
      </SafeAreaView>
    );
  }

  if (conversationGone) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.back}>
            <Ionicons name="arrow-back" size={22} color={AuthColors.primary} />
          </Pressable>
          <Text style={styles.name}>Conversation</Text>
        </View>
        <View style={styles.goneBox}>
          <Ionicons name="trash-outline" size={32} color={AuthColors.lightMuted} />
          <Text style={styles.goneTitle}>This conversation was deleted</Text>
          <Text style={styles.goneSub}>It no longer appears in your chat list.</Text>
          <Pressable onPress={() => router.replace('/')} style={styles.goneBtn}>
            <Text style={styles.goneBtnText}>Back to chats</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const account = accountForChat(conversationId ?? peerUserId ?? id);
  const contactName = displayName(
    peerProfile?.name ?? account?.name ?? chat.name,
    chat.id,
    peerUserId ?? peerProfile?.id ?? paramPeer,
  );
  const showingTyping = liveChat ? peerTyping : isTyping;
  const offlineLastSeen = lastSeenLine(peerLastSeenAt, chat.lastSeen || lastSeen);
  const presence = chat.isGroup
    ? showingTyping
      ? 'Someone is typing...'
      : 'Group chat'
    : showingTyping
      ? 'Typing...'
      : peerOnline
        ? 'Active now'
        : canSeeLastSeen(settings.lastSeen)
          ? offlineLastSeen?.replace(/^last seen /i, 'Active ') || 'Active recently'
          : account?.handle ?? peerProfile?.handle ?? 'Messenger';

  function openProfile() {
    if (!chat || openingInfoRef.current) return;
    const infoConversationId = conversationId ?? (isLivePostId(chat.id) ? chat.id : null);
    if (!infoConversationId) return;
    openingInfoRef.current = true;
    setTimeout(() => {
      openingInfoRef.current = false;
    }, 500);
    const peer = peerUserId ?? peerProfile?.id ?? paramPeer ?? chat.peerUserId;
    openChatInfo(infoConversationId, peer, {
      chat: {
        ...chat,
        name: contactName,
        peerUserId: peer,
        initials: peerProfile?.initials ?? chat.initials,
        color: peerProfile?.color ?? chat.color,
        avatarUri: peerProfile?.avatarUri ?? account?.avatarUri ?? chat.avatarUri,
        verified: peerProfile?.verified || account?.verified || chat.verified,
        about: peerProfile?.handle ?? account?.handle ?? chat.about,
      },
      account: peerProfile ?? account ?? null,
    });
  }

  function clearTypingTimers() {
    if (typingStartRef.current) clearTimeout(typingStartRef.current);
    if (typingEndRef.current) clearTimeout(typingEndRef.current);
  }

  function simulateIncoming(outgoing: ChatMessage) {
    clearTypingTimers();
    typingStartRef.current = setTimeout(() => {
      if (restrictionRef.current.messagesBlocked || restrictionRef.current.userBlocked) return;
      setIsTyping(true);
      typingEndRef.current = setTimeout(() => {
        setIsTyping(false);
        if (restrictionRef.current.messagesBlocked || restrictionRef.current.userBlocked) return;
        setLastSeen('just now');
        const reply = AUTO_REPLIES[replyIndex.current % AUTO_REPLIES.length];
        replyIndex.current += 1;
        setMessages((current) => [
          ...current,
          {
            id: `${Date.now()}-in`,
            text: reply,
            fromMe: false,
            time: 'Now',
            replyTo: { id: outgoing.id, text: messagePreview(outgoing), fromMe: true },
          },
        ]);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
      }, 1600);
    }, 550);
  }

  function pushMessage(partial: Omit<ChatMessage, 'id' | 'fromMe' | 'time' | 'read'>) {
    if (restrictionRef.current.userBlocked) {
      Alert.alert('Blocked', `Unblock ${chat?.name ?? 'this account'} to send messages.`);
      return;
    }
    const clientMessageId = liveChat ? createId() : String(Date.now() + Math.random());
    const outgoing: ChatMessage = {
      id: clientMessageId,
      clientMessageId,
      fromMe: true,
      time: 'Now',
      createdAt: new Date().toISOString(),
      read: !liveChat,
      delivered: !liveChat,
      status: liveChat ? 'sending' : 'read',
      expiresAt: expiresAtForNewMessage(disappearingRef.current),
      replyTo: replyingTo
        ? { id: replyingTo.id, text: messagePreview(replyingTo), fromMe: replyingTo.fromMe }
        : undefined,
      ...partial,
    };
    setMessages((current) => upsertChatMessage(current, outgoing));
    setDraft('');
    setShowEmoji(false);
    setRecording(false);
    setReplyingTo(null);
    stickToBottomRef.current = true;
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    if (liveChat && user?.id && conversationId) {
      sendTyping(false);
      const kind = messageMediaKind(outgoing.type);
      void enqueueOutgoingMessage({
        conversationId,
        senderId: user.id,
        body: liveMessageBody(outgoing),
        mediaUrl: outgoing.uri,
        mediaKind: kind,
        replyToId: outgoing.replyTo?.id,
        message: outgoing,
      }).catch((error) => {
        logError('api', error, { action: 'enqueue_message' });
        setMessages((current) =>
          current.filter(
            (item) => item.clientMessageId !== clientMessageId && item.id !== outgoing.id,
          ),
        );
        Alert.alert('Message', toSafeUserMessage(error, 'Could not send that message.'));
      });
      return;
    }
    simulateIncoming(outgoing);
  }

  function deleteMessage(message: ChatMessage, forEveryone: boolean) {
    const clientKey = message.clientMessageId || message.id;
    void cancelOutgoingMessage(clientKey);
    if (forEveryone && liveChat && conversationId && message.status !== 'sending') {
      void deleteLiveMessage(message.id, true)
        .then(() => setMessages((current) => current.filter((item) => item.id !== message.id)))
        .catch((error) => Alert.alert('Message', toSafeUserMessage(error, 'Could not delete that message.')));
      return;
    }
    setMessages((current) =>
      current.filter((item) => item.id !== message.id && item.clientMessageId !== clientKey),
    );
  }

  function send(text = draft) {
    const value = text.trim();
    if (!value) return;
    pushMessage({ text: value, type: 'text' });
  }

  async function pickLibrary(mediaTypes: ('images' | 'videos')[]) {
    const assets = await pickFromLibrary(mediaTypes);
    assets.forEach((asset) => {
      const isVideo = asset.type === 'video';
      pushMessage({
        text: '',
        type: isVideo ? 'video' : 'image',
        uri: asset.uri,
        fileName: asset.fileName ?? undefined,
        fileSize: asset.fileSize,
        duration: asset.duration ? Math.round(asset.duration / 1000) : undefined,
        mimeType: asset.mimeType,
      });
    });
  }

  async function pickFiles() {
    const assets = await pickDocuments(true);
    for (const asset of assets) {
      const fileText = isTextDocument(asset.name, asset.mimeType)
        ? ((await readTextDocument(asset.uri)) ?? undefined)
        : undefined;
      pushMessage({
        text: '',
        type: 'file',
        uri: asset.uri,
        fileName: asset.name,
        fileSize: asset.size,
        mimeType: asset.mimeType,
        fileText,
      });
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.back}>
          <Ionicons name="arrow-back" size={24} color={ChatUi.headerIcon} />
        </Pressable>
        <Pressable style={styles.identity} onPress={openProfile}>
          <Avatar
            initials={peerProfile?.initials ?? chat.initials}
            color={peerProfile?.color ?? chat.color}
            size={36}
            uri={peerProfile?.avatarUri ?? account?.avatarUri ?? chat.avatarUri}
            group={chat.isGroup}
            verified={peerProfile?.verified || account?.verified || chat.verified}
            online={peerOnline}
          />
          <View style={styles.headerText}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>
                {contactName}
              </Text>
              {peerProfile?.verified || account?.verified || chat.verified ? (
                <Ionicons name="checkmark-circle" size={15} color={AuthColors.primary} />
              ) : null}
            </View>
            <Text
              style={[styles.presence, showingTyping && styles.presenceTyping]}
              numberOfLines={1}>
              {presence}
            </Text>
          </View>
        </Pressable>
        <Pressable
          hitSlop={8}
          style={styles.headerIcon}
          onPress={() => {
            if (userBlocked) {
              Alert.alert('Blocked', `Unblock ${contactName} to start a video call.`);
              return;
            }
            placeCall({ ...chat, name: contactName }, true);
          }}>
          <Ionicons name="videocam" size={24} color={AuthColors.primary} />
        </Pressable>
        <Pressable
          hitSlop={8}
          style={styles.headerIcon}
          onPress={() => {
            if (userBlocked) {
              Alert.alert('Blocked', `Unblock ${contactName} to place a call.`);
              return;
            }
            placeCall({ ...chat, name: contactName }, false);
          }}>
          <Ionicons name="call" size={22} color={AuthColors.primary} />
        </Pressable>
        <Pressable hitSlop={8} style={styles.headerIcon} onPress={openProfile}>
          <Ionicons name="information-circle" size={24} color={AuthColors.primary} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.threadWrap}>
          <ChatWallpaper />
          <FlatList
            ref={listRef}
            data={visibleMessages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.thread}
            initialNumToRender={16}
            maxToRenderPerBatch={10}
            windowSize={9}
            removeClippedSubviews
            maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
            onScroll={onThreadScroll}
            scrollEventThrottle={16}
            onContentSizeChange={onThreadContentSizeChange}
            ListHeaderComponent={
              <View>
                {liveChat && (loadingOlder || hasMoreOlder) ? (
                  <View style={styles.olderWrap}>
                    {loadingOlder ? (
                      <ActivityIndicator color={AuthColors.primary} />
                    ) : (
                      <Pressable onPress={loadOlderMessages} hitSlop={8}>
                        <Text style={styles.olderText}>Load earlier messages</Text>
                      </Pressable>
                    )}
                  </View>
                ) : null}
                {disappearing !== 'off' ? (
                  <View style={styles.disappearChip}>
                    <Ionicons name="timer-outline" size={14} color={AuthColors.primary} />
                    <Text style={styles.disappearText}>
                      Messages disappear after {chatDisappearLabel(disappearing).toLowerCase()}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.dateChip}>
                  <Text style={styles.dateText}>Today</Text>
                </View>
              </View>
            }
            ListFooterComponent={
              showingTyping ? (
                <View style={styles.typingWrap}>
                  <TypingIndicator />
                </View>
              ) : (
                <View />
              )
            }
            renderItem={({ item, index }) => {
              const prev = visibleMessages[index - 1];
              const next = visibleMessages[index + 1];
              const groupedWithPrev = Boolean(prev && prev.fromMe === item.fromMe && prev.type !== 'call' && item.type !== 'call');
              const groupedWithNext = Boolean(next && next.fromMe === item.fromMe && next.type !== 'call' && item.type !== 'call');
              return (
              <MessageBubble
                message={item}
                contactName={contactName}
                groupedWithPrev={groupedWithPrev}
                groupedWithNext={groupedWithNext}
                onReply={setReplyingTo}
                onDelete={deleteMessage}
                onOpenMedia={async (item) => {
                  if (item.type === 'file') {
                    if (item.fileText) {
                      setViewer(item);
                      return;
                    }
                    if (item.uri) {
                      try {
                        await Linking.openURL(item.uri);
                      } catch {
                        Alert.alert('Document', 'Could not open this file.');
                      }
                    }
                    return;
                  }
                  setViewer(item);
                }}
                onCallPress={() => {
                  if (userBlocked) {
                    Alert.alert('Blocked', `Unblock ${contactName} to place a call.`);
                    return;
                  }
                  placeCall({ ...chat, name: contactName }, Boolean(item.call?.video));
                }}
              />
              );
            }}
            ItemSeparatorComponent={() => <View style={styles.gap} />}
          />
        </View>

        {userBlocked ? (
          <View style={styles.restrictBar}>
            <Text style={styles.restrictText}>You blocked this account. They cannot message you.</Text>
            <Pressable onPress={() => unblockUser(chat.id, peerUserId)} style={styles.restrictBtn}>
              <Text style={styles.restrictBtnText}>Unblock</Text>
            </Pressable>
          </View>
        ) : messagesBlocked ? (
          <View style={styles.restrictBar}>
            <Text style={styles.restrictText}>You will not receive new messages from {contactName}.</Text>
            <Pressable onPress={() => unblockMessages(chat.id, peerUserId)} style={styles.restrictBtn}>
              <Text style={styles.restrictBtnText}>Unblock</Text>
            </Pressable>
          </View>
        ) : null}

        {replyingTo && !recording && !userBlocked ? (
          <View style={styles.replyBar}>
            <View style={styles.replyAccent} />
            <View style={styles.replyCopy}>
              <Text style={styles.replyTitle}>
                Replying to {replyingTo.fromMe ? 'yourself' : contactName}
              </Text>
              <Text style={styles.replySnippet} numberOfLines={1}>
                {messagePreview(replyingTo)}
              </Text>
            </View>
            <Pressable hitSlop={10} onPress={() => setReplyingTo(null)}>
              <Ionicons name="close" size={18} color={AuthColors.lightMuted} />
            </Pressable>
          </View>
        ) : null}

        {showEmoji && !recording && !userBlocked ? (
          <EmojiPicker onSelect={(emoji) => setDraft((value) => value + emoji)} />
        ) : null}

        {userBlocked ? null : recording ? (
          <VoiceRecorder
            onSend={(note) =>
              pushMessage({
                text: 'Voice message',
                type: 'voice',
                uri: note.uri,
                duration: note.duration,
                mimeType: note.mimeType,
                fileName: note.fileName,
              })
            }
            onCancel={() => setRecording(false)}
          />
        ) : (
          <View style={styles.composer}>
            <View style={styles.inputWrap}>
              <Pressable
                hitSlop={8}
                onPress={() => {
                  Keyboard.dismiss();
                  setShowEmoji((value) => !value);
                }}>
                <Ionicons
                  name={showEmoji ? 'keypad-outline' : 'happy-outline'}
                  size={24}
                  color={ChatUi.muted}
                />
              </Pressable>
              <TextInput
                style={styles.input}
                placeholder={replyingTo ? 'Reply…' : 'Aa'}
                placeholderTextColor={ChatUi.muted}
                value={draft}
                onChangeText={(value) => {
                  setDraft(value);
                  if (showEmoji) setShowEmoji(false);
                  if (liveChat) sendTyping(value.trim().length > 0);
                }}
                onFocus={() => setShowEmoji(false)}
                multiline
              />
              <Pressable
                hitSlop={8}
                onPress={() => {
                  Keyboard.dismiss();
                  setShowEmoji(false);
                  setShowAttach(true);
                }}>
                <Ionicons name="image-outline" size={22} color={ChatUi.muted} />
              </Pressable>
              {!draft.trim() ? (
                <Pressable
                  hitSlop={8}
                  onPress={() => {
                    Keyboard.dismiss();
                    setShowEmoji(false);
                    setShowCamera(true);
                  }}>
                  <Ionicons name="camera-outline" size={22} color={ChatUi.muted} />
                </Pressable>
              ) : null}
            </View>
            <Pressable
              style={styles.roundBtn}
              accessibilityLabel={draft.trim() ? 'Send message' : 'Record voice note'}
              onPress={() => {
                if (draft.trim()) send();
                else {
                  Keyboard.dismiss();
                  setShowEmoji(false);
                  setRecording(true);
                }
              }}>
              <Ionicons name={draft.trim() ? 'send' : 'mic'} size={20} color={AuthColors.white} />
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>

      <AttachSheet
        visible={showAttach}
        onClose={() => setShowAttach(false)}
        onCamera={() => setShowCamera(true)}
        onPhotos={() => void pickLibrary(['images'])}
        onVideo={() => void pickLibrary(['videos'])}
        onDocument={() => void pickFiles()}
        onVoice={() => {
          Keyboard.dismiss();
          setShowEmoji(false);
          setRecording(true);
        }}
      />
      <CameraCapture
        visible={showCamera}
        onClose={() => setShowCamera(false)}
        onCapture={(uri) => {
          setShowCamera(false);
          pushMessage({ text: '', type: 'image', uri });
        }}
      />
      <MediaViewer message={viewer} onClose={() => setViewer(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.white,
  },
  flex: {
    flex: 1,
  },
  missing: {
    marginTop: 40,
    textAlign: 'center',
    color: AuthColors.lightMuted,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: 8,
    backgroundColor: AuthColors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ChatUi.divider,
    gap: 2,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerText: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: ChatUi.headerIcon,
    flexShrink: 1,
  },
  presence: {
    fontSize: 12,
    color: ChatUi.headerMuted,
    fontWeight: '400',
  },
  presenceTyping: {
    color: AuthColors.primary,
    fontWeight: '600',
  },
  headerIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  threadWrap: {
    flex: 1,
    backgroundColor: ChatUi.wallpaper,
  },
  thread: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  olderWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginBottom: 4,
  },
  olderText: {
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  dateChip: {
    alignSelf: 'center',
    backgroundColor: AuthColors.white,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 14,
  },
  disappearChip: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AuthColors.primarySoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 10,
    maxWidth: '90%',
  },
  disappearText: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  dateText: {
    fontSize: 12,
    color: ChatUi.muted,
    fontWeight: '600',
  },
  typingWrap: {
    marginTop: 8,
  },
  gap: {
    height: 2,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 8,
    marginBottom: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: ChatUi.press,
    borderRadius: 12,
  },
  replyAccent: {
    width: 3,
    alignSelf: 'stretch',
    borderRadius: 2,
    backgroundColor: ChatUi.composerReply,
  },
  replyCopy: {
    flex: 1,
  },
  replyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: ChatUi.composerReply,
  },
  replySnippet: {
    fontSize: 12,
    color: ChatUi.muted,
    marginTop: 2,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: ChatUi.composerBg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ChatUi.divider,
  },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ChatUi.composerSend,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  inputWrap: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: 20,
    backgroundColor: ChatUi.press,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingLeft: 12,
    paddingRight: 10,
    paddingVertical: 8,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: AuthColors.lightText,
    paddingVertical: 4,
    maxHeight: 90,
  },
  restrictBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: AuthColors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: AuthColors.lightBorder,
  },
  restrictText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  restrictBtn: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restrictBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: AuthColors.primary,
  },
  goneBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 8,
  },
  goneTitle: {
    marginTop: 8,
    fontSize: 18,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
  },
  goneSub: {
    fontSize: 14,
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
  goneBtn: {
    marginTop: 14,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goneBtnText: {
    color: AuthColors.white,
    fontSize: 15,
    fontWeight: '800',
  },
});
