import { XColors } from '@/constants/x-ui';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type ProfilePhotoKind = 'avatar' | 'cover';

type ProfilePhotoViewerProps = {
  visible: boolean;
  kind: ProfilePhotoKind;
  uri: string;
  name?: string;
  onClose: () => void;
};

export function ProfilePhotoViewer({ visible, kind, uri, name, onClose }: ProfilePhotoViewerProps) {
  if (!visible) return null;

  const title = kind === 'cover' ? 'Cover photo' : name || 'Profile photo';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar style="light" />
        <SafeAreaView style={styles.top} edges={['top']}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn} accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={XColors.background} />
          </Pressable>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.closeSpacer} />
        </SafeAreaView>

        <View style={styles.stage}>
          <Image
            source={{ uri }}
            style={[styles.image, kind === 'avatar' && styles.avatarImage]}
            contentFit="contain"
            accessibilityLabel={title}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 8,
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
    color: XColors.background,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingBottom: 24,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  avatarImage: {
    maxWidth: 360,
    maxHeight: 360,
    aspectRatio: 1,
  },
});
