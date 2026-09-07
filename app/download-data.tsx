import { AuthButton } from '@/components/auth/auth-button';
import { AuthHeader } from '@/components/auth/auth-header';
import { SuccessModal } from '@/components/auth/success-modal';
import { AuthColors } from '@/constants/auth';
import { useAppSettings } from '@/context/app-settings-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { useProfile } from '@/context/profile-context';
import {
  DEFAULT_EXPORT_SECTIONS,
  buildAccountExport,
  exportFileName,
  type ExportSections,
} from '@/lib/account-export';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

const SECTIONS: { key: keyof ExportSections; title: string; subtitle: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'profile', title: 'Profile', subtitle: 'Name, bio, email, and phone', icon: 'person-outline' },
  { key: 'chats', title: 'Chats', subtitle: 'Conversations and message history', icon: 'chatbubbles-outline' },
  { key: 'settings', title: 'Settings & privacy', subtitle: 'Preferences and blocked contacts', icon: 'lock-closed-outline' },
];

export default function DownloadDataScreen() {
  const { profile } = useProfile();
  const { settings, patchSettings } = useAppSettings();
  const { blockedChatIds } = useChatModeration();
  const [sections, setSections] = useState<ExportSections>(DEFAULT_EXPORT_SECTIONS);
  const [preparing, setPreparing] = useState(false);
  const [ready, setReady] = useState(false);
  const [exportText, setExportText] = useState('');
  const [sizeLabel, setSizeLabel] = useState(settings.lastDataExportSize);

  const selected = useMemo(
    () => SECTIONS.filter((item) => sections[item.key]).length,
    [sections],
  );

  function toggle(key: keyof ExportSections) {
    setSections((current) => ({ ...current, [key]: !current[key] }));
  }

  function prepare() {
    if (selected === 0) {
      Alert.alert('Choose data', 'Select at least one section to include.');
      return;
    }
    setPreparing(true);
    setTimeout(() => {
      const result = buildAccountExport({
        profile,
        settings,
        blockedChatIds,
        sections,
      });
      setExportText(result.text);
      setSizeLabel(result.sizeLabel);
      patchSettings({
        lastDataExportAt: new Date().toISOString(),
        lastDataExportSize: result.sizeLabel,
      });
      setPreparing(false);
      setReady(true);
    }, 900);
  }

  async function shareExport() {
    try {
      await Share.share({
        title: exportFileName(),
        message: exportText,
      });
    } catch {
      Alert.alert('Share', 'Could not open the share sheet.');
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <AuthHeader />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.iconCircle}>
            <Ionicons name="download-outline" size={32} color={AuthColors.primary} />
          </View>
          <Text style={styles.title}>Download my data</Text>
          <Text style={styles.subtitle}>
            Worldgist will prepare a copy of the information tied to {settings.email}. You can share or save it from this device.
          </Text>
        </View>

        {settings.lastDataExportAt ? (
          <View style={styles.lastCard}>
            <Ionicons name="checkmark-circle" size={18} color={AuthColors.success} />
            <Text style={styles.lastText}>
              Last copy {new Date(settings.lastDataExportAt).toLocaleString()} · {settings.lastDataExportSize || sizeLabel}
            </Text>
          </View>
        ) : null}

        <Text style={styles.sectionLabel}>Include</Text>
        {SECTIONS.map((item, index) => {
          const on = sections[item.key];
          return (
            <Pressable
              key={item.key}
              onPress={() => toggle(item.key)}
              style={[
                styles.row,
                index === 0 && styles.rowFirst,
                index === SECTIONS.length - 1 && styles.rowLast,
              ]}>
              <View style={styles.rowIcon}>
                <Ionicons name={item.icon} size={18} color={AuthColors.primary} />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                <Text style={styles.rowSub}>{item.subtitle}</Text>
              </View>
              <Ionicons
                name={on ? 'checkbox' : 'square-outline'}
                size={22}
                color={on ? AuthColors.primary : AuthColors.lightMuted}
              />
            </Pressable>
          );
        })}

        <AuthButton
          label={preparing ? 'Preparing…' : 'Prepare copy'}
          disabled={preparing || selected === 0}
          onPress={prepare}
        />
        {preparing ? (
          <View style={styles.busy}>
            <ActivityIndicator color={AuthColors.primary} />
            <Text style={styles.busyText}>Collecting your Worldgist data</Text>
          </View>
        ) : null}

        {exportText && !preparing ? (
          <Pressable onPress={() => void shareExport()} style={styles.shareBtn}>
            <Ionicons name="share-outline" size={18} color={AuthColors.primary} />
            <Text style={styles.shareText}>Share {sizeLabel} copy</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <SuccessModal
        visible={ready}
        title="Data Ready!"
        message={`Your ${sizeLabel} Worldgist copy is ready. Share it to Files, email, or another app.`}
        buttonLabel="Share copy"
        onContinue={() => {
          setReady(false);
          void shareExport();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.lightBg,
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 36,
  },
  hero: {
    alignItems: 'center',
    marginBottom: 18,
  },
  iconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: 14,
    fontSize: 26,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
  lastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: AuthColors.successSoft,
    marginBottom: 16,
  },
  lastText: {
    flex: 1,
    fontSize: 13,
    color: AuthColors.lightText,
    fontWeight: '600',
  },
  sectionLabel: {
    marginBottom: 8,
    fontSize: 13,
    fontWeight: '800',
    color: AuthColors.lightMuted,
    textTransform: 'uppercase',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: AuthColors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
  },
  rowLast: {
    borderBottomWidth: 0,
    marginBottom: 22,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  rowFirst: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  rowSub: {
    marginTop: 2,
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  busy: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  busyText: {
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  shareBtn: {
    marginTop: 14,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: AuthColors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  shareText: {
    fontSize: 15,
    fontWeight: '800',
    color: AuthColors.primary,
  },
});
