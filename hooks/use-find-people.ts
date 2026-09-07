import { classifyFindQuery, findPeople, type FindPeopleHit } from '@/lib/find-people';
import { useEffect, useState } from 'react';

export function useFindPeople(query: string, limit = 24) {
  const [hits, setHits] = useState<FindPeopleHit[]>([]);
  const [loading, setLoading] = useState(false);
  const kind = classifyFindQuery(query);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setHits([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      void findPeople(term, limit)
        .then((next) => {
          if (!cancelled) setHits(next);
        })
        .catch(() => {
          if (!cancelled) setHits([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, limit]);

  return { hits, loading, kind };
}
