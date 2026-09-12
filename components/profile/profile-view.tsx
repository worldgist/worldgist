import { Avatar } from '@/components/chat/avatar';
import { ReportSheet } from '@/components/chat/report-sheet';
import { HomePostCard } from '@/components/home/home-post-card';
import {
  ProfileActionBar,
  ProfileActionButton,
  ProfileIconButton,
} from '@/components/profile/profile-action-bar';
import { ProfileMediaGrid } from '@/components/profile/profile-media-grid';
import { ProfilePhotoUpload } from '@/components/profile/profile-photo-upload';
import { ProfilePhotoViewer, type ProfilePhotoKind } from '@/components/profile/profile-photo-viewer';
import {
  chatIdForAccount,
  postsForAccount,
  type PublicAccount,
  type VerificationStatus,
} from '@/constants/accounts';
import { AuthColors } from '@/constants/auth';
import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import { formatCount, type NewsPost } from '@/constants/news';
import { PROFILE_POSTS } from '@/constants/profile';
import { useAppSettings } from '@/context/app-settings-context';
import { useAuth } from '@/context/auth-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { useProfile } from '@/context/profile-context';
import { usePeerPresence } from '@/context/realtime-context';
import { useStatus } from '@/context/status-context';
import { useProfileActivity } from '@/hooks/use-profile-activity';
import { followUser, unfollowUser, cancelOutgoingFriendRequest, confirmFriendRequestFromUser, deleteFriendRequestFromUser } from '@/lib/api';
import { findConversationForPeer } from '@/lib/conversation-index';
import { toSafeUserMessage } from '@/lib/errors';
import { getFriendshipStatus, type FriendshipStatus } from '@/lib/friends-api';
import { lastSeenLine, fetchLastSeenAt } from '@/lib/last-seen';
import { confirmLogout } from '@/lib/logout';
import { openChatThread } from '@/lib/open-account';
import { isLivePostId } from '@/lib/post-id';
import { websiteHref, websiteLabel } from '@/lib/profile-format';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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

type ProfileTab = 'posts' | 'photos';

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

const COVER_H = 180;
const AVATAR = 136;

/** Facebook-style profile for self and other users. */
export function ProfileView({ account, isSelf, showBack }: ProfileViewProps) {
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();
  const { signOut, user } = useAuth();
  const { settings } = useAppSettings();
  const { openCreate } = useStatus();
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
  const activity = useProfileActivity(liveUserId);
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [moreOpen, setMoreOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [photoView, setPhotoView] = useState<{ kind: ProfilePhotoKind; uri: string } | null>(null);
  const [photoSheet, setPhotoSheet] = useState<ProfilePhotoKind | null>(null);
  const [seenLine, setSeenLine] = useState('');
  const [friendStatus, setFriendStatus] = useState<FriendshipStatus>('none');
  const [friendRequestId, setFriendRequestId] = useState<string | undefined>();
  const [friendBusy, setFriendBusy] = useState(false);
  const friendInFlight = useRef(false);

  const verifyStatus = verificationOf(display);
  const canMessage = Boolean(!isSelf && liveUserId);

  useEffect(() => {
    // Reset when switching profiles; real status comes from friendship_status RPC.
    // Do not map viewerFollowing → friends (one-way follow is not a friendship).
    setFriendStatus('none');
    setFriendRequestId(undefined);
  }, [display.id]);

  useEffect(() => {
    if (isSelf || !liveUserId || !isSupabaseConfigured) return;
    let alive = true;
    void getFriendshipStatus(liveUserId).then((state) => {
      if (!alive) return;
      setFriendStatus(state.status);
      setFriendRequestId(state.requestId);
    });
    return () => {
      alive = false;
    };
  }, [isSelf, liveUserId]);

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

  const seedPosts = useMemo(() => {
    if (isSelf) return PROFILE_POSTS;
    return postsForAccount(display.id);
  }, [display.id, isSelf]);

  const posts: NewsPost[] = activity.live && isSupabaseConfigured ? activity.posts : seedPosts;
  const mediaPosts: NewsPost[] =
    activity.live && isSupabaseConfigured
      ? activity.media.length
        ? activity.media
        : posts.filter((item) => Boolean(item.image || item.video))
      : seedPosts.filter((item) => Boolean(item.image || item.video));

  const friendsCount = display.stats.followers ?? 0;
  const postsCount = display.stats.posts || posts.length;

  const accountEmail = user?.email || settings.email;
  const selfMenu = SELF_MORE.map((item) => {
    if (item.title === 'Account' && accountEmail) return { ...item, subtitle: accountEmail };
    if (item.title === 'Privacy' && blockedChatIds.length) {
      return { ...item, subtitle: `${blockedChatIds.length} blocked` };
    }
    return item;
  });

  function openPhoto(kind: ProfilePhotoKind) {
    const uri = kind === 'avatar' ? display.avatarUri : display.coverImage;
    if (!uri) {
      if (isSelf) setPhotoSheet(kind);
      return;
    }
    setPhotoView({ kind, uri });
  }

  function openPost(postId: string) {
    router.push({ pathname: '/news/[id]', params: { id: postId } });
  }

  function openConnections() {
    const id = liveUserId || display.id;
    if (!id) return;
    router.push({ pathname: '/connections/[id]', params: { id, tab: 'followers' } });
  }

  async function shareProfile() {
    const handle = (display.handle || '').replace(/^@/, '');
    const url = handle ? `https://worldgist.com/@${handle}` : '';
    const message = handle
      ? `${display.name} (@${handle}) on Worldgist\n${url}`
      : `${display.name} on Worldgist`;
    try {
      await Share.share({ message, url: url || undefined, title: display.name });
    } catch {
      Alert.alert('Share', 'Could not open the share sheet.');
    }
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

  function friendErrorMessage(result: { status: string; error?: { message?: string } | null }, fallback: string) {
    return result.error?.message || fallback;
  }

  async function sendFriendRequest() {
    const id = liveUserId;
    if (!id || friendInFlight.current || blocked) {
      if (!id && !isSelf) {
        Alert.alert('Friends', 'That account was not found.');
      }
      return;
    }
    const prev = friendStatus;
    friendInFlight.current = true;
    try {
      if (!isSupabaseConfigured) {
        setFriendStatus('outgoing');
        return;
      }
      // Optimistic label flip — never leave the button stuck on loading.
      setFriendStatus('outgoing');
      const result = await followUser(id);
      if (result.status === 'error') {
        setFriendStatus(prev);
        Alert.alert('Friends', friendErrorMessage(result, 'Could not send that friend request.'));
        return;
      }
      setFriendStatus(result.data?.status ?? 'outgoing');
      setFriendRequestId(result.data?.requestId);
    } catch (error) {
      setFriendStatus(prev);
      Alert.alert('Friends', toSafeUserMessage(error, 'Could not send that friend request.'));
    } finally {
      friendInFlight.current = false;
      setFriendBusy(false);
    }
  }

  async function cancelFriendRequest() {
    const id = liveUserId || display.id;
    if (!id || friendInFlight.current || blocked) return;
    const prev = friendStatus;
    const prevRequestId = friendRequestId;
    friendInFlight.current = true;
    try {
      if (!isSupabaseConfigured) {
        setFriendStatus('none');
        setFriendRequestId(undefined);
        return;
      }
      setFriendStatus('none');
      setFriendRequestId(undefined);
      const result = await cancelOutgoingFriendRequest(id);
      if (result.status === 'error') {
        setFriendStatus(prev);
        setFriendRequestId(prevRequestId);
        Alert.alert('Friends', friendErrorMessage(result, 'Could not cancel that friend request.'));
        return;
      }
      setFriendStatus(result.data?.status ?? 'none');
    } catch (error) {
      setFriendStatus(prev);
      setFriendRequestId(prevRequestId);
      Alert.alert('Friends', toSafeUserMessage(error, 'Could not cancel that friend request.'));
    } finally {
      friendInFlight.current = false;
      setFriendBusy(false);
    }
  }

  async function confirmIncomingRequest() {
    const id = liveUserId || display.id;
    if (!id || friendInFlight.current || blocked) return;
    const prev = friendStatus;
    const prevRequestId = friendRequestId;
    friendInFlight.current = true;
    try {
      if (!isSupabaseConfigured) {
        setFriendStatus('friends');
        setFriendRequestId(undefined);
        return;
      }
      // Optimistic: flip to Friends immediately (no disabled/loading state).
      setFriendStatus('friends');
      setFriendRequestId(undefined);
      const result = await confirmFriendRequestFromUser(id);
      if (result.status === 'error') {
        setFriendStatus(prev);
        setFriendRequestId(prevRequestId);
        Alert.alert('Friends', friendErrorMessage(result, 'Could not confirm that friend request.'));
        return;
      }
      setFriendStatus(result.data?.status ?? 'friends');
    } catch (error) {
      setFriendStatus(prev);
      setFriendRequestId(prevRequestId);
      Alert.alert('Friends', toSafeUserMessage(error, 'Could not confirm that friend request.'));
    } finally {
      friendInFlight.current = false;
      setFriendBusy(false);
    }
  }

  async function deleteIncomingRequest() {
    const id = liveUserId || display.id;
    if (!id || friendInFlight.current || blocked) return;
    const prev = friendStatus;
    const prevRequestId = friendRequestId;
    friendInFlight.current = true;
    try {
      if (!isSupabaseConfigured) {
        setFriendStatus('none');
        setFriendRequestId(undefined);
        return;
      }
      setFriendStatus('none');
      setFriendRequestId(undefined);
      const result = await deleteFriendRequestFromUser(id);
      if (result.status === 'error') {
        setFriendStatus(prev);
        setFriendRequestId(prevRequestId);
        Alert.alert('Friends', friendErrorMessage(result, 'Could not delete that friend request.'));
        return;
      }
      setFriendStatus(result.data?.status ?? 'none');
    } catch (error) {
      setFriendStatus(prev);
      setFriendRequestId(prevRequestId);
      Alert.alert('Friends', toSafeUserMessage(error, 'Could not delete that friend request.'));
    } finally {
      friendInFlight.current = false;
      setFriendBusy(false);
    }
  }

  async function unfriend() {
    const id = liveUserId || display.id;
    if (!id || friendInFlight.current || blocked) return;
    const prev = friendStatus;
    friendInFlight.current = true;
    try {
      if (!isSupabaseConfigured) {
        setFriendStatus('none');
        return;
      }
      setFriendStatus('none');
      const result = await unfollowUser(id);
      if (result.status === 'error') {
        setFriendStatus(prev);
        Alert.alert('Friends', friendErrorMessage(result, 'Could not unfriend.'));
        return;
      }
      setFriendStatus(result.data?.status ?? 'none');
      setFriendRequestId(undefined);
    } catch (error) {
      setFriendStatus(prev);
      Alert.alert('Friends', toSafeUserMessage(error, 'Could not unfriend.'));
    } finally {
      friendInFlight.current = false;
      setFriendBusy(false);
    }
  }

  function onFriendsButtonPress() {
    Alert.alert(display.name, 'You are friends on Worldgist.', [
      {
        text: 'Unfriend',
        style: 'destructive',
        onPress: () => void unfriend(),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function onPrimaryFriendPress() {
    if (friendStatus === 'none') void sendFriendRequest();
    else if (friendStatus === 'outgoing') void cancelFriendRequest();
    else if (friendStatus === 'friends') onFriendsButtonPress();
  }

  const friendLabel =
    friendStatus === 'friends'
      ? 'Friends'
      : friendStatus === 'outgoing'
        ? 'Cancel request'
        : 'Add friend';

  const friendIcon: keyof typeof Ionicons.glyphMap =
    friendStatus === 'friends'
      ? 'checkmark'
      : friendStatus === 'outgoing'
        ? 'person-remove'
        : 'person-add';

  const presence = isSelf
    ? null
    : peerOnline
      ? 'Active now'
      : seenLine || null;

  return (
    <View style={styles.safe}>
      <StatusBar style="light" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}>
        <View style={styles.coverWrap}>
          <Pressable
            onPress={() => openPhoto('cover')}
            accessibilityLabel="Cover photo"
            style={[styles.cover, { height: COVER_H + insets.top }]}>
            {display.coverImage ? (
              <Image
                source={{ uri: display.coverImage }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
            ) : (
              <LinearGradient
                colors={[AuthColors.primary, AuthColors.primaryDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            )}
            <View style={[styles.coverScrim, { height: insets.top + 56 }]} />
          </Pressable>

          <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 12) + 4 }]}>
            {showBack ? (
              <Pressable onPress={() => router.back()} style={styles.topBtn} hitSlop={12}>
                <Ionicons name="arrow-back" size={22} color={AuthColors.white} />
              </Pressable>
            ) : (
              <View style={styles.topBtn} />
            )}
            <View style={styles.topActions}>
              <Pressable onPress={() => void shareProfile()} style={styles.topBtn} hitSlop={12}>
                <Ionicons name="share-social-outline" size={20} color={AuthColors.white} />
              </Pressable>
              <Pressable onPress={() => setMoreOpen(true)} style={styles.topBtn} hitSlop={12}>
                <Ionicons name="ellipsis-horizontal" size={22} color={AuthColors.white} />
              </Pressable>
            </View>
          </View>

          {isSelf ? (
            <Pressable
              style={[styles.editCover, { top: insets.top + COVER_H - 44 }]}
              onPress={() => setPhotoSheet('cover')}
              accessibilityLabel="Edit cover photo">
              <Ionicons name="camera" size={16} color={AuthColors.lightText} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.identityCard}>
          <View style={styles.avatarRow}>
            <Pressable
              onPress={() => openPhoto('avatar')}
              style={styles.avatarWrap}
              accessibilityLabel="Profile photo">
              <Avatar
                initials={display.initials}
                color={display.color}
                size={AVATAR}
                uri={display.avatarUri}
                verified={display.verified}
                online={!isSelf && peerOnline}
                borderWidth={4}
                borderColor={AuthColors.white}
              />
              {isSelf ? (
                <Pressable
                  style={styles.camFab}
                  onPress={() => setPhotoSheet('avatar')}
                  accessibilityLabel="Edit profile photo">
                  <Ionicons name="camera" size={18} color={AuthColors.lightText} />
                </Pressable>
              ) : null}
            </Pressable>
          </View>

          <View style={styles.nameBlock}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{display.name || 'Worldgist user'}</Text>
              {verifyStatus === 'verified' ? (
                <Ionicons name="checkmark-circle" size={20} color={AuthColors.primary} />
              ) : null}
            </View>
            {display.handle ? <Text style={styles.handle}>{display.handle}</Text> : null}
            {presence ? <Text style={styles.presence}>{presence}</Text> : null}
          </View>

          {display.bio ? <Text style={styles.bio}>{display.bio}</Text> : null}

          <View style={styles.metaList}>
            {display.location ? (
              <View style={styles.metaItem}>
                <Ionicons name="home-outline" size={16} color="#65676B" />
                <Text style={styles.metaText}>Lives in {display.location}</Text>
              </View>
            ) : null}
            {display.website ? (
              <Pressable
                style={styles.metaItem}
                onPress={() => void Linking.openURL(websiteHref(display.website))}>
                <Ionicons name="link-outline" size={16} color="#65676B" />
                <Text style={[styles.metaText, styles.metaLink]}>
                  {websiteLabel(display.website)}
                </Text>
              </Pressable>
            ) : null}
            {display.joined ? (
              <View style={styles.metaItem}>
                <Ionicons name="time-outline" size={16} color="#65676B" />
                <Text style={styles.metaText}>{display.joined}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.stats}>
            <Pressable style={styles.stat} onPress={openConnections}>
              <Text style={styles.statNum}>{formatCount(friendsCount)}</Text>
              <Text style={styles.statLabel}>friends</Text>
            </Pressable>
            <Text style={styles.statDot}>·</Text>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{formatCount(postsCount)}</Text>
              <Text style={styles.statLabel}>posts</Text>
            </View>
          </View>

          <ProfileActionBar>
            {isSelf ? (
              <>
                <ProfileActionButton
                  label="Add to story"
                  icon="add-circle"
                  primary
                  onPress={() => {
                    if (STATUS_FEATURES_ENABLED) openCreate();
                    else Alert.alert('Stories', 'Stories are unavailable right now.');
                  }}
                />
                <ProfileActionButton
                  label="Edit profile"
                  icon="create-outline"
                  onPress={() => router.push('/edit-profile')}
                />
                <ProfileIconButton
                  icon="ellipsis-horizontal"
                  accessibilityLabel="More options"
                  onPress={() => setMoreOpen(true)}
                />
              </>
            ) : friendStatus === 'incoming' ? (
              <>
                <ProfileActionButton
                  label="Confirm"
                  icon="checkmark"
                  primary
                  disabled={blocked}
                  onPress={() => void confirmIncomingRequest()}
                />
                <ProfileActionButton
                  label="Delete"
                  icon="close"
                  disabled={blocked}
                  onPress={() => void deleteIncomingRequest()}
                />
                <ProfileIconButton
                  icon="ellipsis-horizontal"
                  accessibilityLabel="More options"
                  onPress={() => setMoreOpen(true)}
                />
              </>
            ) : (
              <>
                <ProfileActionButton
                  label={friendLabel}
                  icon={friendIcon}
                  primary={friendStatus === 'none'}
                  disabled={blocked}
                  onPress={onPrimaryFriendPress}
                />
                <ProfileActionButton
                  label="Message"
                  icon="chatbubble"
                  onPress={() => void openMessage()}
                  disabled={!canMessage || blocked}
                />
                <ProfileIconButton
                  icon="ellipsis-horizontal"
                  accessibilityLabel="More options"
                  onPress={() => setMoreOpen(true)}
                />
              </>
            )}
          </ProfileActionBar>
        </View>

        <View style={styles.tabs}>
          {(
            [
              { id: 'posts' as const, label: 'Posts' },
              { id: 'photos' as const, label: 'Photos' },
            ] as const
          ).map((item) => {
            const on = tab === item.id;
            return (
              <Pressable
                key={item.id}
                style={[styles.tab, on && styles.tabOn]}
                onPress={() => setTab(item.id)}>
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {tab === 'posts' ? (
          <View style={styles.feed}>
            {isSelf ? (
              <Pressable style={styles.compose} onPress={() => router.push('/create-post')}>
                <Avatar
                  initials={display.initials}
                  color={display.color}
                  size={40}
                  uri={display.avatarUri}
                />
                <Text style={styles.composeHint}>What&apos;s on your mind?</Text>
              </Pressable>
            ) : null}

            {activity.loading && activity.live ? (
              <ActivityIndicator color={AuthColors.primary} style={styles.loader} />
            ) : posts.length ? (
              posts.map((post) => (
                <View key={post.id} style={styles.postWrap}>
                  <HomePostCard post={post} onPress={() => openPost(post.id)} />
                </View>
              ))
            ) : (
              <View style={styles.emptyBox}>
                <Ionicons name="newspaper-outline" size={36} color={AuthColors.primary} />
                <Text style={styles.emptyTitle}>No posts yet</Text>
                <Text style={styles.emptyCopy}>
                  {isSelf
                    ? 'Share an update with your friends.'
                    : `${display.name} hasn’t posted yet.`}
                </Text>
                {isSelf ? (
                  <Pressable style={styles.emptyBtn} onPress={() => router.push('/create-post')}>
                    <Text style={styles.emptyBtnText}>Create post</Text>
                  </Pressable>
                ) : null}
              </View>
            )}

            {activity.cursors.posts && activity.live ? (
              <Pressable
                style={styles.loadMore}
                disabled={activity.loadingMore === 'posts'}
                onPress={() => void activity.loadMore('posts')}>
                {activity.loadingMore === 'posts' ? (
                  <ActivityIndicator color={AuthColors.primary} />
                ) : (
                  <Text style={styles.loadMoreText}>See more posts</Text>
                )}
              </Pressable>
            ) : null}
          </View>
        ) : (
          <ProfileMediaGrid
            posts={mediaPosts}
            onOpenPost={openPost}
            hasMore={Boolean(activity.cursors.media)}
            loadingMore={activity.loadingMore === 'media'}
            onLoadMore={() => void activity.loadMore('media')}
          />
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
                    <Ionicons name={item.icon} size={20} color={AuthColors.lightText} />
                    <View style={styles.sheetCopy}>
                      <Text style={styles.sheetTitle}>{item.title}</Text>
                      <Text style={styles.sheetSub}>{item.subtitle}</Text>
                    </View>
                  </Pressable>
                ))
              : [
                  { title: 'Share profile', action: 'share' },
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
                        if (blocked) {
                          unblockUser(chatId, liveUserId);
                          Alert.alert('Unblocked', `You unblocked ${display.name}.`);
                        } else {
                          Alert.alert(`Block ${display.name}?`, 'They will not be able to message you.', [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Block',
                              style: 'destructive',
                              onPress: () => blockUser(chatId, liveUserId),
                            },
                          ]);
                        }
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
                  confirmLogout(signOut);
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
        onEdit={
          isSelf
            ? () => {
                const kind = photoView?.kind ?? 'avatar';
                setPhotoView(null);
                setTimeout(() => setPhotoSheet(kind), 200);
              }
            : undefined
        }
      />
      {isSelf ? (
        <ProfilePhotoUpload sheetKind={photoSheet} onCloseSheet={() => setPhotoSheet(null)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F0F2F5',
  },
  content: {
    paddingBottom: 40,
  },
  coverWrap: {
    position: 'relative',
    backgroundColor: AuthColors.primaryDark,
  },
  cover: {
    width: '100%',
    overflow: 'hidden',
  },
  coverScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    elevation: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  topActions: {
    flexDirection: 'row',
  },
  topBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
    marginHorizontal: 4,
  },
  editCover: {
    position: 'absolute',
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  identityCard: {
    backgroundColor: AuthColors.white,
    marginTop: -48,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    paddingBottom: 4,
    borderBottomWidth: 8,
    borderBottomColor: '#F0F2F5',
  },
  avatarRow: {
    paddingHorizontal: 12,
    marginTop: -AVATAR / 2 + 8,
  },
  avatarWrap: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
  },
  camFab: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E4E6EB',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: AuthColors.white,
  },
  nameBlock: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    flexShrink: 1,
    fontSize: 26,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  handle: {
    marginTop: 2,
    fontSize: 15,
    color: '#65676B',
  },
  presence: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '600',
    color: AuthColors.success,
  },
  bio: {
    paddingHorizontal: 16,
    paddingTop: 10,
    fontSize: 15,
    lineHeight: 21,
    color: AuthColors.lightText,
  },
  metaList: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 6,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaText: {
    flex: 1,
    fontSize: 14,
    color: '#65676B',
  },
  metaLink: {
    color: AuthColors.primary,
    fontWeight: '600',
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 4,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statNum: {
    fontSize: 15,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  statLabel: {
    fontSize: 15,
    color: '#65676B',
  },
  statDot: {
    fontSize: 15,
    color: '#65676B',
    marginHorizontal: 2,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: AuthColors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.1)',
    marginBottom: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabOn: {
    borderBottomColor: AuthColors.primary,
  },
  tabText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#65676B',
  },
  tabTextOn: {
    color: AuthColors.primary,
  },
  feed: {
    gap: 8,
  },
  compose: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: AuthColors.white,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  composeHint: {
    flex: 1,
    fontSize: 16,
    color: '#65676B',
  },
  postWrap: {
    backgroundColor: AuthColors.white,
  },
  loader: {
    marginVertical: 28,
  },
  loadMore: {
    marginVertical: 12,
    alignItems: 'center',
    paddingVertical: 12,
  },
  loadMoreText: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  emptyBox: {
    alignItems: 'center',
    backgroundColor: AuthColors.white,
    paddingHorizontal: 28,
    paddingVertical: 40,
  },
  emptyTitle: {
    marginTop: 12,
    fontSize: 18,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  emptyCopy: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: '#65676B',
  },
  emptyBtn: {
    marginTop: 16,
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBtnText: {
    color: AuthColors.white,
    fontWeight: '700',
    fontSize: 15,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  sheetCopy: {
    flex: 1,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  sheetSub: {
    marginTop: 2,
    fontSize: 13,
    color: '#65676B',
  },
  sheetDanger: {
    fontSize: 16,
    fontWeight: '700',
    color: '#DC2626',
  },
  sheetCancel: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
});
