import { AuthHeader } from '@/components/auth/auth-header';
import { AuthColors } from '@/constants/auth';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

const ROUTES: Record<string, '/account' | '/privacy' | '/settings' | '/help' | '/calls'> = {
  Account: '/account',
  Privacy: '/privacy',
  Settings: '/settings',
  Help: '/help',
  Calls: '/calls',
};

export default function SettingScreen() {
  const { title, subtitle } = useLocalSearchParams<{ title?: string; subtitle?: string }>();
  const route = title ? ROUTES[title] : undefined;
  if (route) return <Redirect href={route} />;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <AuthHeader />
      <View style={styles.body}>
        <Text style={styles.title}>{title || 'Settings'}</Text>
        <Text style={styles.subtitle}>{subtitle || 'Manage this Worldgist setting.'}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.lightBg,
  },
  body: {
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  subtitle: {
    marginTop: 8,
    fontSize: 14,
    color: AuthColors.lightMuted,
    lineHeight: 20,
  },
});
