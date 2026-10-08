import { AuthColors } from '@/constants/auth';
import { bootstrapFriendChat } from '@/lib/friend-chat-bootstrap';
import { isLivePostId } from '@/lib/post-id';
import { accountName, initialsFromName } from '@/lib/profile-format';
import { logError } from '@/lib/log';
import type { SuggestedUser } from '@/lib/profile-api';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';
import { invalidateProfileCache } from '@/lib/upstash-cache';
import { sessionUserId } from '@/lib/session';

export type FriendshipStatus = 'none' | 'outgoing' | 'incoming' | 'friends';

export type FriendshipState = {
  status: FriendshipStatus;
  requestId?: string;
};

export type FriendRequestPerson = {
  requestId: string;
  userId: string;
  name: string;
  handle: string;
  initials: string;
  color: string;
  avatarUri?: string;
  verified: boolean;
  followers: number;
  createdAt?: string;
};

function asId(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

function asStatus(value: unknown): FriendshipState {
  let raw: unknown = value;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = {};
    }
  }
  const row = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const status = String(row.status ?? 'none');
  const mapped: FriendshipStatus =
    status === 'friends' || status === 'outgoing' || status === 'incoming' ? status : 'none';
  return {
    status: mapped,
    requestId: asId(row.request_id) ?? asId(row.requestId),
  };
}

async function bustCaches(peerId: string) {
  try {
    const viewerId = await sessionUserId();
    // Friend/follow state is patched in the profile UI — don't force a full feed refetch.
    void invalidateProfileCache(peerId);
    if (viewerId) void invalidateProfileCache(viewerId);
  } catch {
    // Cache bust is best-effort.
  }
}

/** Attach live friendship_status onto suggested people so Add friend reflects pending requests. */
export async function withFriendshipStatuses(people: SuggestedUser[]): Promise<SuggestedUser[]> {
  if (!isSupabaseConfigured || people.length === 0) return people;
  const ids = people
    .map((person) => person.supabaseId || person.id)
    .filter((id): id is string => Boolean(id && isLivePostId(id)));
  if (!ids.length) return people;

  try {
    const { data, error } = await supabase.rpc('friendship_statuses', { p_user_ids: ids });
    if (!error && data && typeof data === 'object') {
      const map = data as Record<string, unknown>;
      return people.map((person) => {
        const id = person.supabaseId || person.id;
        const state = id ? asStatus(map[id]) : { status: 'none' as const };
        return { ...person, friendStatus: state.status };
      });
    }
  } catch {
    // Fall through to sequential only if the batch RPC is missing.
  }

  // Legacy fallback (N round-trips) when friendship_statuses is not deployed yet.
  const rows = await Promise.all(
    people.map(async (person) => {
      const id = person.supabaseId || person.id;
      if (!isLivePostId(id)) return person;
      try {
        const state = await getFriendshipStatus(id);
        return { ...person, friendStatus: state.status };
      } catch {
        return person;
      }
    }),
  );
  return rows;
}

export async function getFriendshipStatus(userId: string): Promise<FriendshipState> {
  if (!isSupabaseConfigured || !userId) return { status: 'none' };
  const { data, error } = await supabase.rpc('friendship_status', { p_user_id: userId });
  if (error) {
    if (!isMissingRpc(error)) logError('api', error, { action: 'friendship_status' });
    return { status: 'none' };
  }
  return asStatus(data);
}

async function findIncomingRequestId(fromUserId: string): Promise<string | undefined> {
  if (!isSupabaseConfigured || !fromUserId || !isLivePostId(fromUserId)) return undefined;

  const state = await getFriendshipStatus(fromUserId);
  if (state.status === 'incoming' && state.requestId) return state.requestId;
  if (state.requestId && state.status !== 'outgoing' && state.status !== 'friends') {
    return state.requestId;
  }

  const incoming = await listFriendRequests('incoming');
  const hit = incoming.find((row) => row.userId === fromUserId);
  if (hit?.requestId) return hit.requestId;

  const viewerId = await sessionUserId();
  if (!viewerId) return undefined;
  const { data, error } = await supabase
    .from('friend_requests')
    .select('id')
    .eq('from_user_id', fromUserId)
    .eq('to_user_id', viewerId)
    .eq('status', 'pending')
    .maybeSingle();
  if (error) {
    logError('api', error, { action: 'find_incoming_request' });
    return undefined;
  }
  return asId((data as { id?: unknown } | null)?.id);
}

/** Legacy follow alerts: become friends by following back (mutual follows). */
async function acceptLegacyFollow(userId: string): Promise<FriendshipState | null> {
  const viewerId = await sessionUserId();
  if (!viewerId || !isLivePostId(userId)) return null;

  const { error } = await supabase.from('follows').upsert(
    { follower_id: viewerId, following_id: userId },
    { onConflict: 'follower_id,following_id', ignoreDuplicates: true },
  );
  if (error) {
    logError('api', error, { action: 'accept_legacy_follow' });
    return null;
  }

  await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('recipient_id', viewerId)
    .eq('actor_id', userId)
    .in('kind', ['friend_request', 'follow']);

  await bustCaches(userId);
  return { status: 'friends' };
}

export async function sendFriendRequest(userId: string): Promise<FriendshipState> {
  if (!isLivePostId(userId)) {
    throw new Error('That account was not found.');
  }
  const { data, error } = await supabase.rpc('send_friend_request', { p_user_id: userId });
  if (error) {
    logError('api', error, { action: 'send_friend_request' });
    throw error;
  }
  // Never block the success path on cache edge-function failures.
  void bustCaches(userId);
  return asStatus(data);
}

export async function acceptFriendRequest(requestId: string): Promise<FriendshipState> {
  const { data, error } = await supabase.rpc('accept_friend_request', { p_request_id: requestId });
  if (error) {
    logError('api', error, { action: 'accept_friend_request' });
    throw error;
  }
  const state = asStatus(data);
  if (state.status !== 'friends') {
    throw new Error('Could not confirm that friend request.');
  }

  void (async () => {
    const viewerId = await sessionUserId();
    if (viewerId) void invalidateProfileCache(viewerId);
    const { data: req } = await supabase
      .from('friend_requests')
      .select('from_user_id, to_user_id')
      .eq('id', requestId)
      .maybeSingle();
    const peerId =
      asId((req as { from_user_id?: unknown; to_user_id?: unknown } | null)?.from_user_id) === viewerId
        ? asId((req as { to_user_id?: unknown } | null)?.to_user_id)
        : asId((req as { from_user_id?: unknown } | null)?.from_user_id);
    if (peerId) await bootstrapFriendChat(peerId);
  })();

  return state;
}

/** Confirm an incoming request when we only know the sender (e.g. notification row). */
export async function acceptIncomingFromUser(userId: string): Promise<FriendshipState> {
  if (!userId) return { status: 'none' };

  const existing = await getFriendshipStatus(userId);
  if (existing.status === 'friends') {
    await bootstrapFriendChat(userId);
    return existing;
  }

  const requestId =
    existing.status === 'incoming'
      ? existing.requestId ?? (await findIncomingRequestId(userId))
      : await findIncomingRequestId(userId);
  if (requestId) {
    const state = await acceptFriendRequest(requestId);
    await bootstrapFriendChat(userId);
    return state;
  }

  // Prefer legacy mutual-follow when no pending friend_requests row exists.
  const legacy = await acceptLegacyFollow(userId);
  if (legacy) {
    await bootstrapFriendChat(userId);
    return legacy;
  }

  throw new Error('Friend request not found.');
}

export async function declineFriendRequest(requestId: string): Promise<FriendshipState> {
  const { data, error } = await supabase.rpc('decline_friend_request', { p_request_id: requestId });
  if (error) {
    logError('api', error, { action: 'decline_friend_request' });
    throw error;
  }
  return asStatus(data);
}

/** Delete/decline an incoming request when we only know the sender. */
export async function declineIncomingFromUser(userId: string): Promise<FriendshipState> {
  if (!userId) return { status: 'none' };

  const requestId = await findIncomingRequestId(userId);
  if (requestId) {
    return declineFriendRequest(requestId);
  }

  const viewerId = await sessionUserId();
  if (viewerId && isLivePostId(userId)) {
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('recipient_id', viewerId)
      .eq('actor_id', userId)
      .in('kind', ['friend_request', 'follow']);
  }

  return { status: 'none' };
}

export async function cancelFriendRequest(userId: string): Promise<FriendshipState> {
  const { data, error } = await supabase.rpc('cancel_friend_request', { p_user_id: userId });
  if (error) {
    logError('api', error, { action: 'cancel_friend_request' });
    throw error;
  }
  await bustCaches(userId);
  return asStatus(data);
}

export async function unfriendUser(userId: string): Promise<FriendshipState> {
  const { data, error } = await supabase.rpc('unfriend', { p_user_id: userId });
  if (error) {
    logError('api', error, { action: 'unfriend' });
    throw error;
  }
  await bustCaches(userId);
  return asStatus(data);
}

function mapRequestRow(row: Record<string, unknown>): FriendRequestPerson | null {
  const requestId = asId(row.request_id) ?? asId(row.requestId) ?? '';
  const userId = asId(row.user_id) ?? asId(row.userId) ?? '';
  if (!requestId || !userId) return null;
  const name = accountName(
    typeof row.handle === 'string' ? row.handle : '',
    typeof row.name === 'string' ? row.name : '',
  );
  const handle =
    typeof row.handle === 'string' && row.handle
      ? row.handle.startsWith('@')
        ? row.handle
        : `@${row.handle}`
      : '';
  return {
    requestId,
    userId,
    name,
    handle,
    initials: initialsFromName(name),
    color: AuthColors.primary,
    avatarUri: typeof row.avatar_url === 'string' ? row.avatar_url : undefined,
    verified: row.verified === true,
    followers: Number(row.followers ?? 0) || 0,
    createdAt: typeof row.created_at === 'string' ? row.created_at : undefined,
  };
}

export async function listFriendRequests(
  direction: 'incoming' | 'outgoing' = 'incoming',
): Promise<FriendRequestPerson[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.rpc('list_friend_requests', { p_direction: direction });
  if (error) {
    logError('api', error, { action: 'list_friend_requests' });
    if (isMissingRpc(error)) return [];
    throw error;
  }
  const payload = data as { data?: unknown } | unknown[];
  const rows = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { data?: unknown }).data)
      ? ((payload as { data: unknown[] }).data)
      : [];
  return rows
    .map((row) => mapRequestRow((row && typeof row === 'object' ? row : {}) as Record<string, unknown>))
    .filter((row): row is FriendRequestPerson => Boolean(row));
}
