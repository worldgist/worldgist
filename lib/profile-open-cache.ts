import type { PublicAccount } from '@/constants/accounts';

let snapshot: PublicAccount | null = null;
let snapshotKeys = new Set<string>();

function rememberKeys(account: PublicAccount) {
  snapshotKeys = new Set<string>();
  const add = (value?: string | null) => {
    const key = (value ?? '').trim();
    if (key) snapshotKeys.add(key);
  };
  add(account.id);
  add(account.supabaseId);
  add(String(account.handle ?? '').replace(/^@/, ''));
}

/** Pass profile data from a list/chat so the profile screen renders immediately. */
export function primeProfileSnapshot(account: PublicAccount) {
  snapshot = account;
  rememberKeys(account);
}

export function getProfileSnapshot(id?: string | null) {
  const key = (id ?? '').trim();
  if (!snapshot || !key || !snapshotKeys.has(key)) return null;
  return snapshot;
}

export function clearProfileSnapshot(id?: string | null) {
  if (!id) {
    snapshot = null;
    snapshotKeys.clear();
    return;
  }
  const key = id.trim();
  if (snapshot && snapshotKeys.has(key)) {
    snapshot = null;
    snapshotKeys.clear();
  }
}
