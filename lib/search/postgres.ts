import { BLANK_ACCOUNT, type PublicAccount } from '@/constants/accounts';
import type { NewsPost } from '@/constants/news';
import { logError } from '@/lib/log';
import { handleFromProfile, initialsFromName } from '@/lib/profile-format';
import { mapPostCard, type PostCardJson } from '@/lib/posts-map';
import { sessionUserId } from '@/lib/session';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';
import { CACHE_TTL_SEC, searchCacheKey, withCache } from '@/lib/upstash-cache';
import {
  emptySearchPage,
  wantsKind,
  type HashtagSearchHit,
  type SearchKind,
  type SearchPage,
  type SearchProvider,
  type SearchQuery,
  type TopicSearchHit,
  type UserSearchHit,
} from '@/lib/search/types';

type UserRpcHit = {
  id: string;
  name?: string;
  handle?: string;
  username?: string | null;
  bio?: string | null;
  avatar?: string | null;
  verified?: boolean;
  followers?: number;
};

type HashtagRpcHit = {
  id: string;
  tag: string;
  posts?: number;
};

type TopicRpcHit = {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  background?: string | null;
  category?: string | null;
  posts?: number;
};

type SearchAllJson = {
  users?: UserRpcHit[];
  posts?: PostCardJson[];
  hashtags?: HashtagRpcHit[];
  topics?: TopicRpcHit[];
};

function asArray<T>(data: unknown): T[] {
  return Array.isArray(data) ? (data as T[]) : [];
}

function isRateLimited(error: { code?: string; message?: string } | null | unknown) {
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: string; message?: string };
  const message = (record.message ?? '').toLowerCase();
  return record.code === 'P0001' || message.includes('too many attempts') || message.includes('rate');
}

/** Strip PostgREST/ILIKE wildcards so fallback table scans stay literal. */
function searchNeedle(query: string) {
  return query
    .replace(/[%_,.()*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

function searchToken(query: string) {
  const needle = searchNeedle(query);
  return needle.split(' ')[0] ?? needle;
}

export function userHitToAccount(hit: UserRpcHit): PublicAccount {
  const name = (hit.name ?? '').trim() || 'Worldgist user';
  const handle = handleFromProfile(hit.id, hit.username, hit.handle);
  return {
    ...BLANK_ACCOUNT,
    id: hit.id,
    supabaseId: hit.id,
    name,
    handle,
    initials: initialsFromName(name),
    bio: (hit.bio ?? '').trim(),
    avatarUri: hit.avatar ?? undefined,
    verified: Boolean(hit.verified),
    stats: {
      ...BLANK_ACCOUNT.stats,
      followers: hit.followers ?? 0,
    },
  };
}

function mapUserHits(rows: UserRpcHit[]): UserSearchHit[] {
  return rows
    .filter((row) => Boolean(row?.id))
    .map((row) => ({
      kind: 'user' as const,
      id: row.id,
      name: row.name?.trim() || 'Worldgist user',
      handle: handleFromProfile(row.id, row.username, row.handle),
      username: row.username,
      bio: row.bio,
      avatar: row.avatar,
      verified: Boolean(row.verified),
      followers: row.followers ?? 0,
      account: userHitToAccount(row),
    }));
}

function mapHashtagHits(rows: HashtagRpcHit[]): HashtagSearchHit[] {
  return rows
    .filter((row) => Boolean(row?.tag))
    .map((row) => ({
      kind: 'hashtag' as const,
      id: row.id || row.tag,
      tag: row.tag.replace(/^#/, '').toLowerCase(),
      posts: row.posts ?? 0,
    }));
}

function mapTopicHits(rows: TopicRpcHit[]): TopicSearchHit[] {
  return rows
    .filter((row) => Boolean(row?.slug || row?.name))
    .map((row) => ({
      kind: 'topic' as const,
      id: row.id || row.slug,
      slug: row.slug || row.name.toLowerCase(),
      name: row.name,
      description: row.description,
      icon: row.icon,
      color: row.color,
      background: row.background,
      category: row.category,
      posts: row.posts ?? 0,
    }));
}

async function mapPostCards(data: unknown): Promise<NewsPost[]> {
  const { data: sessionData } = await supabase.auth.getUser();
  return asArray<PostCardJson>(data)
    .filter(Boolean)
    .map((card) => mapPostCard(card, sessionData.user?.id));
}

function accountsToUserHits(accounts: PublicAccount[]): UserSearchHit[] {
  return accounts.map((account) => ({
    kind: 'user' as const,
    id: account.supabaseId ?? account.id,
    name: account.name,
    handle: account.handle,
    bio: account.bio,
    avatar: account.avatarUri,
    verified: account.verified,
    followers: account.stats.followers,
    account,
  }));
}

function pageFromParts(
  query: string,
  users: UserSearchHit[],
  posts: NewsPost[],
  hashtags: HashtagSearchHit[],
  topics: TopicSearchHit[],
): SearchPage {
  return {
    backend: 'postgres',
    query,
    users,
    posts: posts.map((post) => ({ kind: 'post' as const, id: post.id, post })),
    hashtags,
    topics,
  };
}

async function legacySearchPosts(query: string, limit: number): Promise<NewsPost[]> {
  const needle = searchToken(query);
  if (needle.length < 2) return [];
  const { data: sessionData } = await supabase.auth.getUser();
  // Prefix / contained token via textSearch when available — avoid leading-wildcard body scans.
  const { data, error } = await supabase
    .from('posts')
    .select('id')
    .is('deleted_at', null)
    .in('kind', ['post', 'quote'])
    .textSearch('search_vector', needle, { type: 'websearch', config: 'english' })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) {
    logError('database', error, { action: 'search_posts_fallback' });
    return [];
  }
  const ids = (data ?? []).map((row) => row.id as string).filter(Boolean);
  if (!ids.length) return [];
  const cards = await supabase.rpc('post_cards', { p_ids: ids, p_viewer: sessionData.user?.id });
  if (cards.error) {
    if (!isMissingRpc(cards.error)) logError('api', cards.error, { action: 'search_posts_cards' });
    return [];
  }
  return mapPostCards(cards.data);
}

async function legacySearchUsers(query: string, limit: number): Promise<PublicAccount[]> {
  const needle = searchToken(query).replace(/^@/, '');
  if (needle.length < 2) return [];
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, username, display_name, full_name, bio, avatar_url, verified, followers_count',
    )
    .or(`username.ilike.${needle}%,display_name.ilike.${needle}%,full_name.ilike.${needle}%`)
    .limit(limit);
  if (error) {
    logError('database', error, { action: 'search_users_fallback' });
    return [];
  }
  return asArray<Record<string, unknown>>(data).map((row) =>
    userHitToAccount({
      id: String(row.id),
      name: String(row.display_name || row.full_name || row.username || 'Worldgist'),
      handle: row.username ? `@${row.username}` : '@worldgist',
      username: (row.username as string) ?? null,
      bio: (row.bio as string) ?? null,
      avatar: (row.avatar_url as string) ?? null,
      verified: Boolean(row.verified),
      followers: Number(row.followers_count ?? 0),
    }),
  );
}

async function legacySearchHashtags(query: string, limit: number): Promise<HashtagSearchHit[]> {
  const needle = searchToken(query).replace(/^#/, '');
  let request = supabase
    .from('hashtags')
    .select('id, tag, post_count')
    .order('post_count', { ascending: false })
    .limit(limit);
  if (needle.length >= 1) {
    request = request.ilike('tag', `${needle}%`);
  } else {
    request = request.gt('post_count', 0);
  }
  const { data, error } = await request;
  if (error) {
    logError('database', error, { action: 'search_hashtags_fallback' });
    return [];
  }
  return mapHashtagHits(
    asArray<{ id: string; tag: string; post_count?: number }>(data).map((row) => ({
      id: row.id,
      tag: row.tag,
      posts: row.post_count ?? 0,
    })),
  );
}

async function legacySearchTopics(query: string, limit: number): Promise<TopicSearchHit[]> {
  const needle = searchToken(query).replace(/^#/, '');
  let request = supabase
    .from('topics')
    .select('id, slug, name, description, icon, color, background, category, post_count')
    .order('post_count', { ascending: false })
    .limit(limit);
  if (needle.length >= 1) {
    request = request.or(`slug.ilike.${needle}%,name.ilike.%${needle}%`);
  }
  const { data, error } = await request;
  if (error) {
    logError('database', error, { action: 'search_topics_fallback' });
    return [];
  }
  return mapTopicHits(
    asArray<{
      id: string;
      slug: string;
      name: string;
      description?: string | null;
      icon?: string | null;
      color?: string | null;
      background?: string | null;
      category?: string | null;
      post_count?: number;
    }>(data).map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      icon: row.icon,
      color: row.color,
      background: row.background,
      category: row.category,
      posts: row.post_count ?? 0,
    })),
  );
}

async function rpcJson(name: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name, args);
  return { data, error };
}

export class PostgresSearchProvider implements SearchProvider {
  readonly backend = 'postgres' as const;

  async searchPosts(query: string, limit = 12): Promise<NewsPost[]> {
    if (!isSupabaseConfigured) return [];
    const viewerId = await sessionUserId();
    const key = searchCacheKey(query, 1, 'posts', viewerId);
    return withCache(key, CACHE_TTL_SEC.search, async () => {
      const { data, error } = await rpcJson('search_posts', { p_query: query, p_limit: limit });
      if (error && isMissingRpc(error)) return legacySearchPosts(query, limit);
      if (error) {
        logError(isRateLimited(error) ? 'rate_limit' : 'api', error, { action: 'search_posts' });
        return isRateLimited(error) ? [] : legacySearchPosts(query, limit);
      }
      return mapPostCards(data);
    });
  }

  async searchUsers(query: string, limit = 12): Promise<PublicAccount[]> {
    if (!isSupabaseConfigured) return [];
    const viewerId = await sessionUserId();
    const key = searchCacheKey(query, 1, 'users', viewerId);
    return withCache(key, CACHE_TTL_SEC.search, async () => {
      const { data, error } = await rpcJson('search_users', { p_query: query, p_limit: limit });
      if (error && isMissingRpc(error)) return legacySearchUsers(query, limit);
      if (error) {
        logError(isRateLimited(error) ? 'rate_limit' : 'api', error, { action: 'search_users' });
        return isRateLimited(error) ? [] : legacySearchUsers(query, limit);
      }
      return mapUserHits(asArray<UserRpcHit>(data)).map((hit) => hit.account);
    });
  }

  async searchHashtags(query: string, limit = 12): Promise<HashtagSearchHit[]> {
    if (!isSupabaseConfigured) return [];
    const key = searchCacheKey(query, 1, 'hashtags', null);
    return withCache(key, CACHE_TTL_SEC.search, async () => {
      const { data, error } = await rpcJson('search_hashtags', { p_query: query, p_limit: limit });
      if (error && isMissingRpc(error)) return legacySearchHashtags(query, limit);
      if (error) {
        logError('api', error, { action: 'search_hashtags' });
        return legacySearchHashtags(query, limit);
      }
      return mapHashtagHits(asArray<HashtagRpcHit>(data));
    });
  }

  async searchTopics(query: string, limit = 12): Promise<TopicSearchHit[]> {
    if (!isSupabaseConfigured) return [];
    const key = searchCacheKey(query, 1, 'topics', null);
    return withCache(key, CACHE_TTL_SEC.search, async () => {
      const { data, error } = await rpcJson('search_topics', { p_query: query, p_limit: limit });
      if (error && isMissingRpc(error)) return legacySearchTopics(query, limit);
      if (error) {
        logError('api', error, { action: 'search_topics' });
        return legacySearchTopics(query, limit);
      }
      return mapTopicHits(asArray<TopicRpcHit>(data));
    });
  }

  async search(input: SearchQuery): Promise<SearchPage> {
    const query = input.query.trim();
    const limit = input.limit ?? 8;
    const empty = emptySearchPage(query, this.backend);
    if (!isSupabaseConfigured || query.length < 2) return empty;

    const combined = await this.searchAllRpc(query, limit, input.kinds);
    if (combined) return combined;
    return this.searchByKind(query, limit, input.kinds);
  }

  private async searchAllRpc(
    query: string,
    limit: number,
    kinds?: SearchKind[],
  ): Promise<SearchPage | null> {
    const { data, error } = await rpcJson('search_all', {
      p_query: query,
      p_limit: limit,
      p_kinds: kinds?.length ? kinds : null,
    });
    if (error && isMissingRpc(error)) return null;
    if (error) {
      logError(isRateLimited(error) ? 'rate_limit' : 'api', error, { action: 'search_all' });
      return isRateLimited(error) ? emptySearchPage(query, this.backend) : null;
    }
    const payload = (data ?? {}) as SearchAllJson;
    const posts = await mapPostCards(payload.posts);
    return pageFromParts(
      query,
      mapUserHits(asArray<UserRpcHit>(payload.users)),
      posts,
      mapHashtagHits(asArray<HashtagRpcHit>(payload.hashtags)),
      mapTopicHits(asArray<TopicRpcHit>(payload.topics)),
    );
  }

  private async searchByKind(query: string, limit: number, kinds?: SearchKind[]): Promise<SearchPage> {
    const [users, posts, hashtags, topics] = await Promise.all([
      wantsKind(kinds, 'user') && query.length >= 2
        ? this.searchUsers(query, limit).catch((error) => {
            logError('api', error, { action: 'search_users' });
            return [] as PublicAccount[];
          })
        : Promise.resolve([] as PublicAccount[]),
      wantsKind(kinds, 'post') && query.length >= 2
        ? this.searchPosts(query, limit).catch((error) => {
            logError('api', error, { action: 'search_posts' });
            return [] as NewsPost[];
          })
        : Promise.resolve([] as NewsPost[]),
      wantsKind(kinds, 'hashtag')
        ? this.searchHashtags(query, limit).catch((error) => {
            logError('api', error, { action: 'search_hashtags' });
            return [] as HashtagSearchHit[];
          })
        : Promise.resolve([] as HashtagSearchHit[]),
      wantsKind(kinds, 'topic')
        ? this.searchTopics(query, limit).catch((error) => {
            logError('api', error, { action: 'search_topics' });
            return [] as TopicSearchHit[];
          })
        : Promise.resolve([] as TopicSearchHit[]),
    ]);

    return pageFromParts(query, accountsToUserHits(users), posts, hashtags, topics);
  }
}

export const postgresSearchProvider = new PostgresSearchProvider();
