import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { unseenUpdates, type StatusItem } from '@/constants/chats';
import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import { useProfile } from '@/context/profile-context';
import { useStatus } from '@/context/status-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const GAP = 10;
const PAD = 12;
const COLS = 2;
const CARD_W = (Dimensions.get('window').width - PAD * 2 - GAP) / COLS;
const CARD_H = CARD_W * 1.65;

function storyCover(item: StatusItem) {
  const latest = [...item.updates].reverse()[0];
  if (latest?.uri) return latest.uri;
  return item.avatarUri;
}

function matchesName(item: StatusItem, q: string) {
  if (!q) return true;
  return item.name.toLowerCase().includes(q);
}

function StoryCard({
  item,
  seen,
  onPress,
}: {
  item: StatusItem;
  seen: Set<string>;
  onPress: () => void;
}) {
  const cover = storyCover(item);
  const isUnseen = unseenUpdates(item, seen).length > 0;

  return (
    <Pressable
      style={styles.card}
      onPress={onPress}
      accessibilityLabel={`${item.name} story`}>
      {cover ? (
        <Image source={{ uri: cover }} style={styles.cover} contentFit="cover" />
      ) : (
        <View style={[styles.cover, { backgroundColor: item.color || AuthColors.primary }]} />
      )}
      <View style={styles.coverShade} />
      <View style={[styles.ring, !isUnseen && styles.ringSeen]}>
        <Avatar
          initials={item.initials}
          color={item.color}
          size={40}
          uri={item.avatarUri}
          borderWidth={2.5}
          borderColor={AuthColors.white}
        />
      </View>
      <Text style={styles.cardName} numberOfLines={2}>
        {item.name}
      </Text>
    </Pressable>
  );
}

/** Facebook-style Stories archive opened from home “See all”. */
export default function StoriesScreen() {
  const { profile } = useProfile();
  const { mine, recent, viewed, seen, openStatus, openCreate, reload } = useStatus();
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (STATUS_FEATURES_ENABLED) void reload();
    }, [reload]),
  );

  const q = query.trim().toLowerCase();

  const others = useMemo(() => {
    const list = [...recent];
    for (const item of viewed) {
      if (!list.some((row) => row.id === item.id) && item.id !== mine.id) {
        list.push(item);
      }
    }
    return list.filter((item) => item.updates.length > 0 && matchesName(item, q));
  }, [mine.id, q, recent, viewed]);

  const newStories = others.filter((item) => unseenUpdates(item, seen).length > 0);
  const seenStories = others.filter((item) => unseenUpdates(item, seen).length === 0);

  const playQueue = useMemo(
    () => [...(mine.updates.length ? [mine] : []), ...others],
    [mine, others],
  );

  if (!STATUS_FEATURES_ENABLED) {
    return <Redirect href="/(tabs)/home" />;
  }

  function playFrom(list: StatusItem[], startId?: string) {
    const ready = list.filter((item) => item.updates.length > 0);
    if (!ready.length) return;
    let startUpdateIndex = 0;
    if (startId) {
      const item = ready.find((entry) => entry.id === startId);
      if (item) {
        const unseen = unseenUpdates(item, seen);
        if (unseen.length) {
          const idx = item.updates.findIndex((update) => update.id === unseen[0].id);
          if (idx >= 0) startUpdateIndex = idx;
        }
      }
    }
    openStatus(ready, startId, startUpdateIndex);
  }

  const myCover = storyCover(mine);
  const hasMine = mine.updates.length > 0;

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
        <Text style={styles.title}>Stories</Text>
        <Pressable
          onPress={openCreate}
          style={styles.headerBtn}
          hitSlop={8}
          accessibilityLabel="Create story">
          <Ionicons name="add-circle-outline" size={26} color={AuthColors.primary} />
        </Pressable>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color="#65676B" />
        <TextInput
          placeholder="Search stories"
          placeholderTextColor="#65676B"
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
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
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.section}>Your story</Text>
        <View style={styles.grid}>
          <Pressable
            style={styles.card}
            onPress={() => {
              if (hasMine) openStatus(playQueue.length ? playQueue : [mine], mine.id);
              else openCreate();
            }}
            accessibilityLabel={hasMine ? 'Your story' : 'Create story'}>
            {hasMine && myCover ? (
              <>
                <Image source={{ uri: myCover }} style={styles.cover} contentFit="cover" />
                <View style={styles.coverShade} />
                <Pressable
                  style={styles.yourPlus}
                  onPress={openCreate}
                  hitSlop={8}
                  accessibilityLabel="Add to your story">
                  <Ionicons name="add" size={22} color={AuthColors.white} />
                </Pressable>
                <Text style={styles.cardName} numberOfLines={1}>
                  Your story
                </Text>
              </>
            ) : (
              <>
                <View style={styles.createPhoto}>
                  {profile.avatarUri || mine.avatarUri ? (
                    <Image
                      source={{ uri: profile.avatarUri || mine.avatarUri }}
                      style={styles.createPhotoImg}
                      contentFit="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.createPhotoImg,
                        { backgroundColor: profile.color || mine.color || AuthColors.primary },
                      ]}>
                      <Text style={styles.createInitials}>
                        {profile.initials || mine.initials}
                      </Text>
                    </View>
                  )}
                </View>
                <View style={styles.createFooter}>
                  <View style={styles.createPlus}>
                    <Ionicons name="add" size={22} color={AuthColors.white} />
                  </View>
                  <Text style={styles.createLabel}>Create story</Text>
                </View>
              </>
            )}
          </Pressable>
        </View>

        {newStories.length ? (
          <>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionInRow}>New</Text>
              {newStories.length > 1 ? (
                <Pressable onPress={() => playFrom(newStories)} hitSlop={8}>
                  <Text style={styles.watchAll}>Watch all</Text>
                </Pressable>
              ) : null}
            </View>
            <View style={styles.grid}>
              {newStories.map((item) => (
                <StoryCard
                  key={item.id}
                  item={item}
                  seen={seen}
                  onPress={() => playFrom([...newStories, ...seenStories], item.id)}
                />
              ))}
            </View>
          </>
        ) : null}

        {seenStories.length ? (
          <>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionInRow}>Seen</Text>
              {seenStories.length > 1 ? (
                <Pressable onPress={() => playFrom(seenStories)} hitSlop={8}>
                  <Text style={styles.watchAll}>Watch all</Text>
                </Pressable>
              ) : null}
            </View>
            <View style={styles.grid}>
              {seenStories.map((item) => (
                <StoryCard
                  key={item.id}
                  item={item}
                  seen={seen}
                  onPress={() => playFrom(seenStories, item.id)}
                />
              ))}
            </View>
          </>
        ) : null}

        {!newStories.length && !seenStories.length ? (
          <Text style={styles.empty}>
            {q ? 'No stories match that search.' : 'No stories from friends yet.'}
          </Text>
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
    paddingHorizontal: 4,
    paddingBottom: 6,
    backgroundColor: AuthColors.white,
  },
  headerBtn: {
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
  searchWrap: {
    marginHorizontal: 12,
    marginTop: 4,
    marginBottom: 10,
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
    paddingHorizontal: PAD,
    paddingBottom: 32,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 10,
  },
  section: {
    marginTop: 14,
    marginBottom: 10,
    fontSize: 17,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  sectionInRow: {
    fontSize: 17,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  watchAll: {
    fontSize: 15,
    fontWeight: '600',
    color: AuthColors.primary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
  card: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#E4E6EB',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  cover: {
    ...StyleSheet.absoluteFill,
  },
  coverShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  ring: {
    position: 'absolute',
    top: 10,
    left: 10,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: AuthColors.primary,
    padding: 1.5,
    backgroundColor: AuthColors.primary,
  },
  ringSeen: {
    borderColor: '#BCC0C4',
    backgroundColor: '#BCC0C4',
  },
  cardName: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 12,
    fontSize: 15,
    lineHeight: 18,
    fontWeight: '700',
    color: AuthColors.white,
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  yourPlus: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AuthColors.primary,
    borderWidth: 3,
    borderColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createPhoto: {
    height: '68%',
    overflow: 'hidden',
  },
  createPhotoImg: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createInitials: {
    fontSize: 32,
    fontWeight: '700',
    color: AuthColors.white,
  },
  createFooter: {
    flex: 1,
    backgroundColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 12,
  },
  createPlus: {
    position: 'absolute',
    top: -18,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AuthColors.primary,
    borderWidth: 3.5,
    borderColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createLabel: {
    marginTop: 16,
    fontSize: 14,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  empty: {
    marginTop: 28,
    textAlign: 'center',
    color: '#65676B',
    fontSize: 15,
  },
});
