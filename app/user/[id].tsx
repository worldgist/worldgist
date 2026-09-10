import { ProfileView } from '@/components/profile/profile-view';
import { getAccount, type PublicAccount } from '@/constants/accounts';
import { AuthColors } from '@/constants/auth';
import { useProfile } from '@/context/profile-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { getProfileSnapshot, routeParamId } from '@/lib/open-account';
import { fetchProfileCard } from '@/lib/profile-api';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function UserProfileScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = routeParamId(params.id);
  const { profile, rememberAccount, accountById } = useProfile();
  const { isUserBlocked, unblockUser } = useChatModeration();
  const seeded = useMemo(() => {
    if (!id || id === 'me') return null;
    return getProfileSnapshot(id) ?? accountById(id) ?? null;
  }, [accountById, id]);
  const [remote, setRemote] = useState<PublicAccount | null>(seeded);
  const [loading, setLoading] = useState(Boolean(id && id !== 'me' && !seeded));
  const [blockedProfile, setBlockedProfile] = useState(false);

  useEffect(() => {
    if (!id || id === 'me') return;
    if (profile.supabaseId && id === profile.supabaseId) {
      setRemote(profile);
      setLoading(false);
      return;
    }
    if (seeded) {
      setRemote(seeded);
      setLoading(false);
    } else {
      setLoading(true);
    }
    let alive = true;
    void (async () => {
      if (isSupabaseConfigured) {
        const account = await fetchProfileCard(id);
        if (!alive) return;
        if (account) {
          rememberAccount(account);
          setRemote(account);
          setBlockedProfile(false);
          setLoading(false);
          return;
        }
        setBlockedProfile(isUserBlocked(id, id));
        setRemote(null);
        setLoading(false);
        return;
      }
      if (!alive) return;
      setRemote(getAccount(id) ?? null);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [id, isUserBlocked, profile, rememberAccount, seeded]);

  if (id === 'me' || (profile.supabaseId && id === profile.supabaseId)) {
    return <Redirect href="/profile" />;
  }

  const account = remote;

  if (!account) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.missingHeader}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12} accessibilityLabel="Back">
            <Ionicons name="arrow-back" size={22} color={AuthColors.lightText} />
          </Pressable>
        </View>
        {loading ? (
          <ActivityIndicator color={AuthColors.primary} style={styles.missing} />
        ) : blockedProfile ? (
          <View style={styles.blockedWrap}>
            <Text style={styles.blockedTitle}>You blocked this account</Text>
            <Text style={styles.blockedCopy}>Unblock to see their posts and profile again.</Text>
            <Pressable
              style={styles.unblockBtn}
              onPress={() => {
                unblockUser(id, id);
                setBlockedProfile(false);
                void fetchProfileCard(id).then((next) => {
                  if (next) {
                    rememberAccount(next);
                    setRemote(next);
                  }
                });
              }}>
              <Text style={styles.unblockText}>Unblock</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={styles.missing}>This profile is not available.</Text>
        )}
      </SafeAreaView>
    );
  }

  return <ProfileView account={account} showBack />;
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F0F2F5',
  },
  missingHeader: {
    paddingHorizontal: 8,
    paddingBottom: 4,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missing: {
    padding: 24,
    color: AuthColors.lightMuted,
  },
  blockedWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  blockedTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
  },
  blockedCopy: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
  unblockBtn: {
    marginTop: 18,
    height: 42,
    paddingHorizontal: 22,
    borderRadius: 21,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unblockText: {
    color: AuthColors.white,
    fontWeight: '800',
    fontSize: 15,
  },
});
