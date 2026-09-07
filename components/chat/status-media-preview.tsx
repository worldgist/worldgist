import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type StatusMediaDraft = {
  type: 'image' | 'video';
  uri: string;
  duration?: number;
};

type StatusMediaPreviewProps = {
  visible: boolean;
  draft: StatusMediaDraft | null;
  index?: number;
  total?: number;
  posting?: boolean;
  onClose: () => void;
  onSend: (caption: string) => void;
};

function PreviewVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer({ uri }, (instance) => {
    instance.loop = true;
    instance.muted = true;
    instance.play();
  });

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      nativeControls={false}
      contentFit="cover"
      pointerEvents="none"
    />
  );
}

export function StatusMediaPreview({
  visible,
  draft,
  index = 0,
  total = 1,
  posting = false,
  onClose,
  onSend,
}: StatusMediaPreviewProps) {
  const insets = useSafeAreaInsets();
  const topPad =
    Math.max(insets.top, Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 0 : 0, 12) + 8;
  const [caption, setCaption] = useState('');

  useEffect(() => {
    if (!visible) {
      setCaption('');
      return;
    }
    setCaption('');
  }, [draft?.uri, visible]);

  function close() {
    if (posting) return;
    setCaption('');
    onClose();
  }

  function send() {
    if (posting || !draft) return;
    onSend(caption.trim());
  }

  const counterLabel = total > 1 ? `${index + 1} of ${total}` : null;

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={close}>
      <View style={styles.root}>
        <StatusBar style="light" />
        {draft ? (
          draft.type === 'video' ? (
            <PreviewVideo uri={draft.uri} />
          ) : (
            <Image source={{ uri: draft.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
          )
        ) : null}
        <View style={styles.scrim} pointerEvents="none" />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}>
          <View style={[styles.top, { paddingTop: topPad }]}>
            <Pressable
              onPress={close}
              style={styles.circle}
              accessibilityLabel="Close"
              disabled={posting}>
              <Ionicons name="close" size={24} color={AuthColors.white} />
            </Pressable>
            {counterLabel ? <Text style={styles.counter}>{counterLabel}</Text> : <View style={styles.circleSpacer} />}
            <View style={styles.circleSpacer} />
          </View>

          <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.captionRow}>
              <TextInput
                value={caption}
                onChangeText={setCaption}
                placeholder="Add a caption…"
                placeholderTextColor="rgba(255,255,255,0.65)"
                style={styles.captionInput}
                multiline
                maxLength={700}
                editable={!posting}
              />
              <Pressable
                accessibilityLabel="Post status"
                style={[styles.send, posting && styles.sendDisabled]}
                disabled={posting || !draft}
                onPress={send}>
                {posting ? (
                  <ActivityIndicator color={AuthColors.white} />
                ) : (
                  <Ionicons name="send" size={22} color={AuthColors.white} />
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
  flex: {
    flex: 1,
    justifyContent: 'space-between',
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.12)',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  counter: {
    color: AuthColors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleSpacer: {
    width: 44,
    height: 44,
  },
  bottom: {
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  captionRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    backgroundColor: 'rgba(0,0,0,0.42)',
    borderRadius: 28,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
    minHeight: 52,
  },
  captionInput: {
    flex: 1,
    color: AuthColors.white,
    fontSize: 16,
    lineHeight: 22,
    maxHeight: 120,
    paddingVertical: 6,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: {
    opacity: 0.7,
  },
});
