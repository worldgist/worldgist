import { StatusListRow } from '@/components/chat/status-list-row';
import { BellButton } from '@/components/notifications/bell-button';
import { AuthColors } from '@/constants/auth';
import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import { type StatusItem, unseenUpdates } from '@/constants/chats';
import { StatusUi } from '@/constants/status-ui';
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

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.title}>Status</Text>
        <View style={styles.headerActions}>
          <BellButton />
          <Pressable onPress={openCreate} hitSlop={8} style={styles.headerBtn} accessibilityLabel="New status">
            <Ionicons name="camera-outline" size={24} color={StatusUi.headerIcon} />
          </Pressable>
          <Pressable onPress={() => router.push('/settings')} hitSlop={8} style={styles.headerBtn}>
            <Ionicons name="ellipsis-vertical" size={22} color={StatusUi.headerIcon} />
          </Pressable>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={AuthColors.lightMuted} />
        <TextInput
          placeholder="Search status"
          placeholderTextColor={AuthColors.lightMuted}
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
        />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <StatusListRow
          item={{ ...mine, name: profile.name, initials: profile.initials, color: profile.color }}
          seen={seen}
          avatarUri={profile.avatarUri}
          onPress={() => {
            if (mine.updates.length) openStatus([mine], mine.id);
            else openCreate();
          }}
          onAdd={openCreate}
          onViewers={mine.updates.length ? () => openViewers(mine.updates[0]?.id) : undefined}
          showDivider
        />

        {recentList.length ? (
          <View style={styles.group}>
            <View style={styles.groupHead}>
              <Text style={styles.groupTitle}>Recent updates</Text>
              <Pressable onPress={() => playFrom(recentList)}>
                <Text style={styles.groupAction}>Watch all</Text>
              </Pressable>
            </View>
            {recentList.map((item, index) => (
              <StatusListRow
                key={item.id}
                item={item}
                seen={seen}
                avatarUri={item.avatarUri}
                onPress={() => playFrom(recentList, item.id)}
                showDivider={index < recentList.length - 1}
              />
            ))}
          </View>
        ) : (
          <Text style={styles.empty}>No recent updates{q ? ' match that search' : ''}.</Text>
        )}

        {viewedList.length ? (
          <View style={styles.group}>
            <View style={styles.groupHead}>
              <Text style={styles.groupTitle}>Viewed updates</Text>
              <Pressable onPress={() => playFrom(viewedList)}>
                <Text style={styles.groupAction}>Watch all</Text>
              </Pressable>
            </View>
            {viewedList.map((item, index) => (
              <StatusListRow
                key={item.id}
                item={item}
                seen={seen}
                avatarUri={item.avatarUri}
                onPress={() => playFrom(viewedList, item.id)}
                showDivider={index < viewedList.length - 1}
              />
            ))}
          </View>
        ) : null}
      </ScrollView>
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: AuthColors.white,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    marginHorizontal: 16,
    marginBottom: 6,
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
  scroll: {
    paddingBottom: 28,
  },
  group: {
    marginTop: 10,
  },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 2,
  },
  groupTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  groupAction: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.primary,
  },
  empty: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    color: AuthColors.lightMuted,
    fontSize: 14,
  },
});
