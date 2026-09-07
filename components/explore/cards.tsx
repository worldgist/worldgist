import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { formatCount, type ExploreCreator, type ExploreTopic } from '@/constants/explore';
import { webShadow } from '@/lib/shadow';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export function TopicCard({ topic, onPress }: { topic: ExploreTopic; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.topic}>
      <View style={[styles.topicIcon, { backgroundColor: topic.background }]}>
        <Ionicons name={topic.icon} size={20} color={topic.color} />
      </View>
      <Text style={styles.topicTag}>{topic.tag}</Text>
      <Text style={styles.topicMeta}>{formatCount(topic.posts)} posts</Text>
    </Pressable>
  );
}

export function CreatorCard({
  creator,
  onPress,
}: {
  creator: ExploreCreator;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.creator}>
      <View>
        <Avatar
          initials={creator.initials}
          color={creator.color}
          size={64}
          uri={creator.avatarUri}
        />
        {creator.verified ? (
          <View style={styles.badge}>
            <Ionicons name="checkmark" size={10} color={AuthColors.white} />
          </View>
        ) : null}
      </View>
      <Text style={styles.creatorName} numberOfLines={1}>
        {creator.name}
      </Text>
      <Text style={styles.creatorHandle} numberOfLines={1}>
        {creator.handle}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topic: {
    width: 132,
    padding: 14,
    borderRadius: 18,
    backgroundColor: AuthColors.white,
    ...webShadow('#111111', 4, 10, 0.06, 3),
  },
  topicIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  topicTag: {
    fontSize: 14,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  topicMeta: {
    marginTop: 4,
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  creator: {
    width: 120,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: AuthColors.googleBlue,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: AuthColors.white,
  },
  creatorName: {
    fontSize: 14,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
  },
  creatorHandle: {
    fontSize: 12,
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
});
