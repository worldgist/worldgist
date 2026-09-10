import { AuthHeader } from '@/components/auth/auth-header';
import { PinDots } from '@/components/auth/pin-dots';
import { PinKeypad } from '@/components/auth/pin-keypad';
import { SuccessModal } from '@/components/auth/success-modal';
import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

export default function ConfirmPinScreen() {
  const { pin: originalPin = '' } = useLocalSearchParams<{ pin?: string }>();
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState(false);
  const [created, setCreated] = useState(false);

  useEffect(() => {
    if (confirmPin.length !== 4) return;

    if (confirmPin === originalPin) {
      const timeout = setTimeout(() => setCreated(true), 220);
      return () => clearTimeout(timeout);
    }

    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    setError(true);
    const timeout = setTimeout(() => {
      setConfirmPin('');
      setError(false);
    }, 500);
    return () => clearTimeout(timeout);
  }, [confirmPin, originalPin]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.content}>
        <AuthHeader variant="brand" />
        <Text style={styles.title}>Confirm your PIN</Text>
        <Text style={styles.subtitle}>Enter the same 4-digit PIN to confirm</Text>

        <PinDots pin={confirmPin} error={error} />

        <View style={styles.feedback}>
          {error ? (
            <>
              <Ionicons name="close-circle" size={18} color="#EF4444" />
              <Text style={styles.errorText}>PINs don&apos;t match. Try again.</Text>
            </>
          ) : (
            <>
              <Ionicons
                name={confirmPin.length === 4 ? 'checkmark-circle' : 'ellipse-outline'}
                size={18}
                color={confirmPin.length === 4 ? AuthColors.success : AuthColors.lightMuted}
              />
              <Text
                style={[
                  styles.hint,
                  confirmPin.length === 4 && styles.hintMet,
                ]}>
                Re-enter your 4-digit PIN
              </Text>
            </>
          )}
        </View>

        <View style={styles.keypad}>
          <PinKeypad
            onKey={(key) => {
              if (error) return;
              setConfirmPin((value) => (value.length < 4 ? value + key : value));
            }}
            onBackspace={() => {
              setError(false);
              setConfirmPin((value) => value.slice(0, -1));
            }}
          />
        </View>
      </View>

      <SuccessModal
        visible={created}
        title="PIN Created!"
        message="Your 4-digit PIN has been set successfully."
        buttonLabel="Done"
        onContinue={() => {
          setCreated(false);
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
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
    marginTop: 28,
  },
  subtitle: {
    fontSize: 14,
    color: AuthColors.lightMuted,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 28,
  },
  feedback: {
    marginTop: 24,
    backgroundColor: AuthColors.lightCard,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hint: {
    color: AuthColors.lightMuted,
    fontSize: 13,
  },
  hintMet: {
    color: AuthColors.lightText,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '600',
  },
  keypad: {
    marginTop: 'auto',
    paddingBottom: 8,
  },
});
