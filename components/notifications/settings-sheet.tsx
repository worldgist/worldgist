import { AuthColors } from '@/constants/auth';
import { NOTIFICATION_PREFS } from '@/constants/notifications';
import { useNotifications } from '@/context/notifications-context';
import { Modal, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type NotificationSettingsSheetProps = {
  visible: boolean;
  onClose: () => void;
};

export function NotificationSettingsSheet({ visible, onClose }: NotificationSettingsSheetProps) {
  const insets = useSafeAreaInsets();
  const { prefs, togglePref } = useNotifications();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
          onPress={() => {}}>
          <View style={styles.handle} />
          <Text style={styles.title}>Notification settings</Text>
          <Text style={styles.subtitle}>
            Messages control chat push banners. Other toggles filter your notification bell.
          </Text>
          {NOTIFICATION_PREFS.map((item) => (
            <View key={item.key} style={styles.row}>
              <View style={styles.copy}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.itemSub}>{item.subtitle}</Text>
              </View>
              <Switch
                value={prefs[item.key]}
                onValueChange={() => togglePref(item.key)}
                trackColor={{ false: AuthColors.lightBorder, true: AuthColors.primaryMuted }}
                thumbColor={prefs[item.key] ? AuthColors.primary : AuthColors.white}
              />
            </View>
          ))}
          <Pressable onPress={onClose} style={styles.done}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: AuthColors.overlay,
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
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  subtitle: {
    marginTop: 4,
    marginBottom: 12,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  itemSub: {
    marginTop: 2,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  done: {
    marginTop: 16,
    height: 48,
    borderRadius: 24,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: {
    fontSize: 16,
    fontWeight: '800',
    color: AuthColors.white,
  },
});
