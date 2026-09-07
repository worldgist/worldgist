import type { PolicyKey, SupportTopic } from '@/constants/help';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Visibility = 'everyone' | 'contacts' | 'nobody';
export type DisappearAfter = 'off' | '24h' | '7d' | '90d';
export type AutoDownload = 'wifi' | 'always' | 'never';
export type AppLanguage = 'English' | 'Hausa' | 'Yoruba' | 'Igbo' | 'French';
export type WhoCanCall = 'everyone' | 'contacts';

export const VISIBILITY_OPTIONS: { value: Visibility; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'contacts', label: 'My contacts' },
  { value: 'nobody', label: 'Nobody' },
];

export const DISAPPEAR_OPTIONS: { value: DisappearAfter; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '90d', label: '90 days' },
];

export const DOWNLOAD_OPTIONS: { value: AutoDownload; label: string }[] = [
  { value: 'wifi', label: 'Wi-Fi only' },
  { value: 'always', label: 'Always' },
  { value: 'never', label: 'Never' },
];

export const LANGUAGE_OPTIONS: { value: AppLanguage; label: string }[] = [
  { value: 'English', label: 'English' },
  { value: 'Hausa', label: 'Hausa' },
  { value: 'Yoruba', label: 'Yoruba' },
  { value: 'Igbo', label: 'Igbo' },
  { value: 'French', label: 'French' },
];

export type TicketStatus = 'received' | 'reviewing' | 'replied';

export type SupportTicket = {
  id: string;
  topic: SupportTopic;
  subject: string;
  message: string;
  createdAt: string;
  status: TicketStatus;
};

export type AppSettings = {
  email: string;
  phone: string;
  password: string;
  twoStep: boolean;
  securityAlerts: boolean;
  loginAlerts: boolean;
  pinLock: boolean;
  lastSeen: Visibility;
  profilePhoto: Visibility;
  statusVisibility: Visibility;
  readReceipts: boolean;
  nearbyDiscovery: boolean;
  disappearing: DisappearAfter;
  blockScreenshots: boolean;
  whoCanCall: WhoCanCall;
  silenceUnknown: boolean;
  noiseCancel: boolean;
  callWaiting: boolean;
  showCallerId: boolean;
  language: AppLanguage;
  autoDownload: AutoDownload;
  haptics: boolean;
  saveData: boolean;
  deactivated: boolean;
  deactivatedAt: string;
  lastDataExportAt: string;
  lastDataExportSize: string;
  policyAcceptedAt: Partial<Record<PolicyKey, string>>;
  supportTickets: SupportTicket[];
};

const STORAGE_KEY = 'worldgist.app-settings.v1';

const DEFAULTS: AppSettings = {
  email: '',
  phone: '',
  password: '',
  twoStep: false,
  securityAlerts: true,
  loginAlerts: true,
  pinLock: false,
  lastSeen: 'contacts',
  profilePhoto: 'everyone',
  statusVisibility: 'contacts',
  readReceipts: true,
  nearbyDiscovery: false,
  disappearing: 'off',
  blockScreenshots: false,
  whoCanCall: 'everyone',
  silenceUnknown: false,
  noiseCancel: true,
  callWaiting: true,
  showCallerId: true,
  language: 'English',
  autoDownload: 'wifi',
  haptics: true,
  saveData: false,
  deactivated: false,
  deactivatedAt: '',
  lastDataExportAt: '',
  lastDataExportSize: '',
  policyAcceptedAt: {},
  supportTickets: [],
};

function withoutSecrets(settings: AppSettings) {
  const { password: _password, email: _email, phone: _phone, ...rest } = settings;
  return rest;
}

type AppSettingsValue = {
  settings: AppSettings;
  patchSettings: (patch: Partial<AppSettings>) => void;
  deactivateAccount: () => void;
  reactivateAccount: () => void;
  acceptPolicy: (key: PolicyKey) => void;
  sendSupportMessage: (input: { topic: SupportTopic; subject: string; message: string }) => SupportTicket;
};

const AppSettingsContext = createContext<AppSettingsValue | null>(null);
export { AppSettingsContext };

export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive) return;
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<AppSettings>;
          setSettings((current) => ({
            ...current,
            ...parsed,
            password: '',
            email: current.email,
            phone: current.phone,
          }));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(withoutSecrets(settings))).catch(() => undefined);
  }, [ready, settings]);

  const patchSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  }, []);

  const deactivateAccount = useCallback(() => {
    setSettings((current) => ({
      ...current,
      deactivated: true,
      deactivatedAt: new Date().toISOString(),
    }));
  }, []);

  const reactivateAccount = useCallback(() => {
    setSettings((current) => ({
      ...current,
      deactivated: false,
      deactivatedAt: '',
    }));
  }, []);

  const acceptPolicy = useCallback((key: PolicyKey) => {
    const acceptedAt = new Date().toISOString();
    setSettings((current) => ({
      ...current,
      policyAcceptedAt: { ...current.policyAcceptedAt, [key]: acceptedAt },
    }));
  }, []);

  const sendSupportMessage = useCallback(
    (input: { topic: SupportTopic; subject: string; message: string }) => {
      const ticket: SupportTicket = {
        id: `msg-${Date.now()}`,
        topic: input.topic,
        subject: input.subject.trim(),
        message: input.message.trim(),
        createdAt: new Date().toISOString(),
        status: 'received',
      };
      setSettings((current) => ({
        ...current,
        supportTickets: [ticket, ...current.supportTickets],
      }));
      return ticket;
    },
    [],
  );

  const value = useMemo(
    () => ({
      settings,
      patchSettings,
      deactivateAccount,
      reactivateAccount,
      acceptPolicy,
      sendSupportMessage,
    }),
    [settings, patchSettings, deactivateAccount, reactivateAccount, acceptPolicy, sendSupportMessage],
  );

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export function useAppSettings() {
  const value = useContext(AppSettingsContext);
  if (!value) throw new Error('useAppSettings must be used within AppSettingsProvider');
  return value;
}

export function visibilityLabel(value: Visibility) {
  return VISIBILITY_OPTIONS.find((item) => item.value === value)?.label ?? value;
}

export function disappearLabel(value: DisappearAfter) {
  return DISAPPEAR_OPTIONS.find((item) => item.value === value)?.label ?? value;
}

export function downloadLabel(value: AutoDownload) {
  return DOWNLOAD_OPTIONS.find((item) => item.value === value)?.label ?? value;
}
