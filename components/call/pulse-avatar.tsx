import { Avatar } from '@/components/chat/avatar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

function Ring({ delay, color }: { delay: number; color: string }) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0.4);

  useEffect(() => {
    scale.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(1.9, { duration: 1700 }), withTiming(1, { duration: 0 })),
        -1,
        false,
      ),
    );
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(0, { duration: 1700 }), withTiming(0.4, { duration: 0 })),
        -1,
        false,
      ),
    );
  }, [delay, opacity, scale]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return <Animated.View style={[styles.ring, { borderColor: color }, style]} />;
}

export function PulseAvatar({
  initials,
  color,
  group,
  pulsing,
  uri,
}: {
  initials: string;
  color: string;
  group?: boolean;
  pulsing: boolean;
  uri?: string | null;
}) {
  return (
    <View style={styles.wrap}>
      {pulsing ? (
        <>
          <Ring delay={0} color={color} />
          <Ring delay={450} color={color} />
          <Ring delay={900} color={color} />
        </>
      ) : null}
      <Avatar initials={initials} color={color} size={128} group={group} uri={uri} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: 128,
    height: 128,
    borderRadius: 64,
    borderWidth: 2,
  },
});
