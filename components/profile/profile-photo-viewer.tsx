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

/** iOS Modal trees often report insets.top = 0; never treat 0 as a real inset. */
function resolveTopInset(insetTop: number) {
  if (insetTop > 0) return insetTop;
  const metricTop = initialWindowMetrics?.insets.top ?? 0;
  if (metricTop > 0) return metricTop;
  if (Platform.OS === 'android') return RNStatusBar.currentHeight ?? 24;
  // Notch / Dynamic Island devices — keep controls below the status area.
  return 59;
}

function resolveBottomInset(insetBottom: number) {
  if (insetBottom > 0) return insetBottom;
  const metricBottom = initialWindowMetrics?.insets.bottom ?? 0;
  if (metricBottom > 0) return metricBottom;
  return Platform.OS === 'ios' ? 20 : 12;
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
  const topPad = resolveTopInset(insets.top) + 8;
  const bottomPad = resolveBottomInset(insets.bottom) + 8;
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
      <View style={[styles.top, { paddingTop: topPad, paddingBottom: 10 }]}>
        <Pressable
          onPress={onClose}
          hitSlop={16}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Go back">
          <Ionicons
            name={Platform.OS === 'ios' ? 'chevron-back' : 'arrow-back'}
            size={28}
            color={AuthColors.white}
          />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {onEdit ? (
          <Pressable
            onPress={onEdit}
            hitSlop={16}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Edit">
            <Ionicons name="create-outline" size={22} color={AuthColors.white} />
          </Pressable>
        ) : (
          <View style={styles.closeSpacer} />
        )}
      </View>

      <Pressable style={[styles.stage, { paddingBottom: bottomPad }]} onPress={onClose}>
        <Image
          source={{ uri }}
          style={imageStyle}
          contentFit={kind === 'cover' ? 'contain' : 'cover'}
          accessibilityLabel={title}
        />
      </Pressable>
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
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      presentationStyle="overFullScreen">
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
    zIndex: 4,
    elevation: 4,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  closeBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeSpacer: {
    width: 48,
    height: 48,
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
