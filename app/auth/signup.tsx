import { AuthButton } from '@/components/auth/auth-button';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthInput } from '@/components/auth/auth-input';
import { CountrySelect } from '@/components/auth/country-select';
import { GoogleAuth } from '@/components/auth/google-auth';
import { OrbitHero } from '@/components/auth/orbit-hero';
import { PhoneInput } from '@/components/auth/phone-input';
import { SiteHead } from '@/components/site-head';
import { AuthColors } from '@/constants/auth';
import { DEFAULT_COUNTRY, formatInternational, isValidPhone } from '@/constants/country-codes';
import { useAppSettings } from '@/context/app-settings-context';
import {
  checkSignupAvailability,
  cleanUsername,
  isSupabaseConfigured,
  mapAuthError,
  supabase,
  type SignupAvailability,
} from '@/lib/auth';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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

function Cityscape() {
  const heights = [28, 44, 22, 52, 18, 38, 26, 48, 20, 36, 24, 42];
  return (
    <View style={styles.city}>
      {heights.map((height, index) => (
        <View key={index} style={[styles.building, { height }]} />
      ))}
    </View>
  );
}

function FieldHint({
  ready,
  checked,
  taken,
  takenText,
  okText,
}: {
  ready: boolean;
  checked: boolean;
  taken: boolean;
  takenText: string;
  okText: string;
}) {
  if (!ready) return null;
  if (!checked) {
    return <Text style={styles.hint}>Checking Worldgist…</Text>;
  }
  if (taken) {
    return <Text style={styles.hintBad}>{takenText}</Text>;
  }
  return <Text style={styles.hintOk}>{okText}</Text>;
}

export default function SignupScreen() {
  const { acceptPolicy, patchSettings } = useAppSettings();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState(false);
  const [availability, setAvailability] = useState<SignupAvailability>({
    usernameTaken: false,
    emailTaken: false,
    phoneTaken: false,
  });
  const requestId = useRef(0);

  const handle = cleanUsername(username);
  const mail = email.trim().toLowerCase();
  const phoneNumber = isValidPhone(country.dial, phone) ? formatInternational(country.dial, phone) : '';
  const usernameReady = handle.length > 1;
  const emailReady = mail.includes('@') && mail.includes('.');
  const phoneReady = Boolean(phoneNumber);

  useEffect(() => {
    if (!isSupabaseConfigured || (!usernameReady && !emailReady && !phoneReady)) {
      setAvailability({ usernameTaken: false, emailTaken: false, phoneTaken: false });
      setChecking(false);
      setChecked(false);
      return;
    }
    const id = requestId.current + 1;
    requestId.current = id;
    setChecking(true);
    const timer = setTimeout(() => {
      void checkSignupAvailability({
        username: usernameReady ? handle : undefined,
        email: emailReady ? mail : undefined,
        phone: phoneReady ? phoneNumber : undefined,
      }).then((next) => {
        if (requestId.current !== id) return;
        setAvailability(next);
        setChecking(false);
        setChecked(true);
      });
    }, 380);
    return () => clearTimeout(timer);
  }, [emailReady, handle, mail, phoneNumber, phoneReady, usernameReady]);

  const canSubmit =
    fullName.trim().length > 1 &&
    usernameReady &&
    emailReady &&
    phoneReady &&
    password.length >= 6 &&
    agreed &&
    !busy &&
    !checking &&
    !availability.usernameTaken &&
    !availability.emailTaken &&
    !availability.phoneTaken;

  async function onSignup() {
    if (!isSupabaseConfigured) {
      Alert.alert('Worldgist', 'Supabase is not connected yet.');
      return;
    }
    setBusy(true);
    const latest = await checkSignupAvailability({
      username: handle,
      email: mail,
      phone: phoneNumber,
    });
    setAvailability(latest);
    if (latest.usernameTaken || latest.emailTaken || latest.phoneTaken) {
      setBusy(false);
      Alert.alert(
        'Sign up',
        latest.emailTaken
          ? 'That email already has a Worldgist account. Log in instead.'
          : latest.usernameTaken
            ? 'That username is taken. Try another.'
            : 'That phone number is already on a Worldgist account.',
      );
      return;
    }
    const { data, error } = await supabase.auth.signUp({
      email: mail,
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          username: handle,
          phone: phoneNumber,
          country: country.name,
          country_iso2: country.iso2,
          location: country.name,
        },
      },
    });
    setBusy(false);
    if (error) {
      Alert.alert('Sign up', mapAuthError(error.message));
      return;
    }
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      Alert.alert('Sign up', 'That email already has a Worldgist account. Log in instead.');
      return;
    }
    acceptPolicy('terms');
    acceptPolicy('privacy');
    patchSettings({ email: mail, phone: phoneNumber });
    if (data.session) {
      // Persist country onto profile when signup returns a session immediately.
      // (handle_new_user also reads location/country from metadata once migrated.)
      void supabase.rpc('update_own_profile', {
        p_username: handle,
        p_display_name: fullName.trim(),
        p_location: country.name,
      });
      router.push('/auth/setup-pin');
      return;
    }
    router.push({
      pathname: '/auth/verify-email',
      params: { email: mail },
    });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <SiteHead
        title="Sign up"
        description="Create your Worldgist account to join the conversation, share your story, and find your community."
        path="/auth/signup"
      />
      <StatusBar style="dark" />
      <Cityscape />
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
          <AuthHeader variant="onLight" />
          <View style={styles.hero}>
            <OrbitHero theme="light" compact />
            <Text style={styles.tagline}>Join the world. Share your story.</Text>
          </View>

          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>Sign up to get started with Worldgist</Text>

          <View style={styles.form}>
            <AuthInput
              icon="person-outline"
              placeholder="Full Name"
              value={fullName}
              onChangeText={setFullName}
            />
            <View style={styles.fieldGroup}>
              <AuthInput
                icon="at-outline"
                placeholder="Username"
                autoCapitalize="none"
                autoCorrect={false}
                value={username}
                onChangeText={setUsername}
                status={
                  !usernameReady ? 'idle' : availability.usernameTaken ? 'error' : checking ? 'idle' : 'ok'
                }
              />
              <FieldHint
                ready={usernameReady}
                checked={checked}
                taken={availability.usernameTaken}
                takenText="That username is already taken."
                okText="Username is available."
              />
            </View>
            <View style={styles.fieldGroup}>
              <AuthInput
                icon="mail-outline"
                placeholder="Email"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={email}
                onChangeText={setEmail}
                status={!emailReady ? 'idle' : availability.emailTaken ? 'error' : checking ? 'idle' : 'ok'}
              />
              <FieldHint
                ready={emailReady}
                checked={checked}
                taken={availability.emailTaken}
                takenText="That email already has a Worldgist account."
                okText="Email is available."
              />
            </View>
            <CountrySelect country={country} onCountryChange={setCountry} />
            <View style={styles.fieldGroup}>
              <PhoneInput
                country={country}
                onCountryChange={setCountry}
                value={phone}
                onChangeText={setPhone}
                status={!phoneReady ? 'idle' : availability.phoneTaken ? 'error' : checking ? 'idle' : 'ok'}
              />
              <FieldHint
                ready={phoneReady}
                checked={checked}
                taken={availability.phoneTaken}
                takenText="That phone number is already on a Worldgist account."
                okText="Phone number is available."
              />
            </View>
            <AuthInput
              icon="lock-closed-outline"
              placeholder="Password"
              isPassword
              value={password}
              onChangeText={setPassword}
            />

            <Pressable style={styles.termsRow} onPress={() => setAgreed((value) => !value)}>
              <View style={[styles.checkbox, agreed && styles.checkboxOn]}>
                {agreed ? <Ionicons name="checkmark" size={14} color={AuthColors.white} /> : null}
              </View>
              <Text style={styles.terms}>
                I agree to the{' '}
                <Text
                  style={styles.termsLink}
                  onPress={() =>
                    router.push({ pathname: '/help/[slug]', params: { slug: 'terms' } })
                  }>
                  Terms of Service
                </Text>{' '}
                and{' '}
                <Text
                  style={styles.termsLink}
                  onPress={() =>
                    router.push({ pathname: '/help/[slug]', params: { slug: 'privacy' } })
                  }>
                  Privacy Policy
                </Text>
              </Text>
            </Pressable>

            <AuthButton
              label="Sign Up"
              disabled={!canSubmit}
              busy={busy}
              onPress={() => void onSignup()}
            />
            <GoogleAuth
              label="or sign up with"
              onPress={() => Alert.alert('Google', 'Google sign-up will be connected next.')}
            />
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Pressable onPress={() => router.replace('/auth/login')}>
              <Text style={styles.footerLink}>Login</Text>
            </Pressable>
          </View>
          <View style={styles.scrollSpacer} />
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
  city: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 90,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    opacity: 0.35,
    pointerEvents: 'none',
  },
  building: {
    width: 18,
    backgroundColor: AuthColors.primarySoft,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  scroll: {
    flexGrow: 1,
    width: '100%',
    paddingHorizontal: 16,
    paddingBottom: 48,
  },
  hero: {
    alignItems: 'center',
    marginTop: 4,
  },
  tagline: {
    color: AuthColors.lightMuted,
    fontSize: 13,
    marginTop: -4,
  },
  title: {
    color: AuthColors.lightText,
    fontSize: 26,
    fontWeight: '800',
    marginTop: 8,
  },
  subtitle: {
    color: AuthColors.lightMuted,
    fontSize: 14,
    marginTop: 4,
    marginBottom: 16,
  },
  form: {
    width: '100%',
    alignSelf: 'stretch',
    gap: 14,
  },
  fieldGroup: {
    width: '100%',
    alignSelf: 'stretch',
  },
  hint: {
    marginTop: 6,
    marginLeft: 4,
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  hintBad: {
    marginTop: 6,
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '700',
    color: '#E11D48',
  },
  hintOk: {
    marginTop: 6,
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '600',
    color: AuthColors.success,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 2,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxOn: {
    backgroundColor: AuthColors.primary,
  },
  terms: {
    flex: 1,
    color: AuthColors.lightMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  termsLink: {
    color: AuthColors.primary,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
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
});
