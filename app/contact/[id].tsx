import {
  countConversationMedia,
  fetchChatContactFallback,
  fetchConversationMedia,
  fetchConversationPeerAccount,
  type ConversationMediaItem,
} from '@/lib/live-chat';
import { livePeerUserId, openAccount, routeParamId } from '@/lib/open-account';
import { getChatContactSnapshot } from '@/lib/chat-contact-cache';
import { isLivePostId } from '@/lib/post-id';
import { startCall } from '@/lib/start-call';
import { AuthColors } from '@/constants/auth';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/chat/avatar';
import { DeleteConversationSheet } from '@/components/chat/delete-conversation-sheet';
import { EditContactSheet } from '@/components/chat/edit-contact-sheet';
import { ReportSheet } from '@/components/chat/report-sheet';
import { ProfilePhotoViewer } from '@/components/profile/profile-photo-viewer';
import { WaAction, WaProfileRow } from '@/components/profile/wa-profile-row';
import { accountForChat, type PublicAccount } from '@/constants/accounts';
import { ChatUi } from '@/constants/chat-ui';
import { CHATS, type ChatItem } from '@/constants/chats';
import { useAuth } from '@/context/auth-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { useContactEdit } from '@/context/contact-edit-context';
import {
  disappearLabel,
  useAppSettings,
  type DisappearAfter,
} from '@/context/app-settings-context';
import { usePeerPresence } from '@/context/realtime-context';
import { getChatDisappearing } from '@/lib/chat-privacy';
import { lastSeenLine } from '@/lib/last-seen';

const DANGER = '#E11D48';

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

export default function ContactDetailsScreen() {
  const params = useLocalSearchParams<{ id: string; peer?: string }>();
  const id = routeParamId(params.id);
  const peerHint = livePeerUserId(routeParamId(params.peer), id);
  const cached = id ? getChatContactSnapshot(id) : null;
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const seedChat = CHATS.find((item) => item.id === id);
  const [liveChat, setLiveChat] = useState<ChatItem | null>(cached?.chat ?? null);
  const [liveAccount, setLiveAccount] = useState<PublicAccount | null>(cached?.account ?? null);
  const [loadingLive, setLoadingLive] = useState(
    () => Boolean(id && isLivePostId(id) && !seedChat && !cached),
  );
  const [moreOpen, setMoreOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const { settings } = useAppSettings();
  const [disappearing, setDisappearing] = useState<DisappearAfter>(settings.disappearing);
  const [mediaCount, setMediaCount] = useState<number | null>(null);
  const [mediaPreview, setMediaPreview] = useState<ConversationMediaItem[]>([]);
  const {
    isMessageBlocked,
    isUserBlocked,
    isUserMuted,
    hasReported,
    muteUser,
    unmuteUser,
    blockMessages,
    unblockMessages,
    blockUser,
    unblockUser,
    reportChat,
    deleteConversation,
  } = useChatModeration();
  const { displayName, getEdit, saveEdit, clearEdit } = useContactEdit();

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      let alive = true;
      void getChatDisappearing(id, settings.disappearing).then((value) => {
        if (alive) setDisappearing(value);
      });
      if (!user?.id || !isLivePostId(id)) {
        setMediaCount(seedChat?.mediaCount ?? 0);
        setMediaPreview([]);
        return () => {
          alive = false;
        };
      }
      void Promise.all([
        countConversationMedia(id, user.id),
        fetchConversationMedia(id, user.id, 12),
      ]).then(([count, media]) => {
        if (!alive) return;
        setMediaCount(count);
        setMediaPreview(
          media.filter((item) => item.type === 'image' || item.type === 'video').slice(0, 3),
        );
      });
      return () => {
        alive = false;
      };
    }, [id, seedChat?.mediaCount, settings.disappearing, user?.id]),
  );

  useEffect(() => {
    if (!id || !isLivePostId(id)) {
      setLoadingLive(false);
      return;
    }

    if (seedChat) {
      setLiveChat(null);
      setLiveAccount(null);
      setLoadingLive(false);
      return;
    }

    const primed = getChatContactSnapshot(id);
    if (primed) {
      setLiveChat(primed.chat);
      setLiveAccount(primed.account ?? null);
      setLoadingLive(false);
    } else {
      setLoadingLive(true);
    }

    if (!user?.id) return;

    let alive = true;
    void (async () => {
      try {
        const hit =
          (await fetchConversationPeerAccount(id, user.id)) ??
          (peerHint ? await fetchChatContactFallback(id, peerHint) : null);
        if (!alive) return;
        if (hit?.chat) setLiveChat(hit.chat);
        if (hit?.account) setLiveAccount(hit.account);
      } catch {
        if (!alive) return;
        if (peerHint) {
          try {
            const fallback = await fetchChatContactFallback(id, peerHint);
            if (!alive) return;
            if (fallback?.chat) setLiveChat(fallback.chat);
            if (fallback?.account) setLiveAccount(fallback.account);
            return;
          } catch {
            // keep primed snapshot on screen
          }
        }
        if (!primed) {
          setLiveChat(null);
          setLiveAccount(null);
        }
      } finally {
        if (alive) setLoadingLive(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, peerHint, seedChat, user?.id]);

  const chat = seedChat ?? liveChat;
  const account = liveAccount ?? (chat && !chat.isGroup ? accountForChat(chat.peerUserId ?? chat.id) : undefined);
  const { online: peerOnline, lastSeenAt: peerLastSeenAt } = usePeerPresence(
    chat && !chat.isGroup ? (chat.peerUserId ?? account?.supabaseId ?? account?.id) : undefined,
  );

  if (!chat) {
    return (
      <SafeAreaView style={styles.safe}>
        {loadingLive ? (
          <ActivityIndicator color={AuthColors.primary} style={styles.missing} />
        ) : (
          <Text style={styles.missing}>Contact not found.</Text>
        )}
      </SafeAreaView>
    );
  }

  const isGroup = Boolean(chat.isGroup);
  const peerId = chat.peerUserId ?? account?.supabaseId ?? account?.id;
  const originalName = account?.name ?? chat.name;
  const name = displayName(originalName, chat.id, peerId);
  const contactEdit = getEdit(chat.id, peerId);
  const handle = isGroup
    ? 'Group · you + 4'
    : account?.handle ?? `@${chat.name.replace(/[^A-Za-z0-9]/g, '')}`;
  const verified = Boolean(account?.verified || chat.verified);
  const messagesBlocked = isMessageBlocked(chat.id, peerId);
  const userBlocked = isUserBlocked(chat.id, peerId);
  const muted = isUserMuted(chat.id, peerId);
  const presence = isGroup
    ? handle
    : peerOnline
      ? 'Active now'
      : lastSeenLine(peerLastSeenAt, chat.lastSeen)?.replace(/^last seen /i, 'Active ') ||
        handle;
  const avatarUri = account?.avatarUri ?? chat.avatarUri;

  function openMore() {
    setMoreOpen(true);
  }

  function openProfile() {
    if (isGroup) {
      Alert.alert('Group', 'Open member profiles from the group members list.');
      return;
    }
    const userId = chat.peerUserId ?? account?.supabaseId ?? account?.id;
    if (!userId) {
      Alert.alert('Profile', 'This profile is not available.');
      return;
    }
    openAccount(userId, account ?? undefined);
  }

  function confirmDelete() {
    setMoreOpen(false);
    setDeleteOpen(true);
  }

  function onToggleMessages() {
    setMoreOpen(false);
    if (userBlocked) {
      Alert.alert('Blocked', `Unblock ${name} to receive messages again.`);
      return;
    }
    if (messagesBlocked) {
      unblockMessages(chat.id, peerId);
      Alert.alert('Messages unblocked', `You can receive messages from ${name} again.`);
      return;
    }
    Alert.alert(`Block messages from ${name}?`, 'You will not get new messages from them.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Block', style: 'destructive', onPress: () => blockMessages(chat.id, peerId) },
    ]);
  }

  function onToggleUser() {
    setMoreOpen(false);
    if (isGroup) {
      Alert.alert(`Leave ${name}?`, 'You will stop receiving group messages and this chat will be removed.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: () => {
            deleteConversation(chat.id);
            router.replace('/');
          },
        },
      ]);
      return;
    }
    if (userBlocked) {
      unblockUser(chat.id, peerId);
      Alert.alert('Unblocked', `You unblocked ${name}. They can message you again.`);
      return;
    }
    Alert.alert(
      `Block ${name}?`,
      'They will not be able to message you.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Block', style: 'destructive', onPress: () => blockUser(chat.id, peerId) },
      ],
    );
  }

  function onReport() {
    setMoreOpen(false);
    if (hasReported(chat.id)) {
      Alert.alert('Already reported', 'Worldgist is reviewing your report.');
      return;
    }
    setReportOpen(true);
  }

  function openEditContact() {
    if (isGroup) {
      Alert.alert('Edit', 'Group details can be updated later.');
      return;
    }
    setEditOpen(true);
  }

  function openShared() {
    router.push({
      pathname: '/contact/shared/[id]',
      params: { id: chat.id, name },
    });
  }

  function openDisappearing() {
    router.push({
      pathname: '/contact/disappearing/[id]',
      params: { id: chat.id },
    });
  }

  return (
    <View style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={[styles.topBar, { paddingTop: insets.top + 4 }]}>
          <Pressable onPress={() => router.back()} hitSlop={8} style={styles.topBtn}>
            <Ionicons name="arrow-back" size={24} color={AuthColors.lightText} />
          </Pressable>
          <Pressable onPress={openMore} hitSlop={8} style={styles.topBtn}>
            <Ionicons name="ellipsis-horizontal" size={22} color={AuthColors.lightText} />
          </Pressable>
        </View>

        <View style={styles.hero}>
          <Pressable
            onPress={() => {
              if (avatarUri) setPhotoOpen(true);
              else openProfile();
            }}
            style={styles.heroAvatar}
            accessibilityLabel="View profile photo">
            <Avatar
              initials={account?.initials ?? chat.initials}
              color={account?.color ?? chat.color}
              size={112}
              uri={avatarUri}
              group={isGroup}
              verified={verified}
              online={!isGroup && peerOnline}
            />
          </Pressable>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{name}</Text>
            {verified ? <Ionicons name="checkmark-circle" size={18} color={AuthColors.primary} /> : null}
          </View>
          <Text style={styles.presence}>{presence}</Text>
          {contactEdit?.note ? <Text style={styles.note}>{contactEdit.note}</Text> : null}
          {userBlocked ? <Text style={styles.warn}>You blocked this account</Text> : null}
          {messagesBlocked && !userBlocked ? (
            <Text style={styles.warn}>Messages from this chat are blocked</Text>
          ) : null}

          <View style={styles.actions}>
            <WaAction
              icon="call-outline"
              label="Audio"
              disabled={userBlocked}
              onPress={() => {
                if (userBlocked) return;
                placeCall({ ...chat, name, avatarUri }, false);
              }}
            />
            <WaAction
              icon="videocam-outline"
              label="Video"
              disabled={userBlocked}
              onPress={() => {
                if (userBlocked) return;
                placeCall({ ...chat, name, avatarUri }, true);
              }}
            />
            <WaAction
              icon={muted ? 'notifications-outline' : 'notifications-off-outline'}
              label={muted ? 'Unmute' : 'Mute'}
              onPress={() => {
                if (muted) unmuteUser(chat.id, peerId);
                else muteUser(chat.id, peerId);
              }}
            />
            <WaAction icon="person-outline" label="Profile" onPress={openProfile} disabled={isGroup} />
          </View>
        </View>

        <Pressable
          onPress={openShared}
          style={({ pressed }) => [styles.card, styles.mediaBlock, pressed && styles.pressed]}>
          <View style={styles.mediaHead}>
            <Text style={styles.sectionTitle}>Media, files and links</Text>
            <View style={styles.mediaMeta}>
              <Text style={styles.mediaCount}>{mediaCount ?? chat.mediaCount ?? 0}</Text>
              <Ionicons name="chevron-forward" size={16} color={ChatUi.muted} />
            </View>
          </View>
          {mediaPreview.length ? (
            <View style={styles.mediaStrip}>
              {mediaPreview.map((item) => (
                <View key={item.id} style={styles.mediaThumbWrap}>
                  {item.type === 'video' ? (
                    <View style={styles.mediaThumbVideo}>
                      {item.uri ? (
                        <Image source={{ uri: item.uri }} style={styles.mediaThumb} contentFit="cover" />
                      ) : null}
                      <View style={styles.mediaPlay}>
                        <Ionicons name="play" size={12} color={AuthColors.white} />
                      </View>
                    </View>
                  ) : (
                    <Image source={{ uri: item.uri }} style={styles.mediaThumb} contentFit="cover" />
                  )}
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.mediaEmpty}>No photos or videos yet</Text>
          )}
        </Pressable>

        {!isGroup ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>About</Text>
            <Text style={styles.aboutText}>
              {account?.bio || contactEdit?.note || 'Hey there! I am using Worldgist.'}
            </Text>
            {account?.joined ? <Text style={styles.aboutDate}>{account.joined}</Text> : null}
            <WaProfileRow icon="at-outline" label="Username" value={handle} last />
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Customize chat</Text>
          <WaProfileRow
            icon="pencil-outline"
            value="Nickname"
            hint={contactEdit?.name ? name : 'Set a nickname'}
            trailing="chevron-forward"
            onPress={openEditContact}
          />
          <WaProfileRow
            icon="search-outline"
            value="Search in conversation"
            trailing="chevron-forward"
            onPress={() => router.back()}
          />
          <WaProfileRow
            icon="timer-outline"
            value="Disappearing messages"
            hint={
              disappearing === 'off'
                ? 'Off'
                : `Messages disappear ${disappearLabel(disappearing).toLowerCase()} after they are sent`
            }
            trailing="chevron-forward"
            onPress={openDisappearing}
            last
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Privacy & support</Text>
          <WaProfileRow
            icon="lock-closed-outline"
            value="Encryption"
            hint="Messages and calls are secured end to end."
            onPress={() =>
              Alert.alert(
                'Encryption',
                'Messages and calls in this chat are encrypted so people outside this chat cannot read or listen to them.',
              )
            }
          />
          {!userBlocked ? (
            <WaProfileRow
              icon="chatbubble-ellipses-outline"
              value={messagesBlocked ? 'Unblock messages' : 'Restrict messages'}
              hint={messagesBlocked ? 'You can receive messages again' : 'Stop getting new messages'}
              onPress={onToggleMessages}
            />
          ) : null}
          <WaProfileRow
            icon={isGroup ? 'exit-outline' : 'ban-outline'}
            value={isGroup ? `Leave ${name}` : userBlocked ? `Unblock ${name}` : `Block ${name}`}
            danger
            onPress={onToggleUser}
          />
          <WaProfileRow
            icon="flag-outline"
            value={`Report ${name}`}
            danger
            last
            onPress={onReport}
          />
        </View>

        <Pressable style={styles.deleteChat} onPress={confirmDelete}>
          <Text style={styles.deleteChatText}>Delete chat</Text>
        </Pressable>
      </ScrollView>

      <Modal transparent animationType="fade" visible={moreOpen} onRequestClose={() => setMoreOpen(false)}>
        <Pressable style={styles.sheetOverlay} onPress={() => setMoreOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Pressable
              style={styles.sheetRow}
              onPress={() => {
                setMoreOpen(false);
                openEditContact();
              }}>
              <Ionicons name="pencil-outline" size={20} color={AuthColors.lightText} />
              <Text style={styles.sheetTitle}>Edit nickname</Text>
            </Pressable>
            {!userBlocked ? (
              <Pressable style={styles.sheetRow} onPress={onToggleMessages}>
                <Ionicons name="chatbubble-ellipses-outline" size={20} color={AuthColors.lightText} />
                <Text style={styles.sheetTitle}>
                  {messagesBlocked ? 'Unblock messages' : 'Restrict messages'}
                </Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.sheetRow} onPress={confirmDelete}>
              <Ionicons name="trash-outline" size={20} color={DANGER} />
              <Text style={styles.sheetDanger}>Delete chat</Text>
            </Pressable>
            <Pressable style={[styles.sheetRow, styles.sheetCancelRow]} onPress={() => setMoreOpen(false)}>
              <Text style={styles.sheetCancel}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
      <DeleteConversationSheet
        visible={deleteOpen}
        name={name}
        group={isGroup}
        onClose={() => setDeleteOpen(false)}
        onDelete={(scope) => {
          deleteConversation(chat.id, scope);
          Alert.alert(
            scope === 'everyone' ? 'Deleted for both' : 'Deleted for you',
            scope === 'everyone'
              ? isGroup
                ? `This chat was removed for you and other members of ${name}.`
                : `This chat was removed for you and ${name}.`
              : 'This conversation was removed from this device only.',
            [{ text: 'OK', onPress: () => router.replace('/') }],
          );
        }}
      />
      <ReportSheet
        visible={reportOpen}
        name={name}
        group={isGroup}
        onClose={() => setReportOpen(false)}
        onSubmit={(reason, alsoBlock) => {
          reportChat(chat.id, reason, peerId);
          if (alsoBlock) {
            if (isGroup) {
              deleteConversation(chat.id);
              Alert.alert('Report sent', `Thanks. You left ${name}.`, [
                { text: 'OK', onPress: () => router.replace('/') },
              ]);
              return;
            }
            blockUser(chat.id, peerId);
          }
          Alert.alert('Report sent', 'Thanks. Worldgist will review this.');
        }}
      />
      <EditContactSheet
        visible={editOpen}
        name={contactEdit?.name ?? originalName}
        note={contactEdit?.note}
        fallbackName={originalName}
        onClose={() => setEditOpen(false)}
        onSave={async ({ name: nextName, note }) => {
          await saveEdit({
            conversationId: chat.id,
            peerUserId: peerId,
            name: nextName || originalName,
            note,
            source: 'chat',
          });
        }}
        onReset={
          contactEdit
            ? async () => {
                await clearEdit(chat.id, peerId);
              }
            : undefined
        }
      />
      <ProfilePhotoViewer
        visible={photoOpen && Boolean(avatarUri)}
        kind="avatar"
        uri={avatarUri ?? ''}
        name={name}
        onClose={() => setPhotoOpen(false)}
      />
    </View>
  );
}


const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: ChatUi.wallpaper,
  },
  missing: {
    marginTop: 40,
    textAlign: 'center',
    color: AuthColors.lightMuted,
  },
  content: {
    paddingBottom: 40,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    backgroundColor: AuthColors.white,
  },
  topBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    backgroundColor: AuthColors.white,
    alignItems: 'center',
    paddingBottom: 20,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  heroAvatar: {
    marginTop: 4,
  },
  nameRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  name: {
    fontSize: 24,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
  },
  presence: {
    marginTop: 4,
    fontSize: 14,
    color: ChatUi.muted,
  },
  note: {
    marginTop: 6,
    fontSize: 13,
    color: ChatUi.muted,
    textAlign: 'center',
  },
  warn: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
    color: DANGER,
  },
  actions: {
    marginTop: 18,
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  card: {
    marginTop: 10,
    marginHorizontal: 12,
    backgroundColor: AuthColors.white,
    borderRadius: 14,
    overflow: 'hidden',
  },
  mediaBlock: {
    paddingBottom: 12,
  },
  mediaHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  mediaMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  mediaCount: {
    fontSize: 13,
    color: ChatUi.muted,
  },
  mediaStrip: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 12,
  },
  mediaThumbWrap: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: '33.333%',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: ChatUi.press,
  },
  mediaThumb: {
    width: '100%',
    height: '100%',
  },
  mediaThumbVideo: {
    flex: 1,
    backgroundColor: '#111B21',
  },
  mediaPlay: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 1,
  },
  mediaEmpty: {
    paddingHorizontal: 14,
    paddingBottom: 4,
    fontSize: 14,
    color: ChatUi.muted,
  },
  cardLabel: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 4,
    fontSize: 13,
    fontWeight: '700',
    color: ChatUi.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  aboutText: {
    paddingHorizontal: 14,
    paddingTop: 6,
    fontSize: 15,
    color: AuthColors.lightText,
    lineHeight: 21,
  },
  aboutDate: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 4,
    fontSize: 13,
    color: ChatUi.muted,
  },
  deleteChat: {
    marginTop: 10,
    marginHorizontal: 12,
    backgroundColor: AuthColors.white,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  deleteChatText: {
    fontSize: 15,
    fontWeight: '700',
    color: DANGER,
  },
  pressed: {
    backgroundColor: ChatUi.press,
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: AuthColors.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 8,
    paddingBottom: 24,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: ChatUi.divider,
    marginBottom: 8,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  sheetDanger: {
    fontSize: 16,
    fontWeight: '700',
    color: DANGER,
  },
  sheetCancelRow: {
    justifyContent: 'center',
    marginTop: 4,
  },
  sheetCancel: {
    fontSize: 16,
    fontWeight: '700',
    color: ChatUi.muted,
    textAlign: 'center',
  },
});
