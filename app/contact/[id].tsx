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
      ? 'online'
      : lastSeenLine(peerLastSeenAt, chat.lastSeen) || handle;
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
      <StatusBar style="light" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={[styles.hero, { paddingTop: insets.top + 4 }]}>
          <View style={styles.heroBar}>
            <Pressable onPress={() => router.back()} hitSlop={8} style={styles.heroBtn}>
              <Ionicons name="arrow-back" size={22} color={ChatUi.headerIcon} />
            </Pressable>
            <View style={styles.heroBarRight}>
              <Pressable onPress={openEditContact} hitSlop={8} style={styles.heroBtn}>
                <Ionicons name="pencil-outline" size={18} color={ChatUi.headerIcon} />
              </Pressable>
              <Pressable onPress={openMore} hitSlop={8} style={styles.heroBtn}>
                <Ionicons name="ellipsis-vertical" size={18} color={ChatUi.headerIcon} />
              </Pressable>
            </View>
          </View>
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
              size={128}
              uri={avatarUri}
              group={isGroup}
              verified={verified}
              online={!isGroup && peerOnline}
            />
          </Pressable>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{name}</Text>
            {verified ? <Ionicons name="checkmark-circle" size={18} color={ChatUi.headerIcon} /> : null}
          </View>
          <Text style={styles.presence}>{presence}</Text>
          {contactEdit?.note ? <Text style={styles.note}>{contactEdit.note}</Text> : null}
          {userBlocked ? <Text style={styles.warn}>You blocked this account</Text> : null}
          {messagesBlocked && !userBlocked ? (
            <Text style={styles.warn}>Messages from this chat are blocked</Text>
          ) : null}
        </View>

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
          <WaAction icon="search-outline" label="Search" onPress={() => router.back()} />
          <WaAction icon="person-outline" label="Profile" onPress={openProfile} disabled={isGroup} />
        </View>

        <Pressable
          onPress={openShared}
          style={({ pressed }) => [styles.mediaBlock, pressed && styles.pressed]}>
          <View style={styles.mediaHead}>
            <Text style={styles.mediaTitle}>Media, links and docs</Text>
            <View style={styles.mediaMeta}>
              <Text style={styles.mediaCount}>{mediaCount ?? chat.mediaCount ?? 0}</Text>
              <Ionicons name="chevron-forward" size={16} color={AuthColors.lightMuted} />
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
            <Text style={styles.mediaEmpty}>No media, links or docs</Text>
          )}
        </Pressable>

        {!isGroup ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>About and phone number</Text>
            <Text style={styles.aboutText}>
              {account?.bio || contactEdit?.note || 'Hey there! I am using Worldgist.'}
            </Text>
            {account?.joined ? <Text style={styles.aboutDate}>{account.joined}</Text> : null}
            <WaProfileRow icon="at-outline" label="Username" value={handle} last />
          </View>
        ) : null}

        <View style={styles.card}>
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
          />
          <WaProfileRow
            icon="notifications-off-outline"
            value={muted ? 'Unmute notifications' : 'Mute notifications'}
            onPress={() => {
              if (muted) unmuteUser(chat.id, peerId);
              else muteUser(chat.id, peerId);
            }}
          />
          <WaProfileRow
            icon="lock-closed-outline"
            value="Encryption"
            hint="Messages and calls are secured with Worldgist encryption. Tap to learn more."
            last
            onPress={() =>
              Alert.alert(
                'Encryption',
                'Messages and calls in this chat are encrypted so people outside this chat cannot read or listen to them.',
              )
            }
          />
        </View>

        <View style={styles.card}>
          <Pressable style={styles.dangerRow} onPress={onToggleUser}>
            <Ionicons name={isGroup ? 'exit-outline' : 'ban-outline'} size={22} color={DANGER} />
            <Text style={styles.dangerText}>
              {isGroup ? `Leave ${name}` : userBlocked ? `Unblock ${name}` : `Block ${name}`}
            </Text>
          </Pressable>
          <Pressable style={styles.dangerRow} onPress={onReport}>
            <Ionicons name="thumbs-down-outline" size={22} color={DANGER} />
            <Text style={styles.dangerText}>Report {name}</Text>
          </Pressable>
        </View>
      </ScrollView>

      <Modal transparent animationType="fade" visible={moreOpen} onRequestClose={() => setMoreOpen(false)}>
        <Pressable style={styles.sheetOverlay} onPress={() => setMoreOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Pressable
              style={styles.sheetRow}
              onPress={() => {
                setMoreOpen(false);
                openEditContact();
              }}>
              <Text style={styles.sheetTitle}>Edit</Text>
            </Pressable>
            {!userBlocked ? (
              <Pressable style={styles.sheetRow} onPress={onToggleMessages}>
                <Text style={styles.sheetTitle}>
                  {messagesBlocked ? 'Unblock messages' : 'Block messages'}
                </Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.sheetRow} onPress={confirmDelete}>
              <Text style={styles.sheetDanger}>Delete chat</Text>
            </Pressable>
            <Pressable style={styles.sheetRow} onPress={() => setMoreOpen(false)}>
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
    backgroundColor: AuthColors.lightFill,
  },
  missing: {
    marginTop: 40,
    textAlign: 'center',
    color: AuthColors.lightMuted,
  },
  content: {
    paddingBottom: 40,
  },
  hero: {
    backgroundColor: ChatUi.header,
    alignItems: 'center',
    paddingBottom: 22,
  },
  heroBar: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  heroBarRight: {
    flexDirection: 'row',
  },
  heroBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroAvatar: {
    marginTop: 4,
  },
  nameRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 24,
  },
  name: {
    fontSize: 22,
    fontWeight: '600',
    color: ChatUi.headerIcon,
    textAlign: 'center',
  },
  presence: {
    marginTop: 4,
    fontSize: 14,
    color: 'rgba(255,255,255,0.82)',
  },
  note: {
    marginTop: 6,
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
  },
  warn: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#FECACA',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingVertical: 16,
    backgroundColor: AuthColors.white,
  },
  mediaBlock: {
    marginTop: 10,
    backgroundColor: AuthColors.white,
    paddingBottom: 12,
  },
  mediaHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  mediaTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: AuthColors.primary,
  },
  mediaMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  mediaCount: {
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  mediaStrip: {
    flexDirection: 'row',
    gap: 2,
    paddingHorizontal: 2,
  },
  mediaThumbWrap: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: '33.333%',
    backgroundColor: AuthColors.lightFill,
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
    paddingHorizontal: 16,
    paddingBottom: 4,
    fontSize: 14,
    color: AuthColors.lightMuted,
  },
  card: {
    marginTop: 10,
    backgroundColor: AuthColors.white,
  },
  cardLabel: {
    paddingHorizontal: 16,
    paddingTop: 12,
    fontSize: 13,
    fontWeight: '600',
    color: AuthColors.primary,
  },
  aboutText: {
    paddingHorizontal: 16,
    paddingTop: 8,
    fontSize: 16,
    color: AuthColors.lightText,
    lineHeight: 22,
  },
  aboutDate: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 4,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  dangerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  dangerText: {
    fontSize: 16,
    fontWeight: '600',
    color: DANGER,
  },
  pressed: {
    backgroundColor: AuthColors.primarySoft,
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: AuthColors.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 8,
    paddingBottom: 24,
  },
  sheetRow: {
    paddingHorizontal: 22,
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
  sheetCancel: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
});
