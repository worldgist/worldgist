import { AuthHeader } from '@/components/auth/auth-header';
import { PinDots } from '@/components/auth/pin-dots';
import { PinKeypad } from '@/components/auth/pin-keypad';
import { AuthColors, isEasyPin } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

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

export default function SetupPinScreen() {
  const [pin, setPin] = useState('');

  const hasFour = pin.length === 4;
  const notEasy = hasFour && !isEasyPin(pin);

  useEffect(() => {
    if (!hasFour || !notEasy) return;
    const timeout = setTimeout(() => {
      router.push({ pathname: '/auth/confirm-pin', params: { pin } });
      setPin('');
    }, 280);
    return () => clearTimeout(timeout);
  }, [hasFour, notEasy, pin]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.content}>
        <AuthHeader variant="brand" />
        <Text style={styles.title}>Create a 4-digit PIN</Text>
        <Text style={styles.subtitle}>Set a PIN to secure your account</Text>

        <PinDots pin={pin} />

        <View style={styles.rules}>
          <RuleRow label="Use 4 digits" met={hasFour} />
          <RuleRow label="Don't use easy numbers" met={notEasy} />
          <RuleRow label="Keep your PIN private" met />
        </View>

        <View style={styles.keypad}>
          <PinKeypad
            onKey={(key) => setPin((value) => (value.length < 4 ? value + key : value))}
            onBackspace={() => setPin((value) => value.slice(0, -1))}
          />
        </View>
      </View>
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
  rules: {
    marginTop: 24,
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
  keypad: {
    marginTop: 'auto',
    paddingBottom: 8,
  },
});
