import { AuthColors } from '@/constants/auth';
import { useEngagement } from '@/context/engagement-context';
import { copyText } from '@/lib/copy-text';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ShareAction = {
  key: string;
  label: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  onPress: () => void | Promise<void>;
};

export function ShareSheet() {
  const insets = useSafeAreaInsets();
  const { shareTarget, closeShare, shareItem, toggleSave, isSaved } = useEngagement();
  const open = Boolean(shareTarget);
  const saved = shareTarget ? isSaved(shareTarget.id) : false;

  async function shareViaApps() {
    if (!shareTarget) return;
    closeShare();
    await shareItem(shareTarget.id, shareTarget.message, { silent: true });
  }

  async function copyLink() {
    if (!shareTarget) return;
    const link = shareTarget.url || shareTarget.message;
    const ok = await copyText(link);
    void Haptics.notificationAsync(
      ok
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Error,
    );
    closeShare();
    Alert.alert(ok ? 'Link copied' : 'Copy failed', ok ? 'Post link copied to clipboard.' : 'Could not copy on this device.');
  }

  function sendInChat() {
    closeShare();
    router.navigate('/');
  }

  function savePost() {
    if (!shareTarget) return;
    toggleSave(shareTarget.id);
    closeShare();
  }

  const actions: ShareAction[] = [
    {
      key: 'share',
      label: 'Share via…',
      subtitle: 'Send with another app',
      icon: 'share-social-outline',
      color: AuthColors.primary,
      onPress: () => void shareViaApps(),
    },
    {
      key: 'copy',
      label: 'Copy link',
      subtitle: 'Copy post link to clipboard',
      icon: 'link-outline',
      color: '#0EA5E9',
      onPress: () => void copyLink(),
    },
    {
      key: 'chat',
      label: 'Send in Chat',
      subtitle: 'Share with a Worldgist chat',
      icon: 'chatbubble-ellipses-outline',
      color: '#22C55E',
      onPress: sendInChat,
    },
    {
      key: 'save',
      label: saved ? 'Unsave post' : 'Save post',
      subtitle: saved ? 'Remove from your saved items' : 'Save for later',
      icon: saved ? 'bookmark' : 'bookmark-outline',
      color: '#F59E0B',
      onPress: savePost,
    },
  ];

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={closeShare}>
      <View style={styles.flex}>
        <Pressable style={styles.overlay} onPress={closeShare} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.grabber} />
          <Text style={styles.title}>Share</Text>
          {shareTarget?.title ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {shareTarget.title}
            </Text>
          ) : null}

          {actions.map((action) => (
            <Pressable
              key={action.key}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              onPress={() => void action.onPress()}>
              <View style={[styles.iconWrap, { backgroundColor: `${action.color}22` }]}>
                <Ionicons name={action.icon} size={22} color={action.color} />
              </View>
              <View style={styles.copy}>
                <Text style={styles.rowTitle}>{action.label}</Text>
                <Text style={styles.rowSub}>{action.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={AuthColors.lightMuted} />
            </Pressable>
          ))}

          <Pressable onPress={closeShare} style={styles.cancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    backgroundColor: AuthColors.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingTop: 8,
    paddingHorizontal: 12,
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
    textAlign: 'center',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: AuthColors.lightMuted,
    textAlign: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  rowPressed: {
    backgroundColor: AuthColors.lightFill,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  rowSub: {
    marginTop: 2,
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  cancel: {
    marginTop: 6,
    marginBottom: 4,
    height: 48,
    borderRadius: 12,
    backgroundColor: AuthColors.lightFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
});
