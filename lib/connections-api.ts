import { BLANK_ACCOUNT, type PublicAccount } from '@/constants/accounts';
import { logError } from '@/lib/log';
import { handleFromProfile, initialsFromName } from '@/lib/profile-format';
import { sessionUserId } from '@/lib/session';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';

export type ConnectionKind = 'followers' | 'following';

export type ConnectionsPage = {
  people: PublicAccount[];
  followers: number;
  following: number;
};

type ConnectionHit = {
  id?: string;
  name?: string;
  handle?: string;
  username?: string | null;
  bio?: string | null;
  avatar?: string | null;
  verified?: boolean;
  followers?: number;
  following?: number;
  viewer_following?: boolean;
  is_self?: boolean;
};

function hitToAccount(hit: ConnectionHit): PublicAccount | null {
  if (!hit.id) return null;
  const name = (hit.name ?? '').trim() || 'Worldgist user';
  return {
    ...BLANK_ACCOUNT,
    id: hit.is_self ? 'me' : hit.id,
    supabaseId: hit.id,
    name,
    handle: handleFromProfile(hit.id, hit.username, hit.handle),
    initials: initialsFromName(name),
    bio: (hit.bio ?? '').trim(),
    avatarUri: hit.avatar || undefined,
    verified: Boolean(hit.verified),
    stats: {
      posts: 0,
      followers: hit.followers ?? 0,
      following: hit.following ?? 0,
      likes: 0,
    },
  };
}

async function fetchConnectionsFallback(userId: string, kind: ConnectionKind, limit: number): Promise<ConnectionsPage> {
  const viewerId = await sessionUserId();
  const column = kind === 'following' ? 'following_id' : 'follower_id';
  const filter = kind === 'following' ? 'follower_id' : 'following_id';
  const { data: rows, error } = await supabase
    .from('follows')
    .select(`${column}, created_at`)
    .eq(filter, userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !rows?.length) {
    if (error) logError('api', error, { action: 'list_connections' });
    return { people: [], followers: 0, following: 0 };
  }
  const ids = [...new Set(rows.map((row) => String((row as Record<string, unknown>)[column] ?? '')).filter(Boolean))];
  const [{ data: profiles }, { data: mine }, { data: counts }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, username, display_name, full_name, bio, avatar_url, verified, followers_count, following_count')
      .in('id', ids),
    viewerId
      ? supabase.from('follows').select('following_id').eq('follower_id', viewerId).in('following_id', ids)
      : Promise.resolve({ data: [] as { following_id: string }[] }),
    supabase.from('profiles').select('followers_count, following_count').eq('id', userId).maybeSingle(),
  ]);
  const followingSet = new Set((mine ?? []).map((row) => String(row.following_id)));
  const byId = new Map((profiles ?? []).map((row) => [row.id as string, row]));
  const people = ids
    .map((id) => {
      const row = byId.get(id);
      if (!row) return null;
      const name = (row.display_name || row.full_name || row.username || 'Worldgist user').trim();
      return hitToAccount({
        id,
        name,
        username: row.username,
        bio: row.bio,
        avatar: row.avatar_url,
        verified: Boolean(row.verified),
        followers: row.followers_count ?? 0,
        following: row.following_count ?? 0,
        viewer_following: followingSet.has(id),
        is_self: Boolean(viewerId && viewerId === id),
      });
    })
    .filter((item): item is PublicAccount => Boolean(item));
  return {
    people,
    followers: Number(counts?.followers_count ?? 0),
    following: Number(counts?.following_count ?? 0),
  };
}

export async function fetchConnections(
  userId: string | null | undefined,
  kind: ConnectionKind,
  limit = 80,
): Promise<ConnectionsPage> {
  if (!isSupabaseConfigured) return { people: [], followers: 0, following: 0 };
  const { data, error } = await supabase.rpc('list_connections', {
    p_user_id: userId ?? null,
    p_kind: kind,
    p_limit: limit,
  });
  if (!error && data && typeof data === 'object') {
    const payload = data as { data?: ConnectionHit[]; followers?: number; following?: number };
    const rows = Array.isArray(payload.data) ? payload.data : Array.isArray(data) ? (data as ConnectionHit[]) : [];
    return {
      people: rows.map(hitToAccount).filter((item): item is PublicAccount => Boolean(item)),
      followers: Number(payload.followers ?? rows.length),
      following: Number(payload.following ?? 0),
    };
  }
  if (error && !isMissingRpc(error)) {
    logError('api', error, { action: 'list_connections' });
  }
  const id = userId ?? (await sessionUserId());
  if (!id) return { people: [], followers: 0, following: 0 };
  return fetchConnectionsFallback(id, kind, limit);
}

export async function fetchLiveFollowingIds(limit = 200): Promise<string[]> {
  if (!isSupabaseConfigured) return [];
  const viewerId = await sessionUserId();
  if (!viewerId) return [];
  const { data, error } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', viewerId)
    .limit(limit);
  if (error || !data) {
    if (error) logError('api', error, { action: 'list_following_ids' });
    return [];
  }
  return data.map((row) => String(row.following_id)).filter(Boolean);
}
