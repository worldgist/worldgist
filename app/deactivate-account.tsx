import { AuthButton } from '@/components/auth/auth-button';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthInput } from '@/components/auth/auth-input';
import { SuccessModal } from '@/components/auth/success-modal';
import { AuthColors } from '@/constants/auth';
import { useAppSettings } from '@/context/app-settings-context';
import { useAuth } from '@/context/auth-context';
import { verifyAccountPassword } from '@/lib/account-api';
import { toSafeUserMessage } from '@/lib/errors';
import { logoutNow } from '@/lib/logout';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

const EFFECTS = [
  'Your profile, posts, and chats are hidden on this device.',
  'People cannot message you while the account is off.',
  'You can sign in later to reactivate. Your data stays until you do.',
];

export default function DeactivateAccountScreen() {
  const { settings, deactivateAccount } = useAppSettings();
  const { signOut, user } = useAuth();
  const [password, setPassword] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [keepData, setKeepData] = useState(true);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const email = user?.email || settings.email;

  const passwordOk = password.length >= 4;
  const canSubmit = understood && keepData && passwordOk && !saving;

  function submit() {
    if (!canSubmit) {
      Alert.alert('Deactivate', 'Enter your password and confirm both checks.');
      return;
    }
    void (async () => {
      setSaving(true);
      try {
        if (isSupabaseConfigured) await verifyAccountPassword(password);
        deactivateAccount();
        setDone(true);
      } catch (error) {
        Alert.alert('Deactivate', toSafeUserMessage(error, 'Could not deactivate your account.'));
      } finally {
        setSaving(false);
      }
    })();
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <AuthHeader />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.iconCircle}>
            <Ionicons name="warning-outline" size={32} color="#E11D48" />
          </View>
          <Text style={styles.title}>Deactivate account</Text>
          <Text style={styles.subtitle}>
            This hides {email || 'your account'} until you sign in again. It does not permanently delete your Worldgist data.
          </Text>
        </View>

        <View style={styles.card}>
          {EFFECTS.map((item, index) => (
            <View key={item} style={[styles.effect, index < EFFECTS.length - 1 && styles.effectBorder]}>
              <Ionicons name="remove-circle-outline" size={18} color="#E11D48" />
              <Text style={styles.effectText}>{item}</Text>
            </View>
          ))}
        </View>

        <Pressable onPress={() => setUnderstood((value) => !value)} style={styles.checkRow}>
          <Ionicons
            name={understood ? 'checkbox' : 'square-outline'}
            size={22}
            color={understood ? AuthColors.primary : AuthColors.lightMuted}
          />
          <Text style={styles.checkText}>I understand I can reactivate by signing in.</Text>
        </Pressable>
        <Pressable onPress={() => setKeepData((value) => !value)} style={styles.checkRow}>
          <Ionicons
            name={keepData ? 'checkbox' : 'square-outline'}
            size={22}
            color={keepData ? AuthColors.primary : AuthColors.lightMuted}
          />
          <Text style={styles.checkText}>Keep my posts and chats so I can come back.</Text>
        </Pressable>

        <View style={styles.form}>
          <Text style={styles.formLabel}>Confirm with your password</Text>
          <AuthInput
            icon="lock-closed-outline"
            placeholder="Current password"
            isPassword
            value={password}
            onChangeText={setPassword}
          />
        </View>

        <AuthButton label={saving ? 'Working…' : 'Deactivate account'} disabled={!canSubmit} onPress={submit} />
        <Pressable onPress={() => router.back()} style={styles.cancel}>
          <Text style={styles.cancelText}>Keep my account</Text>
        </Pressable>
      </ScrollView>

      <SuccessModal
        visible={done}
        title="Account Deactivated"
        message="Your profile is hidden. Sign in anytime to reactivate and pick up where you left off."
        buttonLabel="Back to Login"
        onContinue={() => {
          setDone(false);
          void logoutNow(signOut);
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
    backgroundColor: '#FFE4EA',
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
  card: {
    backgroundColor: AuthColors.white,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  effect: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  effectBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
  },
  effectText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightText,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  checkText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  form: {
    marginTop: 8,
    marginBottom: 18,
    gap: 8,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.lightMuted,
  },
  cancel: {
    marginTop: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '800',
    color: AuthColors.primary,
  },
});
