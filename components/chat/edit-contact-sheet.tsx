import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

type EditContactSheetProps = {
  visible: boolean;
  name: string;
  note?: string;
  fallbackName: string;
  onClose: () => void;
  onSave: (input: { name: string; note: string }) => void | Promise<void>;
  onReset?: () => void | Promise<void>;
};

export function EditContactSheet({
  visible,
  name,
  note = '',
  fallbackName,
  onClose,
  onSave,
  onReset,
}: EditContactSheetProps) {
  const [draftName, setDraftName] = useState(name);
  const [draftNote, setDraftNote] = useState(note);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraftName(name || fallbackName);
    setDraftNote(note);
  }, [fallbackName, name, note, visible]);

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      await onSave({ name: draftName.trim(), note: draftNote.trim() });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function reset() {
    if (saving || !onReset) return;
    setSaving(true);
    try {
      await onReset();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.iconWrap}>
            <Ionicons name="create-outline" size={24} color={AuthColors.primary} />
          </View>
          <Text style={styles.title}>Edit contact</Text>
          <Text style={styles.sub}>
            Change how {fallbackName} appears in your chats. This is saved to your Worldgist contacts.
          </Text>

          <Text style={styles.label}>Name</Text>
          <TextInput
            value={draftName}
            onChangeText={setDraftName}
            placeholder={fallbackName}
            placeholderTextColor={AuthColors.lightMuted}
            maxLength={60}
            autoCapitalize="words"
            style={styles.input}
          />

          <Text style={styles.label}>Note (optional)</Text>
          <TextInput
            value={draftNote}
            onChangeText={setDraftNote}
            placeholder="Private note"
            placeholderTextColor={AuthColors.lightMuted}
            maxLength={200}
            style={[styles.input, styles.note]}
            multiline
          />

          <Pressable
            style={[styles.save, saving && styles.disabled]}
            disabled={saving}
            onPress={() => void save()}>
            <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save'}</Text>
          </Pressable>

          {onReset ? (
            <Pressable disabled={saving} onPress={() => void reset()} style={styles.reset}>
              <Text style={styles.resetText}>Reset to original name</Text>
            </Pressable>
          ) : null}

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
    margin: 16,
    marginBottom: 28,
    padding: 20,
    borderRadius: 22,
    backgroundColor: AuthColors.white,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AuthColors.lightCard,
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  sub: {
    marginTop: 6,
    marginBottom: 16,
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
  },
  label: {
    marginBottom: 6,
    fontSize: 12,
    fontWeight: '700',
    color: AuthColors.lightMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  input: {
    borderWidth: 1,
    borderColor: AuthColors.lightBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: AuthColors.lightText,
    marginBottom: 14,
    backgroundColor: AuthColors.lightBg,
  },
  note: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  save: {
    marginTop: 4,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: AuthColors.primary,
  },
  saveText: {
    color: AuthColors.white,
    fontSize: 16,
    fontWeight: '800',
  },
  reset: {
    marginTop: 12,
    alignItems: 'center',
    paddingVertical: 8,
  },
  resetText: {
    color: AuthColors.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  cancel: {
    marginTop: 4,
    alignItems: 'center',
    paddingVertical: 10,
  },
  cancelText: {
    color: AuthColors.lightMuted,
    fontWeight: '700',
    fontSize: 15,
  },
  disabled: {
    opacity: 0.7,
  },
});
