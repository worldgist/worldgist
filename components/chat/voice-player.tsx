import { AuthColors } from '@/constants/auth';
import { formatClock } from '@/lib/media-format';
import { Ionicons } from '@expo/vector-icons';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type VoicePlayerProps = {
  uri: string;
  duration?: number;
};

export function VoicePlayer({ uri, duration = 0 }: VoicePlayerProps) {
  const player = useAudioPlayer({ uri }, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);
  const primed = useRef(false);
  const total = status.duration > 0 ? status.duration : duration;
  const progress = total > 0 ? Math.min(1, status.currentTime / total) : 0;

  useEffect(() => {
    if (status.didJustFinish) {
      void player.seekTo(0);
    }
  }, [player, status.didJustFinish]);

  async function toggle() {
    try {
      if (!primed.current) {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
          shouldPlayInBackground: false,
        });
        primed.current = true;
      }
      if (status.playing) {
        player.pause();
        return;
      }
      if (status.currentTime > 0 && total > 0 && status.currentTime >= total - 0.05) {
        await player.seekTo(0);
      }
      player.play();
    } catch {
      // ignore playback errors (offline / revoked url)
    }
  }

  return (
    <View style={styles.row}>
      <Pressable style={styles.play} onPress={() => void toggle()}>
        <Ionicons name={status.playing ? 'pause' : 'play'} size={16} color={AuthColors.white} />
      </Pressable>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
      <Text style={styles.time}>
        {formatClock(status.playing || status.currentTime > 0 ? status.currentTime : total)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 180,
  },
  play: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(123, 77, 255, 0.2)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: AuthColors.primary,
  },
  time: {
    fontSize: 12,
    fontWeight: '700',
    color: AuthColors.lightMuted,
    fontVariant: ['tabular-nums'],
  },
});
