import type { PublicAccount } from '@/constants/accounts';
import { fetchBlockedIds } from '@/lib/moderation';
import { toSafeUserMessage } from '@/lib/errors';
import { logError } from '@/lib/log';
import { rowToPublicAccount, type ProfileRow } from '@/lib/profile-api';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

const PROFILE_COLUMNS =
  'id, username, full_name, display_name, bio, avatar_url, cover_url, location, website, cover_line, followers_count, following_count, posts_count, replies_count, media_count, likes_count, verified, verification_status, created_at';

export async function updateAccountEmail(email: string) {
  const { error } = await supabase.auth.updateUser({ email });
  if (error) {
    logError('auth', error, { action: 'update_email' });
    throw new Error(toSafeUserMessage(error, 'Could not update your email.'));
  }
}

export async function updateAccountPhone(phone: string) {
  const { error } = await supabase.auth.updateUser({ data: { phone } });
  if (error) {
    logError('auth', error, { action: 'update_phone' });
    throw new Error(toSafeUserMessage(error, 'Could not update your number.'));
  }
}

export async function verifyAccountPassword(password: string) {
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email;
  if (!email) throw new Error('Sign in to continue.');
  const check = await supabase.auth.signInWithPassword({ email, password });
  if (check.error) throw new Error('Password is not correct.');
}

export async function updateAccountPassword(current: string, next: string) {
  await verifyAccountPassword(current);
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) {
    logError('auth', error, { action: 'update_password' });
    throw new Error(toSafeUserMessage(error, 'Could not change your password.'));
  }
}

export async function fetchBlockedAccounts(): Promise<PublicAccount[]> {
  const ids = await fetchBlockedIds();
  if (!ids.length || !isSupabaseConfigured) return [];
  const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).in('id', ids);
  if (error) {
    logError('database', error, { action: 'blocked_profiles' });
    return [];
  }
  return ((data ?? []) as ProfileRow[]).map((row) => rowToPublicAccount(row));
}
