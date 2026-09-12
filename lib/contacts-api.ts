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

const CONTACTS_TTL_MS = 30_000;
const CONTACTS_COOLDOWN_MS = 20_000;
let contactsInflight: Promise<SavedContact[]> | null = null;
let contactsCache: { at: number; rows: SavedContact[] } | null = null;
let contactsGeneration = 0;
let contactsCooldownUntil = 0;

export function invalidateContactsCache() {
  contactsCache = null;
  contactsGeneration += 1;
}

export async function fetchContacts(limit = 200, options?: { bypass?: boolean }): Promise<SavedContact[]> {
  if (!isSupabaseConfigured) return [];
  if (!options?.bypass && contactsCache && Date.now() - contactsCache.at < CONTACTS_TTL_MS) {
    return contactsCache.rows;
  }
  if (contactsInflight) return contactsInflight;
  if (!options?.bypass && Date.now() < contactsCooldownUntil) {
    return contactsCache?.rows ?? [];
  }

  const generation = contactsGeneration;
  const request = (async () => {
    try {
      const { data, error } = await rpcTimed('list_contacts', { p_limit: limit });
      if (error) {
        contactsCooldownUntil = Date.now() + CONTACTS_COOLDOWN_MS;
        logError('database', error, { action: 'list_contacts' });
        return contactsCache?.rows ?? [];
      }
      const rows = Array.isArray(data) ? (data as SavedContact[]) : [];
      if (generation === contactsGeneration) {
        contactsCache = { at: Date.now(), rows };
        contactsCooldownUntil = 0;
      }
      return rows;
    } catch (error) {
      contactsCooldownUntil = Date.now() + CONTACTS_COOLDOWN_MS;
      logError('database', error, { action: 'list_contacts' });
      return contactsCache?.rows ?? [];
    } finally {
      if (contactsInflight === request) contactsInflight = null;
    }
  })();
  contactsInflight = request;
  return request;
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
  invalidateContactsCache();
  return data;
}

export async function removeContact(contactUserId: string) {
  if (!isSupabaseConfigured) throw new Error('Supabase is not connected yet.');
  const { error } = await supabase.rpc('remove_contact', {
    p_contact_user_id: contactUserId,
  });
  if (error) throw error;
  invalidateContactsCache();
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
