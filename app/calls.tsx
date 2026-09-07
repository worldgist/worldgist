import { Avatar } from '@/components/chat/avatar';
import { CallContactPicker } from '@/components/call/contact-picker';
import { SectionHeader } from '@/components/chat/section-header';
import { TabHeader } from '@/components/chat/tab-header';
import { AuthColors } from '@/constants/auth';
import { type CallItem } from '@/constants/chats';
import { useCallLog } from '@/context/call-log-context';
import { startCall } from '@/lib/start-call';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

type CallFilter = 'all' | 'missed' | 'video' | 'audio';

function placeCall(
  call: Pick<CallItem, 'name' | 'initials' | 'color' | 'video' | 'isGroup' | 'chatId'>,
  incoming = false,
) {
  void startCall({
    name: call.name,
    initials: call.initials,
    color: call.color,
    video: call.video,
    group: call.isGroup,
    incoming,
    chatId: call.chatId,
  });
}

function CallRow({
  item,
  onRemove,
}: {
  item: CallItem;
  onRemove: (id: string) => void;
}) {
  const missed = item.type === 'missed';
  const outgoing = item.type === 'outgoing';
  const detail = missed
    ? item.duration ?? (item.video ? 'Missed video call' : 'Missed audio call')
    : `${item.video ? 'Video call' : 'Audio call'} · ${item.duration}`;

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => placeCall(item, item.type === 'missed')}>
      <Avatar
        initials={item.initials}
        color={item.color}
        size={52}
        ring={item.ring}
        group={item.isGroup}
      />
      <View style={styles.body}>
        <View style={styles.top}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, missed && styles.missed]} numberOfLines={1}>
              {item.name}
            </Text>
            {item.verified ? (
              <Ionicons name="checkmark-circle" size={16} color={AuthColors.primary} />
            ) : null}
          </View>
          <Text style={styles.time}>{item.time}</Text>
        </View>
        <View style={styles.metaRow}>
          <Ionicons
            name={outgoing ? 'arrow-up' : 'arrow-down'}
            size={14}
            color={missed ? '#EF4444' : AuthColors.success}
            style={{ transform: [{ rotate: outgoing ? '40deg' : '-40deg' }] }}
          />
          <Text style={[styles.meta, missed && styles.missed]} numberOfLines={1}>
            {detail}
          </Text>
        </View>
      </View>
      <Pressable hitSlop={8} style={styles.action} onPress={() => placeCall({ ...item, video: true })}>
        <Ionicons name="videocam" size={20} color={AuthColors.primary} />
      </Pressable>
      <Pressable hitSlop={8} style={styles.action} onPress={() => placeCall({ ...item, video: false })}>
        <Ionicons name="call" size={18} color={AuthColors.primary} />
      </Pressable>
      <Pressable
        hitSlop={8}
        style={styles.action}
        onPress={() =>
          Alert.alert(item.name, undefined, [
            { text: 'Remove from recents', onPress: () => onRemove(item.id) },
            { text: 'Cancel', style: 'cancel' },
          ])
        }>
        <Ionicons name="ellipsis-vertical" size={16} color={AuthColors.lightMuted} />
      </Pressable>
    </Pressable>
  );
}

export default function CallsScreen() {
  const { recents, removeCall, clearRecents } = useCallLog();
  const [filter, setFilter] = useState<CallFilter>('all');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [picker, setPicker] = useState<{ video: boolean; incoming?: boolean } | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recents.filter((item) => {
      if (item.isGroup) return false;
      if (filter === 'missed' && item.type !== 'missed') return false;
      if (filter === 'video' && !item.video) return false;
      if (filter === 'audio' && item.video) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [filter, recents, query]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.topBar}>
        <Pressable hitSlop={10} onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={AuthColors.lightText} />
        </Pressable>
        <View style={styles.topHeader}>
          <TabHeader
            onSearch={() => setSearching((value) => !value)}
            onSettings={() => router.push('/call-settings')}
          />
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.pageTitle}>Calls</Text>
        <Text style={styles.subtitle}>Connect with friends and family</Text>

        {searching ? (
          <View style={styles.search}>
            <Ionicons name="search" size={18} color={AuthColors.lightMuted} />
            <TextInput
              autoFocus
              placeholder="Search calls"
              placeholderTextColor={AuthColors.lightMuted}
              value={query}
              onChangeText={setQuery}
              style={styles.searchInput}
            />
          </View>
        ) : null}

        <View style={styles.quickRow}>
          <Pressable style={styles.quickCard} onPress={() => setPicker({ video: true })}>
            <View style={styles.quickIcon}>
              <Ionicons name="videocam" size={18} color={AuthColors.white} />
            </View>
            <Text style={styles.quickTitle}>New Video Call</Text>
            <Text style={styles.quickSub}>Start a video call</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => setPicker({ video: false })}>
            <View style={styles.quickIcon}>
              <Ionicons name="call" size={16} color={AuthColors.white} />
            </View>
            <Text style={styles.quickTitle}>New Audio Call</Text>
            <Text style={styles.quickSub}>Start an audio call</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pills}>
          {(['all', 'missed', 'video', 'audio'] as CallFilter[]).map((item) => {
            const active = filter === item;
            return (
              <Pressable
                key={item}
                onPress={() => setFilter(item)}
                style={[styles.pill, active && styles.pillOn]}>
                <Text style={[styles.pillText, active && styles.pillTextOn]}>
                  {item[0].toUpperCase() + item.slice(1)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <SectionHeader
          title="Recent calls"
          actionLabel="Clear"
          onAction={() =>
            Alert.alert('Clear recents?', 'This removes call history from this device.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Clear', style: 'destructive', onPress: clearRecents },
            ])
          }
        />
        {visible.map((item) => (
          <CallRow key={item.id} item={item} onRemove={removeCall} />
        ))}
        {visible.length === 0 ? <Text style={styles.empty}>No calls in this filter.</Text> : null}
      </ScrollView>
      <CallContactPicker
        visible={picker !== null}
        video={picker?.video ?? true}
        incoming={picker?.incoming}
        onClose={() => setPicker(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.lightBg,
  },
  content: {
    paddingBottom: 24,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 40,
    height: 40,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topHeader: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: AuthColors.lightText,
    paddingHorizontal: 20,
  },
  subtitle: {
    paddingHorizontal: 20,
    marginTop: 4,
    marginBottom: 16,
    color: AuthColors.lightMuted,
    fontSize: 14,
  },
  invite: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 12,
    borderRadius: 18,
    backgroundColor: '#1A1030',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inviteBody: {
    flex: 1,
  },
  inviteKicker: {
    color: AuthColors.primaryMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  inviteName: {
    color: AuthColors.white,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  inviteDecline: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteAccept: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteEndIcon: {
    transform: [{ rotate: '135deg' }],
  },
  search: {
    marginHorizontal: 20,
    marginBottom: 16,
    height: 46,
    borderRadius: 23,
    backgroundColor: AuthColors.lightFill,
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
  quickRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 16,
  },
  quickCard: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: AuthColors.primarySoft,
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  quickTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  quickSub: {
    marginTop: 2,
    fontSize: 11,
    color: AuthColors.lightMuted,
  },
  pills: {
    paddingHorizontal: 20,
    gap: 8,
    marginBottom: 18,
  },
  pill: {
    paddingHorizontal: 16,
    height: 34,
    borderRadius: 17,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOn: {
    backgroundColor: AuthColors.primary,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  pillTextOn: {
    color: AuthColors.white,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  pressed: {
    backgroundColor: AuthColors.lightCard,
  },
  body: {
    flex: 1,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nameRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
    flexShrink: 1,
  },
  time: {
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  meta: {
    flex: 1,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  missed: {
    color: '#EF4444',
  },
  action: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    textAlign: 'center',
    color: AuthColors.lightMuted,
    marginTop: 20,
  },
});
