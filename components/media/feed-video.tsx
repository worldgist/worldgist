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

function isImagePoster(uri?: string) {
  if (!uri) return false;
  const lower = uri.toLowerCase().split('?')[0];
  if (/\.(mp4|mov|m4v|webm|m3u8)$/.test(lower)) return false;
  return true;
}

function FeedVideoInner({ uri, poster, recyclingKey, style }: FeedVideoProps) {
  const [active, setActive] = useState(false);
  const showPoster = isImagePoster(poster);

  if (active) {
    return (
      <InlineVideo
        uri={uri}
        style={[styles.frame, style]}
        autoPlay
        userInitiated
        defaultMuted={false}
      />
    );
  }

  return (
    <Pressable
      onPress={(event) => {
        // Prevent parent feed/card navigation from stealing the play tap.
        event.stopPropagation?.();
        setActive(true);
      }}
      style={[styles.frame, styles.box, style]}
      accessibilityLabel="Play video">
      {showPoster ? (
        <FeedImage
          uri={poster!}
          variant="card"
          recyclingKey={recyclingKey}
          style={StyleSheet.absoluteFill}
        />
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
  frame: {
    width: '100%',
    aspectRatio: 16 / 9,
    minHeight: 200,
  },
  box: {
    overflow: 'hidden',
    backgroundColor: '#111111',
  },
  fallback: {
    backgroundColor: '#1A1A1A',
  },
  playWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  play: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
  },
});
