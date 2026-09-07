import { AuthColors } from '@/constants/auth';
import { ChatUi } from '@/constants/chat-ui';
import { formatClock } from '@/lib/media-format';
import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useEffect, useRef } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

export type VoiceNotePayload = {
  uri: string;
  duration: number;
  mimeType: string;
  fileName: string;
};

type VoiceRecorderProps = {
  onSend: (note: VoiceNotePayload) => void;
  onCancel: () => void;
};

function voiceMimeFromUri(uri: string) {
  const clean = uri.split('?')[0]?.toLowerCase() ?? '';
  if (clean.endsWith('.webm')) return 'audio/webm';
  if (clean.endsWith('.3gp') || clean.endsWith('.3gpp')) return 'audio/3gpp';
  if (clean.endsWith('.wav')) return 'audio/wav';
  if (clean.endsWith('.mp3')) return 'audio/mpeg';
  if (clean.endsWith('.aac')) return 'audio/aac';
  return 'audio/mp4';
}

function voiceFileName(uri: string) {
  const match = uri.split('?')[0]?.match(/[^/]+\.[a-z0-9]+$/i);
  if (match?.[0]) return match[0];
  return Platform.OS === 'web' ? 'voice.webm' : 'voice.m4a';
}

async function unlockPlaybackMode() {
  try {
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });
  } catch {
    // ignore
  }
}

export function VoiceRecorder({ onSend, onCancel }: VoiceRecorderProps) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 200);
  const onSendRef = useRef(onSend);
  const onCancelRef = useRef(onCancel);
  const startedRef = useRef(false);
  const doneRef = useRef(false);
  const durationRef = useRef(0);

  onSendRef.current = onSend;
  onCancelRef.current = onCancel;

  useEffect(() => {
    durationRef.current = Math.max(durationRef.current, state.durationMillis);
  }, [state.durationMillis]);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const permission = await requestRecordingPermissionsAsync();
        if (!active) return;
        if (!permission.granted) {
          Alert.alert('Microphone', 'Allow microphone access to record voice notes.');
          doneRef.current = true;
          onCancelRef.current();
          return;
        }
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
          shouldPlayInBackground: false,
        });
        if (!active) return;
        await recorder.prepareToRecordAsync();
        if (!active) return;
        recorder.record();
        startedRef.current = true;
      } catch {
        if (!active) return;
        Alert.alert('Voice note', 'Could not start recording.');
        doneRef.current = true;
        await unlockPlaybackMode();
        onCancelRef.current();
      }
    })();

    return () => {
      active = false;
      if (doneRef.current) return;
      try {
        if (startedRef.current && recorder.isRecording) {
          void Promise.resolve(recorder.stop())
            .catch(() => undefined)
            .finally(() => {
              void unlockPlaybackMode();
            });
        } else {
          void unlockPlaybackMode();
        }
      } catch {
        void unlockPlaybackMode();
      }
    };
    // Start once for this mount. Restarting on recorder identity changes crashes expo-audio.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function finish(send: boolean) {
    if (doneRef.current) return;
    doneRef.current = true;
    const trackedMs = Math.max(state.durationMillis, durationRef.current);
    try {
      if (recorder.isRecording) {
        await recorder.stop();
      }
    } catch {
      // already stopped
    }
    await unlockPlaybackMode();
    const uri = recorder.uri;
    const seconds = Math.max(0, Math.round(trackedMs / 1000));
    if (send && uri && seconds >= 1) {
      onSendRef.current({
        uri,
        duration: seconds,
        mimeType: voiceMimeFromUri(uri),
        fileName: voiceFileName(uri),
      });
      return;
    }
    if (send && uri && seconds < 1) {
      Alert.alert('Voice note', 'Hold a little longer to record.');
    }
    onCancelRef.current();
  }

  const seconds = state.durationMillis / 1000;

  return (
    <View style={styles.bar}>
      <Pressable style={styles.trash} onPress={() => void finish(false)} accessibilityLabel="Cancel voice note">
        <Ionicons name="trash-outline" size={20} color="#EF4444" />
      </Pressable>
      <View style={styles.center}>
        <Text style={styles.label}>{state.isRecording ? 'Recording…' : 'Finishing…'}</Text>
        <View style={styles.wave}>
          {Array.from({ length: 18 }).map((_, index) => (
            <View
              key={index}
              style={[
                styles.barBit,
                {
                  height: 8 + Math.abs(Math.sin(seconds * 6 + index)) * 16,
                  opacity: state.isRecording ? 1 : 0.4,
                },
              ]}
            />
          ))}
        </View>
      </View>
      <Text style={styles.time}>{formatClock(seconds)}</Text>
      <Pressable style={styles.send} onPress={() => void finish(true)} accessibilityLabel="Send voice note">
        <Ionicons name="send" size={16} color={AuthColors.white} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: AuthColors.white,
    minHeight: 60,
  },
  trash: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#EF4444',
    marginBottom: 4,
  },
  wave: {
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  barBit: {
    width: 3,
    borderRadius: 2,
    backgroundColor: ChatUi.composerSend,
  },
  time: {
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
    color: AuthColors.lightText,
    width: 48,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: ChatUi.composerSend,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
