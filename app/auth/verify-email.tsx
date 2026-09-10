import { AuthButton } from '@/components/auth/auth-button';
import { AuthHeader } from '@/components/auth/auth-header';
import { EnvelopeArt } from '@/components/auth/envelope-art';
import { OtpInput } from '@/components/auth/otp-input';
import { SuccessModal } from '@/components/auth/success-modal';
import { AuthColors, EMAIL_OTP_LENGTH } from '@/constants/auth';
import {
  isSupabaseConfigured,
  mapAuthError,
  normalizeAuthEmail,
  resendSignupEmailOtp,
  verifySignupEmailOtp,
} from '@/lib/auth';
import { Ionicons } from '@expo/vector-icons';
import { routeParamId } from '@/lib/open-account';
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

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{ email?: string | string[]; from?: string | string[] }>();
  const email = normalizeAuthEmail(params.email) || 'your email';
  const fromLogin = routeParamId(params.from) === 'login';
  const [code, setCode] = useState('');
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((value) => (value <= 0 ? 0 : value - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const timerLabel = `00:${String(seconds).padStart(2, '0')}`;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <AuthHeader variant="brand" />
          <EnvelopeArt />
          <Text style={styles.title}>Verify your email</Text>
          <Text style={styles.subtitle}>
            {fromLogin ? (
              <>
                Verify your email to finish signing in. Use the code sent to{' '}
                <Text style={styles.email}>{email}</Text>, or tap Resend if you need a new one.
              </>
            ) : (
              <>
                Enter the {EMAIL_OTP_LENGTH}-digit code we sent to <Text style={styles.email}>{email}</Text>
              </>
            )}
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
                disabled={resending}
                onPress={() => {
                  void (async () => {
                    if (!isSupabaseConfigured || email === 'your email' || resending) return;
                    setResending(true);
                    const { error } = await resendSignupEmailOtp(email);
                    setResending(false);
                    setSeconds(RESEND_SECONDS);
                    Alert.alert(
                      'Code sent',
                      error
                        ? mapAuthError(error.message)
                        : `If a new code was generated, it was sent to ${email}. Otherwise, use the latest code in your inbox.`,
                    );
                  })();
                }}>
                <Text style={styles.resendLink}>{resending ? 'Sending…' : 'Resend'}</Text>
              </Pressable>
            )}
          </View>

          <AuthButton
            label="Verify Code"
            disabled={code.length !== EMAIL_OTP_LENGTH || busy}
            busy={busy}
            onPress={() => {
              void (async () => {
                if (!isSupabaseConfigured) {
                  Alert.alert('Worldgist', 'Supabase is not connected yet.');
                  return;
                }
                setBusy(true);
                const { data, error } = await verifySignupEmailOtp(email, code);
                setBusy(false);
                if (error) {
                  Alert.alert('Verify email', mapAuthError(error.message));
                  return;
                }
                if (!data.session) {
                  Alert.alert(
                    'Verify email',
                    fromLogin
                      ? 'Your email was confirmed. Sign in again with your password.'
                      : 'Your email was confirmed. Sign in with the password you chose during sign up.',
                    [{ text: 'Go to login', onPress: () => router.replace('/auth/login') }],
                  );
                  return;
                }
                if (fromLogin) {
                  router.replace('/(tabs)/home');
                  return;
                }
                setVerified(true);
              })();
            }}
          />

          <View style={styles.info}>
            <Ionicons name="shield-checkmark" size={18} color={AuthColors.primary} />
            <Text style={styles.infoText}>
              Resend may deliver the same code until it expires. If verification keeps failing, tap Resend once, wait for the email, and type the number only — do not open links in the message.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <SuccessModal
        visible={verified}
        title="Email Verified!"
        message="Your email has been verified successfully."
        buttonLabel="Continue"
        onContinue={() => {
          setVerified(false);
          router.push(fromLogin ? '/(tabs)/home' : '/auth/setup-pin');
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
    paddingBottom: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
    marginTop: 8,
  },
  subtitle: {
    fontSize: 14,
    color: AuthColors.lightMuted,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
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
    marginTop: 16,
    marginBottom: 20,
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
  info: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: AuthColors.lightCard,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  infoText: {
    flex: 1,
    color: AuthColors.lightMuted,
    fontSize: 12,
    lineHeight: 17,
  },
});
