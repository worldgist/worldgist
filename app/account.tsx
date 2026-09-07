import { Avatar } from '@/components/chat/avatar';
import {
  FieldModal,
  SettingsGroup,
  SettingsPage,
  SettingsRow,
  SettingsSwitch,
} from '@/components/settings/settings-ui';
import { AuthColors } from '@/constants/auth';
import { useAppSettings } from '@/context/app-settings-context';
import { useAuth } from '@/context/auth-context';
import { useProfile } from '@/context/profile-context';
import { updateAccountEmail, updateAccountPhone } from '@/lib/account-api';
import { toSafeUserMessage } from '@/lib/errors';
import { isSupabaseConfigured } from '@/lib/supabase';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

export default function AccountScreen() {
  const { profile } = useProfile();
  const { settings, patchSettings } = useAppSettings();
  const { signOut, user } = useAuth();
  const [field, setField] = useState<'email' | 'phone' | null>(null);
  const email = user?.email || settings.email;
  const phone = String(user?.user_metadata?.phone ?? settings.phone);

  return (
    <SettingsPage title="Account" subtitle="Security, sign-in, and the details used to reach you.">
      <Pressable onPress={() => router.push('/edit-profile')} style={styles.profile}>
        <Avatar
          initials={profile.initials}
          color={profile.color}
          size={56}
          uri={profile.avatarUri}
          verified={profile.verified}
        />
        <View style={styles.profileCopy}>
          <Text style={styles.profileName}>{profile.name}</Text>
          <Text style={styles.profileHandle}>{profile.handle}</Text>
        </View>
        <Text style={styles.edit}>Edit</Text>
      </Pressable>

      <SettingsGroup title="Sign-in">
        <SettingsRow
          icon="mail-outline"
          title="Email"
          value={email || 'Add email'}
          onPress={() => setField('email')}
        />
        <SettingsRow
          icon="call-outline"
          title="Phone number"
          value={phone || 'Add number'}
          onPress={() => setField('phone')}
        />
        <SettingsRow
          icon="key-outline"
          title="Change password"
          last
          onPress={() => router.push('/change-password')}
        />
      </SettingsGroup>

      <SettingsGroup title="Security">
        <SettingsSwitch
          icon="shield-checkmark-outline"
          title="Two-step verification"
          subtitle="Ask for extra confirmation on new devices"
          value={settings.twoStep}
          onValueChange={(twoStep) => patchSettings({ twoStep })}
        />
        <SettingsSwitch
          icon="lock-closed-outline"
          title="PIN lock"
          subtitle="Require your PIN when opening Worldgist"
          value={settings.pinLock}
          onValueChange={(pinLock) => {
            patchSettings({ pinLock });
            if (pinLock) router.push('/auth/setup-pin');
          }}
        />
        <SettingsSwitch
          icon="notifications-outline"
          title="Security notifications"
          subtitle="Alert me about new logins and PIN changes"
          value={settings.securityAlerts}
          onValueChange={(securityAlerts) => patchSettings({ securityAlerts })}
        />
        <SettingsSwitch
          icon="globe-outline"
          title="Login alerts"
          subtitle="Email me when a new device signs in"
          value={settings.loginAlerts}
          last
          onValueChange={(loginAlerts) => patchSettings({ loginAlerts })}
        />
      </SettingsGroup>

      <SettingsGroup title="Your data">
        <SettingsRow
          icon="download-outline"
          title="Download my data"
          value={settings.lastDataExportAt ? settings.lastDataExportSize || 'Ready' : undefined}
          onPress={() => router.push('/download-data')}
        />
        <SettingsRow
          icon="log-out-outline"
          title="Log out"
          onPress={() =>
            Alert.alert('Log out?', 'You will need to sign in again to use Worldgist.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Log Out', style: 'destructive', onPress: () => void signOut().then(() => router.replace('/auth/login')) },
            ])
          }
        />
        <SettingsRow
          icon="trash-outline"
          title="Deactivate account"
          last
          danger
          onPress={() => router.push('/deactivate-account')}
        />
      </SettingsGroup>

      <FieldModal
        visible={field === 'email'}
        title="Email"
        value={email}
        placeholder="name@email.com"
        keyboardType="email-address"
        onClose={() => setField(null)}
        onSave={async (next) => {
          if (!next.includes('@')) {
            Alert.alert('Email', 'Enter a valid email address.');
            return false;
          }
          try {
            if (isSupabaseConfigured) await updateAccountEmail(next);
            patchSettings({ email: next });
            Alert.alert('Email updated', 'Check that inbox if Worldgist sent a confirmation.');
          } catch (error) {
            Alert.alert('Email', toSafeUserMessage(error, 'Could not update your email.'));
            return false;
          }
        }}
      />
      <FieldModal
        visible={field === 'phone'}
        title="Phone number"
        value={phone}
        placeholder="+234 800 000 0000"
        keyboardType="phone-pad"
        onClose={() => setField(null)}
        onSave={async (next) => {
          if (next.replace(/\D/g, '').length < 10) {
            Alert.alert('Phone', 'Enter a valid phone number.');
            return false;
          }
          try {
            if (isSupabaseConfigured) await updateAccountPhone(next);
            patchSettings({ phone: next });
            Alert.alert('Number updated', 'Account recovery can use this number.');
          } catch (error) {
            Alert.alert('Phone', toSafeUserMessage(error, 'Could not update your number.'));
            return false;
          }
        }}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  profile: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: AuthColors.white,
  },
  profileCopy: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  profileHandle: {
    marginTop: 2,
    fontSize: 14,
    color: AuthColors.lightMuted,
  },
  edit: {
    fontSize: 14,
    fontWeight: '800',
    color: AuthColors.primary,
  },
});
