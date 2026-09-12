import { useAuth } from '@/context/auth-context';
import { useProfile } from '@/context/profile-context';
import { CACHE_TTL_MS } from '@/lib/cache-keys';
import { peekProfileCache, readProfileCache, writeProfileCache } from '@/lib/profile-cache';
import { fetchProfileCard } from '@/lib/profile-api';
import { queryKeys } from '@/lib/query-keys';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';

/** Own profile via TanStack Query — paint from cache, refresh in background. */
export function useMeProfile() {
  const { user, ready } = useAuth();
  const { applyRemoteProfile, profile } = useProfile();
  const userId = user?.id;

  const query = useQuery({
    queryKey: queryKeys.profile(userId ?? 'me'),
    queryFn: async () => {
      const account = await fetchProfileCard(userId ?? null);
      if (!account) throw new Error('Could not load profile.');
      if (userId) void writeProfileCache(userId, { ...account, id: 'me' });
      return account;
    },
    enabled: Boolean(ready && isSupabaseConfigured && userId),
    staleTime: CACHE_TTL_MS.profile,
    gcTime: CACHE_TTL_MS.profile * 2,
    placeholderData: () => {
      if (!userId) return undefined;
      return peekProfileCache(userId) ?? undefined;
    },
  });

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;
    let alive = true;
    void readProfileCache(userId).then((cached) => {
      if (!alive || !cached) return;
      applyRemoteProfile({ ...cached, id: 'me' });
    });
    return () => {
      alive = false;
    };
  }, [applyRemoteProfile, userId]);

  useEffect(() => {
    if (query.data) applyRemoteProfile(query.data);
  }, [applyRemoteProfile, query.data]);

  return {
    profile,
    // Never block the profile chrome on network — shell paints immediately.
    isPending: false,
    isFetching: query.isFetching,
    isStale: query.isStale,
    refetch: query.refetch,
    error: query.error,
  };
}
