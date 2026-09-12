import {
  flushMetrics,
  logLatencySnapshot,
  measureToNextFrame,
  recordMemoryIfAvailable,
  recordStartup,
} from '@/lib/metrics';
import { InteractionManager } from 'react-native';
import { useEffect, type ReactNode } from 'react';

/**
 * Boots client latency sampling:
 * - app.startup (mount + interactive)
 * - periodic memory + metric flush
 * - __DEV__ console latency reports
 */
export function ObservabilityProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    recordStartup({ phase: 'mount' });
    recordMemoryIfAvailable();

    const interactive = InteractionManager.runAfterInteractions(() => {
      recordStartup({ phase: 'interactive' });
      measureToNextFrame({ screen: 'root' });
      if (__DEV__) logLatencySnapshot('startup');
    });

    const pulse = setInterval(() => {
      recordMemoryIfAvailable();
      void flushMetrics();
    }, 30_000);

    return () => {
      interactive.cancel();
      clearInterval(pulse);
      void flushMetrics();
    };
  }, []);

  return children;
}
