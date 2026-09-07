import { FeedImage } from '@/components/media/feed-image';
import { InlineVideo } from '@/components/media/inline-video';
import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type FeedVideoProps = {
  uri: string;
  poster?: string;
  recyclingKey?: string;
  style?: StyleProp<ViewStyle>;
};

function FeedVideoInner({ uri, poster, recyclingKey, style }: FeedVideoProps) {
  const [active, setActive] = useState(false);

  if (active) {
    return <InlineVideo uri={uri} style={style} autoPlay userInitiated compact />;
  }

  return (
    <Pressable onPress={() => setActive(true)} style={[styles.box, style]} accessibilityLabel="Play video">
      {poster ? (
        <FeedImage uri={poster} variant="card" recyclingKey={recyclingKey} style={StyleSheet.absoluteFill} />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.fallback]} />
      )}
      <View style={styles.playWrap} pointerEvents="none">
        <View style={styles.play}>
          <Ionicons name="play" size={22} color={AuthColors.white} />
        </View>
      </View>
    </Pressable>
  );
}

export const FeedVideo = memo(FeedVideoInner);

const styles = StyleSheet.create({
  box: {
    overflow: 'hidden',
    backgroundColor: '#111111',
  },
  fallback: {
    backgroundColor: '#1A1A1A',
  },
  playWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  play: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(17,17,17,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
});
