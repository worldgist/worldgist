import {
  SettingsGroup,
  SettingsPage,
  SettingsRow,
  SettingsSwitch,
} from '@/components/settings/settings-ui';
import { useAppSettings } from '@/context/app-settings-context';
import { useCallLog } from '@/context/call-log-context';
import { router } from 'expo-router';
import { Alert } from 'react-native';

export default function CallSettingsScreen() {
  const { settings, patchSettings } = useAppSettings();
  const { clearRecents } = useCallLog();

  return (
    <SettingsPage
      title="Call settings"
      subtitle="Control who can reach you and how voice and video calls behave.">
      <SettingsGroup title="Incoming">
        <SettingsSwitch
          icon="close-circle-outline"
          title="Silence unknown callers"
          subtitle="Unknown numbers go to recents without ringing"
          value={settings.silenceUnknown}
          onValueChange={(silenceUnknown) => patchSettings({ silenceUnknown })}
        />
        <SettingsSwitch
          icon="git-merge-outline"
          title="Call waiting"
          subtitle="Hear a tone when someone else is calling"
          value={settings.callWaiting}
          onValueChange={(callWaiting) => patchSettings({ callWaiting })}
        />
        <SettingsSwitch
          icon="person-outline"
          title="Show my caller ID"
          last
          value={settings.showCallerId}
          onValueChange={(showCallerId) => patchSettings({ showCallerId })}
        />
      </SettingsGroup>

      <SettingsGroup title="Audio and video">
        <SettingsSwitch
          icon="mic-outline"
          title="Noise cancellation"
          subtitle="Reduce background sound on voice calls"
          value={settings.noiseCancel}
          last
          onValueChange={(noiseCancel) => patchSettings({ noiseCancel })}
        />
      </SettingsGroup>

      <SettingsGroup title="History">
        <SettingsRow icon="time-outline" title="Call history" onPress={() => router.push('/calls')} />
        <SettingsRow
          icon="trash-outline"
          title="Clear recents"
          last
          danger
          onPress={() =>
            Alert.alert('Clear recents?', 'This removes call history from this device.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Clear', style: 'destructive', onPress: clearRecents },
            ])
          }
        />
      </SettingsGroup>
    </SettingsPage>
  );
}
