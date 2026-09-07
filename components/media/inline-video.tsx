import { AuthColors } from '@/constants/auth';
import { AppSettingsContext } from '@/context/app-settings-context';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useContext, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type InlineVideoProps = {
  uri: string;
  style?: StyleProp<ViewStyle>;
  autoPlay?: boolean;
  /** User explicitly chose to play — bypasses save-data autoplay block. */
  userInitiated?: boolean;
  compact?: boolean;
  onExpand?: () => void;
};

export function InlineVideo({ uri, style, autoPlay = true, userInitiated = false, compact, onExpand }: InlineVideoProps) {
  const settings = useContext(AppSettingsContext)?.settings;
  const saveData = Boolean(settings?.saveData);
  const startPlaying = autoPlay && (userInitiated || !saveData);
  const player = useVideoPlayer({ uri }, (instance) => {
    instance.loop = true;
    instance.muted = true;
    if (startPlaying) instance.play();
    else instance.pause();
  });
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(startPlaying);

  useEffect(() => {
    const sub = player.addListener('playingChange', ({ isPlaying }) => {
      setPlaying(isPlaying);
    });
    return () => sub.remove();
  }, [player]);

  function togglePlay() {
    if (playing) {
      player.pause();
      return;
    }
    player.play();
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    player.muted = next;
    if (next === false && !playing) player.play();
  }

  return (
    <View style={[styles.box, compact && styles.compact, style]}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        nativeControls={false}
        contentFit="cover"
        pointerEvents="none"
      />
      <Pressable style={StyleSheet.absoluteFill} onPress={togglePlay} />
      {!playing ? (
        <View style={styles.playWrap} pointerEvents="none">
          <View style={[styles.play, compact && styles.playSm]}>
            <Ionicons name="play" size={compact ? 14 : 22} color={AuthColors.white} />
          </View>
        </View>
      ) : null}
      {compact ? null : (
        <Pressable onPress={toggleMute} hitSlop={6} style={styles.mute}>
          <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={14} color={AuthColors.white} />
        </Pressable>
      )}
      {onExpand ? (
        <Pressable onPress={onExpand} hitSlop={6} style={styles.expand}>
          <Ionicons name="expand-outline" size={14} color={AuthColors.white} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    overflow: 'hidden',
    backgroundColor: '#111111',
  },
  compact: {
    overflow: 'hidden',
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
  playSm: {
    width: 28,
    height: 28,
    borderRadius: 14,
    paddingLeft: 2,
  },
  mute: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(17,17,17,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  expand: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(17,17,17,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
