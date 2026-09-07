import { emptySearchPage, getSearchProvider, type SearchKind, type SearchPage } from '@/lib/search';
import { useEffect, useState } from 'react';

export function useSearch(query: string, kinds?: SearchKind[], limit = 8) {
  const [page, setPage] = useState<SearchPage>(() => emptySearchPage(query));
  const [loading, setLoading] = useState(false);
  const kindKey = kinds?.join(',') ?? 'all';

  useEffect(() => {
    const term = query.trim();
    if (term.length < 1) {
      setPage(emptySearchPage());
      setLoading(false);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      void getSearchProvider()
        .search({ query: term, kinds, limit })
        .then((next) => {
          if (!cancelled) setPage(next);
        })
        .catch(() => {
          if (!cancelled) setPage(emptySearchPage(term));
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, kindKey, limit]);

  return { page, loading };
}
