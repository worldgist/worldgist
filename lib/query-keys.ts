import { cacheKeys } from '@/lib/cache-keys';

export const queryKeys = {
  feed: (userId: string, tab?: string) => (tab ? (['feed', userId, tab] as const) : (['feed', userId] as const)),
  post: (id: string) => ['post', id] as const,
  profile: (id: string) => ['profile', id] as const,
  notifications: (id: string) => ['notifications', id] as const,
  notificationUnread: (id: string) => ['notifications', id, 'unread'] as const,
  conversations: (id: string) => ['conversations', id] as const,
  social: () => ['social'] as const,
  commentCounts: () => ['comment-counts'] as const,
  connections: (id?: string, tab?: string) =>
    id && tab ? (['connections', id, tab] as const) : (['connections'] as const),
  trending: (region = 'global') => ['trending', cacheKeys.trending(region)] as const,
  search: (query: string, kinds?: string) => ['search', query, kinds ?? 'all'] as const,
};
