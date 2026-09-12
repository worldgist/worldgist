import { BLANK_ACCOUNT, type PublicAccount } from '@/constants/accounts';
import type { NewsPost } from '@/constants/news';
import { handleFromProfile, initialsFromName } from '@/lib/profile-format';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

/** Columns needed for feed / list identity — never bio, cover, counts, or settings. */
export const AUTHOR_LITE_COLUMNS =
  'id, username, display_name, full_name, avatar_url, verified' as const;

export type AuthorLiteRow = {
  id: string;
  username: string | null;
  display_name: string | null;
  full_name: string | null;
  avatar_url: string | null;
  verified: boolean | null;
};

export type AuthorLite = {
  id: string;
  name: string;
  handle: string;
  username: string | null;
  initials: string;
  color: string;
  verified: boolean;
  avatarUri?: string;
};

export function rowToAuthorLite(row: AuthorLiteRow): AuthorLite {
  const name = (row.display_name || row.full_name || row.username || 'Worldgist user').trim() || 'Worldgist user';
  return {
    id: row.id,
    name,
    handle: row.username ? `@${row.username.replace(/^@/, '')}` : handleFromProfile(row.id, row.username),
    username: row.username,
    initials: initialsFromName(name),
    color: '#7B4DFF',
    verified: Boolean(row.verified),
    avatarUri: row.avatar_url || undefined,
  };
}

/** Seed profile navigation without waiting for profile_card (bio/stats/cover). */
export function authorLiteToAccountPreview(author: AuthorLite): PublicAccount {
  return {
    ...BLANK_ACCOUNT,
    id: author.id,
    supabaseId: author.id,
    name: author.name,
    handle: author.handle,
    initials: author.initials,
    color: author.color,
    verified: author.verified,
    avatarUri: author.avatarUri,
  };
}

export function accountPreviewFromPost(
  post: Pick<NewsPost, 'authorId' | 'source' | 'handle' | 'initials' | 'color' | 'verified' | 'avatarUri'>,
): PublicAccount {
  const id = post.authorId === 'me' ? 'me' : post.authorId;
  return {
    ...BLANK_ACCOUNT,
    id,
    supabaseId: post.authorId === 'me' ? undefined : post.authorId,
    name: post.source,
    handle: post.handle,
    initials: post.initials,
    color: post.color,
    verified: Boolean(post.verified),
    avatarUri: post.avatarUri,
  };
}

export async function fetchAuthorsLite(ids: string[]): Promise<Map<string, AuthorLite>> {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  const out = new Map<string, AuthorLite>();
  if (!unique.length || !isSupabaseConfigured) return out;

  const { data, error } = await supabase.from('profiles').select(AUTHOR_LITE_COLUMNS).in('id', unique);
  if (error || !data) return out;

  for (const row of data as AuthorLiteRow[]) {
    if (!row.id) continue;
    out.set(row.id, rowToAuthorLite(row));
  }
  return out;
}
