import { AuthHeader } from '@/components/auth/auth-header';
import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

type SettingsPageProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
};

export function SettingsPage({ title, subtitle, children }: SettingsPageProps) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <AuthHeader />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function SettingsGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.groupWrap}>
      {title ? <Text style={styles.groupTitle}>{title}</Text> : null}
      <View style={styles.group}>{children}</View>
    </View>
  );
}

type SettingsRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  value?: string;
  last?: boolean;
  danger?: boolean;
  onPress?: () => void;
  trailing?: ReactNode;
};

export function SettingsRow({
  icon,
  title,
  value,
  last,
  danger,
  onPress,
  trailing,
}: SettingsRowProps) {
  const color = danger ? '#E11D48' : AuthColors.lightText;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress && !trailing}
      style={({ pressed }) => [styles.row, !last && styles.rowBorder, pressed && onPress && styles.pressed]}>
      <View style={[styles.iconWrap, danger && styles.iconDanger]}>
        <Ionicons name={icon} size={18} color={danger ? '#E11D48' : AuthColors.primary} />
      </View>
      <Text style={[styles.rowTitle, styles.rowTitleGrow, { color }]}>{title}</Text>
      {trailing ??
        (value ? <Text style={styles.rowValue}>{value}</Text> : onPress ? (
          <Ionicons name="chevron-forward" size={18} color={AuthColors.lightMuted} />
        ) : null)}
    </Pressable>
  );
}

export function SettingsSwitch({
  icon,
  title,
  subtitle,
  value,
  last,
  onValueChange,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  value: boolean;
  last?: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={18} color={AuthColors.primary} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSub}>{subtitle}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: AuthColors.lightBorder, true: AuthColors.primaryMuted }}
        thumbColor={value ? AuthColors.primary : AuthColors.white}
      />
    </View>
  );
}

export function pickOption<T extends string>(
  title: string,
  options: { value: T; label: string }[],
  current: T,
  onPick: (value: T) => void,
) {
  Alert.alert(
    title,
    undefined,
    [
      ...options.map((item) => ({
        text: item.value === current ? `✓ ${item.label}` : item.label,
        onPress: () => onPick(item.value),
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ],
  );
}

type FieldModalProps = {
  visible: boolean;
  title: string;
  value: string;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  secure?: boolean;
  onClose: () => void;
  onSave: (value: string) => boolean | void | Promise<boolean | void>;
};

export function FieldModal({
  visible,
  title,
  value,
  placeholder,
  keyboardType = 'default',
  secure,
  onClose,
  onSave,
}: FieldModalProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (visible) setDraft(value);
  }, [value, visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <Text style={styles.modalTitle}>{title}</Text>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={placeholder}
            placeholderTextColor={AuthColors.lightMuted}
            keyboardType={keyboardType}
            autoCapitalize="none"
            secureTextEntry={secure}
            style={styles.modalInput}
          />
          <View style={styles.modalActions}>
            <Pressable onPress={onClose} style={styles.modalBtn}>
              <Text style={styles.modalCancel}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                void Promise.resolve(onSave(draft.trim())).then((ok) => {
                  if (ok !== false) onClose();
                });
              }}
              style={[styles.modalBtn, styles.modalSave]}>
              <Text style={styles.modalSaveText}>Save</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.lightBg,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 36,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  subtitle: {
    marginTop: 6,
    marginBottom: 8,
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
  },
  groupWrap: {
    marginTop: 22,
  },
  groupTitle: {
    marginBottom: 8,
    marginLeft: 4,
    fontSize: 13,
    fontWeight: '800',
    color: AuthColors.lightMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  group: {
    backgroundColor: AuthColors.white,
    borderRadius: 18,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
  },
  pressed: {
    backgroundColor: AuthColors.primarySoft,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDanger: {
    backgroundColor: '#FFE4EA',
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  rowTitleGrow: {
    flex: 1,
  },
  rowSub: {
    marginTop: 2,
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  rowValue: {
    maxWidth: 140,
    fontSize: 13,
    fontWeight: '600',
    color: AuthColors.lightMuted,
    textAlign: 'right',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(12, 10, 20, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    backgroundColor: AuthColors.white,
    borderRadius: 18,
    padding: 18,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  modalInput: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: AuthColors.lightBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: AuthColors.lightText,
  },
  modalActions: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  modalBtn: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSave: {
    backgroundColor: AuthColors.primary,
  },
  modalCancel: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightMuted,
  },
  modalSaveText: {
    fontSize: 15,
    fontWeight: '800',
    color: AuthColors.white,
  },
});
