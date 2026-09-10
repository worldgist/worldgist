import { ReactionPicker } from '@/components/feed/reaction-picker';
import { AuthColors } from '@/constants/auth';
import { reactionOf, type ReactionKind } from '@/constants/reactions';
import { useEngagement } from '@/context/engagement-context';
import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type View as RNView } from 'react-native';

type ReactionButtonProps = {
  postId: string;
  /** Compact row style vs full feed action width. */
  compact?: boolean;
  fill?: boolean;
};

/** Facebook Like button: tap toggles Like, long-press opens emoji reactions. */
export function ReactionButton({ postId, compact, fill = true }: ReactionButtonProps) {
  const { getReaction, setReaction } = useEngagement();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [anchorY, setAnchorY] = useState(420);
  const buttonRef = useRef<RNView>(null);
  const reaction = getReaction(postId);
  const def = reactionOf(reaction);

  function openPicker() {
    buttonRef.current?.measureInWindow((_x, y) => {
      setAnchorY(y);
      setPickerOpen(true);
    });
  }

  return (
    <>
      <Pressable
        ref={buttonRef}
        style={[styles.action, fill && styles.fill, compact && styles.compact]}
        onPress={() => {
          if (reaction) setReaction(postId, null);
          else setReaction(postId, 'like');
        }}
        onLongPress={openPicker}
        delayLongPress={280}
        accessibilityLabel={def ? def.label : 'Like'}
        accessibilityHint="Long press to choose a reaction">
        {def && def.id !== 'like' ? (
          <Text style={styles.emoji}>{def.emoji}</Text>
        ) : (
          <Ionicons
            name={reaction === 'like' ? 'thumbs-up' : 'thumbs-up-outline'}
            size={compact ? 16 : 18}
            color={reaction === 'like' ? (def?.color ?? AuthColors.primary) : '#65676B'}
          />
        )}
        <Text
          style={[
            styles.label,
            compact && styles.labelCompact,
            def ? { color: def.color } : null,
          ]}>
          {def?.label ?? 'Like'}
        </Text>
      </Pressable>

      <ReactionPicker
        visible={pickerOpen}
        selected={reaction}
        anchorY={anchorY}
        onClose={() => setPickerOpen(false)}
        onSelect={(kind: ReactionKind) => {
          setReaction(postId, reaction === kind ? null : kind);
          setPickerOpen(false);
        }}
      />
    </>
  );
}

type ReactionSummaryProps = {
  postId: string;
  likes: number;
  likeCountLabel: string;
};

/** Facebook-style stacked reaction emoji bubbles. */
export function ReactionSummary({ postId, likes, likeCountLabel }: ReactionSummaryProps) {
  const { getReaction } = useEngagement();
  const reaction = getReaction(postId);
  const def = reactionOf(reaction);

  if (likes <= 0 && !reaction) {
    return <Text style={styles.statsMuted}>Be the first to like</Text>;
  }

  const bubbles: { emoji: string; key: string }[] = [];
  if (def) bubbles.push({ emoji: def.emoji, key: def.id });
  else bubbles.push({ emoji: '👍', key: 'like' });
  if (!def || def.id !== 'love') {
    if (likes > 0) bubbles.push({ emoji: '❤️', key: 'love' });
  }
  if (likes > 8 && (!def || def.id !== 'haha')) {
    bubbles.push({ emoji: '😆', key: 'haha' });
  }

  const unique = bubbles.filter(
    (item, index, arr) => arr.findIndex((row) => row.key === item.key) === index,
  );

  return (
    <View style={styles.summary}>
      <View style={styles.bubbles}>
        {unique.slice(0, 3).map((item, index) => (
          <View
            key={item.key}
            style={[styles.bubble, { zIndex: 3 - index, marginLeft: index === 0 ? 0 : -4 }]}>
            <Text style={styles.bubbleEmojiText}>{item.emoji}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.statsMuted}>{likeCountLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  fill: {
    flex: 1,
  },
  compact: {
    flex: 0,
    paddingVertical: 4,
    gap: 4,
  },
  emoji: {
    fontSize: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#65676B',
  },
  labelCompact: {
    fontSize: 13,
  },
  statsMuted: {
    marginLeft: 8,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bubbles: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bubble: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AuthColors.white,
    borderWidth: 1.5,
    borderColor: AuthColors.white,
  },
  bubbleEmojiText: {
    fontSize: 11,
    lineHeight: 13,
  },
});
