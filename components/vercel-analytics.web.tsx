import { inject } from '@vercel/analytics';
import { useEffect } from 'react';

/**
 * Static import — a dynamic `import()` hits Expo 57 asyncRequire
 * ("Requiring unknown module") after Metro splits the analytics chunk.
 * Avoid `@vercel/analytics/react`; package-exports are disabled.
 */
export function VercelAnalytics() {
  useEffect(() => {
    inject({ framework: 'expo' });
  }, []);
  return null;
}
