import { PersonRow } from '@/components/profile/person-row';
import { AuthColors } from '@/constants/auth';
import { useProfile } from '@/context/profile-context';
import { fetchConnections } from '@/lib/connections-api';
import { openAccount } from '@/lib/open-account';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { PublicAccount } from '@/constants/accounts';

/** Facebook-style friends list (no Following / Follow tabs). */
export default function ConnectionsScreen() {
  const params = useLocalSearchParams<{ id: string; tab?: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { profile } = useProfile();
  const [people, setPeople] = useState<PublicAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [friendsCount, setFriendsCount] = useState(0);

  const isSelf = Boolean(id && profile.supabaseId && id === profile.supabaseId);
  const title = isSelf ? 'Friends' : 'Friends';

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      if (!isSupabaseConfigured) {
        setPeople([]);
        setFriendsCount(0);
        return;
      }
      const page = await fetchConnections(id, 'followers', 80);
      setPeople(page.people);
      setFriendsCount(page.followers);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back} hitSlop={8}>
          <Ionicons name="arrow-back" size={24} color={AuthColors.lightText} />
        </Pressable>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.back} />
      </View>

      <Text style={styles.meta}>
        {friendsCount} friend{friendsCount === 1 ? '' : 's'}
      </Text>

      {loading ? (
        <ActivityIndicator color={AuthColors.primary} style={styles.loader} />
      ) : (
        <FlatList
          data={people}
          keyExtractor={(item) => item.supabaseId || item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <PersonRow
              account={item}
              onPress={() => openAccount(item.supabaseId || item.id, item)}
            />
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {isSelf ? 'No friends to show yet.' : 'No friends to show yet.'}
            </Text>
          }
        />
      )}
    </SafeAreaView>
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
    paddingHorizontal: 4,
    paddingBottom: 6,
  },
  back: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  meta: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    fontSize: 13,
    fontWeight: '600',
    color: '#65676B',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.08)',
  },
  loader: {
    marginTop: 40,
  },
  list: {
    paddingBottom: 32,
  },
  empty: {
    textAlign: 'center',
    marginTop: 40,
    paddingHorizontal: 24,
    color: '#65676B',
    fontSize: 15,
  },
});
