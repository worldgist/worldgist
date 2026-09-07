import type { PublicAccount } from '@/constants/accounts';
import type { NewsPost } from '@/constants/news';

export type SearchBackend = 'postgres' | 'opensearch';

export type SearchKind = 'user' | 'post' | 'hashtag' | 'topic';

export type SearchQuery = {
  query: string;
  kinds?: SearchKind[];
  limit?: number;
};

export type UserSearchHit = {
  kind: 'user';
  id: string;
  name: string;
  handle: string;
  username?: string | null;
  bio?: string | null;
  avatar?: string | null;
  verified?: boolean;
  followers?: number;
  account: PublicAccount;
};

export type PostSearchHit = {
  kind: 'post';
  id: string;
  post: NewsPost;
};

export type HashtagSearchHit = {
  kind: 'hashtag';
  id: string;
  tag: string;
  posts: number;
};

export type TopicSearchHit = {
  kind: 'topic';
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  background?: string | null;
  category?: string | null;
  posts: number;
};

export type SearchHit = UserSearchHit | PostSearchHit | HashtagSearchHit | TopicSearchHit;

export type SearchPage = {
  backend: SearchBackend;
  query: string;
  users: UserSearchHit[];
  posts: PostSearchHit[];
  hashtags: HashtagSearchHit[];
  topics: TopicSearchHit[];
};

/** Swap postgres vs OpenSearch via getSearchProvider() — screens call this, not RPCs. */
export type SearchProvider = {
  readonly backend: SearchBackend;
  search(input: SearchQuery): Promise<SearchPage>;
  searchPosts(query: string, limit?: number): Promise<NewsPost[]>;
  searchUsers(query: string, limit?: number): Promise<PublicAccount[]>;
  searchHashtags(query: string, limit?: number): Promise<HashtagSearchHit[]>;
  searchTopics(query: string, limit?: number): Promise<TopicSearchHit[]>;
};

export function emptySearchPage(query = '', backend: SearchBackend = 'postgres'): SearchPage {
  return { backend, query, users: [], posts: [], hashtags: [], topics: [] };
}

export function wantsKind(kinds: SearchKind[] | undefined, kind: SearchKind) {
  return !kinds?.length || kinds.includes(kind);
}
