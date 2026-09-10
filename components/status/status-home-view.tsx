import { HomeStories } from '@/components/home/home-stories';
import { StatusListRow } from '@/components/chat/status-list-row';
import { BellButton } from '@/components/notifications/bell-button';
import { AuthColors } from '@/constants/auth';
import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import { type StatusItem, unseenUpdates } from '@/constants/chats';
import { useProfile } from '@/context/profile-context';
import { useStatus } from '@/context/status-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function matchesName(item: StatusItem, q: string) {
  if (!q) return true;
  return item.name.toLowerCase().includes(q) || (item.caption ?? '').toLowerCase().includes(q);
}

export function StatusHomeView() {
  const { profile } = useProfile();
  const { mine, recent, viewed, seen, openStatus, openCreate, openViewers, reload } = useStatus();
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (STATUS_FEATURES_ENABLED) void reload();
    }, [reload]),
  );

  const q = query.trim().toLowerCase();
  const recentList = useMemo(
    () => recent.filter((item) => item.updates.length > 0 && matchesName(item, q)),
    [q, recent],
  );
  const viewedList = useMemo(
    () => viewed.filter((item) => item.updates.length > 0 && matchesName(item, q)),
    [q, viewed],
  );

  const playQueue = useMemo(() => {
    const others = [...recentList];
    for (const item of viewedList) {
      if (!others.some((row) => row.id === item.id)) others.push(item);
    }
    return [...(mine.updates.length ? [mine] : []), ...others];
  }, [mine, recentList, viewedList]);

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

  const myViews = mine.updates.reduce((sum, update) => sum + (update.viewCount ?? 0), 0);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.title}>Stories</Text>
        <View style={styles.headerActions}>
          <BellButton />
          <Pressable onPress={openCreate} hitSlop={8} style={styles.headerBtn} accessibilityLabel="Create story">
            <Ionicons name="add-circle-outline" size={26} color="#050505" />
          </Pressable>
          <Pressable onPress={() => router.push('/settings')} hitSlop={8} style={styles.headerBtn}>
            <Ionicons name="settings-outline" size={22} color="#050505" />
          </Pressable>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color="#65676B" />
        <TextInput
          placeholder="Search stories"
          placeholderTextColor="#65676B"
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
        />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {!q ? <HomeStories /> : null}

        <View style={styles.card}>
          <StatusListRow
            item={{ ...mine, name: profile.name, initials: profile.initials, color: profile.color }}
            seen={seen}
            avatarUri={profile.avatarUri}
            onPress={() => {
              if (mine.updates.length) openStatus(playQueue.length ? playQueue : [mine], mine.id);
              else openCreate();
            }}
            onAdd={openCreate}
            onViewers={
              mine.updates.length
                ? () => openViewers(mine.updates[mine.updates.length - 1]?.id)
                : undefined
            }
            showDivider={false}
          />
          {mine.updates.length ? (
            <Pressable
              style={styles.viewsRow}
              onPress={() => openViewers(mine.updates[mine.updates.length - 1]?.id)}
              accessibilityLabel="See story viewers">
              <Ionicons name="eye-outline" size={18} color="#65676B" />
              <Text style={styles.viewsText}>
                {myViews > 0 ? `${myViews} views on your story` : 'See who viewed your story'}
              </Text>
              <Ionicons name="chevron-forward" size={16} color="#BCC0C4" />
            </Pressable>
          ) : null}
        </View>

        {recentList.length ? (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>New</Text>
              <Pressable onPress={() => playFrom(recentList)}>
                <Text style={styles.sectionAction}>Play all</Text>
              </Pressable>
            </View>
            <View style={styles.card}>
              {recentList.map((item, index) => (
                <StatusListRow
                  key={item.id}
                  item={item}
                  seen={seen}
                  avatarUri={item.avatarUri}
                  onPress={() => playFrom(playQueue.length ? playQueue : recentList, item.id)}
                  showDivider={index < recentList.length - 1}
                />
              ))}
            </View>
          </View>
        ) : null}

        {viewedList.length ? (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Seen</Text>
            </View>
            <View style={styles.card}>
              {viewedList.map((item, index) => (
                <StatusListRow
                  key={item.id}
                  item={item}
                  seen={seen}
                  avatarUri={item.avatarUri}
                  onPress={() => playFrom(playQueue.length ? playQueue : viewedList, item.id)}
                  showDivider={index < viewedList.length - 1}
                />
              ))}
            </View>
          </View>
        ) : null}

        {!recentList.length && !viewedList.length && !mine.updates.length ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>No stories yet</Text>
            <Text style={styles.empty}>
              Create a story or wait for friends to share theirs. Stories disappear after 24 hours.
            </Text>
            <Pressable style={styles.emptyBtn} onPress={openCreate}>
              <Text style={styles.emptyBtnText}>Create story</Text>
            </Pressable>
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: AuthColors.white,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#050505',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  headerBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    marginHorizontal: 16,
    marginTop: 8,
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
    fontSize: 16,
    color: AuthColors.lightText,
    paddingVertical: 0,
  },
  scroll: {
    paddingBottom: 32,
  },
  card: {
    marginHorizontal: 12,
    marginTop: 8,
    backgroundColor: AuthColors.white,
    borderRadius: 12,
    overflow: 'hidden',
  },
  viewsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingTop: 4,
    paddingBottom: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E4E6EB',
  },
  viewsText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#65676B',
  },
  section: {
    marginTop: 14,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#050505',
  },
  sectionAction: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  emptyWrap: {
    marginTop: 40,
    paddingHorizontal: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  empty: {
    textAlign: 'center',
    color: '#65676B',
    fontSize: 14,
    lineHeight: 20,
  },
  emptyBtn: {
    marginTop: 10,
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
