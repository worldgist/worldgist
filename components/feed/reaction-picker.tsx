import { REACTIONS, type ReactionKind } from '@/constants/reactions';
import { AuthColors } from '@/constants/auth';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

type ReactionPickerProps = {
  visible: boolean;
  selected?: ReactionKind | null;
  onSelect: (kind: ReactionKind) => void;
  onClose: () => void;
  /** Approximate Y of the Like button (window coords) so the tray sits above it. */
  anchorY?: number;
};

function ReactionEmoji({
  emoji,
  label,
  selected,
  onPress,
  delay,
}: {
  emoji: string;
  label: string;
  selected: boolean;
  onPress: () => void;
  delay: number;
}) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View entering={ZoomIn.delay(delay).springify().damping(14)} style={style}>
      <Pressable
        accessibilityLabel={label}
        onPress={onPress}
        onPressIn={() => {
          scale.value = withSpring(1.28, { damping: 12 });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, { damping: 12 });
        }}
        style={[styles.emojiBtn, selected && styles.emojiSelected]}>
        <Text style={styles.emoji}>{emoji}</Text>
      </Pressable>
    </Animated.View>
  );
}

/** Facebook-style emoji reaction tray. */
export function ReactionPicker({
  visible,
  selected,
  onSelect,
  onClose,
  anchorY = 0,
}: ReactionPickerProps) {
  useEffect(() => {
    if (visible) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, [visible]);

  if (!visible) return null;

  const top = Math.max(72, anchorY - 72);

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Animated.View
          entering={FadeIn.duration(120)}
          exiting={FadeOut.duration(100)}
          style={[styles.tray, { top }]}
          pointerEvents="box-none">
          <Pressable style={styles.trayInner} onPress={(e) => e.stopPropagation()}>
            {REACTIONS.map((item, index) => (
              <ReactionEmoji
                key={item.id}
                emoji={item.emoji}
                label={item.label}
                selected={selected === item.id}
                delay={index * 28}
                onPress={() => {
                  void Haptics.selectionAsync();
                  onSelect(item.id);
                }}
              />
            ))}
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.12)',
  },
  tray: {
    position: 'absolute',
    left: 12,
    right: 12,
    alignItems: 'center',
  },
  trayInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: AuthColors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  emojiBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiSelected: {
    backgroundColor: '#F0F2F5',
  },
  emoji: {
    fontSize: 28,
  },
});
