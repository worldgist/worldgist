import { AuthColors } from '@/constants/auth';
import type { DeleteScope } from '@/context/chat-moderation-context';
import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

const DANGER = '#E11D48';

type DeleteConversationSheetProps = {
  visible: boolean;
  name: string;
  group?: boolean;
  onClose: () => void;
  onDelete: (scope: DeleteScope) => void;
};

export function DeleteConversationSheet({
  visible,
  name,
  group,
  onClose,
  onDelete,
}: DeleteConversationSheetProps) {
  const everyoneLabel = group ? 'Delete for everyone' : `Delete for me and ${name}`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.iconWrap}>
            <Ionicons name="trash-outline" size={26} color={DANGER} />
          </View>
          <Text style={styles.title}>Delete conversation?</Text>
          <Text style={styles.sub}>
            {group
              ? `Choose who should lose this group chat with ${name}.`
              : `Choose who should lose this chat with ${name}. You can cancel if you change your mind.`}
          </Text>

          <Pressable
            style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            onPress={() => {
              onDelete('me');
              onClose();
            }}>
            <View style={styles.actionCopy}>
              <Text style={styles.actionTitle}>Delete for me</Text>
              <Text style={styles.actionSub}>Removes the chat only from this device.</Text>
            </View>
            <Ionicons name="person-outline" size={18} color={DANGER} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            onPress={() => {
              onDelete('everyone');
              onClose();
            }}>
            <View style={styles.actionCopy}>
              <Text style={styles.actionTitle}>{everyoneLabel}</Text>
              <Text style={styles.actionSub}>
                {group
                  ? 'Removes this chat for you and other members.'
                  : `Removes this chat for you and ${name}.`}
              </Text>
            </View>
            <Ionicons name="people-outline" size={18} color={DANGER} />
          </Pressable>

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
    backgroundColor: 'rgba(12, 10, 20, 0.45)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: AuthColors.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFE4EA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  sub: {
    marginTop: 6,
    marginBottom: 14,
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: AuthColors.lightBorder,
    marginBottom: 10,
  },
  actionPressed: {
    backgroundColor: '#FFF1F3',
    borderColor: '#FECDD3',
  },
  actionCopy: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: DANGER,
  },
  actionSub: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 18,
    color: AuthColors.lightMuted,
  },
  cancel: {
    marginTop: 4,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AuthColors.lightFill,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
});
