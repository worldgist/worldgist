import { BLANK_ACCOUNT, getAccount, SELF_ACCOUNT, type PublicAccount } from '@/constants/accounts';
import { toSafeUserMessage } from '@/lib/errors';
import { logError } from '@/lib/log';
import { initialsFromName, normalizeHandle } from '@/lib/profile-format';
import {
  fetchProfileCard,
  saveProfileEdits as persistProfileEdits,
  type ProfileRow,
} from '@/lib/profile-api';
import { isSupabaseConfigured } from '@/lib/supabase';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export type ProfilePatch = Partial<
  Pick<
    PublicAccount,
    'name' | 'handle' | 'bio' | 'location' | 'website' | 'coverLine' | 'coverImage' | 'avatarUri'
  >
>;

type ProfileContextValue = {
  profile: PublicAccount;
  updateProfile: (patch: ProfilePatch) => void;
  saveProfileEdits: (patch: ProfilePatch) => Promise<void>;
  applyRemoteProfile: (row: ProfileRow | PublicAccount) => void;
  hydrateProfile: (userId?: string) => Promise<void>;
  resetProfile: () => void;
  accountById: (id?: string | null) => PublicAccount | undefined;
  rememberAccount: (account: PublicAccount) => void;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

function seedSelf() {
  return isSupabaseConfigured ? { ...BLANK_ACCOUNT } : { ...SELF_ACCOUNT };
}

function isAccount(value: ProfileRow | PublicAccount): value is PublicAccount {
  return 'handle' in value && 'stats' in value;
}

function mergeProfile(current: PublicAccount, patch: ProfilePatch): PublicAccount {
  const name = patch.name?.trim() || current.name;
  const handle = patch.handle != null ? normalizeHandle(patch.handle) || current.handle : current.handle;
  return {
    ...current,
    ...patch,
    name,
    handle,
    initials: initialsFromName(name),
    bio: patch.bio != null ? patch.bio.trim() : current.bio,
    location: patch.location != null ? patch.location.trim() : current.location,
    website: patch.website != null ? patch.website.trim().replace(/^https?:\/\//i, '') : current.website,
    coverLine: patch.coverLine != null ? patch.coverLine.trim() : current.coverLine,
    // Don't let `undefined` from a partial patch wipe an existing photo.
    avatarUri: 'avatarUri' in patch ? patch.avatarUri : current.avatarUri,
    coverImage: 'coverImage' in patch ? patch.coverImage : current.coverImage,
  };
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<PublicAccount>(seedSelf);
  const [accounts, setAccounts] = useState<Record<string, PublicAccount>>({});

  const rememberAccount = useCallback((account: PublicAccount) => {
    setAccounts((current) => {
      const next = { ...current, [account.id]: account };
      if (account.supabaseId) next[account.supabaseId] = account;
      const handle = String(account.handle ?? '')
        .replace(/^@/, '')
        .trim();
      if (handle) next[handle] = account;
      return next;
    });
  }, []);

  const updateProfile = useCallback((patch: ProfilePatch) => {
    setProfile((current) => mergeProfile(current, patch));
  }, []);

  const applyRemoteProfile = useCallback((row: ProfileRow | PublicAccount) => {
    if (isAccount(row)) {
      setProfile((current) => ({ ...row, id: 'me', color: current.color || row.color }));
      rememberAccount({ ...row, id: 'me' });
      return;
    }
    void fetchProfileCard(row.id).then((account) => {
      if (!account) return;
      setProfile((current) => ({ ...account, id: 'me', color: current.color || account.color }));
      rememberAccount({ ...account, id: 'me' });
    });
  }, [rememberAccount]);

  const hydrateProfile = useCallback(async (userId?: string) => {
    const account = await fetchProfileCard(userId ?? null);
    if (!account) return;
    setProfile((current) => ({ ...account, id: 'me', color: current.color || account.color }));
    rememberAccount({ ...account, id: 'me' });
  }, [rememberAccount]);

  const resetProfile = useCallback(() => {
    setProfile(seedSelf());
    setAccounts({});
  }, []);

  const saveProfileEdits = useCallback(async (patch: ProfilePatch) => {
    const local = mergeProfile(profile, patch);
    if (!isSupabaseConfigured) {
      setProfile(local);
      return;
    }
    try {
      const saved = await persistProfileEdits({
        displayName: local.name,
        username: local.handle,
        bio: local.bio,
        location: local.location,
        website: local.website,
        coverLine: local.coverLine,
        avatarUri: local.avatarUri,
        coverImage: local.coverImage,
      });
      const next = { ...saved, id: 'me' as const, color: profile.color };
      setProfile(next);
      rememberAccount(next);
    } catch (error) {
      logError('api', error, { action: 'save_profile' });
      throw new Error(toSafeUserMessage(error, 'Could not save your profile.'));
    }
  }, [profile, rememberAccount]);

  const accountById = useCallback(
    (id?: string | null) => {
      if (!id || id === 'me' || (profile.supabaseId && id === profile.supabaseId)) return profile;
      return accounts[id] ?? (isSupabaseConfigured ? undefined : getAccount(id));
    },
    [accounts, profile],
  );

  const value = useMemo(
    () => ({
      profile,
      updateProfile,
      saveProfileEdits,
      applyRemoteProfile,
      hydrateProfile,
      resetProfile,
      accountById,
      rememberAccount,
    }),
    [profile, updateProfile, saveProfileEdits, applyRemoteProfile, hydrateProfile, resetProfile, accountById, rememberAccount],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('useProfile must be used within ProfileProvider');
  return value;
}
