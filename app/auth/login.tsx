import { AuthButton } from '@/components/auth/auth-button';
import { AuthInput } from '@/components/auth/auth-input';
import { BrandLogo } from '@/components/brand-logo';
import { GoogleAuth } from '@/components/auth/google-auth';
import { OrbitHero } from '@/components/auth/orbit-hero';
import { SuccessModal } from '@/components/auth/success-modal';
import { SiteHead } from '@/components/site-head';
import { AuthColors } from '@/constants/auth';
import { useAppSettings } from '@/context/app-settings-context';
import {
  isEmailNotConfirmedError,
  isSupabaseConfigured,
  mapAuthError,
  resolveLoginEmail,
  supabase,
} from '@/lib/auth';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

export default function LoginScreen() {
  const { settings, reactivateAccount } = useAppSettings();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [reactivateOpen, setReactivateOpen] = useState(false);
  const [welcomeBack, setWelcomeBack] = useState(false);

  const canSubmit = identifier.trim().length > 0 && password.length >= 6 && !busy;

  async function tryLogin() {
    if (!isSupabaseConfigured) {
      Alert.alert('Worldgist', 'Supabase is not connected yet.');
      return;
    }
    setBusy(true);
    const email = await resolveLoginEmail(identifier);
    if (!email) {
      setBusy(false);
      Alert.alert('Login', 'No Worldgist account matches that email or username.');
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      if (isEmailNotConfirmedError(error.message, error.code)) {
        router.replace({
          pathname: '/auth/verify-email',
          params: { email, from: 'login' },
        });
        return;
      }
      Alert.alert('Login', mapAuthError(error.message));
      return;
    }
    if (settings.deactivated) {
      setReactivateOpen(true);
      return;
    }
    router.replace('/(tabs)/home');
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <SiteHead
        title="Log in"
        description="Log in to Worldgist to chat, share stories, and connect with friends."
        path="/auth/login"
      />
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          nestedScrollEnabled
          showsVerticalScrollIndicator>
          <View style={styles.hero}>
            <BrandLogo size="lg" />
            <Text style={styles.tagline}>Connect. Share. Stay Informed.</Text>
            <OrbitHero theme="light" compact />
          </View>

          <Text style={styles.title}>Welcome back!</Text>
          <Text style={styles.subtitle}>Login to continue to Worldgist</Text>

          <View style={styles.form}>
            <AuthInput
              icon="person-outline"
              placeholder="Email or Username"
              autoCapitalize="none"
              autoCorrect={false}
              value={identifier}
              onChangeText={setIdentifier}
            />
            <AuthInput
              icon="lock-closed-outline"
              placeholder="Password"
              isPassword
              value={password}
              onChangeText={setPassword}
            />
            <Pressable
              onPress={() => router.push('/auth/forgot-password')}
              style={styles.forgotWrap}>
              <Text style={styles.forgot}>Forgot password?</Text>
            </Pressable>
            <AuthButton
              label="Login"
              disabled={!canSubmit}
              busy={busy}
              onPress={() => void tryLogin()}
            />
            <GoogleAuth
              label="or continue with"
              onPress={() => Alert.alert('Google', 'Google sign-in will be connected next.')}
            />
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Don&apos;t have an account? </Text>
            <Pressable onPress={() => router.push('/auth/signup')}>
              <Text style={styles.footerLink}>Sign up</Text>
            </Pressable>
          </View>
          <View style={styles.scrollSpacer} />
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={reactivateOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setReactivateOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Account deactivated</Text>
            <Text style={styles.modalBody}>
              {settings.email} is hidden. Reactivate to use Worldgist again. Your posts and chats are still here.
            </Text>
            <AuthButton
              label="Reactivate account"
              onPress={() => {
                reactivateAccount();
                setReactivateOpen(false);
                setWelcomeBack(true);
              }}
            />
            <Pressable onPress={() => setReactivateOpen(false)} style={styles.modalCancel}>
              <Text style={styles.modalCancelText}>Not now</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <SuccessModal
        visible={welcomeBack}
        title="Welcome Back!"
        message="Your Worldgist account is active again."
        buttonLabel="Continue"
        onContinue={() => {
          setWelcomeBack(false);
          router.replace('/(tabs)/home');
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
  scroll: {
    flexGrow: 1,
    width: '100%',
    paddingHorizontal: 16,
    paddingBottom: 48,
  },
  hero: {
    alignItems: 'center',
    paddingTop: 8,
    gap: 8,
  },
  tagline: {
    color: AuthColors.lightMuted,
    fontSize: 13,
    marginBottom: 4,
  },
  title: {
    color: AuthColors.lightText,
    fontSize: 28,
    fontWeight: '800',
    marginTop: 8,
  },
  subtitle: {
    color: AuthColors.lightMuted,
    fontSize: 14,
    marginTop: 4,
    marginBottom: 20,
  },
  form: {
    width: '100%',
    alignSelf: 'stretch',
    gap: 14,
  },
  forgotWrap: {
    alignSelf: 'flex-end',
    marginTop: -4,
    marginBottom: 4,
  },
  forgot: {
    color: AuthColors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
    paddingTop: 8,
    paddingBottom: 8,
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
  scrollSpacer: {
    height: 80,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: AuthColors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  modalCard: {
    width: '100%',
    backgroundColor: AuthColors.white,
    borderRadius: 28,
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
  },
  modalBody: {
    marginTop: 8,
    marginBottom: 20,
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
  modalCancel: {
    marginTop: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: '800',
    color: AuthColors.lightMuted,
  },
});
