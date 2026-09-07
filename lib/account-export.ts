import { CHATS, MESSAGES } from '@/constants/chats';
import type { AppSettings } from '@/context/app-settings-context';
import type { PublicAccount } from '@/constants/accounts';

export type ExportSections = {
  profile: boolean;
  chats: boolean;
  settings: boolean;
};

export const DEFAULT_EXPORT_SECTIONS: ExportSections = {
  profile: true,
  chats: true,
  settings: true,
};

type BuildExportInput = {
  profile: PublicAccount;
  settings: AppSettings;
  blockedChatIds: string[];
  sections: ExportSections;
};

export function buildAccountExport({
  profile,
  settings,
  blockedChatIds,
  sections,
}: BuildExportInput) {
  const { password: _password, ...safeSettings } = settings;

  const payload = {
    exportedAt: new Date().toISOString(),
    product: 'Worldgist',
    account: sections.profile
      ? {
          name: profile.name,
          handle: profile.handle,
          bio: profile.bio,
          location: profile.location,
          website: profile.website,
          joined: profile.joined,
          email: settings.email,
          phone: settings.phone,
        }
      : undefined,
    chats: sections.chats
      ? CHATS.map((chat) => ({
          id: chat.id,
          name: chat.name,
          group: Boolean(chat.isGroup),
          preview: chat.preview,
          time: chat.time,
          messages: (MESSAGES[chat.id] ?? []).map((item) => ({
            id: item.id,
            fromMe: item.fromMe,
            time: item.time,
            type: item.type ?? 'text',
            text: item.text,
          })),
        }))
      : undefined,
    privacy: sections.settings
      ? {
          lastSeen: settings.lastSeen,
          profilePhoto: settings.profilePhoto,
          statusVisibility: settings.statusVisibility,
          readReceipts: settings.readReceipts,
          disappearing: settings.disappearing,
          blockScreenshots: settings.blockScreenshots,
          blockedChatIds,
          language: settings.language,
          twoStep: settings.twoStep,
        }
      : undefined,
    settings: sections.settings ? safeSettings : undefined,
  };

  const text = JSON.stringify(payload, null, 2);
  const bytes = text.length;
  const sizeLabel = bytes >= 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${bytes} B`;

  return { payload, text, sizeLabel };
}

export function exportFileName() {
  const stamp = new Date().toISOString().slice(0, 10);
  return `worldgist-data-${stamp}.json`;
}
