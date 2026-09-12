import type { FriendshipStatus } from '@/lib/friends-api';
import { BLANK_ACCOUNT, type PublicAccount, type VerificationStatus } from '@/constants/accounts';
import { cleanUsername } from '@/lib/auth';
import { compressImage } from '@/lib/compress-image';
import { toSafeUserMessage } from '@/lib/errors';
import { logError } from '@/lib/log';
import { startTimer } from '@/lib/metrics';
import { isLivePostId, isLocalMediaUri, UUID_RE } from '@/lib/post-id';
import { handleFromProfile, initialsFromName, joinedFromDate, normalizeHandle } from '@/lib/profile-format';
import { requireSession, sessionUserId } from '@/lib/session';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  invalidateProfileCache,
} from '@/lib/upstash-cache';
import { assertUploadSize, readFileBuffer, validateMediaBuffer } from '@/lib/validate';

export type ProfileRow = {
  id: string;
  email: string | null;
  username: string | null;
  full_name: string | null;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  location: string | null;
  website: string | null;
  cover_line: string | null;
  followers_count: number | null;
  following_count: number | null;
  posts_count: number | null;
  replies_count: number | null;
  media_count: number | null;
  likes_count: number | null;
  verified: boolean | null;
  verification_status: VerificationStatus | null;
  created_at: string | null;
  phone: string | null;
};

export type ProfileSaveInput = {
  displayName: string;
  username: string;
  bio: string;
  location: string;
  website: string;
  coverLine: string;
  avatarUri?: string;
  coverImage?: string;
};

export function isVerificationStatus(value: string | null | undefined): value is VerificationStatus {
  return value === 'unverified' || value === 'pending' || value === 'verified' || value === 'rejected';
}

/** Full profile screen / edit only. Feed & lists should use AUTHOR_LITE_COLUMNS from author-lite. */
export const PROFILE_COLUMNS =
  'id, username, full_name, display_name, bio, avatar_url, cover_url, location, website, cover_line, followers_count, following_count, posts_count, replies_count, media_count, likes_count, verified, verification_status, created_at';

export function rowToPublicAccount(row: ProfileRow) {
  return { ...rowToAccount(row, BLANK_ACCOUNT), id: row.id };
}

export function rowToAccount(row: ProfileRow, base: PublicAccount = BLANK_ACCOUNT): PublicAccount {
  const name = (row.display_name || row.full_name || row.username || base.name).trim() || 'Worldgist user';
  const handle = row.username ? normalizeHandle(row.username) : handleFromProfile(row.id, row.username);
  const status = isVerificationStatus(row.verification_status)
    ? row.verification_status
    : row.verified
      ? 'verified'
      : 'unverified';
  return {
    ...base,
    id: base.id === 'me' ? 'me' : row.id,
    supabaseId: row.id,
    name,
    handle,
    initials: initialsFromName(name),
    bio: (row.bio ?? '').trim(),
    location: (row.location ?? '').trim(),
    website: (row.website ?? '').trim().replace(/^https?:\/\//i, ''),
    coverLine: (row.cover_line ?? '').trim(),
    coverImage: row.cover_url || '',
    avatarUri: row.avatar_url || undefined,
    verified: status === 'verified' || Boolean(row.verified),
    verificationStatus: status,
    joined: row.created_at ? joinedFromDate(row.created_at) : '',
    stats: {
      posts: row.posts_count ?? 0,
      followers: row.followers_count ?? 0,
      following: row.following_count ?? 0,
      likes: row.likes_count ?? 0,
      replies: row.replies_count ?? 0,
      media: row.media_count ?? 0,
    },
  };
}

type ProfileCardJson = {
  id?: string;
  name?: string | null;
  handle?: string | null;
  username?: string | null;
  bio?: string | null;
  avatar?: string | null;
  cover?: string | null;
  location?: string | null;
  website?: string | null;
  cover_line?: string | null;
  verified?: boolean;
  verification_status?: string | null;
  created_at?: string | null;
  followers?: number;
  following?: number;
  posts?: number;
  replies?: number;
  media?: number;
  likes?: number;
  is_self?: boolean;
  viewer_following?: boolean;
  follows_viewer?: boolean;
  pinned_post_id?: string | null;
};

export function cardToAccount(card: ProfileCardJson): PublicAccount | null {
  if (!card.id) return null;
  const name = (card.name ?? '').trim() || 'Worldgist user';
  const status = isVerificationStatus(card.verification_status)
    ? card.verification_status
    : card.verified
      ? 'verified'
      : 'unverified';
  return {
    ...BLANK_ACCOUNT,
    id: card.is_self ? 'me' : card.id,
    supabaseId: card.id,
    name,
    handle: handleFromProfile(card.id, card.username, card.handle),
    initials: initialsFromName(name),
    bio: (card.bio ?? '').trim(),
    location: (card.location ?? '').trim(),
    website: (card.website ?? '').trim().replace(/^https?:\/\//i, ''),
    coverLine: (card.cover_line ?? '').trim(),
    coverImage: card.cover || '',
    avatarUri: card.avatar || undefined,
    verified: status === 'verified' || Boolean(card.verified),
    verificationStatus: status,
    joined: card.created_at ? joinedFromDate(card.created_at) : '',
    stats: {
      posts: card.posts ?? 0,
      followers: card.followers ?? 0,
      following: card.following ?? 0,
      likes: card.likes ?? 0,
      replies: card.replies ?? 0,
      media: card.media ?? 0,
    },
    viewerFollowing: card.viewer_following === true,
    followsViewer: card.follows_viewer === true,
    pinnedPostId: card.pinned_post_id ?? null,
  };
}

export async function fetchProfile(userId: string): Promise<ProfileRow | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle();
  if (error || !data) {
    if (error) logError('database', error, { action: 'fetch_profile' });
    return null;
  }
  return data as ProfileRow;
}

export async function fetchProfileCard(key?: string | null): Promise<PublicAccount | null> {
  if (!isSupabaseConfigured) return null;
  const viewerId = await sessionUserId();

  const loadProfile = async (): Promise<PublicAccount | null> => {
    const { data, error } = await supabase.rpc('profile_card', { p_key: key ?? null });
    if (!error && data) return cardToAccount(data as ProfileCardJson);
    if (error && !isMissingRpc(error)) {
      logError('api', error, { action: 'profile_card' });
    }
    if (!key) {
      if (!viewerId) return null;
      const row = await fetchProfile(viewerId);
      return row ? rowToAccount(row) : null;
    }
    const id = await resolveProfileKey(key);
    if (!id) return isLivePostId(key) ? stubAccount(key) : null;
    const row = await fetchProfile(id);
    return row ? rowToPublicAccount(row) : stubAccount(id);
  };

  return loadProfile();
}

const PROFILE_UUID = UUID_RE;

export function stubAccount(userId: string): PublicAccount {
  const short = userId.replace(/-/g, '').slice(0, 8);
  return {
    ...BLANK_ACCOUNT,
    id: userId,
    supabaseId: userId,
    name: 'Worldgist user',
    handle: `@user${short}`,
    initials: 'WG',
  };
}

export async function resolveProfileKey(key: string): Promise<string | null> {
  const trimmed = key.trim().replace(/^@/, '');
  if (!trimmed) return null;
  if (!isSupabaseConfigured) return trimmed;
  const { data, error } = await supabase.rpc('profile_lookup', { p_key: trimmed });
  if (!error && typeof data === 'string' && data) return data;
  if (error && !isMissingRpc(error)) {
    logError('api', error, { action: 'profile_lookup' });
  }
  if (PROFILE_UUID.test(trimmed)) {
    const row = await fetchProfile(trimmed);
    return row?.id ?? trimmed;
  }
  const { data: hit } = await supabase.from('profiles').select('id').ilike('username', trimmed).maybeSingle();
  return typeof hit?.id === 'string' ? hit.id : null;
}

export async function fetchProfileByKey(key: string): Promise<ProfileRow | null> {
  const id = await resolveProfileKey(key);
  if (!id) return null;
  return fetchProfile(id);
}

async function fetchSuggestedUsersFallback(limit: number) {
  const viewerId = await sessionUserId();
  let query = supabase
    .from('profiles')
    .select('id, username, display_name, full_name, bio, avatar_url, verified, followers_count, posts_count')
    .order('followers_count', { ascending: false })
    .limit(limit);
  if (viewerId) query = query.neq('id', viewerId);
  const { data, error } = await query;
  if (error || !data) return [] as Record<string, unknown>[];
  const ids = data.map((row) => row.id as string);
  const followingIds = new Set<string>();
  if (viewerId && ids.length) {
    const { data: follows } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', viewerId)
      .in('following_id', ids);
    for (const row of follows ?? []) {
      if (row.following_id) followingIds.add(String(row.following_id));
    }
  }
  return data.map((row) => ({
    id: row.id,
    name: (row.display_name || row.full_name || row.username || 'Worldgist user') as string,
    handle: row.username ? `@${row.username}` : handleFromProfile(row.id, row.username),
    username: row.username,
    bio: row.bio,
    avatar: row.avatar_url,
    verified: Boolean(row.verified),
    followers: row.followers_count ?? 0,
    posts: row.posts_count ?? 0,
    viewer_following: followingIds.has(String(row.id)),
  }));
}

export type SuggestedUser = PublicAccount & {
  viewerFollowing: boolean;
  friendStatus?: FriendshipStatus;
};

function mapSuggestedHit(row: unknown): SuggestedUser | null {
  const hit = row as {
    id?: string;
    name?: string;
    handle?: string;
    username?: string | null;
    bio?: string | null;
    avatar?: string | null;
    verified?: boolean;
    followers?: number;
    posts?: number;
    viewer_following?: boolean;
  };
  if (!hit.id) return null;
  const name = (hit.name ?? '').trim() || 'Worldgist user';
  return {
    ...rowToPublicAccount({
      id: hit.id,
      email: null,
      username: hit.username ?? (hit.handle ? hit.handle.replace(/^@/, '') : null),
      full_name: name,
      display_name: name,
      bio: hit.bio ?? null,
      avatar_url: hit.avatar ?? null,
      cover_url: null,
      location: null,
      website: null,
      cover_line: null,
      followers_count: hit.followers ?? 0,
      following_count: 0,
      posts_count: hit.posts ?? 0,
      replies_count: 0,
      media_count: 0,
      likes_count: 0,
      verified: Boolean(hit.verified),
      verification_status: hit.verified ? 'verified' : 'unverified',
      created_at: null,
      phone: null,
    }),
    viewerFollowing: Boolean(hit.viewer_following),
  };
}

export async function fetchSuggestedUsers(limit = 12): Promise<SuggestedUser[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.rpc('suggested_users', { p_limit: limit });
  let rows: unknown[] = [];
  if (!error && data) {
    rows = Array.isArray(data) ? data : [];
  } else {
    if (error && !isMissingRpc(error)) {
      logError('api', error, { action: 'suggested_users' });
    }
    rows = await fetchSuggestedUsersFallback(limit);
  }
  return rows.map(mapSuggestedHit).filter((item): item is SuggestedUser => Boolean(item));
}

export async function fetchPopularCreators(limit = 12) {
  return fetchSuggestedUsers(limit);
}

function isWorldgistStorageUrl(uri?: string | null) {
  return Boolean(uri && /\/storage\/v1\/object\/(?:public|sign)\/(avatars|covers)\//.test(uri));
}

function storageObjectPath(uri: string, bucket: 'avatars' | 'covers') {
  const marker = `/object/public/${bucket}/`;
  const index = uri.indexOf(marker);
  if (index < 0) return null;
  return decodeURIComponent(uri.slice(index + marker.length).split('?')[0] ?? '');
}

export async function uploadProfileImage(_userId: string, kind: 'avatar' | 'cover', uri: string) {
  const userId = await requireSession();
  const bucket = kind === 'avatar' ? 'avatars' : 'covers';
  const compressed = await compressImage(uri, kind === 'avatar' ? 'avatar' : 'full');
  const raw = await readFileBuffer(compressed.uri);
  const validated = await validateMediaBuffer(raw, 'image');
  assertUploadSize(validated.bytes.byteLength, kind);
  const path = `${userId}/${kind}-${Date.now()}.jpg`;
  const done = startTimer();
  // Prefer a plain ArrayBuffer — some RN fetch/storage stacks mishandle Uint8Array views.
  const body = validated.bytes.buffer.slice(
    validated.bytes.byteOffset,
    validated.bytes.byteOffset + validated.bytes.byteLength,
  ) as ArrayBuffer;
  const options = { contentType: 'image/jpeg', upsert: false, cacheControl: '3600' };
  let { error } = await supabase.storage.from(bucket).upload(path, body, options);
  if (error) {
    // Older policies / race: clear a colliding object and try again.
    await supabase.storage.from(bucket).remove([path]);
    ({ error } = await supabase.storage.from(bucket).upload(path, body, { ...options, upsert: true }));
  }
  if (error) {
    done('upload.latency', { kind, error: '1' });
    logError('upload', error, { kind });
    const msg = String(error.message ?? '').toLowerCase();
    if (msg.includes('bucket') || msg.includes('not found')) {
      throw new Error('Photo storage is not set up yet. Try again later.');
    }
    if (msg.includes('row-level security') || msg.includes('security policy') || msg.includes('42501')) {
      throw new Error('Could not upload that photo. Sign in again and retry.');
    }
    throw new Error(toSafeUserMessage(error, 'Could not upload that photo.'));
  }
  done('upload.latency', { kind });
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

/**
 * Resolve avatar/cover for `update_own_profile`:
 * - `undefined` → `null` (keep existing column value)
 * - `''` → `''` (clear column)
 * - local URI → upload and return public URL
 * - remote URL → keep as-is
 */
async function resolveProfileMedia(
  userId: string,
  kind: 'avatar' | 'cover',
  uri?: string | null,
): Promise<string | null> {
  if (uri === undefined) return null;
  if (uri == null || uri === '') return '';
  if (isWorldgistStorageUrl(uri) && !isLocalMediaUri(uri)) {
    return uri.replace(/\?t=\d+$/, '');
  }
  if (!isLocalMediaUri(uri) && /^https?:\/\//i.test(uri)) {
    // Keep an already-hosted remote URL (e.g. seed / CDN) without re-uploading.
    return uri;
  }
  const publicUrl = await uploadProfileImage(userId, kind, uri);
  return publicUrl;
}

async function cleanupReplacedProfileMedia(
  kind: 'avatar' | 'cover',
  previous?: string | null,
  next?: string | null,
) {
  if (!previous || previous === next) return;
  const bucket = kind === 'avatar' ? 'avatars' : 'covers';
  const oldPath = storageObjectPath(previous, bucket);
  if (!oldPath) return;
  const newPath = next ? storageObjectPath(next, bucket) : null;
  if (newPath && oldPath === newPath) return;
  await supabase.storage.from(bucket).remove([oldPath]);
}

export async function saveProfileEdits(input: ProfileSaveInput): Promise<PublicAccount> {
  const userId = await requireSession();
  const username = cleanUsername(input.username);
  if (!username) throw new Error('Choose a username.');

  const { data: taken, error: takenError } = await supabase.rpc('username_taken_by_other', {
    p_username: username,
  });
  if (takenError) logError('api', takenError, { action: 'username_check' });
  if (!takenError && taken) throw new Error('That username is taken.');

  const avatarUrl = await resolveProfileMedia(userId, 'avatar', input.avatarUri);
  const coverUrl = await resolveProfileMedia(userId, 'cover', input.coverImage);

  const previous = await fetchProfile(userId);
  if (avatarUrl !== null) {
    void cleanupReplacedProfileMedia('avatar', previous?.avatar_url, avatarUrl || null);
  }
  if (coverUrl !== null) {
    void cleanupReplacedProfileMedia('cover', previous?.cover_url, coverUrl || null);
  }

  const displayName = input.displayName.trim();
  const website = input.website.trim().replace(/^https?:\/\//i, '');
  const patch: Record<string, string | null> = {
    username,
    full_name: displayName,
    display_name: displayName,
    bio: input.bio.trim() || null,
    location: input.location.trim() || null,
    website: website || null,
    cover_line: input.coverLine.trim() || null,
  };
  if (avatarUrl !== null) patch.avatar_url = avatarUrl || null;
  if (coverUrl !== null) patch.cover_url = coverUrl || null;

  const { data, error } = await supabase.rpc('update_own_profile', {
    p_username: username,
    p_display_name: displayName,
    p_bio: patch.bio,
    p_location: patch.location,
    p_website: patch.website,
    p_cover_line: patch.cover_line,
    p_avatar_url: avatarUrl,
    p_cover_url: coverUrl,
  });

  let saved: PublicAccount | null = null;
  if (!error && data) {
    saved = cardToAccount(data as ProfileCardJson);
  } else if (error && !isMissingRpc(error)) {
    logError('database', error, { action: 'save_profile' });
    throw profileSaveError(error);
  }

  if (!saved) {
    const { data: row, error: updateError } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', userId)
      .select(PROFILE_COLUMNS)
      .single();
    if (updateError || !row) {
      if (updateError) logError('database', updateError, { action: 'save_profile' });
      throw profileSaveError(updateError ?? new Error('Could not save your profile.'));
    }
    saved = rowToAccount(row as ProfileRow);
  }

  await supabase.auth.updateUser({
    data: {
      full_name: displayName,
      username,
    },
  });

  const stamp = Date.now();
  const nextAvatar =
    avatarUrl === null
      ? saved.avatarUri
      : avatarUrl
        ? `${avatarUrl.split('?')[0]}?t=${stamp}`
        : undefined;
  const nextCover =
    coverUrl === null
      ? saved.coverImage
      : coverUrl
        ? `${coverUrl.split('?')[0]}?t=${stamp}`
        : '';
  void invalidateProfileCache(userId);
  return {
    ...saved,
    avatarUri: nextAvatar,
    coverImage: nextCover,
  };
}

function profileSaveError(error: { message?: string } | unknown) {
  const text = String((error as { message?: string })?.message ?? error ?? '').toLowerCase();
  if (text.includes('duplicate') || text.includes('unique') || text.includes('username is taken')) {
    return new Error('That username is taken.');
  }
  return new Error(toSafeUserMessage(error, 'Could not save your profile.'));
}
