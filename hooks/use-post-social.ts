import type { ReactionKind } from '@/constants/reactions';
import { emptySocial, type SocialState } from '@/hooks/use-social-mutations';
import { queryKeys } from '@/lib/query-keys';
import { useQuery, useQueryClient } from '@tanstack/react-query';

export type PostSocialSlice = {
  liked: boolean;
  saved: boolean;
  reaction: ReactionKind | null;
};

/**
 * Subscribe to one post's like/save/reaction only.
 * Other posts' engagement updates will not re-render this component.
 */
export function usePostSocial(postId: string): PostSocialSlice {
  const queryClient = useQueryClient();
  const data = useQuery({
    queryKey: queryKeys.social(),
    queryFn: async (): Promise<SocialState> =>
      queryClient.getQueryData<SocialState>(queryKeys.social()) ?? emptySocial(),
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    initialData: () => queryClient.getQueryData<SocialState>(queryKeys.social()) ?? emptySocial(),
    select: (social): PostSocialSlice => {
      const reactions = social.reactions ?? {};
      const reaction = reactions[postId] ?? (social.liked[postId] ? ('like' as const) : null);
      return {
        liked: Boolean(social.liked[postId] || reaction),
        saved: Boolean(social.saved[postId]),
        reaction,
      };
    },
  }).data;

  return data ?? { liked: false, saved: false, reaction: null };
}
