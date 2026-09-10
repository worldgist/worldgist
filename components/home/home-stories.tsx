import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { unseenUpdates, type StatusItem } from '@/constants/chats';
import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import { useProfile } from '@/context/profile-context';
import { useStatus } from '@/context/status-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

const CARD_W = 112;
const CARD_H = 190;

function shortName(item: StatusItem) {
  const parts = item.name.split(' ').filter(Boolean);
  if (parts.length >= 2) return `${parts[0]} ${parts[1][0]}.`;
  return parts[0] || item.name;
}

function storyCover(item: StatusItem) {
  const latest = [...item.updates].reverse()[0];
  if (latest?.uri) return latest.uri;
  return item.avatarUri;
}

function CreateStoryCard({
  avatarUri,
  initials,
  color,
  coverUri,
  hasStory,
  onCreate,
  onView,
}: {
  avatarUri?: string;
  initials: string;
  color: string;
  coverUri?: string;
  hasStory: boolean;
  onCreate: () => void;
  onView: () => void;
}) {
  // Facebook: if you already posted, the card becomes "Your story" with + to add.
  if (hasStory && coverUri) {
    return (
      <Pressable style={styles.card} onPress={onView} accessibilityLabel="Your story">
        <Image source={{ uri: coverUri }} style={styles.cover} contentFit="cover" />
        <View style={styles.coverShade} />
        <Pressable
          style={styles.yourStoryPlus}
          onPress={onCreate}
          hitSlop={8}
          accessibilityLabel="Add to your story">
          <Ionicons name="add" size={20} color={AuthColors.white} />
        </Pressable>
        <Text style={styles.name} numberOfLines={1}>
          Your story
        </Text>
      </Pressable>
    );
  }

  return (
    <Pressable style={styles.card} onPress={onCreate} accessibilityLabel="Create story">
      <View style={styles.createPhoto}>
        {avatarUri ? (
          <Image source={{ uri: avatarUri }} style={styles.createPhotoImg} contentFit="cover" />
        ) : (
          <View style={[styles.createPhotoImg, { backgroundColor: color }]}>
            <Text style={styles.createInitials}>{initials}</Text>
          </View>
        )}
      </View>
      <View style={styles.createFooter}>
        <View style={styles.createPlus}>
          <Ionicons name="add" size={22} color={AuthColors.white} />
        </View>
        <Text style={styles.createLabel}>Create story</Text>
      </View>
    </Pressable>
  );
}

export function HomeStories() {
  const { profile } = useProfile();
  const { mine, recent, viewed, seen, openStatus, openCreate } = useStatus();
  if (!STATUS_FEATURES_ENABLED) return null;

  const others = [...recent];
  for (const item of viewed) {
    if (!others.some((row) => row.id === item.id) && item.id !== mine.id) {
      others.push(item);
    }
  }
  const storyPeople = others.filter((item) => item.updates.length > 0);
  const playQueue = [
    ...(mine.updates.length ? [mine] : []),
    ...storyPeople,
  ];
  const myCover = storyCover(mine);
  const firstName = profile.name.split(' ').filter(Boolean)[0] || profile.name;

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}>
        <CreateStoryCard
          avatarUri={profile.avatarUri || mine.avatarUri}
          initials={profile.initials || mine.initials}
          color={profile.color || mine.color}
          coverUri={myCover}
          hasStory={mine.updates.length > 0}
          onCreate={openCreate}
          onView={() => openStatus(playQueue.length ? playQueue : [mine], mine.id)}
        />

        {storyPeople.map((status) => {
          const cover = storyCover(status);
          const isUnseen = unseenUpdates(status, seen).length > 0;
          return (
            <Pressable
              key={status.id}
              style={styles.card}
              onPress={() => openStatus(playQueue, status.id)}
              accessibilityLabel={`${status.name} story`}>
              {cover ? (
                <Image source={{ uri: cover }} style={styles.cover} contentFit="cover" />
              ) : (
                <View style={[styles.cover, { backgroundColor: status.color || AuthColors.primary }]} />
              )}
              <View style={styles.coverShade} />
              <View style={[styles.ring, !isUnseen && styles.ringSeen]}>
                <Avatar
                  initials={status.initials}
                  color={status.color}
                  size={36}
                  uri={status.avatarUri}
                  borderWidth={2.5}
                  borderColor={AuthColors.white}
                />
              </View>
              <Text style={styles.name} numberOfLines={2}>
                {shortName(status)}
              </Text>
            </Pressable>
          );
        })}

        <Pressable
          style={styles.seeAll}
          onPress={() => router.push('/stories')}
          accessibilityLabel={`See all stories, ${firstName}`}>
          <View style={styles.seeAllIcon}>
            <Ionicons name="arrow-forward" size={22} color={AuthColors.primary} />
          </View>
          <Text style={styles.seeAllText}>See all</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: AuthColors.white,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: 8,
    borderBottomColor: '#F0F2F5',
  },
  row: {
    paddingHorizontal: 12,
    gap: 8,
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
    fontSize: 28,
    fontWeight: '700',
    color: AuthColors.white,
  },
  createFooter: {
    flex: 1,
    backgroundColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 10,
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
    fontSize: 13,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  yourStoryPlus: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AuthColors.primary,
    borderWidth: 3,
    borderColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cover: {
    ...StyleSheet.absoluteFill,
  },
  coverShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.15)',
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
  name: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 10,
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '700',
    color: AuthColors.white,
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  seeAll: {
    width: 88,
    height: CARD_H,
    borderRadius: 12,
    backgroundColor: AuthColors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  seeAllIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E7F3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: AuthColors.primary,
  },
});
