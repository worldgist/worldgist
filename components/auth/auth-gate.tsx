import { BrandLogo } from '@/components/brand-logo';
import { AuthColors } from '@/constants/auth';
import { useAuth } from '@/context/auth-context';
import { isSupabaseConfigured } from '@/lib/supabase';
import { router, usePathname, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

const PUBLIC_PREFIXES = ['auth', 'help'] as const;
const AUTH_STAY_WHEN_SIGNED_IN = new Set(['reset-password', 'setup-pin', 'verify-email']);

function isPublicRoute(segments: string[]) {
  const root = segments[0];
  return PUBLIC_PREFIXES.some((prefix) => root === prefix);
}

function isAppEntry(pathname: string, segments: string[]) {
  const path = pathname.replace(/\/$/, '') || '/';
  if (path === '/' || path === '/index' || path === '/(tabs)' || path === '/(tabs)/index') {
    return true;
  }
  const visible = segments.filter((segment) => !segment.startsWith('('));
  return visible.length === 0 || (visible.length === 1 && visible[0] === 'index');
}

function AuthBootScreen() {
  return (
    <View style={styles.boot}>
      <BrandLogo size="md" />
      <ActivityIndicator color={AuthColors.primary} style={styles.spinner} />
    </View>
  );
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const signedIn = Boolean(user);
  const segments = useSegments();
  const pathname = usePathname();
  const sentHomeFromEntry = useRef(false);

  const root = segments[0];
  const isAuth = root === 'auth';
  const authScreen = isAuth ? segments[1] : undefined;
  const guestBlocked = !isPublicRoute(segments as string[]);
  const sessionReady = ready || !isSupabaseConfigured;
  const sendingGuestToLogin = sessionReady && isSupabaseConfigured && !signedIn && guestBlocked;
  const sendingUserHomeFromAuth =
    sessionReady &&
    isSupabaseConfigured &&
    signedIn &&
    isAuth &&
    !AUTH_STAY_WHEN_SIGNED_IN.has(authScreen ?? '');
  const sendingUserHomeFromEntry =
    sessionReady &&
    isSupabaseConfigured &&
    signedIn &&
    !sentHomeFromEntry.current &&
    isAppEntry(pathname, segments as string[]);
  const showBoot =
    !sessionReady || sendingGuestToLogin || sendingUserHomeFromAuth || sendingUserHomeFromEntry;

  useEffect(() => {
    if (!isSupabaseConfigured || !ready) return;

    if (!signedIn) {
      sentHomeFromEntry.current = false;
      if (guestBlocked) {
        router.replace('/auth/login');
      }
      return;
    }

    if (isAuth && !AUTH_STAY_WHEN_SIGNED_IN.has(authScreen ?? '')) {
      router.replace('/(tabs)/home');
      return;
    }

    if (!sentHomeFromEntry.current) {
      sentHomeFromEntry.current = true;
      if (isAppEntry(pathname, segments as string[])) {
        router.replace('/(tabs)/home');
      }
    }
  }, [authScreen, guestBlocked, isAuth, pathname, ready, segments, signedIn]);

  return (
    <View style={styles.root}>
      {children}
      {showBoot ? (
        <View style={styles.overlay}>
          <AuthBootScreen />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    pointerEvents: 'auto',
  },
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AuthColors.white,
  },
  spinner: {
    marginTop: 20,
  },
});
