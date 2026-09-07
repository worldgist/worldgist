import { logError } from '@/lib/log';
import { isSupabaseConfigured, rpcTimed, supabase } from '@/lib/supabase';

export type SavedContact = {
  id: string;
  contact_row_id?: string;
  name: string;
  custom_name?: string | null;
  profile_name?: string | null;
  handle?: string;
  username?: string | null;
  initials?: string;
  color?: string;
  avatar?: string | null;
  verified?: boolean;
  note?: string | null;
  source?: string;
  conversation_id?: string | null;
  created_at?: string;
  updated_at?: string;
};

export async function fetchContacts(limit = 200): Promise<SavedContact[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await rpcTimed('list_contacts', { p_limit: limit });
  if (error) {
    logError('database', error, { action: 'list_contacts' });
    return [];
  }
  return Array.isArray(data) ? (data as SavedContact[]) : [];
}

export async function ensureContact(input: {
  contactUserId: string;
  displayName?: string;
  note?: string;
  source?: 'manual' | 'chat' | 'import' | 'search';
}) {
  try {
    return await addContact(input);
  } catch (error) {
    logError('database', error, { action: 'ensure_contact' });
    return null;
  }
}

export async function addContact(input: {
  contactUserId: string;
  displayName?: string;
  note?: string;
  source?: 'manual' | 'chat' | 'import' | 'search';
}) {
  if (!isSupabaseConfigured) throw new Error('Supabase is not connected yet.');
  const { data, error } = await supabase.rpc('add_contact', {
    p_contact_user_id: input.contactUserId,
    p_display_name: input.displayName ?? null,
    p_note: input.note ?? null,
    p_source: input.source ?? 'manual',
  });
  if (error) throw error;
  return data;
}

export async function removeContact(contactUserId: string) {
  if (!isSupabaseConfigured) throw new Error('Supabase is not connected yet.');
  const { error } = await supabase.rpc('remove_contact', {
    p_contact_user_id: contactUserId,
  });
  if (error) throw error;
}

export async function isMyContact(userId: string) {
  if (!isSupabaseConfigured) return false;
  const { data, error } = await supabase.rpc('is_my_contact', { p_user_id: userId });
  if (error) {
    logError('database', error, { action: 'is_my_contact' });
    return false;
  }
  return Boolean(data);
}
