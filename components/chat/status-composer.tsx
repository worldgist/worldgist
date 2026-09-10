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
  ScrollView,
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

const FB_BACKGROUNDS = [
  ...StatusUi.backgrounds,
  '#FF7A45',
  '#FA383E',
  '#A33FB5',
  '#2ABBAD',
] as const;

/** Facebook-style text story composer. */
export function StatusComposer({ visible, onClose, onPost }: StatusComposerProps) {
  const insets = useSafeAreaInsets();
  const topPad =
    Math.max(insets.top, Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 0 : 0, 16) + 4;
  const bottomPad = Math.max(insets.bottom, 12);
  const [text, setText] = useState('');
  const [colorIndex, setColorIndex] = useState(0);
  const color = FB_BACKGROUNDS[colorIndex % FB_BACKGROUNDS.length];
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
            <View style={styles.privacyChip}>
              <Ionicons name="earth" size={13} color={AuthColors.white} />
              <Text style={styles.privacyText}>Your story</Text>
            </View>
            <Pressable
              onPress={() => setColorIndex((value) => (value + 1) % FB_BACKGROUNDS.length)}
              style={styles.circle}
              accessibilityLabel="Change background">
              <Ionicons name="color-palette" size={20} color={AuthColors.white} />
            </Pressable>
          </View>

          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              placeholder="Start typing"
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
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.swatches}>
              {FB_BACKGROUNDS.map((swatch, index) => {
                const active = index === colorIndex;
                return (
                  <Pressable
                    key={`${swatch}-${index}`}
                    onPress={() => setColorIndex(index)}
                    style={[
                      styles.swatch,
                      { backgroundColor: swatch },
                      active && styles.swatchOn,
                    ]}
                  />
                );
              })}
            </ScrollView>

            <Pressable
              accessibilityLabel="Share to story"
              style={[styles.shareBtn, !canPost && styles.shareOff]}
              disabled={!canPost}
              onPress={post}>
              <Ionicons name="add-circle" size={20} color={AuthColors.white} />
              <Text style={styles.shareText}>Share to story</Text>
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
    paddingHorizontal: 14,
  },
  privacyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  privacyText: {
    color: AuthColors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  circle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  input: {
    fontSize: 34,
    fontWeight: '800',
    color: AuthColors.white,
    textAlign: 'center',
    maxHeight: 300,
  },
  bottom: {
    gap: 14,
    paddingHorizontal: 14,
    paddingTop: 8,
  },
  swatches: {
    gap: 10,
    paddingVertical: 4,
    alignItems: 'center',
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  swatchOn: {
    borderColor: AuthColors.white,
    borderWidth: 3,
    transform: [{ scale: 1.12 }],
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
  shareOff: {
    opacity: 0.45,
  },
  shareText: {
    color: AuthColors.white,
    fontSize: 16,
    fontWeight: '700',
  },
});
