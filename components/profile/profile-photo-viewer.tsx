import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

export type ProfilePhotoKind = 'avatar' | 'cover';

type ProfilePhotoViewerProps = {
  visible: boolean;
  kind: ProfilePhotoKind;
  uri: string;
  name?: string;
  onClose: () => void;
  onEdit?: () => void;
};

function fallbackTopInset() {
  if (Platform.OS === 'android') return RNStatusBar.currentHeight ?? 24;
  return initialWindowMetrics?.insets.top ?? 47;
}

function ViewerBody({
  kind,
  uri,
  name,
  onClose,
  onEdit,
}: Omit<ProfilePhotoViewerProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const topPad = Math.max(insets.top, fallbackTopInset()) + 4;
  const bottomPad = Math.max(insets.bottom, initialWindowMetrics?.insets.bottom ?? 0, 12);
  const title = kind === 'cover' ? 'Cover photo' : name || 'Profile picture';

  const imageStyle = useMemo(() => {
    if (kind === 'avatar') {
      const size = Math.min(width * 0.88, height * 0.52);
      return { width: size, height: size, borderRadius: size / 2 };
    }
    return {
      width: width - 24,
      height: Math.min(height * 0.62, ((width - 24) * 9) / 16 + 80),
    };
  }, [kind, width, height]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={[styles.top, { paddingTop: topPad, paddingBottom: 8 }]}>
        <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn} accessibilityLabel="Close">
          <Ionicons name="close" size={24} color={AuthColors.white} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {onEdit ? (
          <Pressable onPress={onEdit} hitSlop={12} style={styles.closeBtn} accessibilityLabel="Edit">
            <Ionicons name="create-outline" size={22} color={AuthColors.white} />
          </Pressable>
        ) : (
          <View style={styles.closeSpacer} />
        )}
      </View>

      <View style={[styles.stage, { paddingBottom: bottomPad }]}>
        <Image
          source={{ uri }}
          style={imageStyle}
          contentFit={kind === 'cover' ? 'contain' : 'cover'}
          accessibilityLabel={title}
        />
      </View>
    </View>
  );
}

export function ProfilePhotoViewer({
  visible,
  kind,
  uri,
  name,
  onClose,
  onEdit,
}: ProfilePhotoViewerProps) {
  if (!visible || !uri) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* Modal creates a new native tree — re-provide safe-area or insets are 0 on iOS. */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics ?? undefined}>
        <ViewerBody kind={kind} uri={uri} name={name} onClose={onClose} onEdit={onEdit} />
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  top: {
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeSpacer: {
    width: 44,
    height: 44,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.white,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
});
