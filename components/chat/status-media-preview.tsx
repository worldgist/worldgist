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

/** Facebook-style media story preview before posting. */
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
        <View style={styles.scrimTop} pointerEvents="none" />
        <View style={styles.scrimBottom} pointerEvents="none" />

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.top, { paddingTop: topPad }]}>
            <Pressable
              onPress={close}
              style={styles.circle}
              accessibilityLabel="Close"
              disabled={posting}>
              <Ionicons name="close" size={24} color={AuthColors.white} />
            </Pressable>
            <View style={styles.topCenter}>
              <View style={styles.privacyChip}>
                <Ionicons name="earth" size={13} color={AuthColors.white} />
                <Text style={styles.privacyText}>Your story</Text>
              </View>
              {counterLabel ? <Text style={styles.counter}>{counterLabel}</Text> : null}
            </View>
            <View style={styles.circleSpacer} />
          </View>

          <View style={styles.spacer} />

          <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 14) }]}>
            <TextInput
              value={caption}
              onChangeText={setCaption}
              placeholder="Say something about this story…"
              placeholderTextColor="rgba(255,255,255,0.7)"
              style={styles.captionInput}
              multiline
              maxLength={700}
              editable={!posting}
            />

            <Pressable
              accessibilityLabel="Share to story"
              style={[styles.shareBtn, posting && styles.shareDisabled]}
              disabled={posting || !draft}
              onPress={send}>
              {posting ? (
                <ActivityIndicator color={AuthColors.white} />
              ) : (
                <>
                  <Ionicons name="add-circle" size={20} color={AuthColors.white} />
                  <Text style={styles.shareText}>
                    {total > 1 && index < total - 1 ? 'Share & next' : 'Share to story'}
                  </Text>
                </>
              )}
            </Pressable>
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
  },
  scrimTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 140,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  scrimBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 220,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  topCenter: {
    alignItems: 'center',
    gap: 6,
  },
  privacyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  privacyText: {
    color: AuthColors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  counter: {
    color: AuthColors.white,
    fontSize: 13,
    fontWeight: '600',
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
  spacer: {
    flex: 1,
  },
  bottom: {
    paddingHorizontal: 14,
    gap: 12,
  },
  captionInput: {
    minHeight: 48,
    maxHeight: 110,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    color: AuthColors.white,
    fontSize: 16,
    lineHeight: 22,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  shareBtn: {
    height: 48,
    borderRadius: 10,
    backgroundColor: AuthColors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  shareDisabled: {
    opacity: 0.75,
  },
  shareText: {
    color: AuthColors.white,
    fontSize: 16,
    fontWeight: '700',
  },
});
