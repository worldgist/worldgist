import { AuthColors } from '@/constants/auth';
import { StatusUi } from '@/constants/status-ui';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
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

type StatusComposerProps = {
  visible: boolean;
  onClose: () => void;
  onPost: (payload: { text: string; color: string }) => void;
};

export function StatusComposer({ visible, onClose, onPost }: StatusComposerProps) {
  const insets = useSafeAreaInsets();
  const topPad =
    Math.max(insets.top, Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 0 : 0, 16) + 8;
  const bottomPad = Math.max(insets.bottom, 16);
  const [text, setText] = useState('');
  const [colorIndex, setColorIndex] = useState(0);
  const color = StatusUi.backgrounds[colorIndex];
  const canPost = Boolean(text.trim());

  function close() {
    setText('');
    setColorIndex(0);
    onClose();
  }

  function post() {
    if (!canPost) return;
    onPost({ text: text.trim(), color });
    setText('');
    setColorIndex(0);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={close}>
      <View style={[styles.root, { backgroundColor: color }]}>
        <StatusBar style="light" />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.top, { paddingTop: topPad }]}>
            <Pressable onPress={close} style={styles.circle} accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={AuthColors.white} />
            </Pressable>
            <Text style={styles.title}>Text status</Text>
            <View style={styles.circleSpacer} />
          </View>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              placeholder="Type a status"
              placeholderTextColor="rgba(255,255,255,0.55)"
              value={text}
              onChangeText={setText}
              multiline
              autoFocus
              textAlign="center"
              textAlignVertical="center"
              maxLength={700}
            />
          </View>
          <View style={[styles.bottom, { paddingBottom: bottomPad }]}>
            <View style={styles.tools}>
              <Pressable
                style={styles.tool}
                onPress={() => setColorIndex((value) => (value + 1) % StatusUi.backgrounds.length)}
                accessibilityLabel="Change color">
                <Ionicons name="color-palette" size={20} color={AuthColors.white} />
              </Pressable>
              <View style={[styles.swatch, { backgroundColor: color, borderColor: AuthColors.white }]} />
            </View>
            <Pressable
              accessibilityLabel="Post status"
              style={[styles.post, !canPost && styles.postOff]}
              disabled={!canPost}
              onPress={post}>
              <Ionicons name="send" size={22} color={AuthColors.white} />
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
  },
  flex: {
    flex: 1,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  title: {
    color: AuthColors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleSpacer: {
    width: 44,
    height: 44,
  },
  inputWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  input: {
    fontSize: 32,
    fontWeight: '800',
    color: AuthColors.white,
    textAlign: 'center',
    maxHeight: 280,
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tool: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
  },
  post: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postOff: {
    opacity: 0.4,
  },
});
