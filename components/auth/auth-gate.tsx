import { AuthColors } from '@/constants/auth';
import { useAuth } from '@/context/auth-context';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useRouter, useSegments } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

/** Auth screens that signed-in users can still visit (onboarding / recovery). */
const AUTH_STAY_WHEN_SIGNED_IN = new Set([
  'setup-pin',
  'confirm-pin',
  'verify-email',
  'reset-password',
]);

/** Routes guests may open without a session. */
function isPublicRoute(segments: readonly string[]) {
  const root = segments[0];
  if (!root || root === 'auth') return true;
  if (root === 'help') return true;
  return false;
}

function BootScreen() {
  return (
    <View style={styles.boot} accessibilityLabel="Loading Worldgist">
      <ActivityIndicator size="large" color={AuthColors.primary} />
    </View>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { session, ready } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const path = segments as readonly string[];
  const root = path[0];
  const authScreen = root === 'auth' ? String(path[1] ?? 'login') : null;
  const signedIn = Boolean(session);
  const guestBlocked = ready && isSupabaseConfigured && !signedIn && !isPublicRoute(path);
  const signedInOnAuthEntry =
    ready &&
    isSupabaseConfigured &&
    signedIn &&
    root === 'auth' &&
    !AUTH_STAY_WHEN_SIGNED_IN.has(authScreen ?? '');

  useEffect(() => {
    if (!ready || !isSupabaseConfigured) return;

    if (guestBlocked) {
      router.replace('/auth/login');
      return;
    }

    if (signedInOnAuthEntry) {
      router.replace('/(tabs)/home');
    }
  }, [guestBlocked, ready, router, signedInOnAuthEntry]);

  if (!ready && isSupabaseConfigured) return <BootScreen />;
  if (guestBlocked || signedInOnAuthEntry) return <BootScreen />;

  return children;
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AuthColors.white,
  },
});
