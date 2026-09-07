import { ContactRow, type ContactPerson } from '@/components/contacts/contact-row';
import { AuthColors } from '@/constants/auth';
import { CHATS } from '@/constants/chats';
import { useAuth } from '@/context/auth-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { useContactEdit } from '@/context/contact-edit-context';
import { useRealtime } from '@/context/realtime-context';
import { useContacts } from '@/hooks/use-contacts';
import { useConversations } from '@/hooks/use-conversations';
import { useFindPeople } from '@/hooks/use-find-people';
import { rememberContactPeer } from '@/lib/contact-edit';
import { mergeSavedAndChatContacts } from '@/lib/contacts-list';
import { chatThreadParams, openAccount, openChatInfo, openChatThread, openChatThreadInputFromContact } from '@/lib/open-account';
import { accountFromContact } from '@/lib/contact-to-account';
import { findPeopleHint, matchedByLabel } from '@/lib/find-people';
import { initialsFromName } from '@/lib/profile-format';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  SectionList,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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

export function ContactsView() {
  const { user } = useAuth();
  const { displayName } = useContactEdit();
  const { isUserBlocked, restoreConversation } = useChatModeration();
  const { isOnline } = useRealtime();
  const { items: liveChats, reload: reloadChats } = useConversations(Boolean(user));
  const { items: savedContacts, reload: reloadContacts } = useContacts(Boolean(user));
  const [query, setQuery] = useState('');
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [findFocused, setFindFocused] = useState(false);
  const searchRef = useRef<TextInput>(null);

  const q = query.trim().toLowerCase();
  const { hits: findHits, loading: searchLoading, kind: findKind } = useFindPeople(query, 24);

  const reload = useCallback(() => {
    void reloadChats();
    void reloadContacts();
  }, [reloadChats, reloadContacts]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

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

  const onlineCount = useMemo(
    () =>
      contacts.reduce((sum, item) => {
        const peer = item.peerUserId || item.id;
        return sum + (isOnline(peer) ? 1 : 0);
      }, 0),
    [contacts, isOnline],
  );

  function focusFindPeople() {
    setFindFocused(true);
    searchRef.current?.focus();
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

  async function inviteFriends() {
    try {
      await Share.share({
        message: 'Chat with me on Worldgist — download the app and find me by username.',
        title: 'Invite to Worldgist',
      });
    } catch {
      // cancelled
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Contacts</Text>
          <Text style={styles.subtitle}>
            {contacts.length} contact{contacts.length === 1 ? '' : 's'}
            {onlineCount ? ` · ${onlineCount} online` : ''}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            hitSlop={8}
            style={styles.headerBtn}
            onPress={focusFindPeople}
            accessibilityLabel="Find people">
            <Ionicons name="person-add-outline" size={22} color={AuthColors.primary} />
          </Pressable>
        </View>
      </View>

      <View style={styles.search}>
        <Ionicons name="search" size={18} color={AuthColors.lightMuted} />
        <TextInput
          ref={searchRef}
          value={query}
          onChangeText={setQuery}
          onFocus={() => setFindFocused(true)}
          onBlur={() => {
            if (!query.trim()) setFindFocused(false);
          }}
          placeholder="Username, email, or phone"
          placeholderTextColor={AuthColors.lightMuted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="default"
          style={styles.searchInput}
        />
        {q ? (
          <Pressable
            onPress={() => {
              setQuery('');
              setFindFocused(false);
            }}
            hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={AuthColors.lightMuted} />
          </Pressable>
        ) : null}
      </View>

      {findFocused || q ? (
        <Text style={styles.findHint}>{findPeopleHint(findKind)}</Text>
      ) : null}

      <SectionList
          sections={sections}
          keyExtractor={(item) => item.peerUserId || item.id}
          stickySectionHeadersEnabled
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View>
              {!q ? (
                <View style={styles.shortcuts}>
                  <Shortcut
                    icon="person-add-outline"
                    label="Invite Friends"
                    onPress={() => void inviteFriends()}
                  />
                  <Shortcut
                    icon="navigate-outline"
                    label="People Nearby"
                    onPress={() => router.push('/contacts/nearby')}
                  />
                  <Shortcut
                    icon="search-outline"
                    label="Find People"
                    onPress={focusFindPeople}
                  />
                  <Shortcut
                    icon="chatbubbles-outline"
                    label="New Group"
                    onPress={() =>
                      Alert.alert('New group', 'Group chats will be available soon on Worldgist.')
                    }
                  />
                </View>
              ) : null}

              {q && searchHits.length ? (
                <View style={styles.globalBlock}>
                  <Text style={styles.globalTitle}>Find on Worldgist</Text>
                  {searchHits.map((hit) => (
                    <ContactRow
                      key={`search-${hit.id}`}
                      contact={hit}
                      onPress={() => void openChat(hit)}
                      onInfo={() => openInfo(hit)}
                    />
                  ))}
                </View>
              ) : null}

              {q && !searchLoading && !searchHits.length && q.length >= 2 ? (
                <Text style={styles.noFind}>
                  No Worldgist account matches that username, email, or phone.
                </Text>
              ) : null}

              {filtered.length ? <Text style={styles.sortedLabel}>Sorted by name</Text> : null}
            </View>
          }
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHead}>
              <Text style={styles.sectionLetter}>{section.title}</Text>
            </View>
          )}
          renderItem={({ item }) => (
            <ContactRow
              contact={item}
              onPress={() => void openChat(item)}
              onInfo={() => openInfo(item)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Ionicons name="people-outline" size={32} color={AuthColors.primary} />
              </View>
              <Text style={styles.emptyTitle}>
                {q ? 'No contacts found' : 'No contacts yet'}
              </Text>
              <Text style={styles.emptyCopy}>
                {q
                  ? 'Try a username, email, or phone number to find people on Worldgist.'
                  : 'Add people from search or start a chat — they will appear here, sorted A–Z.'}
              </Text>
              {!q ? (
                <Pressable style={styles.emptyBtn} onPress={focusFindPeople}>
                  <Text style={styles.emptyBtnText}>Find People</Text>
                </Pressable>
              ) : null}
            </View>
          }
        />
    </SafeAreaView>
  );
}

function Shortcut({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}>
      <View style={styles.shortcutIcon}>
        <Ionicons name={icon} size={22} color={AuthColors.primary} />
      </View>
      <Text style={styles.shortcutLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={AuthColors.lightMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    marginHorizontal: 16,
    marginBottom: 4,
    height: 40,
    borderRadius: 10,
    backgroundColor: AuthColors.lightFill,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: AuthColors.lightText,
    paddingVertical: 0,
  },
  findHint: {
    paddingHorizontal: 20,
    paddingBottom: 6,
    fontSize: 12,
    fontWeight: '600',
    color: AuthColors.primary,
  },
  list: {
    paddingBottom: 32,
    flexGrow: 1,
  },
  shortcuts: {
    marginTop: 4,
    marginBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
  },
  shortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  pressed: {
    backgroundColor: AuthColors.lightFill,
  },
  shortcutIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutLabel: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.primary,
  },
  globalBlock: {
    marginBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
  },
  globalTitle: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  noFind: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  sortedLabel: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.lightMuted,
  },
  sectionHead: {
    backgroundColor: AuthColors.lightFill,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  sectionLetter: {
    fontSize: 14,
    fontWeight: '800',
    color: AuthColors.primary,
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 36,
    paddingTop: 48,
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
    fontSize: 18,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  emptyCopy: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
  },
  emptyBtn: {
    marginTop: 18,
    height: 42,
    paddingHorizontal: 20,
    borderRadius: 21,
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
