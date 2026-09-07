import { AuthButton } from '@/components/auth/auth-button';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthInput } from '@/components/auth/auth-input';
import { EnvelopeArt } from '@/components/auth/envelope-art';
import { AuthColors, EMAIL_OTP_LENGTH } from '@/constants/auth';
import { isSupabaseConfigured, mapAuthError, supabase } from '@/lib/auth';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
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

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const canSubmit = email.includes('@') && email.includes('.') && !busy;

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
          <AuthHeader />
          <EnvelopeArt />
          <Text style={styles.title}>Forgot password?</Text>
          <Text style={styles.subtitle}>
            Enter the email linked to your Worldgist account and we&apos;ll send a {EMAIL_OTP_LENGTH}-digit reset code.
          </Text>

          <View style={styles.form}>
            <AuthInput
              icon="mail-outline"
              placeholder="Email"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
            />
            <AuthButton
              label="Send Reset Code"
              disabled={!canSubmit}
              busy={busy}
              onPress={() => {
                void (async () => {
                  if (!isSupabaseConfigured) {
                    Alert.alert('Worldgist', 'Supabase is not connected yet.');
                    return;
                  }
                  setBusy(true);
                  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
                  setBusy(false);
                  if (error) {
                    Alert.alert('Forgot password', mapAuthError(error.message));
                    return;
                  }
                  router.push({
                    pathname: '/auth/reset-password',
                    params: { email: email.trim().toLowerCase() },
                  });
                })();
              }}
            />
          </View>

          <View style={styles.info}>
            <Ionicons name="shield-checkmark" size={18} color={AuthColors.primary} />
            <Text style={styles.infoText}>
              For your security, the code expires in 10 minutes. Check spam if it doesn&apos;t arrive.
            </Text>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Remembered it? </Text>
            <Pressable onPress={() => router.replace('/auth/login')}>
              <Text style={styles.footerLink}>Back to Login</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    paddingBottom: 16,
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
  form: {
    gap: 14,
  },
  info: {
    marginTop: 20,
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
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 'auto',
    paddingTop: 24,
  },
  footerText: {
    color: AuthColors.lightMuted,
    fontSize: 14,
  },
  footerLink: {
    color: AuthColors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
});
