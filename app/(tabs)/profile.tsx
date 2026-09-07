import { ProfileView } from '@/components/profile/profile-view';

import { AuthColors } from '@/constants/auth';

import { useAuth } from '@/context/auth-context';

import { useProfile } from '@/context/profile-context';

import { isSupabaseConfigured } from '@/lib/supabase';

import { router, useFocusEffect } from 'expo-router';

import { useCallback, useState } from 'react';

import { ActivityIndicator, StyleSheet, View } from 'react-native';



export default function ProfileScreen() {

  const { user, ready } = useAuth();

  const { profile, hydrateProfile } = useProfile();

  const [booting, setBooting] = useState(() => !profile.name);



  useFocusEffect(

    useCallback(() => {

      let cancelled = false;



      if (!ready) return () => {

        cancelled = true;

      };



      if (isSupabaseConfigured && !user) {

        const id = requestAnimationFrame(() => {

          router.navigate('/auth');

        });

        return () => {

          cancelled = true;

          cancelAnimationFrame(id);

        };

      }



      const hasProfile = Boolean(profile.name && (profile.supabaseId || !isSupabaseConfigured));

      if (hasProfile) {

        setBooting(false);

        void hydrateProfile().catch(() => undefined);

        return () => {

          cancelled = true;

        };

      }



      setBooting(true);

      void hydrateProfile()

        .catch(() => undefined)

        .finally(() => {

          if (!cancelled) setBooting(false);

        });



      return () => {

        cancelled = true;

      };

    }, [hydrateProfile, profile.name, profile.supabaseId, ready, user]),

  );



  if (!ready || (isSupabaseConfigured && !user)) {

    return (

      <View style={styles.boot}>

        <ActivityIndicator color={AuthColors.primary} />

      </View>

    );

  }



  if (booting && !profile.name) {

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


