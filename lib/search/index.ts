import { openSearchProvider } from '@/lib/search/opensearch';
import { postgresSearchProvider } from '@/lib/search/postgres';
import type { SearchBackend, SearchProvider } from '@/lib/search/types';

export type {
  HashtagSearchHit,
  PostSearchHit,
  SearchBackend,
  SearchHit,
  SearchKind,
  SearchPage,
  SearchProvider,
  SearchQuery,
  TopicSearchHit,
  UserSearchHit,
} from '@/lib/search/types';
export { emptySearchPage } from '@/lib/search/types';

/** Screens and hooks call this. Postgres FTS is default; OpenSearch ranks then hydrates. */
function configuredBackend(): SearchBackend {
  const value = (process.env.EXPO_PUBLIC_SEARCH_BACKEND ?? 'postgres').trim().toLowerCase();
  if (value === 'opensearch' && process.env.EXPO_PUBLIC_OPENSEARCH_URL) return 'opensearch';
  return 'postgres';
}

let cached: SearchProvider | null = null;
let cachedBackend: SearchBackend | null = null;

export function getSearchProvider(): SearchProvider {
  const backend = configuredBackend();
  if (cached && cachedBackend === backend) return cached;
  cachedBackend = backend;
  cached = backend === 'opensearch' ? openSearchProvider : postgresSearchProvider;
  return cached;
}
