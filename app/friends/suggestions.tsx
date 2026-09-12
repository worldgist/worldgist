import { FriendsMayKnowGridCard } from '@/components/friends/friends-may-know-grid-card';
import { PUBLIC_ACCOUNTS } from '@/constants/accounts';
import { AuthColors } from '@/constants/auth';
import { useAuth } from '@/context/auth-context';
import { cancelOutgoingFriendRequest, followUser } from '@/lib/api';
import { toSafeUserMessage } from '@/lib/errors';
import { listFriendRequests, withFriendshipStatuses } from '@/lib/friends-api';
import { openAccount } from '@/lib/open-account';
import { fetchSuggestedUsers, type SuggestedUser } from '@/lib/profile-api';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const PREVIEW_LIMIT = 48;

function seedSuggestions(viewerId?: string | null): SuggestedUser[] {
  return PUBLIC_ACCOUNTS.filter((account) => account.id !== 'me' && account.id !== viewerId)
    .slice(0, 16)
    .map((account) => ({
      ...account,
      viewerFollowing: Boolean(account.viewerFollowing),
    }));
}

/** Facebook-style People You May Know archive (Friends → See all). */
export default function FriendsSuggestionsScreen() {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<SuggestedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const friendInFlight = useRef(new Set<string>());

  const load = useCallback(async () => {
    try {
      if (!isSupabaseConfigured) {
        setItems(seedSuggestions(user?.id));
        return;
      }
      const [rows, requests] = await Promise.all([
        fetchSuggestedUsers(PREVIEW_LIMIT),
        listFriendRequests('incoming'),
      ]);
      const enriched = await withFriendshipStatuses(rows);
      const requestIds = new Set(requests.map((item) => item.userId));
      setItems(
        enriched.filter(
          (row) =>
            row.id !== user?.id &&
            (row.friendStatus ?? 'none') === 'none' &&
            !requestIds.has(row.supabaseId || row.id),
        ),
      );
    } catch {
      setItems(seedSuggestions(user?.id));
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load().finally(() => setLoading(false));
    }, [load]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const q = query.trim().toLowerCase();
  const visible = useMemo(() => {
    return items.filter((item) => {
      if (dismissed.has(item.id)) return false;
      const status = item.friendStatus ?? 'none';
      if (status !== 'none') return false;
      if (!q) return true;
      const handle = (item.handle ?? '').replace(/^@/, '').toLowerCase();
      return `${item.name} ${handle}`.toLowerCase().includes(q) || handle === q.replace(/^@/, '');
    });
  }, [dismissed, items, q]);

  async function addFriend(person: SuggestedUser) {
    const id = person.supabaseId || person.id;
    if (!id || friendInFlight.current.has(id)) return;
    const status = person.friendStatus ?? 'none';

    friendInFlight.current.add(id);
    try {
      if (status === 'outgoing') {
        setDismissed((prev) => {
          if (!prev.has(person.id)) return prev;
          const next = new Set(prev);
          next.delete(person.id);
          return next;
        });
        setItems((prev) =>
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

      // Facebook-style: remove the card immediately after Add friend.
      setDismissed((prev) => new Set(prev).add(person.id));
      setItems((prev) =>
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
        setItems((prev) =>
          prev.map((row) =>
            row.id === person.id ? { ...row, viewerFollowing: false, friendStatus: 'none' } : row,
          ),
        );
        Alert.alert('Friends', result.error?.message || 'Could not send that friend request.');
        return;
      }
      const nextStatus = result.data?.status === 'friends' ? 'friends' : 'outgoing';
      setItems((prev) =>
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
      setItems((prev) =>
        prev.map((row) =>
          row.id === person.id ? { ...row, viewerFollowing: false, friendStatus: 'none' } : row,
        ),
      );
      Alert.alert('Friends', toSafeUserMessage(error, 'Could not send that friend request.'));
    } finally {
      friendInFlight.current.delete(id);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.headerBtn}
          hitSlop={8}
          accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={24} color={AuthColors.lightText} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          People You May Know
        </Text>
        <View style={styles.headerBtn} />
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color="#65676B" />
        <TextInput
          placeholder="Search people"
          placeholderTextColor="#65676B"
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color="#BCC0C4" />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={AuthColors.primary}
            colors={[AuthColors.primary]}
          />
        }>
        <Text style={styles.meta}>
          {visible.length} suggestion{visible.length === 1 ? '' : 's'}
        </Text>

        {loading && !visible.length ? (
          <ActivityIndicator color={AuthColors.primary} style={styles.loader} />
        ) : null}

        <View style={styles.grid}>
          {visible.map((person) => (
            <FriendsMayKnowGridCard
              key={person.id}
              person={person}
              friendStatus={person.friendStatus ?? 'none'}
              onOpen={() => openAccount(person.supabaseId || person.id, person)}
              onAdd={() => void addFriend(person)}
              onRemove={() => setDismissed((prev) => new Set(prev).add(person.id))}
            />
          ))}
        </View>

        {!loading && !visible.length ? (
          <View style={styles.emptyBox}>
            <Ionicons name="people-outline" size={40} color={AuthColors.primary} />
            <Text style={styles.emptyTitle}>
              {q ? 'No people found' : 'No suggestions right now'}
            </Text>
            <Text style={styles.emptyCopy}>
              {q
                ? 'Try another name or username.'
                : 'Check back later for more people you may know.'}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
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
    paddingHorizontal: 8,
    paddingBottom: 8,
    backgroundColor: AuthColors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.08)',
  },
  headerBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  searchWrap: {
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 4,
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
  scroll: {
    paddingHorizontal: 12,
    paddingBottom: 40,
  },
  meta: {
    marginTop: 8,
    marginBottom: 10,
    fontSize: 13,
    fontWeight: '600',
    color: '#65676B',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  loader: {
    marginVertical: 28,
  },
  emptyBox: {
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingVertical: 48,
    gap: 8,
  },
  emptyTitle: {
    marginTop: 8,
    fontSize: 18,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
  },
  emptyCopy: {
    fontSize: 14,
    lineHeight: 20,
    color: '#65676B',
    textAlign: 'center',
  },
});
