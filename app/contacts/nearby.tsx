import { NearbyContactRow } from '@/components/contacts/nearby-contact-row';
import { BLANK_ACCOUNT, type PublicAccount } from '@/constants/accounts';
import { AuthColors } from '@/constants/auth';
import { useAuth } from '@/context/auth-context';
import { useNearbyContacts } from '@/hooks/use-nearby-contacts';
import { toSafeUserMessage } from '@/lib/errors';
import { openChatThread, chatThreadParams, openAccount } from '@/lib/open-account';
import { isSupabaseConfigured } from '@/lib/supabase';
import type { NearbyPerson } from '@/lib/nearby-contacts-api';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function NearbyContactsScreen() {
  const { user } = useAuth();
  const {
    state,
    people,
    error,
    radiusKm,
    nearbyDiscovery,
    setNearbyDiscovery,
    refresh,
  } = useNearbyContacts();
  const [openingId, setOpeningId] = useState<string | null>(null);

  function openChat(person: NearbyPerson) {
    if (openingId) return;
    setOpeningId(person.id);
    try {
      const peer = person.peerUserId;
      if (!isSupabaseConfigured) {
        router.push(chatThreadParams(peer, peer));
        return;
      }
      openChatThread({
        peerUserId: peer,
        chat: {
          id: peer,
          name: person.name,
          preview: '',
          time: '',
          initials: person.initials,
          color: person.color,
          verified: person.verified,
          avatarUri: person.avatarUri,
          peerUserId: peer,
          about: person.handle,
        },
        account: {
          ...BLANK_ACCOUNT,
          id: peer,
          supabaseId: peer,
          name: person.name,
          handle: person.handle,
          initials: person.initials,
          color: person.color,
          avatarUri: person.avatarUri,
          verified: person.verified,
        },
      });
    } catch (cause) {
      Alert.alert('Message', toSafeUserMessage(cause, 'Could not open that chat.'));
    } finally {
      setOpeningId(null);
    }
  }

  function openInfo(person: NearbyPerson) {
    const preview: PublicAccount = {
      ...BLANK_ACCOUNT,
      id: person.peerUserId,
      supabaseId: person.peerUserId,
      name: person.name,
      handle: person.handle,
      initials: person.initials,
      color: person.color,
      avatarUri: person.avatarUri,
      verified: person.verified,
    };
    openAccount(person.peerUserId, preview);
  }

  function openSettings() {
    Linking.openSettings().catch(() => undefined);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <View style={styles.hero}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={AuthColors.white} />
        </Pressable>
        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>People Nearby</Text>
          <Text style={styles.heroSubtitle}>
            Find Worldgist users within {radiusKm} km of your location.
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={state === 'loading'}
            onRefresh={() => void refresh()}
            tintColor={AuthColors.primary}
          />
        }>
        <View style={styles.card}>
          <View style={styles.toggleRow}>
            <View style={styles.toggleCopy}>
              <Text style={styles.toggleTitle}>Show me in People Nearby</Text>
              <Text style={styles.toggleSubtitle}>
                Others can find you when this is on. You can turn it off anytime in Privacy.
              </Text>
            </View>
            <Switch
              value={nearbyDiscovery}
              onValueChange={setNearbyDiscovery}
              trackColor={{ false: AuthColors.lightBorder, true: AuthColors.primarySoft }}
              thumbColor={nearbyDiscovery ? AuthColors.primary : AuthColors.white}
            />
          </View>
        </View>

        {!nearbyDiscovery ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="location-outline" size={30} color={AuthColors.primary} />
            </View>
            <Text style={styles.emptyTitle}>Nearby discovery is off</Text>
            <Text style={styles.emptyCopy}>
              Turn on the switch above to share your approximate location and see people near you.
            </Text>
          </View>
        ) : state === 'permission_denied' ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="navigate-outline" size={30} color={AuthColors.primary} />
            </View>
            <Text style={styles.emptyTitle}>Location access needed</Text>
            <Text style={styles.emptyCopy}>
              Worldgist needs your location to show nearby people. Allow location access in system
              settings, then come back here.
            </Text>
            <Pressable style={styles.actionBtn} onPress={openSettings}>
              <Text style={styles.actionBtnText}>Open settings</Text>
            </Pressable>
          </View>
        ) : state === 'loading' && !people.length ? (
          <ActivityIndicator color={AuthColors.primary} style={styles.loader} />
        ) : state === 'error' ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Could not load nearby people</Text>
            <Text style={styles.emptyCopy}>{error}</Text>
            <Pressable style={styles.actionBtn} onPress={() => void refresh()}>
              <Text style={styles.actionBtnText}>Try again</Text>
            </Pressable>
          </View>
        ) : people.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="people-outline" size={30} color={AuthColors.primary} />
            </View>
            <Text style={styles.emptyTitle}>No one nearby right now</Text>
            <Text style={styles.emptyCopy}>
              {user?.id
                ? 'Pull down to refresh. More people appear as others enable People Nearby in your area.'
                : 'Sign in to discover people near your current location.'}
            </Text>
          </View>
        ) : (
          <View style={styles.listBlock}>
            <Text style={styles.listTitle}>
              {people.length} person{people.length === 1 ? '' : 's'} nearby
            </Text>
            {people.map((person) => (
              <NearbyContactRow
                key={person.peerUserId}
                person={person}
                onPress={() => void openChat(person)}
                onInfo={() => openInfo(person)}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.white,
  },
  hero: {
    backgroundColor: AuthColors.primary,
    paddingHorizontal: 12,
    paddingBottom: 18,
    paddingTop: 4,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCopy: {
    flex: 1,
    paddingTop: 6,
    paddingRight: 12,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: AuthColors.white,
  },
  heroSubtitle: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.88)',
  },
  content: {
    paddingBottom: 28,
    flexGrow: 1,
  },
  card: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 14,
    backgroundColor: AuthColors.lightFill,
    padding: 14,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  toggleCopy: {
    flex: 1,
  },
  toggleTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  toggleSubtitle: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: AuthColors.lightMuted,
  },
  loader: {
    marginTop: 36,
  },
  listBlock: {
    marginTop: 8,
  },
  listTitle: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 40,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: AuthColors.lightText,
    textAlign: 'center',
  },
  emptyCopy: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
  actionBtn: {
    marginTop: 18,
    height: 42,
    paddingHorizontal: 20,
    borderRadius: 21,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    color: AuthColors.white,
    fontWeight: '700',
    fontSize: 15,
  },
});
