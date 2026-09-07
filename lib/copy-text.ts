import { Alert, Platform } from 'react-native';

/** Copy text without hard-importing expo-clipboard at bundle time. */
export async function copyText(text: string) {
  const value = text.trim();
  if (!value) return false;

  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      return false;
    }
  }

  try {
    // Lazy require keeps Metro from failing when the native module is unavailable in Expo Go.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Clipboard = require('expo-clipboard') as typeof import('expo-clipboard');
    await Clipboard.setStringAsync(value);
    return true;
  } catch {
    return false;
  }
}

export async function copyTextWithFeedback(text: string) {
  const ok = await copyText(text);
  if (!ok) {
    Alert.alert('Copy', 'Could not copy on this device.');
  }
}
