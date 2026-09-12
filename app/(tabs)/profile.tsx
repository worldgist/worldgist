import { ProfileView } from '@/components/profile/profile-view';
import { AuthColors } from '@/constants/auth';
import { useAuth } from '@/context/auth-context';
import { useMeProfile } from '@/hooks/use-me-profile';
import { isSupabaseConfigured } from '@/lib/supabase';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

export default function ProfileScreen() {
  const { user, ready } = useAuth();
  const { profile, isStale, refetch } = useMeProfile();

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;

      if (isSupabaseConfigured && !user) {
        const id = requestAnimationFrame(() => {
          router.navigate('/auth');
        });
        return () => cancelAnimationFrame(id);
      }

      if (isSupabaseConfigured && user && isStale) {
        void refetch();
      }
    }, [isStale, ready, refetch, user]),
  );

  // Show profile chrome immediately from local/metadata/cache; redirect guests in background.
  if (ready && isSupabaseConfigured && !user) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator color={AuthColors.primary} />
      </View>
    );
  }

  return <ProfileView account={profile} isSelf />;
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AuthColors.white,
  },
});
