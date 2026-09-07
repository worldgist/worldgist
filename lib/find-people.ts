import { PUBLIC_ACCOUNTS, type PublicAccount } from '@/constants/accounts';
import { cleanUsername } from '@/lib/auth';
import { userHitToAccount } from '@/lib/search/postgres';
import type { UserSearchHit } from '@/lib/search/types';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';
import { handleFromProfile } from '@/lib/profile-format';
import { logError } from '@/lib/log';

export type FindPeopleMatchBy = 'username' | 'email' | 'phone' | 'name';

export type FindPeopleHit = UserSearchHit & {
  matchedBy?: FindPeopleMatchBy;
};

type FindPeopleRpcHit = {
  id: string;
  name?: string;
  handle?: string;
  username?: string | null;
  bio?: string | null;
  avatar?: string | null;
  verified?: boolean;
  followers?: number;
  matched_by?: string | null;
};

export type FindPeopleKind = 'username' | 'email' | 'phone' | 'name';

export function classifyFindQuery(raw: string): FindPeopleKind | null {
  const value = raw.trim();
  if (value.length < 2) return null;

  if (value.includes('@') && /@[^@\s]+\.[^@\s]+/.test(value)) {
    return 'email';
  }

  const digits = value.replace(/\D/g, '');
  const nonPhoneChars = value.replace(/[\d+\-\s().]/g, '');
  if (digits.length >= 7 && nonPhoneChars.length === 0) {
    return 'phone';
  }

  if (value.startsWith('@') || /^[a-z0-9._]{2,}$/i.test(value.replace(/^@+/, ''))) {
    return 'username';
  }

  return 'name';
}

function phoneDigits(value: string) {
  return value.replace(/\D/g, '');
}

function seedContactFields(account: PublicAccount) {
  const username = account.handle.replace(/^@/, '').toLowerCase();
  const email = `${username}@worldgist.com`;
  // Deterministic demo phone so offline find-by-phone still works.
  let hash = 0;
  for (let i = 0; i < account.id.length; i += 1) {
    hash = (hash * 31 + account.id.charCodeAt(i)) >>> 0;
  }
  const phone = `23480${String(10000000 + (hash % 89999999))}`;
  return { username, email, phone };
}

function accountToHit(account: PublicAccount, matchedBy: FindPeopleMatchBy): FindPeopleHit {
  return {
    kind: 'user',
    id: account.supabaseId ?? account.id,
    name: account.name,
    handle: account.handle,
    username: account.handle.replace(/^@/, ''),
    bio: account.bio,
    avatar: account.avatarUri,
    verified: account.verified,
    followers: account.stats.followers,
    account,
    matchedBy,
  };
}

function parseRpcHits(data: unknown): FindPeopleRpcHit[] {
  if (!data) return [];
  if (Array.isArray(data)) return data as FindPeopleRpcHit[];
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data) as unknown;
      return Array.isArray(parsed) ? (parsed as FindPeopleRpcHit[]) : [];
    } catch {
      return [];
    }
  }
  if (typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.users)) return record.users as FindPeopleRpcHit[];
    const values = Object.values(record);
    if (
      values.length > 0 &&
      values.every((value) => value && typeof value === 'object' && 'id' in (value as object))
    ) {
      return values as FindPeopleRpcHit[];
    }
  }
  return [];
}

function mapRpcHits(rows: FindPeopleRpcHit[]): FindPeopleHit[] {
  return rows
    .filter((row) => Boolean(row?.id))
    .map((row) => {
      const account = userHitToAccount(row);
      const matched = (row.matched_by ?? '').toLowerCase();
      const matchedBy: FindPeopleMatchBy | undefined =
        matched === 'email' || matched === 'phone' || matched === 'username' || matched === 'name'
          ? matched
          : undefined;
      return {
        kind: 'user' as const,
        id: row.id,
        name: row.name?.trim() || account.name,
        handle: handleFromProfile(row.id, row.username, row.handle),
        username: row.username,
        bio: row.bio,
        avatar: row.avatar,
        verified: Boolean(row.verified),
        followers: row.followers ?? 0,
        account,
        matchedBy,
      };
    });
}

function seedFindPeople(query: string, limit: number): FindPeopleHit[] {
  const kind = classifyFindQuery(query);
  if (!kind) return [];
  const q = query.trim().toLowerCase();
  const digits = phoneDigits(query);
  const username = cleanUsername(query);
  const hits: FindPeopleHit[] = [];

  for (const account of PUBLIC_ACCOUNTS) {
    if (account.id === 'me') continue;
    const fields = seedContactFields(account);

    if (kind === 'email' && fields.email === q) {
      hits.push(accountToHit(account, 'email'));
    } else if (kind === 'phone' && fields.phone === digits) {
      hits.push(accountToHit(account, 'phone'));
    } else if (kind === 'username') {
      if (fields.username === username || fields.username.startsWith(username)) {
        hits.push(accountToHit(account, fields.username === username ? 'username' : 'name'));
      }
    } else if (kind === 'name') {
      const hay = `${account.name} ${account.handle}`.toLowerCase();
      if (hay.includes(q)) hits.push(accountToHit(account, 'name'));
    }

    if (hits.length >= limit) break;
  }

  return hits;
}

async function legacyExactFind(query: string, limit: number): Promise<FindPeopleHit[]> {
  const kind = classifyFindQuery(query);
  if (!kind || kind === 'name') {
    const needle = cleanUsername(query) || query.trim().toLowerCase();
    if (needle.length < 2) return [];
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, display_name, full_name, bio, avatar_url, verified, followers_count')
      .or(`username.ilike.${needle}%,display_name.ilike.%${needle}%,full_name.ilike.%${needle}%`)
      .limit(limit);
    if (error) {
      logError('database', error, { action: 'find_people_fallback' });
      return [];
    }
    return mapRpcHits(
      (data ?? []).map((row) => ({
        id: String(row.id),
        name: String(row.display_name || row.full_name || row.username || 'Worldgist'),
        handle: row.username ? `@${row.username}` : '@worldgist',
        username: (row.username as string) ?? null,
        bio: (row.bio as string) ?? null,
        avatar: (row.avatar_url as string) ?? null,
        verified: Boolean(row.verified),
        followers: Number(row.followers_count ?? 0),
        matched_by: 'name',
      })),
    );
  }

  // Email/phone cannot be selected from profiles by clients (column revoke).
  // Without find_people RPC, fall back to username search only.
  if (kind === 'username') {
    const username = cleanUsername(query);
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, display_name, full_name, bio, avatar_url, verified, followers_count')
      .ilike('username', `${username}%`)
      .limit(limit);
    if (error) {
      logError('database', error, { action: 'find_people_username_fallback' });
      return [];
    }
    return mapRpcHits(
      (data ?? []).map((row) => ({
        id: String(row.id),
        name: String(row.display_name || row.full_name || row.username || 'Worldgist'),
        handle: row.username ? `@${row.username}` : '@worldgist',
        username: (row.username as string) ?? null,
        bio: (row.bio as string) ?? null,
        avatar: (row.avatar_url as string) ?? null,
        verified: Boolean(row.verified),
        followers: Number(row.followers_count ?? 0),
        matched_by:
          row.username && String(row.username).toLowerCase() === username ? 'username' : 'name',
      })),
    );
  }

  return [];
}

async function searchUsersFallback(query: string, limit: number): Promise<FindPeopleHit[]> {
  const { data, error } = await supabase.rpc('search_users', {
    p_query: query,
    p_limit: limit,
  });
  if (error) {
    if (!isMissingRpc(error)) logError('api', error, { action: 'find_people_search_users_fallback' });
    return [];
  }
  return mapRpcHits(parseRpcHits(data));
}

/** Find Worldgist users by username, email, or phone. Never returns email/phone in the payload. */
export async function findPeople(query: string, limit = 24): Promise<FindPeopleHit[]> {
  const term = query.trim();
  if (term.length < 2) return [];

  const seed = seedFindPeople(term, limit);

  if (!isSupabaseConfigured) return seed;

  let remote: FindPeopleHit[] = [];

  const { data, error } = await supabase.rpc('find_people', {
    p_query: term,
    p_limit: limit,
  });

  if (!error) {
    remote = mapRpcHits(parseRpcHits(data));
  } else if (isMissingRpc(error)) {
    remote = await legacyExactFind(term, limit);
  } else {
    logError('api', error, { action: 'find_people' });
    remote = await legacyExactFind(term, limit);
  }

  if (!remote.length) {
    remote = await searchUsersFallback(term, limit);
  }
  if (!remote.length) {
    remote = await legacyExactFind(term, limit);
  }

  return mergeHits(remote, seed, limit);
}

function mergeHits(primary: FindPeopleHit[], secondary: FindPeopleHit[], limit: number) {
  const map = new Map<string, FindPeopleHit>();
  for (const hit of [...primary, ...secondary]) {
    if (!map.has(hit.id)) map.set(hit.id, hit);
  }
  return [...map.values()].slice(0, limit);
}

export function findPeopleHint(kind: FindPeopleKind | null) {
  if (kind === 'email') return 'Searching by email';
  if (kind === 'phone') return 'Searching by phone number';
  if (kind === 'username') return 'Searching by username';
  if (kind === 'name') return 'Searching by name';
  return 'Search by username, email, or phone';
}

export function matchedByLabel(matchedBy?: FindPeopleMatchBy) {
  if (matchedBy === 'email') return 'Matched by email';
  if (matchedBy === 'phone') return 'Matched by phone';
  if (matchedBy === 'username') return 'Matched by username';
  if (matchedBy === 'name') return 'Matched by name';
  return undefined;
}
