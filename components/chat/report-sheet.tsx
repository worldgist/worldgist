import { AuthColors } from '@/constants/auth';
import { REPORT_REASONS, type ReportReason } from '@/context/chat-moderation-context';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

type ReportSheetProps = {
  visible: boolean;
  name: string;
  group?: boolean;
  onClose: () => void;
  onSubmit: (reason: ReportReason, alsoBlock: boolean) => void;
};

export function ReportSheet({ visible, name, group, onClose, onSubmit }: ReportSheetProps) {
  const [reason, setReason] = useState<ReportReason>('spam');
  const [alsoBlock, setAlsoBlock] = useState(true);

  function close() {
    setReason('spam');
    setAlsoBlock(true);
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.overlay} onPress={close}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>{group ? 'Report group' : 'Report user'}</Text>
          <Text style={styles.sub}>
            Tell Worldgist why you are reporting {name}. This stays private.
          </Text>
          {REPORT_REASONS.map((item) => {
            const on = item.id === reason;
            return (
              <Pressable
                key={item.id}
                onPress={() => setReason(item.id)}
                style={[styles.row, on && styles.rowOn]}>
                <View style={[styles.radio, on && styles.radioOn]}>
                  {on ? <View style={styles.radioDot} /> : null}
                </View>
                <Text style={styles.rowLabel}>{item.label}</Text>
              </Pressable>
            );
          })}
          <Pressable onPress={() => setAlsoBlock((value) => !value)} style={styles.blockRow}>
            <Ionicons
              name={alsoBlock ? 'checkbox' : 'square-outline'}
              size={22}
              color={alsoBlock ? AuthColors.primary : AuthColors.lightMuted}
            />
            <Text style={styles.blockLabel}>
              {group ? `Also leave ${name}` : `Also block ${name}`}
            </Text>
          </Pressable>
          <Pressable
            style={styles.submit}
            onPress={() => {
              onSubmit(reason, alsoBlock);
              close();
            }}>
            <Text style={styles.submitText}>Submit report</Text>
          </Pressable>
          <Pressable onPress={close} style={styles.cancel}>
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  rowOn: {
    backgroundColor: AuthColors.primarySoft,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: AuthColors.lightBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: {
    borderColor: AuthColors.primary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: AuthColors.primary,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  blockRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  blockLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  submit: {
    marginTop: 8,
    height: 48,
    borderRadius: 14,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    color: AuthColors.white,
    fontSize: 16,
    fontWeight: '800',
  },
  cancel: {
    marginTop: 8,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightMuted,
  },
});
