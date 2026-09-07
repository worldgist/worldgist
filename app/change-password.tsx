import { AuthButton } from '@/components/auth/auth-button';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthInput } from '@/components/auth/auth-input';
import { SuccessModal } from '@/components/auth/success-modal';
import { AuthColors } from '@/constants/auth';
import { useAppSettings } from '@/context/app-settings-context';
import { useAuth } from '@/context/auth-context';
import { updateAccountPassword } from '@/lib/account-api';
import { toSafeUserMessage } from '@/lib/errors';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

function RuleRow({ label, met }: { label: string; met: boolean }) {
  return (
    <View style={styles.ruleRow}>
      <Ionicons
        name={met ? 'checkmark-circle' : 'ellipse-outline'}
        size={18}
        color={met ? AuthColors.success : AuthColors.lightMuted}
      />
      <Text style={[styles.ruleText, met && styles.ruleMet]}>{label}</Text>
    </View>
  );
}

export default function ChangePasswordScreen() {
  const { settings } = useAppSettings();
  const { user } = useAuth();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [changed, setChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  const email = user?.email || settings.email;

  const currentOk = current.length >= 4;
  const longEnough = password.length >= 4;
  const matches = password.length > 0 && password === confirm;
  const different = password.length > 0 && password !== current;
  const canSubmit = currentOk && longEnough && matches && different && !saving;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          nestedScrollEnabled
          showsVerticalScrollIndicator>
          <AuthHeader />
          <View style={styles.lockArt}>
            <View style={styles.lockCircle}>
              <Ionicons name="key" size={32} color={AuthColors.primary} />
            </View>
          </View>
          <Text style={styles.title}>Change password</Text>
          <Text style={styles.subtitle}>
            Enter your current password, then choose a new one{email ? ` for ${email}` : ''}.
          </Text>

          <View style={styles.form}>
            <AuthInput
              icon="lock-closed-outline"
              placeholder="Current password"
              isPassword
              value={current}
              onChangeText={setCurrent}
            />
            <AuthInput
              icon="lock-closed-outline"
              placeholder="New password"
              isPassword
              value={password}
              onChangeText={setPassword}
            />
            <AuthInput
              icon="lock-closed-outline"
              placeholder="Confirm new password"
              isPassword
              value={confirm}
              onChangeText={setConfirm}
            />
          </View>

          <View style={styles.rules}>
            <RuleRow label="Current password entered" met={currentOk} />
            <RuleRow label="Use at least 4 characters" met={longEnough} />
            <RuleRow label="New password is different" met={different} />
            <RuleRow label="Passwords match" met={matches} />
          </View>

          <AuthButton
            label={saving ? 'Saving…' : 'Change Password'}
            disabled={!canSubmit}
            onPress={() => {
              void (async () => {
                setSaving(true);
                try {
                  if (isSupabaseConfigured) {
                    await updateAccountPassword(current, password);
                  }
                  setChanged(true);
                } catch (error) {
                  Alert.alert('Password', toSafeUserMessage(error, 'Could not change your password.'));
                } finally {
                  setSaving(false);
                }
              })();
            }}
          />
          <View style={styles.scrollSpacer} />
        </ScrollView>
      </KeyboardAvoidingView>

      <SuccessModal
        visible={changed}
        title="Password Changed!"
        message={
          settings.securityAlerts
            ? 'Your password was updated successfully. A security notification was sent to your email.'
            : 'Your password was updated successfully. Use it the next time you sign in.'
        }
        buttonLabel="Done"
        onContinue={() => {
          setChanged(false);
          router.back();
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
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingBottom: 48,
  },
  lockArt: {
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 4,
  },
  lockCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
    marginTop: 12,
  },
  subtitle: {
    fontSize: 14,
    color: AuthColors.lightMuted,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 22,
    lineHeight: 20,
  },
  form: {
    gap: 12,
  },
  rules: {
    marginTop: 16,
    marginBottom: 18,
    backgroundColor: AuthColors.lightCard,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ruleText: {
    color: AuthColors.lightMuted,
    fontSize: 13,
  },
  ruleMet: {
    color: AuthColors.lightText,
  },
  scrollSpacer: {
    height: 80,
  },
});
