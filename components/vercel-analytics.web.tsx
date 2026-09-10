import { useEffect } from 'react';

/**
 * Web analytics via the package root `inject()` API.
 * Avoid `@vercel/analytics/react` — Metro + disabled package-exports
 * infinite-loops resolving that subpath.
 */
export function VercelAnalytics() {
  useEffect(() => {
    let cancelled = false;
    void import('@vercel/analytics').then((mod) => {
      if (cancelled) return;
      mod.inject({ framework: 'expo' });
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
