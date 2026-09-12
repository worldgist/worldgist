import type { VerificationStatus } from '@/constants/accounts';

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  unverified: 'Not verified',
  pending: 'Verification pending',
  verified: 'Verified',
  rejected: 'Verification declined',
};

export function websiteHref(site: string) {
  const value = site.trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value.replace(/^\/+/, '')}`;
}

export function websiteLabel(site: string) {
  return site.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

export function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const second = parts[1]?.[0] ?? parts[0]?.[1] ?? '';
  return `${first}${second}`.toUpperCase() || 'WG';
}

export function normalizeHandle(value: string) {
  const clean = value.trim().replace(/^@+/, '').replace(/\s+/g, '_');
  return clean ? `@${clean}` : '';
}

export function handleFromProfile(id?: string | null, username?: string | null, handle?: string | null) {
  const fromHandle = handle ? normalizeHandle(handle) : '';
  if (fromHandle) return fromHandle;
  const fromUsername = username ? normalizeHandle(username) : '';
  if (fromUsername) return fromUsername;
  if (id) return `@user${id.replace(/-/g, '').slice(0, 8)}`;
  return '';
}

const GENERATED_ACCOUNT = /^user[0-9a-f]{8}$/i;

/** Worldgist account name (username), not the display / full name. */
export function accountName(handle?: string | null, displayName?: string | null) {
  const username = (handle ?? '').trim().replace(/^@+/, '');
  const name = (displayName ?? '').trim();
  if (username && !GENERATED_ACCOUNT.test(username) && username.toLowerCase() !== 'someone') {
    return username;
  }
  if (name && name.toLowerCase() !== 'someone') return name;
  return username || name || 'Someone';
}

export function joinedFromDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `Joined ${date.toLocaleString('en-US', { month: 'long', year: 'numeric' })}`;
}
