import { AuthColors } from '@/constants/auth';
import { ChatUi } from '@/constants/chat-ui';
import {
  DISAPPEAR_OPTIONS,
  type DisappearAfter,
  useAppSettings,
} from '@/context/app-settings-context';
import {
  chatDisappearNotice,
  getChatDisappearing,
  setChatDisappearing,
} from '@/lib/chat-privacy';
import { routeParamId } from '@/lib/open-account';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const HINTS: Record<DisappearAfter, string> = {
  off: 'New messages will stay in this chat until someone deletes them.',
  '24h': 'New messages will disappear from this chat 24 hours after they are sent.',
  '7d': 'New messages will disappear from this chat 7 days after they are sent.',
  '90d': 'New messages will disappear from this chat 90 days after they are sent.',
};

export default function DisappearingMessagesScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = routeParamId(params.id);
  const { settings } = useAppSettings();
  const [value, setValue] = useState<DisappearAfter>(settings.disappearing);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    void getChatDisappearing(id, settings.disappearing).then((next) => {
      if (!alive) return;
      setValue(next);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [id, settings.disappearing]);

  function pick(next: DisappearAfter) {
    if (!id || next === value) return;
    setValue(next);
    void setChatDisappearing(id, next);
    const notice = chatDisappearNotice(next);
    Alert.alert(notice.title, notice.message);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={22} color={ChatUi.headerIcon} />
        </Pressable>
        <Text style={styles.headerTitle}>Disappearing messages</Text>
        <View style={styles.headerBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.timerRing}>
            <Ionicons name="timer-outline" size={42} color={AuthColors.primary} />
          </View>
          <Text style={styles.heroTitle}>Make messages in this chat disappear</Text>
          <Text style={styles.heroCopy}>
            For more privacy and storage, all new messages will disappear from this chat for everyone
            after the selected duration. Anyone in the chat can change this setting.
          </Text>
        </View>

        <Text style={styles.sectionLabel}>Message timer</Text>
        <View style={styles.card}>
          {DISAPPEAR_OPTIONS.map((item, index) => {
            const on = ready && value === item.value;
            return (
              <Pressable
                key={item.value}
                onPress={() => pick(item.value)}
                style={({ pressed }) => [
                  styles.option,
                  index < DISAPPEAR_OPTIONS.length - 1 && styles.optionBorder,
                  pressed && styles.pressed,
                ]}>
                <View style={styles.optionCopy}>
                  <Text style={styles.optionTitle}>{item.label}</Text>
                  {on ? <Text style={styles.optionHint}>{HINTS[item.value]}</Text> : null}
                </View>
                <View style={[styles.radio, on && styles.radioOn]}>
                  {on ? <View style={styles.radioDot} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.foot}>
          When you turn this on, only new messages will disappear. Existing messages stay until you
          delete them.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: ChatUi.wallpaper,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AuthColors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ChatUi.divider,
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  headerBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: ChatUi.headerIcon,
  },
  content: {
    paddingBottom: 40,
  },
  hero: {
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingTop: 28,
    paddingBottom: 20,
    backgroundColor: AuthColors.white,
  },
  timerRing: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: AuthColors.lightText,
    textAlign: 'center',
  },
  heroCopy: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
  sectionLabel: {
    marginTop: 18,
    marginBottom: 8,
    marginHorizontal: 16,
    fontSize: 13,
    fontWeight: '700',
    color: ChatUi.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  card: {
    marginHorizontal: 12,
    backgroundColor: AuthColors.white,
    borderRadius: 14,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 56,
  },
  optionBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ChatUi.divider,
  },
  pressed: {
    backgroundColor: ChatUi.press,
  },
  optionCopy: {
    flex: 1,
    minWidth: 0,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  optionHint: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: AuthColors.lightMuted,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: AuthColors.lightMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: {
    borderColor: AuthColors.primary,
  },
  radioDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: AuthColors.primary,
  },
  foot: {
    marginTop: 16,
    marginHorizontal: 16,
    fontSize: 13,
    lineHeight: 18,
    color: AuthColors.lightMuted,
  },
});
