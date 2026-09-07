import AsyncStorage from '@react-native-async-storage/async-storage';
import { addContact, ensureContact, fetchContacts } from '@/lib/contacts-api';
import { isSupabaseConfigured } from '@/lib/supabase';

const STORAGE_KEY = 'worldgist.contact-edits.v1';

export type ContactEdit = {
  /** Display name shown in chats / contacts. */
  name: string;
  /** Optional private note. */
  note?: string;
};

type ContactEditMap = Record<string, ContactEdit>;

let cache: ContactEditMap | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export function subscribeContactEdits(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

async function readMap(): Promise<ContactEditMap> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    cache = raw ? (JSON.parse(raw) as ContactEditMap) : {};
  } catch {
    cache = {};
  }
  return cache;
}

async function writeMap(next: ContactEditMap) {
  cache = next;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  notify();
}

function keysFor(conversationId?: string | null, peerUserId?: string | null) {
  const keys: string[] = [];
  if (peerUserId) keys.push(`user:${peerUserId}`);
  if (conversationId) keys.push(`chat:${conversationId}`);
  return keys;
}

function applyServerRows(rows: Awaited<ReturnType<typeof fetchContacts>>, map: ContactEditMap) {
  const next = { ...map };
  for (const row of rows) {
    const customName = row.custom_name?.trim();
    const note = row.note?.trim();
    if (!customName && !note) continue;
    const value: ContactEdit = {
      name: customName || row.profile_name?.trim() || row.name,
      ...(note ? { note } : {}),
    };
    next[`user:${row.id}`] = value;
  }
  return next;
}

export async function hydrateContactEdits() {
  const map = await readMap();
  if (!isSupabaseConfigured) {
    cache = map;
    notify();
    return;
  }
  const rows = await fetchContacts();
  cache = applyServerRows(rows, map);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  notify();
}

export async function getContactEdit(
  conversationId?: string | null,
  peerUserId?: string | null,
): Promise<ContactEdit | null> {
  const map = await readMap();
  for (const key of keysFor(conversationId, peerUserId)) {
    const hit = map[key];
    if (hit?.name?.trim()) return hit;
  }
  return null;
}

export function getContactEditSync(
  conversationId?: string | null,
  peerUserId?: string | null,
): ContactEdit | null {
  if (!cache) return null;
  for (const key of keysFor(conversationId, peerUserId)) {
    const hit = cache[key];
    if (hit?.name?.trim()) return hit;
  }
  return null;
}

export function contactDisplayName(
  fallback: string,
  conversationId?: string | null,
  peerUserId?: string | null,
) {
  const edit = getContactEditSync(conversationId, peerUserId);
  const name = edit?.name?.trim();
  return name || fallback;
}

async function syncContactToServer(input: {
  peerUserId?: string | null;
  name: string;
  note?: string;
  source?: 'manual' | 'chat' | 'import' | 'search';
}) {
  if (!isSupabaseConfigured || !input.peerUserId) return;
  await addContact({
    contactUserId: input.peerUserId,
    displayName: input.name,
    note: input.note,
    source: input.source ?? 'manual',
  });
}

export async function saveContactEdit(input: {
  conversationId?: string | null;
  peerUserId?: string | null;
  name: string;
  note?: string;
  source?: 'manual' | 'chat' | 'import' | 'search';
}) {
  const name = input.name.trim().slice(0, 60);
  const note = input.note?.trim().slice(0, 200) || undefined;
  const keys = keysFor(input.conversationId, input.peerUserId);
  if (!keys.length) throw new Error('Could not save this contact.');

  const map = await readMap();
  const next = { ...map };
  if (!name) {
    keys.forEach((key) => {
      delete next[key];
    });
    await writeMap(next);
    if (input.peerUserId && isSupabaseConfigured) {
      await addContact({
        contactUserId: input.peerUserId,
        displayName: '',
        source: input.source ?? 'manual',
      });
    }
    return null;
  }

  const value: ContactEdit = note ? { name, note } : { name };
  keys.forEach((key) => {
    next[key] = value;
  });
  await writeMap(next);
  await syncContactToServer({
    peerUserId: input.peerUserId,
    name,
    note,
    source: input.source,
  });
  return value;
}

export async function clearContactEdit(
  conversationId?: string | null,
  peerUserId?: string | null,
) {
  await saveContactEdit({ conversationId, peerUserId, name: '', source: 'manual' });
}

export async function rememberContactPeer(
  peerUserId: string,
  source: 'chat' | 'search' | 'import' | 'manual' = 'chat',
) {
  if (!isSupabaseConfigured) return;
  await ensureContact({ contactUserId: peerUserId, source });
}
