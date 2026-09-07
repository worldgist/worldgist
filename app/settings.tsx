import {
  SettingsGroup,
  SettingsPage,
  SettingsRow,
  SettingsSwitch,
  pickOption,
} from '@/components/settings/settings-ui';
import {
  DOWNLOAD_OPTIONS,
  LANGUAGE_OPTIONS,
  downloadLabel,
  useAppSettings,
} from '@/context/app-settings-context';

export default function AppSettingsScreen() {
  const { settings, patchSettings } = useAppSettings();

  return (
    <SettingsPage title="Settings" subtitle="Language, media, and how Worldgist behaves on this device.">
      <SettingsGroup title="App">
        <SettingsRow
          icon="language-outline"
          title="Language"
          value={settings.language}
          onPress={() =>
            pickOption('Language', LANGUAGE_OPTIONS, settings.language, (language) =>
              patchSettings({ language }),
            )
          }
        />
        <SettingsRow
          icon="download-outline"
          title="Auto-download media"
          value={downloadLabel(settings.autoDownload)}
          onPress={() =>
            pickOption('Auto-download', DOWNLOAD_OPTIONS, settings.autoDownload, (autoDownload) =>
              patchSettings({ autoDownload }),
            )
          }
        />
        <SettingsSwitch
          icon="pulse-outline"
          title="Haptic feedback"
          value={settings.haptics}
          onValueChange={(haptics) => patchSettings({ haptics })}
        />
        <SettingsSwitch
          icon="leaf-outline"
          title="Data saver"
          subtitle="Use less mobile data for photos and video"
          value={settings.saveData}
          last
          onValueChange={(saveData) => patchSettings({ saveData })}
        />
      </SettingsGroup>
    </SettingsPage>
  );
}
