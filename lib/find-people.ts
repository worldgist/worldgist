import { PUBLIC_ACCOUNTS, type PublicAccount } from '@/constants/accounts';
import { cleanUsername } from '@/lib/auth';
import { userHitToAccount } from '@/lib/search/postgres';
import type { UserSearchHit } from '@/lib/search/types';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';
import { handleFromProfile } from '@/lib/profile-format';
import { logError } from '@/lib/log';

export type FindPeopleMatchBy = 'username' | 'name';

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

export type FindPeopleKind = 'username' | 'name';

/** True when the query looks like an email or phone — not used for people search. */
export function isContactIdentifierQuery(raw: string): boolean {
  const value = raw.trim();
  if (value.includes('@') && /@[^@\s]+\.[^@\s]+/.test(value)) return true;
  const digits = value.replace(/\D/g, '');
  const nonPhoneChars = value.replace(/[\d+\-\s().]/g, '');
  return digits.length >= 7 && nonPhoneChars.length === 0;
}

/** Facebook-style: classify as username (@handle / handle-like) or full name. */
export function classifyFindQuery(raw: string): FindPeopleKind | null {
  const value = raw.trim();
  if (value.length < 2) return null;
  // Do not treat email/phone as searchable people queries.
  if (isContactIdentifierQuery(value)) return null;

  if (value.startsWith('@') || /^[a-z0-9._]{2,}$/i.test(value.replace(/^@+/, ''))) {
    return 'username';
  }

  return 'name';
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
        matched === 'username' || matched === 'name' ? matched : undefined;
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
  const q = query.trim().toLowerCase().replace(/^@+/, '');
  const username = cleanUsername(query);
  const hits: FindPeopleHit[] = [];

  for (const account of PUBLIC_ACCOUNTS) {
    if (account.id === 'me') continue;
    const handle = account.handle.replace(/^@/, '').toLowerCase();
    const name = account.name.toLowerCase();

    if (kind === 'username') {
      if (handle === username || handle.startsWith(username)) {
        hits.push(accountToHit(account, 'username'));
      }
    } else if (name.includes(q) || handle.includes(q)) {
      hits.push(accountToHit(account, name.includes(q) ? 'name' : 'username'));
    }

    if (hits.length >= limit) break;
  }

  return hits;
}

async function legacyNameUsernameFind(query: string, limit: number): Promise<FindPeopleHit[]> {
  const needle = cleanUsername(query) || query.trim().toLowerCase().replace(/^@+/, '');
  if (needle.length < 2) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, full_name, bio, avatar_url, verified, followers_count')
    .or(
      `username.ilike.${needle}%,username.ilike.${needle},display_name.ilike.%${needle}%,full_name.ilike.%${needle}%`,
    )
    .limit(limit);

  if (error) {
    logError('database', error, { action: 'find_people_fallback' });
    return [];
  }

  return mapRpcHits(
    (data ?? []).map((row) => {
      const username = (row.username as string) ?? null;
      const exact = username && username.toLowerCase() === needle;
      return {
        id: String(row.id),
        name: String(row.display_name || row.full_name || row.username || 'Worldgist'),
        handle: username ? `@${username}` : '@worldgist',
        username,
        bio: (row.bio as string) ?? null,
        avatar: (row.avatar_url as string) ?? null,
        verified: Boolean(row.verified),
        followers: Number(row.followers_count ?? 0),
        matched_by: exact || (username && username.toLowerCase().startsWith(needle)) ? 'username' : 'name',
      };
    }),
  );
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

/** Find Worldgist users by full name or username only (Facebook-style). */
export async function findPeople(query: string, limit = 24): Promise<FindPeopleHit[]> {
  const term = query.trim();
  if (term.length < 2 || isContactIdentifierQuery(term)) return [];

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
    remote = await legacyNameUsernameFind(term, limit);
  } else {
    logError('api', error, { action: 'find_people' });
    remote = await legacyNameUsernameFind(term, limit);
  }

  if (!remote.length) {
    remote = await searchUsersFallback(term, limit);
  }
  if (!remote.length) {
    remote = await legacyNameUsernameFind(term, limit);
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

export function findPeopleHint(kind: FindPeopleKind | null, rawQuery?: string) {
  if (rawQuery && isContactIdentifierQuery(rawQuery)) {
    return 'Search by name or username — email and phone are not used';
  }
  if (kind === 'username') return 'Searching by username';
  if (kind === 'name') return 'Searching by name';
  return 'Search by name or username';
}

export function matchedByLabel(matchedBy?: FindPeopleMatchBy) {
  if (matchedBy === 'username') return 'Matched by username';
  if (matchedBy === 'name') return 'Matched by name';
  return undefined;
}
