import type { StatusItem, StatusUpdate } from '@/constants/chats';
import { MY_STATUS } from '@/constants/chats';
import { logError } from '@/lib/log';
import { uploadStatusMedia } from '@/lib/media';
import { createId, timeAgo } from '@/lib/post-id';
import { initialsFromName } from '@/lib/profile-format';
import { requireSession } from '@/lib/session';
import { isBrokenRpc, isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';
import { utf8ToBase64, validateStatusBody } from '@/lib/validate';

export type StatusViewerPerson = {
  id: string;
  name: string;
  initials: string;
  color: string;
  time: string;
  avatarUri?: string;
  liked?: boolean;
};

export type StatusFeed = {
  mine: StatusItem;
  recent: StatusItem[];
  viewed: StatusItem[];
  seen: string[];
};

type StatusUpdateJson = {
  id?: string;
  type?: string;
  text?: string | null;
  uri?: string | null;
  color?: string | null;
  created_at?: string | null;
  duration?: number | null;
  seen?: boolean;
  view_count?: number | null;
  like_count?: number | null;
  liked_by_me?: boolean;
};

type StatusItemJson = {
  id?: string;
  name?: string | null;
  initials?: string | null;
  color?: string | null;
  verified?: boolean;
  avatar?: string | null;
  isMe?: boolean;
  time?: string | null;
  updates?: StatusUpdateJson[];
};

function asUpdate(row: StatusUpdateJson): StatusUpdate | null {
  if (!row.id) return null;
  const type = row.type === 'video' ? 'video' : row.type === 'image' ? 'image' : 'text';
  return {
    id: row.id,
    type,
    text: row.text ?? '',
    uri: row.uri ?? undefined,
    color: row.color || '#7B4DFF',
    time: timeAgo(row.created_at) || 'Just now',
    duration: row.duration ?? undefined,
    viewCount: typeof row.view_count === 'number' ? row.view_count : undefined,
    likeCount: typeof row.like_count === 'number' ? row.like_count : undefined,
    likedByMe: row.liked_by_me === true,
  };
}

export function emptyMineStatus(input?: {
  id?: string;
  name?: string;
  initials?: string;
  color?: string;
  avatarUri?: string;
}): StatusItem {
  const name = input?.name?.trim() || MY_STATUS.name;
  return {
    id: input?.id || 'me',
    name,
    time: 'Tap to add status',
    initials: input?.initials || initialsFromName(name) || MY_STATUS.initials,
    color: input?.color || MY_STATUS.color,
    isMe: true,
    avatarUri: input?.avatarUri,
    updates: [],
  };
}

function asItem(row: StatusItemJson, fallbackId?: string): StatusItem | null {
  const id = row.id || fallbackId;
  if (!id) return null;
  const name = (row.name ?? '').trim() || 'Worldgist';
  const updates = (row.updates ?? []).map(asUpdate).filter((item): item is StatusUpdate => Boolean(item));
  const isMe = Boolean(row.isMe);
  return {
    id,
    name,
    time: updates.length
      ? timeAgo(typeof row.time === 'string' ? row.time : null) || updates[0]?.time || ''
      : isMe
        ? 'Tap to add status'
        : '',
    initials: row.initials || initialsFromName(name),
    color: row.color || '#7B4DFF',
    isMe,
    verified: Boolean(row.verified),
    avatarUri: row.avatar || undefined,
    caption: updates[0]?.text,
    updates,
  };
}

function seenIds(items: StatusItemJson[]) {
  const ids: string[] = [];
  for (const item of items) {
    for (const update of item.updates ?? []) {
      if (update.id && update.seen) ids.push(update.id);
    }
  }
  return ids;
}

async function listStatusFeedFromTable(viewerId: string): Promise<StatusFeed> {
  const { data, error } = await supabase
    .from('status_updates')
    .select('id, author_id, kind, body, color, media_url, duration_seconds, created_at, expires_at')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  const rows = data ?? [];
  const authorIds = [...new Set(rows.map((row) => row.author_id as string))];
  const { data: profiles } = authorIds.length
    ? await supabase
        .from('profiles')
        .select('id, username, display_name, full_name, avatar_url, verified')
        .in('id', authorIds)
    : { data: [] as Record<string, unknown>[] };
  const profileById = new Map((profiles ?? []).map((row) => [String(row.id), row]));
  const { data: views } = await supabase.from('status_views').select('status_id, viewer_id').eq('viewer_id', viewerId);
  const seen = new Set((views ?? []).map((row) => String(row.status_id)));
  const mineIds = rows.filter((row) => String(row.author_id) === viewerId).map((row) => String(row.id));
  const viewCounts = new Map<string, number>();
  if (mineIds.length) {
    const { data: ownViews } = await supabase.from('status_views').select('status_id').in('status_id', mineIds);
    for (const row of ownViews ?? []) {
      const id = String(row.status_id);
      viewCounts.set(id, (viewCounts.get(id) ?? 0) + 1);
    }
  }

  const grouped = new Map<string, StatusItemJson>();
  for (const row of rows) {
    const authorId = String(row.author_id);
    const profile = profileById.get(authorId);
    const name = String(profile?.display_name || profile?.full_name || profile?.username || 'Worldgist');
    const current = grouped.get(authorId) ?? {
      id: authorId,
      name,
      initials: initialsFromName(name),
      color: '#7B4DFF',
      verified: Boolean(profile?.verified),
      avatar: (profile?.avatar_url as string | null) ?? null,
      isMe: authorId === viewerId,
      time: row.created_at as string,
      updates: [],
    };
    current.updates = [
      ...(current.updates ?? []),
      {
        id: row.id as string,
        type: row.kind as string,
        text: row.body as string,
        uri: (row.media_url as string | null) ?? null,
        color: row.color as string,
        created_at: row.created_at as string,
        duration: (row.duration_seconds as number | null) ?? null,
        seen: seen.has(String(row.id)),
        view_count: viewCounts.get(String(row.id)) ?? 0,
        like_count: 0,
        liked_by_me: false,
      },
    ];
    grouped.set(authorId, current);
  }

  const mineJson = grouped.get(viewerId);
  const others = [...grouped.values()].filter((item) => item.id !== viewerId);
  const recent: StatusItem[] = [];
  const viewed: StatusItem[] = [];
  for (const item of others) {
    const mapped = asItem(item);
    if (!mapped) continue;
    const unseen = (item.updates ?? []).some((update) => !update.seen);
    if (unseen) recent.push(mapped);
    else viewed.push(mapped);
  }
  return {
    mine: asItem(mineJson ?? { id: viewerId, isMe: true, updates: [] }, viewerId) ?? emptyMineStatus({ id: viewerId }),
    recent,
    viewed,
    seen: seenIds([mineJson ?? { updates: [] }, ...others]),
  };
}

export async function fetchStatusFeed(viewerId?: string | null): Promise<StatusFeed | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.rpc('list_status_feed');
  if (!error && data) {
    const payload = data as { mine?: StatusItemJson | null; recent?: StatusItemJson[]; viewed?: StatusItemJson[] };
    const mine = payload.mine ? asItem(payload.mine) : emptyMineStatus({ id: viewerId ?? undefined });
    const recent = (payload.recent ?? []).map((row) => asItem(row)).filter((item): item is StatusItem => Boolean(item));
    const viewed = (payload.viewed ?? []).map((row) => asItem(row)).filter((item): item is StatusItem => Boolean(item));
    return {
      mine: mine ?? emptyMineStatus({ id: viewerId ?? undefined }),
      recent,
      viewed,
      seen: seenIds([payload.mine ?? { updates: [] }, ...(payload.recent ?? []), ...(payload.viewed ?? [])]),
    };
  }
  if (error && !isMissingRpc(error)) {
    logError('api', error, { action: 'list_status_feed' });
  }
  if (!viewerId) return { mine: emptyMineStatus(), recent: [], viewed: [], seen: [] };
  try {
    return await listStatusFeedFromTable(viewerId);
  } catch (fallbackError) {
    if (!isMissingRpc(fallbackError)) logError('database', fallbackError, { action: 'status_fallback' });
    return { mine: emptyMineStatus({ id: viewerId }), recent: [], viewed: [], seen: [] };
  }
}

export async function createLiveStatus(input: {
  type: 'text' | 'image' | 'video';
  text?: string;
  uri?: string;
  color: string;
  duration?: number;
}) {
  await requireSession();
  const id = createId();
  const body = validateStatusBody(input.text ?? '', input.type === 'text');
  let mediaUrl: string | null = null;
  let mediaKey: string | null = null;
  if (input.type === 'image' || input.type === 'video') {
    if (!input.uri) throw new Error('Add a photo or video.');
    const uploaded = await uploadStatusMedia(id, { type: input.type, uri: input.uri });
    mediaUrl = uploaded.url;
    mediaKey = uploaded.path;
  }
  const { data, error } = await supabase.rpc('create_status', {
    p_kind: input.type,
    p_body: body,
    p_color: input.color,
    p_media_url: mediaUrl,
    p_media_key: mediaKey,
    p_duration: input.duration ?? null,
    p_id: id,
  });
  if (!error && data) {
    const mapped = asUpdate(data as StatusUpdateJson);
    if (mapped) return mapped;
  }
  if (error && !isMissingRpc(error)) {
    logError('api', error, { action: 'create_status' });
    throw error;
  }
  const { data: row, error: insertError } = await supabase
    .from('status_updates')
    .insert({
      id,
      kind: input.type,
      body,
      color: input.color,
      media_url: mediaUrl,
      media_bucket: mediaKey ? 'post-media' : null,
      media_key: mediaKey,
      duration_seconds: input.type === 'video' ? input.duration ?? 15 : null,
    })
    .select('id, kind, body, color, media_url, duration_seconds, created_at')
    .single();
  if (insertError || !row) {
    logError('database', insertError ?? new Error('create_status'), { action: 'create_status_insert' });
    throw insertError ?? new Error('Could not post that status.');
  }
  return asUpdate({
    id: row.id,
    type: row.kind,
    text: row.body,
    uri: row.media_url,
    color: row.color,
    created_at: row.created_at,
    duration: row.duration_seconds,
  })!;
}

export async function viewLiveStatus(statusId: string) {
  if (!isSupabaseConfigured || !statusId) return;
  const { error } = await supabase.rpc('view_status', { p_status_id: statusId });
  if (!error) return;
  if (isMissingRpc(error)) {
    const viewerId = await requireSession();
    await supabase.from('status_views').upsert({ status_id: statusId, viewer_id: viewerId, viewed_at: new Date().toISOString() });
    return;
  }
  logError('api', error, { action: 'view_status' });
}

function mapViewerRow(row: {
  id?: string;
  viewed_at?: string;
  liked?: boolean;
  author?: { id?: string; name?: string; initials?: string; color?: string; avatar?: string | null };
}): StatusViewerPerson | null {
  const name = (row.author?.name ?? '').trim() || 'Worldgist';
  const id = row.id || row.author?.id;
  if (!id) return null;
  return {
    id,
    name,
    initials: row.author?.initials || initialsFromName(name),
    color: row.author?.color || '#7B4DFF',
    time: timeAgo(row.viewed_at) || 'Just now',
    avatarUri: row.author?.avatar || undefined,
    liked: row.liked === true,
  };
}

async function fetchStatusViewersFromTable(authorId: string, statusId?: string | null): Promise<StatusViewerPerson[]> {
  let statusQuery = supabase
    .from('status_updates')
    .select('id')
    .eq('author_id', authorId)
    .gt('expires_at', new Date().toISOString());
  if (statusId) statusQuery = statusQuery.eq('id', statusId);
  const { data: statuses, error: statusError } = await statusQuery;
  if (statusError) throw statusError;
  const statusIds = (statuses ?? []).map((row) => String(row.id));
  if (!statusIds.length) return [];

  const { data: views, error: viewError } = await supabase
    .from('status_views')
    .select('viewer_id, viewed_at, status_id')
    .in('status_id', statusIds)
    .neq('viewer_id', authorId)
    .order('viewed_at', { ascending: false })
    .limit(80);
  if (viewError) throw viewError;

  const latest = new Map<string, { viewed_at: string }>();
  for (const row of views ?? []) {
    const id = String(row.viewer_id);
    if (latest.has(id)) continue;
    latest.set(id, { viewed_at: String(row.viewed_at ?? '') });
  }
  const viewerIds = [...latest.keys()];
  if (!viewerIds.length) return [];

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, display_name, full_name, avatar_url, verified')
    .in('id', viewerIds);

  const profileById = new Map((profiles ?? []).map((row) => [String(row.id), row]));
  return viewerIds
    .map((id) => {
      const profile = profileById.get(id);
      const name = String(profile?.display_name || profile?.full_name || profile?.username || 'Worldgist');
      return {
        id,
        name,
        initials: initialsFromName(name),
        color: '#7B4DFF',
        time: timeAgo(latest.get(id)?.viewed_at) || 'Just now',
        avatarUri: (profile?.avatar_url as string | null) || undefined,
      };
    })
    .filter((item) => Boolean(item.id));
}

export async function fetchStatusViewers(statusId?: string | null): Promise<StatusViewerPerson[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.rpc('list_status_viewers', { p_status_id: statusId ?? null });
  if (!error && data) {
    const rows = Array.isArray(data) ? data : [];
    const mapped = rows
      .map((row) =>
        mapViewerRow(
          row as {
            id?: string;
            viewed_at?: string;
            author?: { id?: string; name?: string; initials?: string; color?: string; avatar?: string | null };
          },
        ),
      )
      .filter((item): item is StatusViewerPerson => Boolean(item));
    if (mapped.length || Array.isArray(data)) return mapped;
  }
  if (error && !isMissingRpc(error) && !isBrokenRpc(error)) {
    logError('api', error, { action: 'list_status_viewers' });
  }
  try {
    const authorId = await requireSession();
    return await fetchStatusViewersFromTable(authorId, statusId);
  } catch (fallbackError) {
    if (!isMissingRpc(fallbackError)) logError('database', fallbackError, { action: 'list_status_viewers_fallback' });
    return [];
  }
}

export async function toggleStatusLike(statusId: string): Promise<{ liked: boolean; likeCount: number } | null> {
  if (!isSupabaseConfigured || !statusId) return null;
  const { data, error } = await supabase.rpc('toggle_status_like', { p_status_id: statusId });
  if (!error && data) {
    const payload = data as { liked?: boolean; like_count?: number };
    return {
      liked: payload.liked === true,
      likeCount: typeof payload.like_count === 'number' ? payload.like_count : 0,
    };
  }
  if (error && !isMissingRpc(error)) {
    logError('api', error, { action: 'toggle_status_like' });
    throw error;
  }
  const viewerId = await requireSession();
  const { data: existing } = await supabase
    .from('status_likes')
    .select('status_id')
    .eq('status_id', statusId)
    .eq('user_id', viewerId)
    .maybeSingle();
  if (existing) {
    await supabase.from('status_likes').delete().eq('status_id', statusId).eq('user_id', viewerId);
  } else {
    await supabase.from('status_likes').insert({ status_id: statusId, user_id: viewerId });
    await viewLiveStatus(statusId);
  }
  const { count } = await supabase
    .from('status_likes')
    .select('*', { count: 'exact', head: true })
    .eq('status_id', statusId);
  return { liked: !existing, likeCount: count ?? 0 };
}

export async function replyToStatus(statusId: string, text: string): Promise<{ conversationId: string; messageId: string } | null> {
  if (!isSupabaseConfigured || !statusId) return null;
  await requireSession();
  const body = validateStatusBody(text, true);
  const { data, error } = await supabase.rpc('reply_to_status', {
    p_status_id: statusId,
    p_body_b64: utf8ToBase64(body),
  });
  if (!error && data) {
    const payload = data as { id?: string; conversation_id?: string };
    if (payload.id && payload.conversation_id) {
      return { messageId: payload.id, conversationId: payload.conversation_id };
    }
  }
  if (error && !isMissingRpc(error)) {
    logError('api', error, { action: 'reply_to_status' });
    throw error;
  }
  return null;
}
