import { queryKeys } from '@/lib/query-keys';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

type CommentCountMap = Record<string, number>;

export function bumpCommentCount(queryClient: QueryClient, postId: string, delta: number) {
  if (!postId || !delta) return;
  queryClient.setQueryData<CommentCountMap>(queryKeys.commentCounts(), (current) => ({
    ...(current ?? {}),
    [postId]: Math.max(0, (current?.[postId] ?? 0) + delta),
  }));
}

export function useCommentCount(postId: string, base: number) {
  const queryClient = useQueryClient();
  const extra =
    useQuery({
      queryKey: queryKeys.commentCounts(),
      queryFn: async (): Promise<CommentCountMap> =>
        queryClient.getQueryData<CommentCountMap>(queryKeys.commentCounts()) ?? {},
      staleTime: Infinity,
      gcTime: Infinity,
      refetchOnMount: false,
      refetchOnReconnect: false,
      refetchOnWindowFocus: false,
      initialData: () => queryClient.getQueryData<CommentCountMap>(queryKeys.commentCounts()) ?? {},
      select: (map) => map[postId] ?? 0,
    }).data ?? 0;
  return base + extra;
}
