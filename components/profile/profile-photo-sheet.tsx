import { AuthColors } from '@/constants/auth';
import type { ProfilePhotoKind } from '@/components/profile/profile-photo-editor';
import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type SheetAction = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  destructive?: boolean;
  onPress: () => void;
};

type ProfilePhotoSheetProps = {
  visible: boolean;
  kind: ProfilePhotoKind;
  hasPhoto: boolean;
  onClose: () => void;
  onUpload: () => void;
  onCamera: () => void;
  onView?: () => void;
  onRemove?: () => void;
};

/** Facebook-style bottom sheet for updating cover / profile photos. */
export function ProfilePhotoSheet({
  visible,
  kind,
  hasPhoto,
  onClose,
  onUpload,
  onCamera,
  onView,
  onRemove,
}: ProfilePhotoSheetProps) {
  const insets = useSafeAreaInsets();
  const isCover = kind === 'cover';
  const title = isCover ? 'Edit cover photo' : 'Update profile picture';

  const actions: SheetAction[] = [
    {
      key: 'upload',
      label: isCover ? 'Upload photo' : 'Choose profile picture',
      icon: 'images-outline',
      onPress: onUpload,
    },
    {
      key: 'camera',
      label: 'Take photo',
      icon: 'camera-outline',
      onPress: onCamera,
    },
  ];

  if (hasPhoto && onView) {
    actions.push({
      key: 'view',
      label: isCover ? 'View cover photo' : 'View profile picture',
      icon: 'eye-outline',
      onPress: onView,
    });
  }

  if (hasPhoto && onRemove) {
    actions.push({
      key: 'remove',
      label: isCover ? 'Remove cover photo' : 'Remove profile picture',
      icon: 'trash-outline',
      destructive: true,
      onPress: onRemove,
    });
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 14) }]}
          onPress={(e) => e.stopPropagation()}>
          <View style={styles.grabber} />
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub}>
            {isCover
              ? 'Your cover photo is public and shows at the top of your profile.'
              : 'Your profile picture is public and helps friends recognize you.'}
          </Text>

          {actions.map((action) => (
            <Pressable
              key={action.key}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              onPress={() => {
                onClose();
                setTimeout(action.onPress, 220);
              }}>
              <View style={[styles.icon, action.destructive && styles.iconDanger]}>
                <Ionicons
                  name={action.icon}
                  size={20}
                  color={action.destructive ? '#E41E3F' : AuthColors.lightText}
                />
              </View>
              <Text style={[styles.rowLabel, action.destructive && styles.rowDanger]}>
                {action.label}
              </Text>
            </Pressable>
          ))}

          <Pressable style={styles.cancel} onPress={onClose}>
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
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: AuthColors.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D0D3D9',
    marginBottom: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: AuthColors.lightText,
    paddingHorizontal: 12,
  },
  sub: {
    marginTop: 4,
    marginBottom: 10,
    paddingHorizontal: 12,
    fontSize: 13,
    lineHeight: 18,
    color: '#65676B',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
  },
  rowPressed: {
    backgroundColor: '#F2F3F5',
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E4E6EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDanger: {
    backgroundColor: '#FDE8EC',
  },
  rowLabel: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  rowDanger: {
    color: '#E41E3F',
  },
  cancel: {
    marginTop: 4,
    marginHorizontal: 8,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#E4E6EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
});
