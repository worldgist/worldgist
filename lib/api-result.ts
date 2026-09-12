import { toSafeUserMessage, isTimeoutError } from '@/lib/errors';
import { logError } from '@/lib/log';
import { startTimer } from '@/lib/metrics';

export type ApiError = {
  message: string;
  code?: string;
  timeout?: boolean;
};

export type ApiSuccess<T> = {
  status: 'success';
  data: T;
  error: null;
};

export type ApiEmpty = {
  status: 'empty';
  data: null;
  error: null;
};

export type ApiFailure = {
  status: 'error';
  data: null;
  error: ApiError;
};

export type ApiResult<T> = ApiSuccess<T> | ApiEmpty | ApiFailure;

export type Paginated<T> = {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type FeedPagePayload = Paginated<import('@/constants/news').NewsPost> & {
  reactions?: { id: string; liked: boolean; saved: boolean }[];
};

export const API_TIMEOUT_MS = 20_000;
export const API_RETRY_COUNT = 1;

export function ok<T>(data: T): ApiSuccess<T> {
  return { status: 'success', data, error: null };
}

export function empty(): ApiEmpty {
  return { status: 'empty', data: null, error: null };
}

export function fail(error: unknown, fallback = 'Something went wrong. Try again.'): ApiFailure {
  if (!isTimeoutError(error)) logError('api', error);
  return { status: 'error', data: null, error: toApiError(error, fallback) };
}

export function toApiError(error: unknown, fallback = 'Something went wrong. Try again.'): ApiError {
  const message = toSafeUserMessage(error, fallback);
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: unknown }).code ?? '')
    : undefined;
  const timeout = message.toLowerCase().includes('timed out') || code === 'timeout';
  return { message, code, timeout };
}

export function isEmptyList<T>(items: T[] | null | undefined) {
  return !items || items.length === 0;
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withTimeout<T>(promise: Promise<T>, ms = API_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error('Request timed out. Check your connection.');
      (error as Error & { code: string }).code = 'timeout';
      reject(error);
    }, ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function withRetry<T>(fn: () => Promise<T>, retries = API_RETRY_COUNT): Promise<T> {
  let last: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await withTimeout(fn());
    } catch (error) {
      last = error;
      if (isTimeoutError(error) || attempt >= retries) break;
      await sleep(400 * 2 ** attempt);
    }
  }
  throw last;
}

export async function runQuery<T>(
  fn: () => Promise<T>,
  fallback = 'Could not load that.',
  tags?: Record<string, string>,
): Promise<ApiResult<T>> {
  const done = startTimer();
  try {
    const data = await withRetry(fn);
    done('api.latency', tags);
    if (data == null) return empty();
    return ok(data);
  } catch (error) {
    done('api.latency', { ...tags, error: '1' });
    return fail(error, fallback);
  }
}

export async function runMutation<T>(
  fn: () => Promise<T>,
  fallback = 'Could not save that change.',
  tags?: Record<string, string>,
): Promise<ApiResult<T>> {
  const done = startTimer();
  try {
    const data = await withTimeout(fn());
    done('api.latency', tags);
    return ok(data);
  } catch (error) {
    done('api.latency', { ...tags, error: '1' });
    return fail(error, fallback);
  }
}
