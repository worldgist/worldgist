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
  at: number;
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
/** Recent samples kept for local inspection (dev + in-app report). */
const recent: MetricEvent[] = [];
const RECENT_MAX = 200;
let flushTimer: ReturnType<typeof setTimeout> | undefined;
let imageSample = 0;
const startedAt = Date.now();

function nowMs() {
  const perf = globalThis.performance;
  if (perf && typeof perf.now === 'function') {
    // performance.now is relative; pair with Date for absolute only when needed.
    return perf.now();
  }
  return Date.now();
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = undefined;
    void flushMetrics();
  }, 12_000);
}

function pushRecent(event: MetricEvent) {
  recent.push(event);
  if (recent.length > RECENT_MAX) recent.splice(0, recent.length - RECENT_MAX);
}

export function recordMetric(name: MetricName, value: number, tags?: Record<string, string>) {
  if (!ALLOWED.has(name) || !Number.isFinite(value)) return;
  if (name === 'image.load') {
    imageSample += 1;
    if (imageSample % 5 !== 0) return;
  }
  const event: MetricEvent = {
    name,
    value: Math.max(0, Math.round(value)),
    tags,
    at: Date.now(),
  };
  pushRecent(event);
  queue.push(event);
  if (__DEV__ && (name === 'api.latency' || name === 'db.latency' || name === 'feed.generate')) {
    const tagStr = tags ? ` ${JSON.stringify(tags)}` : '';
    console.info(`[latency] ${name}=${event.value}ms${tagStr}`);
  }
  if (queue.length >= 12) {
    void flushMetrics();
    return;
  }
  scheduleFlush();
}

/** Start a high-resolution timer; call the returned function to record elapsed ms. */
export function startTimer() {
  const t0 = nowMs();
  return (name: MetricName, tags?: Record<string, string>) => {
    recordMetric(name, nowMs() - t0, tags);
  };
}

/** Time an async operation end-to-end. */
export async function measureAsync<T>(
  name: MetricName,
  fn: () => Promise<T>,
  tags?: Record<string, string>,
): Promise<T> {
  const done = startTimer();
  try {
    const result = await fn();
    done(name, tags);
    return result;
  } catch (error) {
    done(name, { ...tags, error: '1' });
    throw error;
  }
}

/** Time a sync JS chunk (maps to `cpu` — keep server allowlist stable). */
export function measureSync<T>(fn: () => T, tags?: Record<string, string>): T {
  const done = startTimer();
  try {
    return fn();
  } finally {
    done('cpu', { kind: 'js', ...tags });
  }
}

/**
 * Time until the next painted frame after work completes (UI update lag).
 * Recorded as `cpu` with tag kind=paint.
 */
export function measureToNextFrame(tags?: Record<string, string>) {
  const t0 = nowMs();
  const raf = globalThis.requestAnimationFrame;
  if (typeof raf !== 'function') return;
  raf(() => {
    raf(() => {
      recordMetric('cpu', nowMs() - t0, { kind: 'paint', ...tags });
    });
  });
}

export function recordStartup(tags?: Record<string, string>) {
  recordMetric('app.startup', Date.now() - startedAt, tags);
}

export type LatencyStat = {
  name: MetricName;
  count: number;
  p50: number;
  p95: number;
  max: number;
  last: number;
};

function percentile(sorted: number[], p: number) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx]!;
}

/** Aggregate recent client-side samples so you can see where time goes. */
export function getLatencySnapshot(windowMs = 5 * 60_000): LatencyStat[] {
  const cutoff = Date.now() - windowMs;
  const byName = new Map<MetricName, number[]>();
  for (const event of recent) {
    if (event.at < cutoff) continue;
    // Skip absolute memory sizes from latency report.
    if (event.name === 'memory' || event.name === 'crash') continue;
    const list = byName.get(event.name) ?? [];
    list.push(event.value);
    byName.set(event.name, list);
  }
  const stats: LatencyStat[] = [];
  for (const [name, values] of byName) {
    const sorted = values.slice().sort((a, b) => a - b);
    stats.push({
      name,
      count: sorted.length,
      p50: percentile(sorted, 50),
      p95: percentile(sorted, 95),
      max: sorted[sorted.length - 1] ?? 0,
      last: values[values.length - 1] ?? 0,
    });
  }
  return stats.sort((a, b) => b.p95 - a.p95);
}

export function logLatencySnapshot(label = 'latency report') {
  const rows = getLatencySnapshot();
  if (!rows.length) {
    if (__DEV__) console.info(`[${label}] no samples yet`);
    return rows;
  }
  if (__DEV__) {
    console.info(
      `[${label}]\n` +
        rows
          .map(
            (row) =>
              `  ${row.name.padEnd(18)} n=${String(row.count).padStart(3)}  p50=${row.p50}ms  p95=${row.p95}ms  max=${row.max}ms`,
          )
          .join('\n'),
    );
  }
  return rows;
}

export function getRecentMetrics() {
  return recent.slice();
}

export async function flushMetrics() {
  if (__DEV__ && recent.length) {
    logLatencySnapshot('latency flush');
  }
  if (!queue.length || !isSupabaseConfigured) {
    queue.length = 0;
    return;
  }
  const batch = queue.splice(0, 20).map(({ name, value, tags }) => ({ name, value, tags }));
  const { error } = await supabase.rpc('record_client_metrics', { p_events: batch });
  if (error && __DEV__) console.warn('[metrics]', error.message);
}

export function recordMemoryIfAvailable() {
  const memory = (globalThis.performance as { memory?: { usedJSHeapSize?: number } } | undefined)?.memory;
  if (memory?.usedJSHeapSize) {
    recordMetric('memory', memory.usedJSHeapSize);
  }
}
