import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Modal, Platform, Pressable, StatusBar as RNStatusBar, StyleSheet, Text, View } from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

export type ProfilePhotoKind = 'avatar' | 'cover';

type ProfilePhotoEditorProps = {
  visible: boolean;
  kind: ProfilePhotoKind;
  uri: string;
  saving?: boolean;
  onCancel: () => void;
  onSave: () => void;
};

function resolveTopInset(insetTop: number) {
  if (insetTop > 0) return insetTop;
  const metricTop = initialWindowMetrics?.insets.top ?? 0;
  if (metricTop > 0) return metricTop;
  if (Platform.OS === 'android') return RNStatusBar.currentHeight ?? 24;
  return 59;
}

function EditorBody({
  kind,
  uri,
  saving,
  onCancel,
  onSave,
}: Omit<ProfilePhotoEditorProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const isCover = kind === 'cover';
  const title = isCover ? 'Edit cover photo' : 'Edit profile picture';
  const topPad = resolveTopInset(insets.top) + 8;

  return (
    <View style={[styles.root, { paddingTop: topPad }]}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Pressable onPress={onCancel} style={styles.headerBtn} disabled={saving} hitSlop={16}>
          <Ionicons
            name={Platform.OS === 'ios' ? 'chevron-back' : 'close'}
            size={Platform.OS === 'ios' ? 28 : 24}
            color={AuthColors.white}
          />
        </Pressable>
        <Text style={styles.title}>{title}</Text>
        <Pressable
          onPress={onSave}
          style={[styles.saveBtn, saving && styles.saveOff]}
          disabled={saving}
          hitSlop={12}>
          {saving ? (
            <ActivityIndicator color={AuthColors.white} size="small" />
          ) : (
            <Text style={styles.saveText}>Save</Text>
          )}
        </Pressable>
      </View>

      <View style={styles.stage}>
        {isCover ? (
          <View style={styles.coverFrame}>
            <Image source={{ uri }} style={styles.coverImage} contentFit="cover" />
            <Text style={styles.hint}>Drag to reposition · Pinch to zoom</Text>
          </View>
        ) : (
          <View style={styles.avatarStage}>
            <View style={styles.avatarRing}>
              <Image source={{ uri }} style={styles.avatarImage} contentFit="cover" />
            </View>
            <Text style={styles.hint}>Make sure your face is centered</Text>
          </View>
        )}
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.tip}>
          <Ionicons name="information-circle" size={18} color="#B0B3B8" />
          <Text style={styles.tipText}>
            {isCover
              ? 'Your cover photo is public and shows at the top of your profile.'
              : 'Your profile picture is public and helps people recognize you.'}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** Facebook-style preview before saving a new profile or cover photo. */
export function ProfilePhotoEditor({
  visible,
  kind,
  uri,
  saving,
  onCancel,
  onSave,
}: ProfilePhotoEditorProps) {
  if (!visible || !uri) return null;

  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={onCancel}
      statusBarTranslucent
      presentationStyle="fullScreen">
      <SafeAreaProvider initialMetrics={initialWindowMetrics ?? undefined}>
        <EditorBody kind={kind} uri={uri} saving={saving} onCancel={onCancel} onSave={onSave} />
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#18191A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  headerBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '700',
    color: AuthColors.white,
  },
  saveBtn: {
    minWidth: 64,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveOff: {
    opacity: 0.7,
  },
  saveText: {
    color: AuthColors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
  },
  coverFrame: {
    width: '100%',
    aspectRatio: 16 / 7,
    backgroundColor: '#3A3B3C',
    overflow: 'hidden',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  avatarStage: {
    alignItems: 'center',
    gap: 18,
  },
  avatarRing: {
    width: 260,
    height: 260,
    borderRadius: 130,
    overflow: 'hidden',
    borderWidth: 4,
    borderColor: AuthColors.white,
    backgroundColor: '#3A3B3C',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  hint: {
    marginTop: 14,
    textAlign: 'center',
    color: '#B0B3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  tip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#242526',
    borderRadius: 12,
    padding: 12,
  },
  tipText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: '#B0B3B8',
  },
});
