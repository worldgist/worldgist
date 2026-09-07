import {
  SettingsGroup,
  SettingsPage,
  SettingsRow,
  SettingsSwitch,
  pickOption,
} from '@/components/settings/settings-ui';
import { AuthColors } from '@/constants/auth';
import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import {
  DISAPPEAR_OPTIONS,
  VISIBILITY_OPTIONS,
  disappearLabel,
  useAppSettings,
  visibilityLabel,
  type WhoCanCall,
} from '@/context/app-settings-context';
import { useChatModeration } from '@/context/chat-moderation-context';
import { Avatar } from '@/components/chat/avatar';
import { fetchBlockedAccounts } from '@/lib/account-api';
import { openAccount } from '@/lib/open-account';
import type { PublicAccount } from '@/constants/accounts';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

export default function PrivacyScreen() {
  const { settings, patchSettings } = useAppSettings();
  const { blockedChatIds, unblockUser } = useChatModeration();
  const [blockedPeople, setBlockedPeople] = useState<PublicAccount[]>([]);

  useEffect(() => {
    let alive = true;
    void fetchBlockedAccounts()
      .then((accounts) => {
        if (alive) setBlockedPeople(accounts);
      })
      .catch(() => {
        if (alive) setBlockedPeople([]);
      });
    return () => {
      alive = false;
    };
  }, [blockedChatIds]);

  return (
    <SettingsPage
      title="Privacy"
      subtitle="Control who sees you, who can call, and how long messages stay.">
      <SettingsGroup title="Who can see">
        <SettingsRow
          icon="time-outline"
          title="Last seen"
          value={visibilityLabel(settings.lastSeen)}
          onPress={() =>
            pickOption('Last seen', VISIBILITY_OPTIONS, settings.lastSeen, (lastSeen) =>
              patchSettings({ lastSeen }),
            )
          }
        />
        <SettingsRow
          icon="image-outline"
          title="Profile photo"
          value={visibilityLabel(settings.profilePhoto)}
          onPress={() =>
            pickOption('Profile photo', VISIBILITY_OPTIONS, settings.profilePhoto, (profilePhoto) =>
              patchSettings({ profilePhoto }),
            )
          }
        />
        {STATUS_FEATURES_ENABLED ? (
          <SettingsRow
            icon="radio-outline"
            title="Status"
            value={visibilityLabel(settings.statusVisibility)}
            onPress={() =>
              pickOption('Status', VISIBILITY_OPTIONS, settings.statusVisibility, (statusVisibility) =>
                patchSettings({ statusVisibility }),
              )
            }
          />
        ) : null}
        <SettingsSwitch
          icon="navigate-outline"
          title="People Nearby"
          subtitle="Let others find you by approximate location on the Contacts tab"
          value={settings.nearbyDiscovery}
          last
          onValueChange={(nearbyDiscovery) => patchSettings({ nearbyDiscovery })}
        />
      </SettingsGroup>

      <SettingsGroup title="Messages">
        <SettingsSwitch
          icon="checkmark-done-outline"
          title="Read receipts"
          subtitle="People see when you have read their messages"
          value={settings.readReceipts}
          onValueChange={(readReceipts) => patchSettings({ readReceipts })}
        />
        <SettingsRow
          icon="timer-outline"
          title="Disappearing messages"
          value={disappearLabel(settings.disappearing)}
          onPress={() =>
            pickOption('Default timer', DISAPPEAR_OPTIONS, settings.disappearing, (disappearing) =>
              patchSettings({ disappearing }),
            )
          }
        />
        <SettingsSwitch
          icon="scan-outline"
          title="Block screenshots"
          subtitle="Ask chats to hide screen capture by default"
          value={settings.blockScreenshots}
          last
          onValueChange={(blockScreenshots) => patchSettings({ blockScreenshots })}
        />
      </SettingsGroup>

      <SettingsGroup title="Calls">
        <SettingsRow
          icon="call-outline"
          title="Who can call me"
          value={settings.whoCanCall === 'contacts' ? 'My contacts' : 'Everyone'}
          last
          onPress={() =>
            pickOption(
              'Who can call me',
              [
                { value: 'everyone', label: 'Everyone' },
                { value: 'contacts', label: 'My contacts' },
              ],
              settings.whoCanCall,
              (whoCanCall: WhoCanCall) => patchSettings({ whoCanCall }),
            )
          }
        />
      </SettingsGroup>

      <SettingsGroup title="Blocked accounts">
        {blockedPeople.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>You have not blocked anyone.</Text>
          </View>
        ) : (
          blockedPeople.map((account, index) => {
            const id = account.supabaseId || account.id;
            return (
              <View
                key={id}
                style={[styles.blocked, index < blockedPeople.length - 1 && styles.blockedBorder]}>
                <Pressable
                  style={styles.blockedPerson}
                  onPress={() => openAccount(id)}>
                  <Avatar
                    initials={account.initials}
                    color={account.color}
                    size={40}
                    uri={account.avatarUri}
                    verified={account.verified}
                  />
                  <View style={styles.blockedCopy}>
                    <Text style={styles.blockedName}>{account.name}</Text>
                    <Text style={styles.blockedHandle}>{account.handle || 'Blocked'}</Text>
                  </View>
                </Pressable>
                <Pressable
                  onPress={() =>
                    Alert.alert(`Unblock ${account.name}?`, 'They will be able to message you again.', [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Unblock',
                        onPress: () => {
                          unblockUser(id);
                          setBlockedPeople((current) => current.filter((item) => (item.supabaseId || item.id) !== id));
                        },
                      },
                    ])
                  }
                  style={styles.unblock}>
                  <Text style={styles.unblockText}>Unblock</Text>
                </Pressable>
              </View>
            );
          })
        )}
      </SettingsGroup>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  empty: {
    paddingHorizontal: 16,
    paddingVertical: 18,
  },
  emptyText: {
    fontSize: 14,
    color: AuthColors.lightMuted,
  },
  blocked: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  blockedBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
  },
  blockedPerson: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  blockedCopy: {
    flex: 1,
  },
  blockedName: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  blockedHandle: {
    marginTop: 1,
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  unblock: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unblockText: {
    fontSize: 13,
    fontWeight: '800',
    color: AuthColors.primary,
  },
});
