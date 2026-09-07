import { AuthColors } from '@/constants/auth';
import type { PostEvent, PostPoll } from '@/constants/news';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export function PollBlock({
  poll,
  onVote,
}: {
  poll: PostPoll;
  onVote?: (index: number) => void;
}) {
  const total = poll.votes.reduce((sum, value) => sum + value, 0);
  const voted = poll.votedIndex != null;

  return (
    <View style={styles.poll}>
      {poll.options.map((option, index) => {
        const count = poll.votes[index] ?? 0;
        const pct = total ? Math.round((count / total) * 100) : 0;
        const mine = poll.votedIndex === index;
        return (
          <Pressable
            key={`${option}-${index}`}
            disabled={voted || !onVote}
            onPress={() => onVote?.(index)}
            style={[styles.option, mine && styles.optionOn]}>
            {voted ? <View style={[styles.bar, { width: `${pct}%` }]} /> : null}
            <Text style={[styles.optionText, mine && styles.optionTextOn]} numberOfLines={2}>
              {option}
            </Text>
            {voted ? <Text style={styles.pct}>{pct}%</Text> : null}
          </Pressable>
        );
      })}
      {voted ? (
        <Text style={styles.pollMeta}>{total} vote{total === 1 ? '' : 's'}</Text>
      ) : null}
    </View>
  );
}

export function EventBlock({ event }: { event: PostEvent }) {
  return (
    <View style={styles.event}>
      <View style={styles.eventIcon}>
        <Ionicons name="calendar" size={18} color={AuthColors.primary} />
      </View>
      <View style={styles.eventBody}>
        <Text style={styles.eventTitle}>{event.title}</Text>
        {event.date ? <Text style={styles.eventMeta}>{event.date}</Text> : null}
        {event.place ? (
          <Text style={styles.eventMeta} numberOfLines={1}>
            {event.place}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  poll: {
    marginTop: 12,
    gap: 8,
  },
  option: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: AuthColors.lightBorder,
    paddingHorizontal: 14,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  optionOn: {
    borderColor: AuthColors.primary,
  },
  bar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: AuthColors.primarySoft,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  optionTextOn: {
    color: AuthColors.primary,
  },
  pct: {
    position: 'absolute',
    right: 14,
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.lightMuted,
  },
  pollMeta: {
    marginTop: 2,
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  event: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: AuthColors.lightCard,
    borderWidth: 1,
    borderColor: AuthColors.lightBorder,
  },
  eventIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventBody: {
    flex: 1,
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  eventMeta: {
    marginTop: 2,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
});
