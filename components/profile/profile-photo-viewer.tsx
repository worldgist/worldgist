import { AuthColors } from '@/constants/auth';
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
  onEdit?: () => void;
};

export function ProfilePhotoViewer({
  visible,
  kind,
  uri,
  name,
  onClose,
  onEdit,
}: ProfilePhotoViewerProps) {
  if (!visible) return null;

  const title = kind === 'cover' ? 'Cover photo' : name || 'Profile picture';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar style="light" />
        <SafeAreaView style={styles.top} edges={['top']}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn} accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={AuthColors.white} />
          </Pressable>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {onEdit ? (
            <Pressable onPress={onEdit} hitSlop={10} style={styles.closeBtn} accessibilityLabel="Edit">
              <Ionicons name="create-outline" size={22} color={AuthColors.white} />
            </Pressable>
          ) : (
            <View style={styles.closeSpacer} />
          )}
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
    color: AuthColors.white,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  image: {
    width: '100%',
    height: '78%',
  },
  avatarImage: {
    width: '88%',
    aspectRatio: 1,
    height: undefined,
    borderRadius: 999,
  },
});
