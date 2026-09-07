import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type CreateAction = 'post' | 'media' | 'camera' | 'poll' | 'event';

type CreateSheetProps = {
  visible: boolean;
  onClose: () => void;
  onSelect: (action: CreateAction) => void;
};

const ITEMS: {
  action: CreateAction;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    action: 'post',
    title: 'Create Post',
    subtitle: 'Share thoughts, news or updates',
    icon: 'create-outline',
  },
  {
    action: 'media',
    title: 'Photo / Video',
    subtitle: 'Upload photos or videos from gallery',
    icon: 'image-outline',
  },
  {
    action: 'camera',
    title: 'Take Photo / Video',
    subtitle: 'Capture and share a moment',
    icon: 'camera-outline',
  },
  {
    action: 'poll',
    title: 'Poll',
    subtitle: 'Ask a question and get opinions',
    icon: 'bar-chart-outline',
  },
  {
    action: 'event',
    title: 'Event',
    subtitle: 'Create or share an event',
    icon: 'calendar-outline',
  },
];

export function CreateSheet({ visible, onClose, onSelect }: CreateSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
          onPress={() => {}}>
          <View style={styles.handle} />
          <Text style={styles.title}>Create New</Text>
          {ITEMS.map((item) => (
            <Pressable
              key={item.action}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              onPress={() => onSelect(item.action)}>
              <View style={styles.iconWrap}>
                <Ionicons name={item.icon} size={22} color={AuthColors.primary} />
              </View>
              <View style={styles.copy}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.itemSub}>{item.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={AuthColors.lightMuted} />
            </Pressable>
          ))}
          <Pressable onPress={onClose} style={styles.cancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: AuthColors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: AuthColors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: AuthColors.lightBorder,
    marginBottom: 14,
  },
  title: {
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '800',
    color: AuthColors.lightText,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    borderRadius: 14,
  },
  rowPressed: {
    backgroundColor: AuthColors.lightCard,
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  itemSub: {
    marginTop: 2,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  cancel: {
    marginTop: 10,
    height: 52,
    borderRadius: 26,
    backgroundColor: AuthColors.lightFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
});
