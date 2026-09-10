import { toSafeUserMessage } from '@/lib/errors';
import { logError } from '@/lib/log';
import { router } from 'expo-router';
import { Alert, Platform } from 'react-native';

type SignOutFn = () => Promise<void>;

async function runSignOut(signOut: SignOutFn) {
  try {
    await signOut();
  } catch (error) {
    logError('auth', error, { action: 'sign_out' });
    Alert.alert('Log out', toSafeUserMessage(error, 'Could not log out. Try again.'));
    return;
  }
  router.replace('/auth/login');
}

/** Confirm, end the Supabase session, then send the user to login. */
export function confirmLogout(signOut: SignOutFn) {
  const title = 'Log out?';
  const message = 'You will need to sign in again to use Worldgist.';

  if (Platform.OS === 'web') {
    const ok =
      typeof globalThis.confirm === 'function' ? globalThis.confirm(`${title}\n\n${message}`) : true;
    if (ok) void runSignOut(signOut);
    return;
  }

  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Log out',
      style: 'destructive',
      onPress: () => void runSignOut(signOut),
    },
  ]);
}

/** Log out immediately (no confirm). Used after account deactivation. */
export async function logoutNow(signOut: SignOutFn) {
  await runSignOut(signOut);
}
