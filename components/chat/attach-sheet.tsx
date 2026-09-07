import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

type AttachSheetProps = {
  visible: boolean;
  onClose: () => void;
  onCamera: () => void;
  onPhotos: () => void;
  onVideo: () => void;
  onDocument: () => void;
  onVoice?: () => void;
};

const ITEMS = [
  { key: 'file', label: 'Document', icon: 'document' as const, color: '#5157AE', action: 'onDocument' as const },
  { key: 'camera', label: 'Camera', icon: 'camera' as const, color: '#D3396D', action: 'onCamera' as const },
  { key: 'photos', label: 'Gallery', icon: 'image' as const, color: '#BF59CF', action: 'onPhotos' as const },
  { key: 'voice', label: 'Audio', icon: 'headset' as const, color: '#F78C34', action: 'onVoice' as const },
  { key: 'video', label: 'Video', icon: 'videocam' as const, color: '#E2574C', action: 'onVideo' as const },
] as const;

export function AttachSheet({
  visible,
  onClose,
  onCamera,
  onPhotos,
  onVideo,
  onDocument,
  onVoice,
}: AttachSheetProps) {
  const handlers = { onCamera, onPhotos, onVideo, onDocument, onVoice };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.grid}>
            {ITEMS.map((item) => {
              const handler = handlers[item.action];
              if (!handler) return null;
              return (
                <Pressable
                  key={item.key}
                  style={styles.item}
                  onPress={() => {
                    onClose();
                    setTimeout(() => handler(), 280);
                  }}>
                  <View style={[styles.icon, { backgroundColor: item.color }]}>
                    <Ionicons name={item.icon} size={24} color={AuthColors.white} />
                  </View>
                  <Text style={styles.label}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    marginHorizontal: 10,
    marginBottom: 72,
    backgroundColor: '#F7F8FA',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 18,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  item: {
    width: '25%',
    alignItems: 'center',
    marginBottom: 18,
  },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: AuthColors.lightMuted,
  },
});
