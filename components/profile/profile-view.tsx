import { Avatar } from '@/components/chat/avatar';
import { ReportSheet } from '@/components/chat/report-sheet';
import { ProfilePhotoViewer, type ProfilePhotoKind } from '@/components/profile/profile-photo-viewer';
import { WaAction, WaProfileRow } from '@/components/profile/wa-profile-row';
import { AuthColors } from '@/constants/auth';
import { chatIdForAccount, type PublicAccount, type VerificationStatus } from '@/constants/accounts';
import { useAuth } from '@/context/auth-context';
import { useAppSettings } from '@/context/app-settings-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { usePeerPresence } from '@/context/realtime-context';
import { useProfile } from '@/context/profile-context';
import { toSafeUserMessage } from '@/lib/errors';
import { isLivePostId } from '@/lib/post-id';
import { openChatThread } from '@/lib/open-account';
import { findConversationForPeer } from '@/lib/conversation-index';
import {
  countConversationMedia,
  fetchConversationMedia,
  type ConversationMediaItem,
} from '@/lib/live-chat';
import { VERIFICATION_LABELS, websiteHref, websiteLabel } from '@/lib/profile-format';
import { lastSeenLine, fetchLastSeenAt } from '@/lib/last-seen';
import { startCall } from '@/lib/start-call';
import { ChatUi } from '@/constants/chat-ui';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ProfileViewProps = {
  account: PublicAccount;
  isSelf?: boolean;
  showBack?: boolean;
};

function verificationOf(account: PublicAccount): VerificationStatus {
  return account.verificationStatus ?? (account.verified ? 'verified' : 'unverified');
}

const SELF_MORE: {
  title: string;
  subtitle: string;
  route: Href;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { title: 'Account', subtitle: 'Email, password, and sign-in', route: '/account', icon: 'key-outline' },
  { title: 'Privacy', subtitle: 'Visibility, receipts, and blocks', route: '/privacy', icon: 'lock-closed-outline' },
  { title: 'Calls', subtitle: 'Voice and video call history', route: '/calls', icon: 'call-outline' },
  { title: 'Settings', subtitle: 'Language, media, and this device', route: '/settings', icon: 'settings-outline' },
  { title: 'Help', subtitle: 'Guides, contact, and policies', route: '/help', icon: 'help-circle-outline' },
];

export function ProfileView({ account, isSelf, showBack }: ProfileViewProps) {
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();
  const { signOut, user } = useAuth();
  const { settings } = useAppSettings();
  const display = isSelf ? profile : account;
  const liveUserId = isSelf
    ? profile.supabaseId
    : display.supabaseId && isLivePostId(display.supabaseId)
      ? display.supabaseId
      : isLivePostId(display.id)
        ? display.id
        : null;
  const {
    isUserBlocked,
    isUserMuted,
    blockUser,
    unblockUser,
    muteUser,
    unmuteUser,
    hasReported,
    reportChat,
    restoreConversation,
    blockedChatIds,
  } = useChatModeration();
  const { online: peerOnline } = usePeerPresence(
    isSelf ? undefined : isLivePostId(display.id) ? display.id : display.supabaseId,
  );
  const chatId = chatIdForAccount(display.supabaseId || display.id);
  const blocked = isUserBlocked(chatId, liveUserId);
  const muted = isUserMuted(chatId, liveUserId);
  const [moreOpen, setMoreOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [photoView, setPhotoView] = useState<{ kind: ProfilePhotoKind; uri: string } | null>(null);
  const [seenLine, setSeenLine] = useState('');
  const [chatMedia, setChatMedia] = useState<ConversationMediaItem[]>([]);
  const [mediaCount, setMediaCount] = useState(0);
  const canMessage = Boolean(!isSelf && liveUserId);
  const verifyStatus = verificationOf(display);
  const conversationId = !isSelf && liveUserId ? findConversationForPeer(liveUserId)?.conversationId : null;

  function openPhoto(kind: ProfilePhotoKind) {
    const uri = kind === 'avatar' ? display.avatarUri : display.coverImage;
    if (!uri) return;
    setPhotoView({ kind, uri });
  }

  async function shareProfile() {
    const handle = (display.handle || '').replace(/^@/, '');
    const url = handle ? `https://worldgist.com/@${handle}` : '';
    const message = handle
      ? `${display.name} (@${handle}) on Worldgist\n${url}`
      : `${display.name} on Worldgist`;
    try {
      await Share.share({
        message,
        url: url || undefined,
        title: display.name,
      });
    } catch {
      Alert.alert('Share', 'Could not open the share sheet.');
    }
  }

  function openContactInfo() {
    if (!liveUserId) return;
    const existing = findConversationForPeer(liveUserId);
    if (existing) {
      router.push({ pathname: '/contact/[id]', params: { id: existing.conversationId, peer: liveUserId } });
      return;
    }
    openMessage();
  }

  function openSharedMedia() {
    if (!liveUserId) return;
    const existing = findConversationForPeer(liveUserId);
    if (existing) {
      router.push({ pathname: '/contact/shared/[id]', params: { id: existing.conversationId } });
      return;
    }
    openMessage();
  }

  function openMessage() {
    if (!liveUserId) return;
    const existing = findConversationForPeer(liveUserId);
    if (existing) restoreConversation(existing.conversationId);
    openChatThread({
      peerUserId: liveUserId,
      chat: {
        id: liveUserId,
        name: display.name,
        preview: '',
        time: '',
        initials: display.initials,
        color: display.color,
        verified: display.verified,
        avatarUri: display.avatarUri,
        peerUserId: liveUserId,
        about: display.handle,
      },
      account: display,
    });
  }

  function placeCall(video: boolean) {
    void startCall({
      name: display.name,
      initials: display.initials,
      color: display.color,
      video,
      chatId,
      avatar: display.avatarUri,
    });
  }

  const accountEmail = user?.email || settings.email;
  const selfMenu = SELF_MORE.map((item) => {
    if (item.title === 'Account' && accountEmail) {
      return { ...item, subtitle: accountEmail };
    }
    if (item.title === 'Privacy' && blockedChatIds.length) {
      return { ...item, subtitle: `${blockedChatIds.length} blocked` };
    }
    if (item.title === 'Help') {
      return { ...item, subtitle: 'Support' };
    }
    return item;
  });
  useEffect(() => {
    if (isSelf || !conversationId || !user?.id) {
      setChatMedia([]);
      setMediaCount(0);
      return;
    }
    let alive = true;
    void Promise.all([
      fetchConversationMedia(conversationId, user.id, 9),
      countConversationMedia(conversationId, user.id),
    ]).then(([items, count]) => {
      if (!alive) return;
      setChatMedia(items);
      setMediaCount(count);
    });
    return () => {
      alive = false;
    };
  }, [conversationId, isSelf, user?.id]);

  useEffect(() => {
    if (isSelf || !liveUserId) {
      setSeenLine('');
      return;
    }
    let alive = true;
    void fetchLastSeenAt(liveUserId).then((iso) => {
      if (alive) setSeenLine(lastSeenLine(iso));
    });
    return () => {
      alive = false;
    };
  }, [isSelf, liveUserId]);

  const presence = isSelf
    ? ''
    : peerOnline
      ? 'online'
      : seenLine || display.handle;
  const mediaPreview = chatMedia.filter((item) => item.type === 'image' || item.type === 'video').slice(0, 3);

  return (
    <View style={styles.safe}>
      <StatusBar style={isSelf ? 'dark' : 'light'} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {isSelf ? (
          <View style={[styles.selfHeader, { paddingTop: insets.top + 8 }]}>
            {showBack ? (
              <Pressable onPress={() => router.back()} style={styles.headerIcon} hitSlop={8}>
                <Ionicons name="arrow-back" size={22} color={AuthColors.lightText} />
              </Pressable>
            ) : (
              <View style={styles.headerIcon} />
            )}
            <Text style={styles.selfTitle}>Profile</Text>
            <Pressable onPress={() => setMoreOpen(true)} style={styles.headerIcon} hitSlop={8}>
              <Ionicons name="ellipsis-vertical" size={20} color={AuthColors.lightText} />
            </Pressable>
          </View>
        ) : (
          <View style={[styles.contactHero, { paddingTop: insets.top + 4 }]}>
            <View style={styles.heroBar}>
              {showBack ? (
                <Pressable onPress={() => router.back()} style={styles.heroBtn} hitSlop={8}>
                  <Ionicons name="arrow-back" size={22} color={ChatUi.headerIcon} />
                </Pressable>
              ) : (
                <View style={styles.heroBtn} />
              )}
              <View style={styles.heroActions}>
                <Pressable onPress={() => void shareProfile()} style={styles.heroBtn} hitSlop={8}>
                  <Ionicons name="share-social-outline" size={20} color={ChatUi.headerIcon} />
                </Pressable>
                <Pressable onPress={() => setMoreOpen(true)} style={styles.heroBtn} hitSlop={8}>
                  <Ionicons name="ellipsis-vertical" size={20} color={ChatUi.headerIcon} />
                </Pressable>
              </View>
            </View>
            <Pressable
              onPress={() => openPhoto('avatar')}
              disabled={!display.avatarUri}
              style={styles.heroAvatar}
              accessibilityLabel="View profile photo">
              <Avatar
                initials={display.initials}
                color={display.color}
                size={128}
                uri={display.avatarUri}
                verified={display.verified}
                online={peerOnline}
              />
            </Pressable>
            <View style={styles.heroNameRow}>
              <Text style={styles.heroName}>{display.name}</Text>
              {verifyStatus === 'verified' ? (
                <Ionicons name="checkmark-circle" size={18} color={ChatUi.headerIcon} />
              ) : null}
            </View>
            <Text style={styles.heroSub}>{presence}</Text>
          </View>
        )}

        {isSelf ? (
          <>
            <View style={styles.selfPhoto}>
              <View style={styles.selfAvatarWrap}>
                <Pressable
                  onPress={() => (display.avatarUri ? openPhoto('avatar') : router.push('/edit-profile'))}
                  accessibilityLabel="View profile photo">
                  <Avatar
                    initials={display.initials}
                    color={display.color}
                    size={128}
                    uri={display.avatarUri}
                    verified={display.verified}
                  />
                </Pressable>
                <Pressable
                  onPress={() => router.push('/edit-profile')}
                  style={styles.camFab}
                  accessibilityLabel="Edit profile photo">
                  <Ionicons name="camera" size={20} color={AuthColors.white} />
                </Pressable>
              </View>
            </View>
            <View style={styles.card}>
              <WaProfileRow
                icon="person-outline"
                label="Name"
                value={display.name || 'Add your name'}
                hint="This is not your username or pin. This name will be visible to your contacts."
                trailing="pencil-outline"
                onPress={() => router.push('/edit-profile')}
              />
              <WaProfileRow
                icon="information-circle-outline"
                label="About"
                value={display.bio || 'Hey there! I am using Worldgist.'}
                trailing="pencil-outline"
                onPress={() => router.push('/edit-profile')}
              />
              <WaProfileRow
                icon="at-outline"
                label="Username"
                value={display.handle || '@username'}
                last
              />
            </View>
            <View style={styles.card}>
              {selfMenu.map((item, index) => (
                <WaProfileRow
                  key={item.title}
                  icon={item.icon}
                  label={item.title}
                  value={item.subtitle}
                  trailing="chevron-forward"
                  last={index === selfMenu.length - 1}
                  onPress={() => router.push(item.route)}
                />
              ))}
            </View>
            <Pressable
              style={styles.logout}
              onPress={() =>
                Alert.alert('Log out?', 'You will need to sign in again to use Worldgist.', [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Log out',
                    style: 'destructive',
                    onPress: () => void signOut().then(() => router.replace('/auth/login')),
                  },
                ])
              }>
              <Ionicons name="log-out-outline" size={22} color="#DC2626" />
              <Text style={styles.logoutText}>Log out</Text>
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.actions}>
              <WaAction
                icon="chatbubble-outline"
                label="Message"
                onPress={() => void openMessage()}
                disabled={!canMessage || blocked}
              />
              <WaAction icon="call-outline" label="Audio" onPress={() => placeCall(false)} disabled={blocked} />
              <WaAction icon="videocam-outline" label="Video" onPress={() => placeCall(true)} disabled={blocked} />
              <WaAction
                icon="search-outline"
                label="Search"
                onPress={() => openContactInfo()}
                disabled={!canMessage || blocked}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardLabel}>About and phone number</Text>
              <Text style={styles.aboutText}>
                {display.bio || 'Hey there! I am using Worldgist.'}
              </Text>
              {display.joined ? <Text style={styles.aboutDate}>{display.joined}</Text> : null}
              {display.handle ? (
                <WaProfileRow
                  icon="at-outline"
                  label="Username"
                  value={display.handle}
                  hint={VERIFICATION_LABELS[verifyStatus]}
                  last={!display.location && !display.website}
                />
              ) : null}
              {display.location ? (
                <WaProfileRow icon="location-outline" value={display.location} last={!display.website} />
              ) : null}
              {display.website ? (
                <WaProfileRow
                  icon="link-outline"
                  value={websiteLabel(display.website)}
                  trailing="open-outline"
                  last
                  onPress={() => void Linking.openURL(websiteHref(display.website))}
                />
              ) : null}
            </View>

            <Pressable style={styles.mediaHead} onPress={() => openSharedMedia()}>
              <Text style={styles.cardLabel}>Media, links and docs</Text>
              <View style={styles.mediaCount}>
                <Text style={styles.mediaCountText}>{mediaCount}</Text>
                <Ionicons name="chevron-forward" size={16} color={AuthColors.lightMuted} />
              </View>
            </Pressable>
            {mediaPreview.length ? (
              <View style={styles.mediaCard}>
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
              </View>
            ) : null}

            <View style={styles.card}>
              <WaProfileRow
                icon="notifications-off-outline"
                value={muted ? 'Unmute notifications' : 'Mute notifications'}
                last
                onPress={() => {
                  if (muted) {
                    unmuteUser(chatId, liveUserId);
                    Alert.alert('Unmuted', `You will receive notifications from ${display.name} again.`);
                    return;
                  }
                  muteUser(chatId, liveUserId);
                  Alert.alert('Muted', `You will no longer receive notifications from ${display.name}.`);
                }}
              />
            </View>

            <View style={styles.card}>
              <WaProfileRow
                icon="lock-closed-outline"
                value="Encryption"
                hint="Messages and calls are secured with Worldgist encryption. Tap to learn more."
                last
                onPress={() =>
                  Alert.alert(
                    'Encryption',
                    'Messages and calls on Worldgist are encrypted so people outside this chat cannot read or listen to them.',
                  )
                }
              />
            </View>

            <View style={styles.card}>
              <Pressable
                style={styles.dangerRow}
                onPress={() =>
                  blocked
                    ? (unblockUser(chatId, liveUserId), Alert.alert('Unblocked', `You unblocked ${display.name}.`))
                    : Alert.alert(`Block ${display.name}?`, 'They will not be able to message you.', [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Block', style: 'destructive', onPress: () => blockUser(chatId, liveUserId) },
                      ])
                }>
                <Ionicons name="ban-outline" size={22} color="#DC2626" />
                <Text style={styles.dangerText}>
                  {blocked ? 'Unblock' : 'Block'} {display.name}
                </Text>
              </Pressable>
              <Pressable
                style={styles.dangerRow}
                onPress={() => {
                  if (hasReported(chatId)) {
                    Alert.alert('Already reported', 'Worldgist is reviewing your report.');
                    return;
                  }
                  setReportOpen(true);
                }}>
                <Ionicons name="thumbs-down-outline" size={22} color="#DC2626" />
                <Text style={styles.dangerText}>Report {display.name}</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>

      <Modal visible={moreOpen} transparent animationType="fade" onRequestClose={() => setMoreOpen(false)}>
        <Pressable style={styles.sheetOverlay} onPress={() => setMoreOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            {isSelf
              ? selfMenu.map((item) => (
                  <Pressable
                    key={item.title}
                    style={styles.sheetRow}
                    onPress={() => {
                      setMoreOpen(false);
                      setTimeout(() => router.push(item.route), 80);
                    }}>
                    <Text style={styles.sheetTitle}>{item.title}</Text>
                  </Pressable>
                ))
              : [
                  { title: 'Share', action: 'share' },
                  { title: muted ? 'Unmute' : 'Mute', action: 'mute' },
                  { title: blocked ? 'Unblock' : 'Block', action: 'block' },
                  { title: hasReported(chatId) ? 'Reported' : 'Report', action: 'report' },
                ].map((item) => (
                  <Pressable
                    key={item.title}
                    style={styles.sheetRow}
                    onPress={() => {
                      setMoreOpen(false);
                      if (item.action === 'share') {
                        void shareProfile();
                        return;
                      }
                      if (item.action === 'mute') {
                        if (muted) unmuteUser(chatId, liveUserId);
                        else muteUser(chatId, liveUserId);
                        return;
                      }
                      if (item.action === 'block') {
                        if (blocked) unblockUser(chatId, liveUserId);
                        else blockUser(chatId, liveUserId);
                        return;
                      }
                      if (hasReported(chatId)) {
                        Alert.alert('Already reported', 'Worldgist is reviewing your report.');
                        return;
                      }
                      setReportOpen(true);
                    }}>
                    <Text
                      style={[
                        styles.sheetTitle,
                        (item.action === 'block' || item.action === 'report') && styles.sheetDanger,
                      ]}>
                      {item.title}
                    </Text>
                  </Pressable>
                ))}
            {isSelf ? (
              <Pressable
                style={styles.sheetRow}
                onPress={() => {
                  setMoreOpen(false);
                  Alert.alert('Log out?', 'You will need to sign in again to use Worldgist.', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Log Out',
                      style: 'destructive',
                      onPress: () => void signOut().then(() => router.replace('/auth/login')),
                    },
                  ]);
                }}>
                <Text style={styles.sheetDanger}>Log out</Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.sheetRow} onPress={() => setMoreOpen(false)}>
              <Text style={styles.sheetCancel}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
      {!isSelf ? (
        <ReportSheet
          visible={reportOpen}
          name={display.name}
          onClose={() => setReportOpen(false)}
          onSubmit={(reason, alsoBlock) => {
            reportChat(chatId, reason, liveUserId);
            if (alsoBlock) blockUser(chatId, liveUserId);
            Alert.alert('Report sent', 'Thanks. Worldgist will review this.');
          }}
        />
      ) : null}
      <ProfilePhotoViewer
        visible={Boolean(photoView)}
        kind={photoView?.kind ?? 'avatar'}
        uri={photoView?.uri ?? ''}
        name={display.name}
        onClose={() => setPhotoView(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.lightFill,
  },
  content: {
    paddingBottom: 40,
  },
  selfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingBottom: 8,
    backgroundColor: AuthColors.white,
  },
  selfTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  headerIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactHero: {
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
  heroActions: {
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
  heroNameRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroName: {
    fontSize: 22,
    fontWeight: '600',
    color: ChatUi.headerIcon,
  },
  heroSub: {
    marginTop: 4,
    fontSize: 14,
    color: 'rgba(255,255,255,0.82)',
  },
  selfPhoto: {
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 8,
    backgroundColor: AuthColors.white,
  },
  selfAvatarWrap: {
    width: 128,
    height: 128,
  },
  camFab: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: AuthColors.white,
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
    paddingBottom: 14,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingVertical: 18,
    backgroundColor: AuthColors.white,
  },
  mediaHead: {
    marginTop: 10,
    backgroundColor: AuthColors.white,
    paddingBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 12,
  },
  mediaCard: {
    backgroundColor: AuthColors.white,
    paddingBottom: 8,
    paddingHorizontal: 16,
  },
  mediaStrip: {
    flexDirection: 'row',
    gap: 4,
  },
  mediaThumbWrap: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: AuthColors.lightFill,
  },
  mediaThumb: {
    width: '100%',
    height: '100%',
  },
  mediaThumbVideo: {
    flex: 1,
    position: 'relative',
  },
  mediaPlay: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  mediaCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingTop: 12,
  },
  mediaCountText: {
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
    color: '#DC2626',
  },
  logout: {
    marginTop: 16,
    marginHorizontal: 16,
    height: 48,
    borderRadius: 12,
    backgroundColor: AuthColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#DC2626',
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: AuthColors.overlay,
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
    color: '#DC2626',
  },
  sheetCancel: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
});
