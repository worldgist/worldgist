import { accountForChat, chatIdForAccount } from '@/constants/accounts';
import { CHATS } from '@/constants/chats';
import {
  blockContact,
  blockMessagesForContact,
  deleteContactConversation,
  reportContact,
  unblockContact,
  unblockMessagesForContact,
} from '@/lib/contact-actions';
import { toSafeUserMessage } from '@/lib/errors';
import { logError } from '@/lib/log';
import {
  fetchBlockedIds,
  fetchMutedIds,
  resolveLiveUserId,
  type ReportReason,
} from '@/lib/moderation';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Alert } from 'react-native';

export const REPORT_REASONS = [
  { id: 'spam', label: 'Spam or scam' },
  { id: 'harassment', label: 'Harassment or bullying' },
  { id: 'hate', label: 'Hate or abusive content' },
  { id: 'impersonation', label: 'Pretending to be someone else' },
  { id: 'violence', label: 'Violence or dangerous content' },
  { id: 'other', label: 'Something else' },
] as const;

export type { ReportReason };

export type DeleteScope = 'me' | 'everyone';

type ChatReport = {
  chatId: string;
  reason: ReportReason;
};

type ChatModerationValue = {
  isMessageBlocked: (chatId: string, peerUserId?: string | null) => boolean;
  isUserBlocked: (chatId: string, peerUserId?: string | null) => boolean;
  isUserMuted: (chatId: string, peerUserId?: string | null) => boolean;
  isDeleted: (chatId: string) => boolean;
  hasReported: (chatId: string) => boolean;
  blockMessages: (chatId: string, peerUserId?: string | null) => void;
  unblockMessages: (chatId: string, peerUserId?: string | null) => void;
  blockUser: (chatId: string, peerUserId?: string | null) => void;
  unblockUser: (chatId: string, peerUserId?: string | null) => void;
  muteUser: (chatId: string, peerUserId?: string | null) => void;
  unmuteUser: (chatId: string, peerUserId?: string | null) => void;
  reportChat: (chatId: string, reason: ReportReason, peerUserId?: string | null) => void;
  deleteConversation: (chatId: string, scope?: DeleteScope) => void;
  restoreConversation: (chatId: string) => void;
  isDeletedForEveryone: (chatId: string) => boolean;
  blockedChatIds: string[];
};

const ChatModerationContext = createContext<ChatModerationValue | null>(null);

function relatedIds(chatId: string, peerUserId?: string | null) {
  const ids = new Set<string>([chatId]);
  if (peerUserId) ids.add(peerUserId);
  const account = accountForChat(chatId);
  if (account) {
    ids.add(account.id);
    if (account.supabaseId) ids.add(account.supabaseId);
    ids.add(chatIdForAccount(account.id));
  }
  ids.add(chatIdForAccount(chatId));
  const live = resolveLiveUserId(chatId, peerUserId);
  if (live) ids.add(live);
  return ids;
}

function setHas(store: Set<string>, chatId: string, peerUserId?: string | null) {
  for (const id of relatedIds(chatId, peerUserId)) {
    if (store.has(id)) return true;
  }
  return false;
}

function addIds(store: Set<string>, chatId: string, peerUserId?: string | null) {
  const next = new Set(store);
  for (const id of relatedIds(chatId, peerUserId)) next.add(id);
  return next;
}

function removeIds(store: Set<string>, chatId: string, peerUserId?: string | null) {
  const next = new Set(store);
  for (const id of relatedIds(chatId, peerUserId)) next.delete(id);
  return next;
}

export function ChatModerationProvider({ children }: { children: ReactNode }) {
  const [messageBlocked, setMessageBlocked] = useState<Set<string>>(new Set());
  const [userBlocked, setUserBlocked] = useState<Set<string>>(new Set());
  const [userMuted, setUserMuted] = useState<Set<string>>(new Set());
  const [deleted, setDeleted] = useState<Set<string>>(new Set());
  const [deletedEveryone, setDeletedEveryone] = useState<Set<string>>(new Set());
  const [reports, setReports] = useState<ChatReport[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const sync = async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        setUserBlocked(new Set());
        setUserMuted(new Set());
        return;
      }
      try {
        const [blocked, muted] = await Promise.all([fetchBlockedIds(), fetchMutedIds()]);
        setUserBlocked(new Set(blocked));
        setMessageBlocked((current) => {
          const next = new Set(current);
          blocked.forEach((id) => next.add(id));
          return next;
        });
        setUserMuted(new Set(muted));
      } catch (error) {
        logError('api', error, { action: 'hydrate_moderation' });
      }
    };
    void sync();
    const { data } = supabase.auth.onAuthStateChange(() => {
      void sync();
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const isMessageBlocked = useCallback(
    (chatId: string, peerUserId?: string | null) =>
      setHas(messageBlocked, chatId, peerUserId) || setHas(userBlocked, chatId, peerUserId),
    [messageBlocked, userBlocked],
  );

  const isUserBlocked = useCallback(
    (chatId: string, peerUserId?: string | null) => setHas(userBlocked, chatId, peerUserId),
    [userBlocked],
  );
  const isUserMuted = useCallback(
    (chatId: string, peerUserId?: string | null) => setHas(userMuted, chatId, peerUserId),
    [userMuted],
  );
  const isDeleted = useCallback((chatId: string) => setHas(deleted, chatId), [deleted]);

  const isDeletedForEveryone = useCallback(
    (chatId: string) => setHas(deletedEveryone, chatId),
    [deletedEveryone],
  );

  const hasReported = useCallback(
    (chatId: string) => reports.some((item) => relatedIds(chatId).has(item.chatId)),
    [reports],
  );

  const blockMessages = useCallback((chatId: string, peerUserId?: string | null) => {
    setMessageBlocked((current) => addIds(current, chatId, peerUserId));
    void blockMessagesForContact(chatId, peerUserId)
      .then((target) => {
        setMessageBlocked((current) => addIds(current, chatId, target));
      })
      .catch((error) => {
        logError('api', error, { action: 'block_messages' });
        setMessageBlocked((current) => removeIds(current, chatId, peerUserId));
        Alert.alert('Block messages', toSafeUserMessage(error, 'Could not block messages.'));
      });
  }, []);

  const unblockMessages = useCallback((chatId: string, peerUserId?: string | null) => {
    setMessageBlocked((current) => removeIds(current, chatId, peerUserId));
    void unblockMessagesForContact(chatId, peerUserId).catch((error) => {
      logError('api', error, { action: 'unblock_messages' });
      setMessageBlocked((current) => addIds(current, chatId, peerUserId));
      Alert.alert('Unblock messages', toSafeUserMessage(error, 'Could not unblock messages.'));
    });
  }, []);

  const blockUser = useCallback(
    (chatId: string, peerUserId?: string | null) => {
      setUserBlocked((current) => addIds(current, chatId, peerUserId));
      setMessageBlocked((current) => addIds(current, chatId, peerUserId));
      void blockContact(chatId, peerUserId)
        .then((target) => {
          setUserBlocked((current) => addIds(current, chatId, target));
          setMessageBlocked((current) => addIds(current, chatId, target));
        })
        .catch((error) => {
          logError('api', error, { action: 'block' });
          setUserBlocked((current) => removeIds(current, chatId, peerUserId));
          setMessageBlocked((current) => removeIds(current, chatId, peerUserId));
          Alert.alert('Block', toSafeUserMessage(error, 'Could not block that account.'));
        });
    },
    [blockContact],
  );

  const unblockUser = useCallback((chatId: string, peerUserId?: string | null) => {
    setUserBlocked((current) => removeIds(current, chatId, peerUserId));
    setMessageBlocked((current) => removeIds(current, chatId, peerUserId));
    void unblockContact(chatId, peerUserId).catch((error) => {
      logError('api', error, { action: 'unblock' });
      setUserBlocked((current) => addIds(current, chatId, peerUserId));
      Alert.alert('Unblock', toSafeUserMessage(error, 'Could not unblock that account.'));
    });
  }, []);

  const muteUser = useCallback((chatId: string, peerUserId?: string | null) => {
    setUserMuted((current) => addIds(current, chatId, peerUserId));
    void blockMessagesForContact(chatId, peerUserId)
      .then((target) => {
        setUserMuted((current) => addIds(current, chatId, target));
      })
      .catch((error) => {
        logError('api', error, { action: 'mute' });
        setUserMuted((current) => removeIds(current, chatId, peerUserId));
        Alert.alert('Mute', toSafeUserMessage(error, 'Could not mute that account.'));
      });
  }, []);

  const unmuteUser = useCallback((chatId: string, peerUserId?: string | null) => {
    setUserMuted((current) => removeIds(current, chatId, peerUserId));
    void unblockMessagesForContact(chatId, peerUserId).catch((error) => {
      logError('api', error, { action: 'unmute' });
      setUserMuted((current) => addIds(current, chatId, peerUserId));
      Alert.alert('Unmute', toSafeUserMessage(error, 'Could not unmute that account.'));
    });
  }, []);

  const reportChat = useCallback((chatId: string, reason: ReportReason, peerUserId?: string | null) => {
    setReports((current) => [
      { chatId, reason },
      ...current.filter((item) => !relatedIds(chatId, peerUserId).has(item.chatId)),
    ]);
    void reportContact(chatId, reason, peerUserId).catch((error) => {
      logError('api', error, { action: 'report' });
      setReports((current) => current.filter((item) => item.chatId !== chatId));
      Alert.alert('Report', toSafeUserMessage(error, 'Could not send that report.'));
    });
  }, []);

  const deleteConversation = useCallback((chatId: string, scope: DeleteScope = 'me') => {
    setDeleted((current) => addIds(current, chatId));
    if (scope === 'everyone') {
      setDeletedEveryone((current) => addIds(current, chatId));
    }
    void deleteContactConversation(chatId, scope).catch((error) => {
      logError('api', error, { action: 'delete_conversation' });
      setDeleted((current) => removeIds(current, chatId));
      if (scope === 'everyone') {
        setDeletedEveryone((current) => removeIds(current, chatId));
      }
      Alert.alert('Delete', toSafeUserMessage(error, 'Could not delete that conversation.'));
    });
  }, []);

  const restoreConversation = useCallback((chatId: string) => {
    setDeleted((current) => removeIds(current, chatId));
    setDeletedEveryone((current) => removeIds(current, chatId));
  }, []);

  const blockedChatIds = useMemo(
    () => CHATS.filter((chat) => setHas(userBlocked, chat.id)).map((chat) => chat.id),
    [userBlocked],
  );

  const value = useMemo(
    () => ({
      isMessageBlocked,
      isUserBlocked,
      isUserMuted,
      isDeleted,
      hasReported,
      blockMessages,
      unblockMessages,
      blockUser,
      unblockUser,
      muteUser,
      unmuteUser,
      reportChat,
      deleteConversation,
      restoreConversation,
      isDeletedForEveryone,
      blockedChatIds,
    }),
    [
      isMessageBlocked,
      isUserBlocked,
      isUserMuted,
      isDeleted,
      hasReported,
      blockMessages,
      unblockMessages,
      blockUser,
      unblockUser,
      muteUser,
      unmuteUser,
      reportChat,
      deleteConversation,
      restoreConversation,
      isDeletedForEveryone,
      blockedChatIds,
    ],
  );

  return <ChatModerationContext.Provider value={value}>{children}</ChatModerationContext.Provider>;
}

export function useChatModeration() {
  const value = useContext(ChatModerationContext);
  if (!value) throw new Error('useChatModeration must be used within ChatModerationProvider');
  return value;
}
