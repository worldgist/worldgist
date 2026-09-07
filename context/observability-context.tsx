import { recordMemoryIfAvailable, recordStartup, flushMetrics } from '@/lib/metrics';
import { useEffect, type ReactNode } from 'react';

export function ObservabilityProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    recordStartup();
    recordMemoryIfAvailable();
    const pulse = setInterval(() => {
      recordMemoryIfAvailable();
      void flushMetrics();
    }, 30_000);
    return () => {
      clearInterval(pulse);
      void flushMetrics();
    };
  }, []);
  return children;
}
