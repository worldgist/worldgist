import { AuthButton } from '@/components/auth/auth-button';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthInput } from '@/components/auth/auth-input';
import { OtpInput } from '@/components/auth/otp-input';
import { SuccessModal } from '@/components/auth/success-modal';
import { AuthColors, EMAIL_OTP_LENGTH } from '@/constants/auth';
import { isSupabaseConfigured, mapAuthError, normalizeAuthEmail, supabase } from '@/lib/auth';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

const RESEND_SECONDS = 45;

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

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string | string[] }>();
  const email = normalizeAuthEmail(params.email) || 'your email';
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [reset, setReset] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((value) => (value <= 0 ? 0 : value - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const longEnough = password.length >= 6;
  const matches = password.length > 0 && password === confirmPassword;
  const canSubmit = code.length === EMAIL_OTP_LENGTH && longEnough && matches && !busy;
  const timerLabel = `00:${String(seconds).padStart(2, '0')}`;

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
          <Text style={styles.title}>Reset password</Text>
          <Text style={styles.subtitle}>
            Enter the {EMAIL_OTP_LENGTH}-digit code sent to <Text style={styles.email}>{email}</Text>, then choose a new
            password.
          </Text>

          <OtpInput value={code} onChange={setCode} length={EMAIL_OTP_LENGTH} />

          <View style={styles.resendRow}>
            <Text style={styles.resendText}>Didn&apos;t receive the code? </Text>
            {seconds > 0 ? (
              <Text style={styles.resendWait}>
                <Text style={styles.resendLink}>Resend</Text> in{' '}
                <Text style={styles.timer}>{timerLabel}</Text>
              </Text>
            ) : (
              <Pressable
                onPress={() => {
                  void (async () => {
                    if (!isSupabaseConfigured || email === 'your email') return;
                    const { error } = await supabase.auth.resetPasswordForEmail(email);
                    setSeconds(RESEND_SECONDS);
                    Alert.alert(
                      'Code sent',
                      error ? mapAuthError(error.message) : `A new reset code was sent to ${email}.`,
                    );
                  })();
                }}>
                <Text style={styles.resendLink}>Resend</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.form}>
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
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
          </View>

          <View style={styles.rules}>
            <RuleRow label={`Enter the ${EMAIL_OTP_LENGTH}-digit code`} met={code.length === EMAIL_OTP_LENGTH} />
            <RuleRow label="Use at least 6 characters" met={longEnough} />
            <RuleRow label="Passwords match" met={matches} />
          </View>

          <AuthButton
            label="Reset Password"
            disabled={!canSubmit}
            busy={busy}
            onPress={() => {
              void (async () => {
                if (!isSupabaseConfigured) {
                  Alert.alert('Worldgist', 'Supabase is not connected yet.');
                  return;
                }
                setBusy(true);
                const { error: verifyError } = await supabase.auth.verifyOtp({
                  email,
                  token: code,
                  type: 'recovery',
                });
                if (verifyError) {
                  setBusy(false);
                  Alert.alert('Reset password', mapAuthError(verifyError.message));
                  return;
                }
                const { error } = await supabase.auth.updateUser({ password });
                setBusy(false);
                if (error) {
                  Alert.alert('Reset password', mapAuthError(error.message));
                  return;
                }
                setReset(true);
              })();
            }}
          />
          <View style={styles.scrollSpacer} />
        </ScrollView>
      </KeyboardAvoidingView>

      <SuccessModal
        visible={reset}
        title="Password Reset!"
        message="Your password has been reset successfully. You can now log in with your new password."
        buttonLabel="Back to Login"
        onContinue={() => {
          setReset(false);
          router.replace('/auth/login');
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
  email: {
    color: AuthColors.primary,
    fontWeight: '600',
  },
  resendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: 14,
    marginBottom: 18,
  },
  resendText: {
    color: AuthColors.lightMuted,
    fontSize: 13,
  },
  resendWait: {
    color: AuthColors.lightMuted,
    fontSize: 13,
  },
  timer: {
    color: AuthColors.primary,
    fontWeight: '700',
  },
  resendLink: {
    color: AuthColors.primary,
    fontSize: 13,
    fontWeight: '700',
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
