import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type MetricName =
  | 'api.latency'
  | 'db.latency'
  | 'cache.hit'
  | 'cache.miss'
  | 'feed.generate'
  | 'app.startup'
  | 'image.load'
  | 'crash'
  | 'realtime.latency'
  | 'error'
  | 'memory'
  | 'cpu'
  | 'upload.latency';

type MetricEvent = {
  name: MetricName;
  value: number;
  tags?: Record<string, string>;
};

const ALLOWED = new Set<MetricName>([
  'api.latency',
  'db.latency',
  'cache.hit',
  'cache.miss',
  'feed.generate',
  'app.startup',
  'image.load',
  'crash',
  'realtime.latency',
  'error',
  'memory',
  'cpu',
  'upload.latency',
]);

const queue: MetricEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | undefined;
let imageSample = 0;
const startedAt = Date.now();

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = undefined;
    void flushMetrics();
  }, 12_000);
}

export function recordMetric(name: MetricName, value: number, tags?: Record<string, string>) {
  if (!ALLOWED.has(name) || !Number.isFinite(value)) return;
  if (name === 'image.load') {
    imageSample += 1;
    if (imageSample % 5 !== 0) return;
  }
  queue.push({
    name,
    value: Math.max(0, Math.round(value)),
    tags,
  });
  if (queue.length >= 12) {
    void flushMetrics();
    return;
  }
  scheduleFlush();
}

export function startTimer() {
  const t0 = Date.now();
  return (name: MetricName, tags?: Record<string, string>) => {
    recordMetric(name, Date.now() - t0, tags);
  };
}

export function recordStartup() {
  recordMetric('app.startup', Date.now() - startedAt);
}

export async function flushMetrics() {
  if (!queue.length || !isSupabaseConfigured) {
    queue.length = 0;
    return;
  }
  const batch = queue.splice(0, 20);
  const { error } = await supabase.rpc('record_client_metrics', { p_events: batch });
  if (error && __DEV__) console.warn('[metrics]', error.message);
}

export function recordMemoryIfAvailable() {
  const memory = (globalThis.performance as { memory?: { usedJSHeapSize?: number } } | undefined)?.memory;
  if (memory?.usedJSHeapSize) {
    recordMetric('memory', memory.usedJSHeapSize);
  }
}
