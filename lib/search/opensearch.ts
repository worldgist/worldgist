import { mapPostCard, type PostCardJson } from '@/lib/posts-map';
import { postgresSearchProvider, userHitToAccount } from '@/lib/search/postgres';
import {
  emptySearchPage,
  wantsKind,
  type HashtagSearchHit,
  type SearchPage,
  type SearchProvider,
  type SearchQuery,
  type TopicSearchHit,
} from '@/lib/search/types';
import type { PublicAccount } from '@/constants/accounts';
import type { NewsPost } from '@/constants/news';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

type OpenSearchHit = {
  _index?: string;
  _id?: string;
  _source?: Record<string, unknown>;
};

type OpenSearchResponse = {
  hits?: { hits?: OpenSearchHit[] };
};

function hitIds(payload: OpenSearchResponse) {
  return (payload.hits?.hits ?? [])
    .map((hit) => String(hit._id ?? hit._source?.id ?? ''))
    .filter(Boolean);
}

/**
 * OpenSearch ranks documents; Postgres still hydrates cards/profiles.
 * Swap EXPO_PUBLIC_SEARCH_BACKEND=opensearch when the cluster is live.
 * Indexes: worldgist-users, worldgist-posts, worldgist-hashtags, worldgist-topics.
 */
export class OpenSearchProvider implements SearchProvider {
  readonly backend = 'opensearch' as const;

  private endpoint() {
    const base = process.env.EXPO_PUBLIC_OPENSEARCH_URL?.replace(/\/$/, '');
    if (!base) throw new Error('EXPO_PUBLIC_OPENSEARCH_URL is not set.');
    return base;
  }

  private async searchIndex(index: string, query: string, limit: number) {
    const response = await fetch(`${this.endpoint()}/${index}/_search`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(process.env.EXPO_PUBLIC_OPENSEARCH_KEY
          ? { authorization: `Bearer ${process.env.EXPO_PUBLIC_OPENSEARCH_KEY}` }
          : {}),
      },
      body: JSON.stringify({
        size: limit,
        query: {
          multi_match: {
            query,
            type: 'best_fields',
            fields: ['body^3', 'name^3', 'username^4', 'tag^4', 'slug^3', 'display_name^3', 'bio', 'description'],
            fuzziness: 'AUTO',
          },
        },
      }),
    });
    if (!response.ok) throw new Error(`OpenSearch ${index} failed (${response.status}).`);
    return (await response.json()) as OpenSearchResponse;
  }

  async searchPosts(query: string, limit = 12): Promise<NewsPost[]> {
    try {
      const ids = hitIds(await this.searchIndex('worldgist-posts', query, limit));
      if (!ids.length || !isSupabaseConfigured) return [];
      const { data: sessionData } = await supabase.auth.getUser();
      const cards = await supabase.rpc('post_cards', { p_ids: ids, p_viewer: sessionData.user?.id });
      if (cards.error) throw cards.error;
      return ((cards.data as PostCardJson[]) ?? []).filter(Boolean).map((card) => mapPostCard(card, sessionData.user?.id));
    } catch {
      return postgresSearchProvider.searchPosts(query, limit);
    }
  }

  async searchUsers(query: string, limit = 12): Promise<PublicAccount[]> {
    try {
      const ids = hitIds(await this.searchIndex('worldgist-users', query, limit));
      if (!ids.length || !isSupabaseConfigured) return [];
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, full_name, bio, avatar_url, verified, followers_count')
        .in('id', ids);
      if (error) throw error;
      const order = new Map(ids.map((id, index) => [id, index]));
      return (data ?? [])
        .slice()
        .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
        .map((row) =>
          userHitToAccount({
            id: row.id,
            name: String(row.display_name || row.full_name || row.username || 'Worldgist'),
            handle: row.username ? `@${row.username}` : '@worldgist',
            username: row.username,
            bio: row.bio,
            avatar: row.avatar_url,
            verified: Boolean(row.verified),
            followers: Number(row.followers_count ?? 0),
          }),
        );
    } catch {
      return postgresSearchProvider.searchUsers(query, limit);
    }
  }

  async searchHashtags(query: string, limit = 12): Promise<HashtagSearchHit[]> {
    try {
      const hits = (await this.searchIndex('worldgist-hashtags', query, limit)).hits?.hits ?? [];
      const mapped = hits
        .map((hit) => {
          const source = hit._source ?? {};
          const tag = String(source.tag ?? hit._id ?? '').replace(/^#/, '');
          if (!tag) return null;
          return {
            kind: 'hashtag' as const,
            id: String(hit._id ?? tag),
            tag,
            posts: Number(source.post_count ?? source.posts ?? 0),
          };
        })
        .filter((item): item is HashtagSearchHit => Boolean(item));
      return mapped.length ? mapped : postgresSearchProvider.searchHashtags(query, limit);
    } catch {
      return postgresSearchProvider.searchHashtags(query, limit);
    }
  }

  async searchTopics(query: string, limit = 12): Promise<TopicSearchHit[]> {
    try {
      const hits = (await this.searchIndex('worldgist-topics', query, limit)).hits?.hits ?? [];
      const mapped: TopicSearchHit[] = [];
      for (const hit of hits) {
        const source = hit._source ?? {};
        const slug = String(source.slug ?? hit._id ?? '');
        const name = String(source.name ?? slug);
        if (!slug && !name) continue;
        mapped.push({
          kind: 'topic',
          id: String(hit._id ?? slug),
          slug: slug || name.toLowerCase(),
          name,
          description: (source.description as string | null) ?? null,
          icon: (source.icon as string | null) ?? null,
          color: (source.color as string | null) ?? null,
          background: (source.background as string | null) ?? null,
          category: (source.category as string | null) ?? null,
          posts: Number(source.post_count ?? source.posts ?? 0),
        });
      }
      return mapped.length ? mapped : postgresSearchProvider.searchTopics(query, limit);
    } catch {
      return postgresSearchProvider.searchTopics(query, limit);
    }
  }

  async search(input: SearchQuery): Promise<SearchPage> {
    const query = input.query.trim();
    const limit = input.limit ?? 8;
    if (query.length < 1) return emptySearchPage(query, this.backend);

    const [users, posts, hashtags, topics] = await Promise.all([
      wantsKind(input.kinds, 'user') && query.length >= 2
        ? this.searchUsers(query, limit)
        : Promise.resolve([] as PublicAccount[]),
      wantsKind(input.kinds, 'post') && query.length >= 2
        ? this.searchPosts(query, limit)
        : Promise.resolve([] as NewsPost[]),
      wantsKind(input.kinds, 'hashtag') ? this.searchHashtags(query, limit) : Promise.resolve([] as HashtagSearchHit[]),
      wantsKind(input.kinds, 'topic') ? this.searchTopics(query, limit) : Promise.resolve([] as TopicSearchHit[]),
    ]);

    return {
      backend: this.backend,
      query,
      users: users.map((account) => ({
        kind: 'user',
        id: account.supabaseId ?? account.id,
        name: account.name,
        handle: account.handle,
        bio: account.bio,
        avatar: account.avatarUri,
        verified: account.verified,
        followers: account.stats.followers,
        account,
      })),
      posts: posts.map((post) => ({ kind: 'post', id: post.id, post })),
      hashtags,
      topics,
    };
  }
}

export const openSearchProvider = new OpenSearchProvider();
