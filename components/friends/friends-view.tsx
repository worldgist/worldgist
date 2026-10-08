import { Avatar } from '@/components/chat/avatar';
import { ContactRow, type ContactPerson } from '@/components/contacts/contact-row';
import { FriendsRequestCard } from '@/components/friends/friends-request-card';
import { FriendsSuggestCard } from '@/components/friends/friends-suggest-card';
import { PUBLIC_ACCOUNTS } from '@/constants/accounts';
import { AuthColors } from '@/constants/auth';
import { CHATS } from '@/constants/chats';
import { useAuth } from '@/context/auth-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { useContactEdit } from '@/context/contact-edit-context';
import { useRealtime } from '@/context/realtime-context';
import { useContacts } from '@/hooks/use-contacts';
import { useConversations } from '@/hooks/use-conversations';
import { useFindPeople } from '@/hooks/use-find-people';
import {
  cancelOutgoingFriendRequest,
  confirmFriendRequest,
  deleteFriendRequest,
  followUser,
} from '@/lib/api';
import { rememberContactPeer } from '@/lib/contact-edit';
import { accountFromContact } from '@/lib/contact-to-account';
import { mergeSavedAndChatContacts } from '@/lib/contacts-list';
import { toSafeUserMessage } from '@/lib/errors';
import { findPeopleHint, matchedByLabel } from '@/lib/find-people';
import {
  listFriendRequests,
  withFriendshipStatuses,
  type FriendRequestPerson,
} from '@/lib/friends-api';
import {
  chatThreadParams,
  openAccount,
  openChatInfo,
  openChatThread,
  openChatThreadInputFromContact,
} from '@/lib/open-account';
import { initialsFromName } from '@/lib/profile-format';
import { fetchSuggestedUsers, type SuggestedUser } from '@/lib/profile-api';
import { isLivePostId } from '@/lib/post-id';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  SectionList,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type TabKey = 'requests' | 'suggestions' | 'friends';

type ContactSection = {
  title: string;
  data: ContactPerson[];
};

function letterFor(name: string) {
  const ch = name.trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(ch) ? ch : '#';
}

function sortContacts(list: ContactPerson[]) {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

function groupContacts(list: ContactPerson[]): ContactSection[] {
  const map = new Map<string, ContactPerson[]>();
  for (const item of sortContacts(list)) {
    const key = letterFor(item.name);
    const bucket = map.get(key) ?? [];
    bucket.push(item);
    map.set(key, bucket);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)))
    .map(([title, data]) => ({ title, data }));
}

function matchesQuery(contact: ContactPerson, q: string) {
  if (!q) return true;
  const handle = (contact.handle ?? '').replace(/^@/, '').toLowerCase();
  const hay = `${contact.name} ${handle} ${contact.handle ?? ''}`.toLowerCase();
  return hay.includes(q) || handle === q.replace(/^@/, '');
}

function seedSuggestions(viewerId?: string | null): SuggestedUser[] {
  return PUBLIC_ACCOUNTS.filter((account) => account.id !== 'me' && account.id !== viewerId)
    .slice(0, 8)
    .map((account) => ({
      ...account,
      viewerFollowing: Boolean(account.viewerFollowing),
    }));
}

function seedRequests(viewerId?: string | null): FriendRequestPerson[] {
  return PUBLIC_ACCOUNTS.filter((account) => account.id !== 'me' && account.id !== viewerId)
    .slice(0, 3)
    .map((account, index) => ({
      requestId: `demo-req-${account.id}`,
      userId: account.supabaseId || account.id,
      name: account.name,
      handle: account.handle,
      initials: account.initials || initialsFromName(account.name),
      color: account.color,
      avatarUri: account.avatarUri,
      verified: Boolean(account.verified),
      followers: account.stats?.followers ?? 120 + index * 40,
    }));
}

/** Facebook-style Friends tab. */
export function FriendsView() {
  const { user } = useAuth();
  const { displayName } = useContactEdit();
  const { isUserBlocked, restoreConversation } = useChatModeration();
  const { isOnline } = useRealtime();
  const { items: liveChats, reload: reloadChats } = useConversations(Boolean(user));
  const { items: savedContacts, reload: reloadContacts } = useContacts(Boolean(user));

  const [tab, setTab] = useState<TabKey>('suggestions');
  const [query, setQuery] = useState('');
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestedUser[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequestPerson[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const searchRef = useRef<TextInput>(null);
  const openedRequestsRef = useRef(false);
  const friendInFlight = useRef(new Set<string>());
  const confirmedRequestIds = useRef(new Set<string>());
  const loadGen = useRef(0);

  const q = query.trim().toLowerCase();
  const { hits: findHits, loading: searchLoading, kind: findKind } = useFindPeople(query, 24);

  const loadSuggestions = useCallback(async () => {
    setSuggestionsLoading(true);
    setRequestsLoading(true);
    try {
      if (!isSupabaseConfigured) {
        const demo = seedRequests(user?.id);
        setSuggestions(seedSuggestions(user?.id));
        setIncomingRequests(demo);
        if (demo.length > 0 && !openedRequestsRef.current) {
          openedRequestsRef.current = true;
          setTab('requests');
        }
        return;
      }

      const gen = ++loadGen.current;
      const requestsResult = await listFriendRequests('incoming').then(
        (rows) => ({ ok: true as const, rows }),
        (error) => ({ ok: false as const, error }),
      );
      if (gen !== loadGen.current) return;
      if (requestsResult.ok) {
        const rows = requestsResult.rows.filter(
          (row) =>
            !confirmedRequestIds.current.has(row.requestId) &&
            !confirmedRequestIds.current.has(row.userId),
        );
        setIncomingRequests(rows);
        if (rows.length > 0 && !openedRequestsRef.current) {
          openedRequestsRef.current = true;
          setTab('requests');
        }
      } else {
        console.warn('list_friend_requests failed', requestsResult.error);
      }

      try {
        const rows = await fetchSuggestedUsers(16);
        const enriched = await withFriendshipStatuses(rows);
        const requestIds = new Set(
          (requestsResult.ok ? requestsResult.rows : []).map((item) => item.userId),
        );
        setSuggestions(
          enriched.filter(
            (row) =>
              row.id !== user?.id &&
              (row.friendStatus ?? 'none') === 'none' &&
              !requestIds.has(row.supabaseId || row.id),
          ),
        );
      } catch {
        // Keep any previously loaded suggestions on soft failure.
      }
    } catch {
      // Auth / unexpected failures — do not wipe real pending requests.
    } finally {
      setSuggestionsLoading(false);
      setRequestsLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      void loadSuggestions();
    }, [loadSuggestions]),
  );

  useEffect(() => {
    if ((tab === 'suggestions' || tab === 'requests') && !query) void loadSuggestions();
  }, [loadSuggestions, query, tab]);

  const contacts = useMemo(() => {
    if (!isSupabaseConfigured) {
      const list: ContactPerson[] = [];
      for (const chat of CHATS) {
        if (chat.isGroup) continue;
        const peer = chat.id;
        list.push({
          id: peer,
          peerUserId: peer,
          conversationId: chat.id,
          name: displayName(chat.name, chat.id, peer),
          initials: chat.initials,
          color: chat.color,
          avatarUri: chat.avatarUri,
          verified: chat.verified,
          lastSeen: chat.lastSeen,
          source: 'chat',
        });
      }
      return list;
    }
    return mergeSavedAndChatContacts(savedContacts, liveChats, displayName).filter(
      (item) => !isUserBlocked(item.conversationId, item.peerUserId || item.id),
    );
  }, [displayName, isUserBlocked, liveChats, savedContacts]);

  const filtered = useMemo(
    () => sortContacts(contacts.filter((item) => matchesQuery(item, q))),
    [contacts, q],
  );

  const sections = useMemo(() => groupContacts(filtered), [filtered]);

  const searchHits = useMemo(() => {
    if (!q || q.length < 2) return [] as ContactPerson[];
    return findHits
      .filter((hit) => hit.id !== user?.id)
      .map((hit) => ({
        id: hit.id,
        peerUserId: hit.id,
        name: hit.name,
        handle: hit.handle,
        initials: hit.account.initials || initialsFromName(hit.name),
        color: hit.account.color,
        avatarUri: hit.avatar ?? hit.account.avatarUri,
        verified: hit.verified ?? hit.account.verified,
        source: 'search' as const,
        lastSeen: matchedByLabel(hit.matchedBy) || hit.handle,
      }));
  }, [findHits, q, user?.id]);

  const visibleSuggestions = useMemo(
    () =>
      suggestions.filter((item) => {
        if (dismissed.has(item.id)) return false;
        const status = item.friendStatus ?? 'none';
        // Facebook-style: once requested / friends / incoming, leave People You May Know.
        return status === 'none';
      }),
    [dismissed, suggestions],
  );

  const onlineCount = useMemo(
    () =>
      contacts.reduce((sum, item) => {
        const peer = item.peerUserId || item.id;
        return sum + (isOnline(peer) ? 1 : 0);
      }, 0),
    [contacts, isOnline],
  );

  function focusSearch() {
    setTab('friends');
    setTimeout(() => searchRef.current?.focus(), 40);
  }

  function openChat(contact: ContactPerson) {
    if (openingId) return;
    setOpeningId(contact.id);
    const peer = contact.peerUserId || contact.id;
    if (!isSupabaseConfigured) {
      router.push(chatThreadParams(peer, peer));
      setOpeningId(null);
      return;
    }
    void rememberContactPeer(
      peer,
      contact.source === 'search' ? 'search' : contact.source === 'saved' ? 'manual' : 'chat',
    ).finally(() => {
      reloadContacts();
    });
    if (contact.conversationId) {
      restoreConversation(contact.conversationId);
    }
    openChatThread({
      ...openChatThreadInputFromContact(contact, contact.conversationId),
      pending: !contact.conversationId,
    });
    setOpeningId(null);
  }

  function openInfo(contact: ContactPerson) {
    if (contact.conversationId) {
      openChatInfo(contact.conversationId, contact.peerUserId);
      return;
    }
    openAccount(contact.peerUserId || contact.id, accountFromContact(contact));
  }

  function openProfile(contact: ContactPerson) {
    openAccount(contact.peerUserId || contact.id, accountFromContact(contact));
  }

  async function inviteFriends() {
    try {
      await Share.share({
        message: 'Connect with me on Worldgist — download the app and find me by username.',
        title: 'Invite friends to Worldgist',
      });
    } catch {
      // cancelled
    }
  }

  async function addFriend(person: SuggestedUser) {
    const id = person.supabaseId || person.id;
    if (!id || friendInFlight.current.has(id)) return;
    if (isSupabaseConfigured && !isLivePostId(id)) {
      Alert.alert('Friends', 'That account was not found.');
      return;
    }
    const status = person.friendStatus ?? 'none';

    friendInFlight.current.add(id);
    try {
      if (status === 'outgoing') {
        // Restore card if they cancel a pending request from elsewhere.
        setDismissed((prev) => {
          if (!prev.has(person.id)) return prev;
          const next = new Set(prev);
          next.delete(person.id);
          return next;
        });
        setSuggestions((prev) =>
          prev.map((row) =>
            row.id === person.id ? { ...row, viewerFollowing: false, friendStatus: 'none' } : row,
          ),
        );
        if (!isSupabaseConfigured) return;
        const result = await cancelOutgoingFriendRequest(id);
        if (result.status === 'error') {
          setDismissed((prev) => new Set(prev).add(person.id));
          Alert.alert('Friends', result.error?.message || 'Could not cancel that friend request.');
        }
        return;
      }

      // Facebook-style: remove from People You May Know immediately.
      setDismissed((prev) => new Set(prev).add(person.id));
      setSuggestions((prev) =>
        prev.map((row) =>
          row.id === person.id ? { ...row, viewerFollowing: false, friendStatus: 'outgoing' } : row,
        ),
      );
      if (!isSupabaseConfigured) return;
      const result = await followUser(id);
      if (result.status === 'error') {
        setDismissed((prev) => {
          const next = new Set(prev);
          next.delete(person.id);
          return next;
        });
        setSuggestions((prev) =>
          prev.map((row) =>
            row.id === person.id ? { ...row, viewerFollowing: false, friendStatus: 'none' } : row,
          ),
        );
        Alert.alert('Friends', result.error?.message || 'Could not send that friend request.');
        return;
      }
      const nextStatus = result.data?.status === 'friends' ? 'friends' : 'outgoing';
      setSuggestions((prev) =>
        prev.map((row) =>
          row.id === person.id
            ? {
                ...row,
                viewerFollowing: nextStatus === 'friends',
                friendStatus: nextStatus,
              }
            : row,
        ),
      );
    } catch (error) {
      setDismissed((prev) => {
        const next = new Set(prev);
        next.delete(person.id);
        return next;
      });
      setSuggestions((prev) =>
        prev.map((row) =>
          row.id === person.id ? { ...row, viewerFollowing: false, friendStatus: 'none' } : row,
        ),
      );
      Alert.alert('Friends', toSafeUserMessage(error, 'Could not send that friend request.'));
    } finally {
      friendInFlight.current.delete(id);
    }
  }

  async function confirmIncoming(person: FriendRequestPerson) {
    const id = person.requestId;
    if (!id || friendInFlight.current.has(id)) return;
    const snapshot = incomingRequests;
    const peerId = person.userId;
    confirmedRequestIds.current.add(id);
    if (peerId) confirmedRequestIds.current.add(peerId);
    // Optimistic: remove request + hide from suggestions (Facebook-style).
    setIncomingRequests((prev) => prev.filter((row) => row.requestId !== id));
    if (peerId) {
      setDismissed((prev) => new Set(prev).add(peerId));
      setSuggestions((prev) =>
        prev.filter((row) => (row.supabaseId || row.id) !== peerId && row.id !== peerId),
      );
    }
    friendInFlight.current.add(id);
    try {
      const result = await confirmFriendRequest(id);
      if (result.status === 'error') {
        confirmedRequestIds.current.delete(id);
        if (peerId) confirmedRequestIds.current.delete(peerId);
        setIncomingRequests(snapshot);
        Alert.alert('Friends', result.error?.message || 'Could not confirm that friend request.');
        return;
      }
      reloadContacts();
      reloadChats();
      void loadSuggestions();
    } catch (error) {
      confirmedRequestIds.current.delete(id);
      if (peerId) confirmedRequestIds.current.delete(peerId);
      setIncomingRequests(snapshot);
      Alert.alert('Friends', toSafeUserMessage(error, 'Could not confirm that friend request.'));
    } finally {
      friendInFlight.current.delete(id);
    }
  }

  async function deleteIncoming(person: FriendRequestPerson) {
    const id = person.requestId;
    if (!id || friendInFlight.current.has(id)) return;
    const snapshot = incomingRequests;
    setIncomingRequests((prev) => prev.filter((row) => row.requestId !== id));
    if (id.startsWith('demo-req-')) return;
    friendInFlight.current.add(id);
    try {
      const result = await deleteFriendRequest(id);
      if (result.status === 'error') {
        setIncomingRequests(snapshot);
        Alert.alert('Friends', result.error?.message || 'Could not delete that friend request.');
      }
    } catch (error) {
      setIncomingRequests(snapshot);
      Alert.alert('Friends', toSafeUserMessage(error, 'Could not delete that friend request.'));
    } finally {
      friendInFlight.current.delete(id);
    }
  }

  function openRequestProfile(person: FriendRequestPerson) {
    const preview: SuggestedUser = {
      id: person.userId,
      supabaseId: person.userId,
      name: person.name,
      handle: person.handle,
      initials: person.initials,
      color: person.color,
      avatarUri: person.avatarUri,
      verified: person.verified,
      bio: '',
      location: '',
      website: '',
      coverLine: '',
      coverImage: '',
      joined: '',
      stats: {
        posts: 0,
        followers: person.followers,
        following: 0,
        likes: 0,
        replies: 0,
        media: 0,
      },
      viewerFollowing: false,
      friendStatus: 'incoming',
    };
    openAccount(person.userId, preview);
  }

  async function confirmIncomingGuarded(person: FriendRequestPerson) {
    if (person.requestId.startsWith('demo-req-')) {
      setIncomingRequests((prev) => prev.filter((row) => row.requestId !== person.requestId));
      return;
    }
    await confirmIncoming(person);
  }

  function removeSuggestion(person: SuggestedUser) {
    setDismissed((prev) => new Set(prev).add(person.id));
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.title}>Friends</Text>
        <View style={styles.headerActions}>
          <Pressable
            hitSlop={8}
            style={styles.headerBtn}
            onPress={focusSearch}
            accessibilityLabel="Search friends">
            <Ionicons name="search" size={22} color={AuthColors.lightText} />
          </Pressable>
          <Pressable
            hitSlop={8}
            style={styles.headerBtn}
            onPress={() => {
              setTab('suggestions');
              setTimeout(() => searchRef.current?.focus(), 40);
            }}
            accessibilityLabel="Find friends">
            <Ionicons name="person-add" size={22} color={AuthColors.lightText} />
          </Pressable>
        </View>
      </View>

      <View style={styles.pills}>
        <Pressable
          style={[styles.pill, tab === 'requests' && styles.pillOn]}
          onPress={() => setTab('requests')}>
          <View style={styles.pillInner}>
            <Text style={[styles.pillText, tab === 'requests' && styles.pillTextOn]}>
              Requests
            </Text>
            {incomingRequests.length ? (
              <View style={[styles.pillBadge, tab === 'requests' && styles.pillBadgeOn]}>
                <Text style={styles.pillBadgeText}>
                  {incomingRequests.length > 99 ? '99+' : incomingRequests.length}
                </Text>
              </View>
            ) : null}
          </View>
        </Pressable>
        <Pressable
          style={[styles.pill, tab === 'suggestions' && styles.pillOn]}
          onPress={() => setTab('suggestions')}>
          <Text style={[styles.pillText, tab === 'suggestions' && styles.pillTextOn]}>
            Suggestions
          </Text>
        </Pressable>
        <Pressable
          style={[styles.pill, tab === 'friends' && styles.pillOn]}
          onPress={() => setTab('friends')}>
          <Text style={[styles.pillText, tab === 'friends' && styles.pillTextOn]}>
            Your friends
          </Text>
        </Pressable>
      </View>

      {tab === 'requests' ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}>
          <View style={styles.block}>
            <View style={styles.blockHead}>
              <Text style={styles.blockTitle}>Friend requests</Text>
              {incomingRequests.length ? (
                <Text style={styles.requestCount}>{incomingRequests.length}</Text>
              ) : null}
            </View>

            {requestsLoading && !incomingRequests.length ? (
              <ActivityIndicator color={AuthColors.primary} style={styles.loader} />
            ) : null}

            <View style={styles.suggestList}>
              {incomingRequests.map((person) => (
                <FriendsRequestCard
                  key={`req-${person.requestId}`}
                  person={person}
                  onOpen={() => openRequestProfile(person)}
                  onConfirm={() => void confirmIncomingGuarded(person)}
                  onDelete={() => void deleteIncoming(person)}
                />
              ))}
            </View>

            {!requestsLoading && !incomingRequests.length ? (
              <View style={styles.emptyBox}>
                <Ionicons name="person-add-outline" size={36} color={AuthColors.primary} />
                <Text style={styles.emptyTitle}>No friend requests</Text>
                <Text style={styles.emptyCopy}>
                  When people send you a request, you can confirm or delete them here.
                </Text>
                <Pressable style={styles.emptyBtn} onPress={() => setTab('suggestions')}>
                  <Text style={styles.emptyBtnText}>Find friends</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </ScrollView>
      ) : tab === 'suggestions' ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}>
          <View style={styles.search}>
            <Ionicons name="search" size={18} color="#65676B" />
            <TextInput
              ref={searchRef}
              value={query}
              onChangeText={setQuery}
              placeholder="Search by name or username"
              placeholderTextColor="#65676B"
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.searchInput}
            />
            {q ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color="#BCC0C4" />
              </Pressable>
            ) : null}
          </View>

          {q ? <Text style={styles.findHint}>{findPeopleHint(findKind, q)}</Text> : null}

          {!q ? (
            <View style={styles.shortcutRow}>
              <ShortcutChip
                icon="person-add-outline"
                label="Find friends"
                onPress={() => searchRef.current?.focus()}
              />
              <ShortcutChip
                icon="share-social-outline"
                label="Invite"
                onPress={() => void inviteFriends()}
              />
              <ShortcutChip
                icon="navigate-outline"
                label="Nearby"
                onPress={() => router.push('/contacts/nearby')}
              />
            </View>
          ) : null}

          {q ? (
            <View style={styles.block}>
              <Text style={styles.blockTitle}>Search results</Text>
              {searchLoading ? (
                <ActivityIndicator color={AuthColors.primary} style={styles.loader} />
              ) : null}
              {searchHits.map((hit) => (
                <ContactRow
                  key={`search-${hit.id}`}
                  contact={hit}
                  onPress={() => openProfile(hit)}
                  onInfo={() => void openChat(hit)}
                />
              ))}
              {!searchLoading && !searchHits.length && q.length >= 2 ? (
                <Text style={styles.emptyCopy}>No people match that search.</Text>
              ) : null}
            </View>
          ) : (
            <>
              {incomingRequests.length ? (
                <Pressable
                  style={styles.requestBanner}
                  onPress={() => setTab('requests')}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${incomingRequests.length} friend requests`}>
                  <View style={styles.requestBannerLeft}>
                    <View style={styles.requestBannerIcon}>
                      <Ionicons name="person-add" size={18} color={AuthColors.white} />
                    </View>
                    <View style={styles.requestBannerCopy}>
                      <Text style={styles.requestBannerTitle}>Friend requests</Text>
                      <Text style={styles.requestBannerSub}>
                        {incomingRequests.length} pending · Tap to review
                      </Text>
                    </View>
                  </View>
                  <View style={styles.requestBannerRight}>
                    <View style={styles.pillBadge}>
                      <Text style={styles.pillBadgeText}>
                        {incomingRequests.length > 99 ? '99+' : incomingRequests.length}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#65676B" />
                  </View>
                </Pressable>
              ) : null}

              <View style={styles.block}>
                <View style={styles.blockHead}>
                  <Text style={styles.blockTitle}>People you may know</Text>
                  {visibleSuggestions.length ? (
                    <Pressable
                      onPress={() => router.push('/friends/suggestions')}
                      hitSlop={8}
                      accessibilityLabel="See all people you may know">
                      <Text style={styles.seeAll}>See all</Text>
                    </Pressable>
                  ) : null}
                </View>

                {suggestionsLoading && !visibleSuggestions.length ? (
                  <ActivityIndicator color={AuthColors.primary} style={styles.loader} />
                ) : null}

                <View style={styles.suggestList}>
                  {visibleSuggestions.slice(0, 5).map((person) => (
                    <FriendsSuggestCard
                      key={person.id}
                      person={person}
                      friendStatus={person.friendStatus ?? 'none'}
                      onOpen={() => openAccount(person.supabaseId || person.id, person)}
                      onAdd={() => void addFriend(person)}
                      onRemove={() => removeSuggestion(person)}
                    />
                  ))}
                </View>

                {!suggestionsLoading && visibleSuggestions.length > 5 ? (
                  <Pressable
                    style={styles.seeAllRow}
                    onPress={() => router.push('/friends/suggestions')}
                    accessibilityRole="button"
                    accessibilityLabel="See all people you may know">
                    <Text style={styles.seeAllRowText}>See all</Text>
                    <Ionicons name="chevron-forward" size={18} color={AuthColors.primary} />
                  </Pressable>
                ) : null}

                {!suggestionsLoading && !visibleSuggestions.length ? (
                  <View style={styles.emptyBox}>
                    <Ionicons name="people-outline" size={36} color={AuthColors.primary} />
                    <Text style={styles.emptyTitle}>No suggestions right now</Text>
                    <Text style={styles.emptyCopy}>
                      Find friends by name or username, or invite people to Worldgist.
                    </Text>
                    <Pressable style={styles.emptyBtn} onPress={() => searchRef.current?.focus()}>
                      <Text style={styles.emptyBtnText}>Find friends</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            </>
          )}
        </ScrollView>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.peerUserId || item.id}
          stickySectionHeadersEnabled
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View>
              <View style={styles.search}>
                <Ionicons name="search" size={18} color="#65676B" />
                <TextInput
                  ref={searchRef}
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search your friends"
                  placeholderTextColor="#65676B"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.searchInput}
                />
                {q ? (
                  <Pressable onPress={() => setQuery('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={18} color="#BCC0C4" />
                  </Pressable>
                ) : null}
              </View>

              {incomingRequests.length && !q ? (
                <Pressable
                  style={styles.requestBannerInline}
                  onPress={() => setTab('requests')}
                  accessibilityRole="button">
                  <Text style={styles.requestBannerTitle}>
                    Friend requests ({incomingRequests.length})
                  </Text>
                  <Text style={styles.seeAll}>See all</Text>
                </Pressable>
              ) : null}

              {q && searchHits.length ? (
                <View style={styles.globalBlock}>
                  <Text style={styles.blockTitle}>Find on Worldgist</Text>
                  {searchHits.map((hit) => (
                    <ContactRow
                      key={`search-${hit.id}`}
                      contact={hit}
                      onPress={() => openProfile(hit)}
                      onInfo={() => void openChat(hit)}
                    />
                  ))}
                </View>
              ) : null}

              <Text style={styles.friendsMeta}>
                {filtered.length} friend{filtered.length === 1 ? '' : 's'}
                {onlineCount ? ` · ${onlineCount} online` : ''}
              </Text>
            </View>
          }
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHead}>
              <Text style={styles.sectionLetter}>{section.title}</Text>
            </View>
          )}
          renderItem={({ item }) => (
            <FriendListRow
              contact={item}
              onOpen={() => openProfile(item)}
              onMessage={() => void openChat(item)}
              onInfo={() => openInfo(item)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={styles.emptyIcon}>
                <Ionicons name="people-outline" size={32} color={AuthColors.primary} />
              </View>
              <Text style={styles.emptyTitle}>
                {q ? 'No friends found' : 'No friends yet'}
              </Text>
              <Text style={styles.emptyCopy}>
                {q
                  ? 'Try another name, or search for people on Worldgist.'
                  : 'Add people from Suggestions — they will show up here.'}
              </Text>
              {!q ? (
                <Pressable style={styles.emptyBtn} onPress={() => setTab('suggestions')}>
                  <Text style={styles.emptyBtnText}>Find friends</Text>
                </Pressable>
              ) : null}
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

function ShortcutChip({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]} onPress={onPress}>
      <Ionicons name={icon} size={18} color={AuthColors.primary} />
      <Text style={styles.chipText}>{label}</Text>
    </Pressable>
  );
}

function FriendListRow({
  contact,
  onOpen,
  onMessage,
  onInfo,
}: {
  contact: ContactPerson;
  onOpen: () => void;
  onMessage: () => void;
  onInfo: () => void;
}) {
  return (
    <Pressable style={({ pressed }) => [styles.friendRow, pressed && styles.friendPressed]} onPress={onOpen}>
      <Avatar
        initials={contact.initials}
        color={contact.color}
        size={52}
        uri={contact.avatarUri}
        verified={contact.verified}
      />
      <View style={styles.friendCopy}>
        <View style={styles.nameRow}>
          <Text style={styles.friendName} numberOfLines={1}>
            {contact.name}
          </Text>
          {contact.verified ? (
            <Ionicons name="checkmark-circle" size={15} color={AuthColors.primary} />
          ) : null}
        </View>
        <Text style={styles.friendSub} numberOfLines={1}>
          {contact.handle || 'Worldgist friend'}
        </Text>
      </View>
      <Pressable style={styles.messageBtn} onPress={onMessage} hitSlop={6} accessibilityLabel="Message">
        <Ionicons name="chatbubble-ellipses" size={18} color={AuthColors.primary} />
      </Pressable>
      <Pressable style={styles.moreBtn} onPress={onInfo} hitSlop={6} accessibilityLabel="More">
        <Ionicons name="ellipsis-horizontal" size={18} color="#65676B" />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F0F2F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 8,
    backgroundColor: AuthColors.white,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: AuthColors.lightText,
    paddingLeft: 4,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E4E6EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  pills: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 12,
    backgroundColor: AuthColors.white,
    borderBottomWidth: 8,
    borderBottomColor: '#F0F2F5',
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#E4E6EB',
  },
  pillOn: {
    backgroundColor: AuthColors.primarySoft,
  },
  pillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillText: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  pillTextOn: {
    color: AuthColors.primary,
  },
  pillBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: '#F02849',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillBadgeOn: {
    backgroundColor: AuthColors.primary,
  },
  pillBadgeText: {
    color: AuthColors.white,
    fontSize: 12,
    fontWeight: '800',
  },
  requestCount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#65676B',
  },
  requestBanner: {
    marginHorizontal: 12,
    marginTop: 4,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: AuthColors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  requestBannerInline: {
    marginHorizontal: 12,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F0F2F5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  requestBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  requestBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestBannerCopy: {
    flex: 1,
    minWidth: 0,
  },
  requestBannerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  requestBannerSub: {
    marginTop: 2,
    fontSize: 13,
    color: '#65676B',
  },
  requestBannerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scroll: {
    paddingBottom: 36,
  },
  list: {
    paddingBottom: 36,
    flexGrow: 1,
    backgroundColor: AuthColors.white,
  },
  search: {
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 8,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E4E6EB',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: AuthColors.lightText,
    paddingVertical: 0,
  },
  findHint: {
    paddingHorizontal: 16,
    paddingBottom: 6,
    fontSize: 12,
    fontWeight: '600',
    color: AuthColors.primary,
  },
  shortcutRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: AuthColors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  chipPressed: {
    backgroundColor: '#E4E6EB',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  block: {
    marginTop: 4,
    backgroundColor: AuthColors.white,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 16,
  },
  blockHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  blockTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: AuthColors.lightText,
    marginBottom: 4,
  },
  seeAll: {
    fontSize: 15,
    fontWeight: '600',
    color: AuthColors.primary,
  },
  seeAllRow: {
    marginTop: 12,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#E4E6EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  seeAllRowText: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  suggestList: {
    gap: 10,
  },
  loader: {
    marginVertical: 20,
  },
  globalBlock: {
    marginBottom: 4,
    backgroundColor: AuthColors.white,
  },
  friendsMeta: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#65676B',
    backgroundColor: AuthColors.white,
  },
  sectionHead: {
    backgroundColor: '#F0F2F5',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  sectionLetter: {
    fontSize: 14,
    fontWeight: '800',
    color: AuthColors.primary,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: AuthColors.white,
  },
  friendPressed: {
    backgroundColor: '#F2F3F5',
  },
  friendCopy: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  friendName: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  friendSub: {
    marginTop: 2,
    fontSize: 13,
    color: '#65676B',
  },
  messageBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E4E6EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingTop: 36,
    paddingBottom: 24,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    marginTop: 10,
    fontSize: 18,
    fontWeight: '700',
    color: AuthColors.lightText,
    textAlign: 'center',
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
});
