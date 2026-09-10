export type ErrorKind = 'api' | 'database' | 'auth' | 'upload' | 'realtime' | 'validation' | 'rate_limit';

const SAFE_FALLBACK = 'Something went wrong. Try again.';

const CODE_MESSAGES: Record<string, string> = {
  '42501': "You don't have permission to do that.",
  '42702': 'Could not save that post. Try again without special formatting, or contact support.',
  '22023': 'That input is not valid.',
  P0001: 'That action is not allowed right now.',
  '23505': 'That already exists.',
  '23503': 'That item is no longer available.',
  '23514': 'That input is not valid.',
  '28000': 'Sign in to continue.',
  '28P01': 'Check your email and password, then try again.',
  PGRST301: 'Sign in to continue.',
  timeout: 'Request timed out. Check your connection.',
};

const LEAK =
  /postgres|supabase|postgrest|sqlstate|permission denied|relation |column |schema |rpc |jwt|stack|exception|function |database |connection string|service_role|anon key/i;

function readCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const record = error as { code?: unknown; status?: unknown };
  if (typeof record.code === 'string' && record.code.trim()) return record.code.trim();
  if (typeof record.status === 'number') return String(record.status);
  return undefined;
}

function readRawMessage(error: unknown): string {
  if (typeof error === 'string') return error.trim();
  if (error instanceof Error) return error.message.trim();
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message?: unknown }).message ?? '').trim();
  }
  return '';
}

export function toSafeUserMessage(error: unknown, fallback = SAFE_FALLBACK): string {
  const code = readCode(error);
  if (code && CODE_MESSAGES[code]) return CODE_MESSAGES[code];

  const raw = readRawMessage(error);
  const lower = raw.toLowerCase();
  if (!raw) return fallback;
  if (lower.includes('too many attempts') || lower.includes('too many tries') || lower.includes('rate')) {
    return 'Too many attempts. Try again shortly.';
  }
  if (lower.includes('sign in required') || lower.includes('jwt') || lower.includes('not authenticated')) {
    return 'Sign in to continue.';
  }
  if (
    lower.includes('timed out') ||
    lower.includes('network request failed') ||
    lower.includes('fetch failed') ||
    lower.includes('hostname could not be found') ||
    lower.includes('could not connect to the server') ||
    lower.includes('the internet connection appears to be offline')
  ) {
    return 'Check your connection, then try again.';
  }
  if (lower.includes('null character')) {
    return 'Could not publish that. Try editing the text and send it again.';
  }
  if (lower.includes('ambiguous') && lower.includes('tag')) {
    return 'Could not publish that hashtag right now. Remove #tags and try again, or ask an admin to apply the latest database fix.';
  }
  if (lower.includes('cannot message this account') || lower.includes('you cannot message')) {
    return 'You can’t message this account.';
  }
  if (lower.includes('that account was not found')) {
    return 'That account was not found.';
  }
  if (LEAK.test(raw)) return fallback;
  if (raw.length > 180) return fallback;
  return raw || fallback;
}

export function errorKindFrom(error: unknown, fallback: ErrorKind = 'api'): ErrorKind {
  const raw = `${readCode(error) ?? ''} ${readRawMessage(error)}`.toLowerCase();
  if (raw.includes('auth') || raw.includes('jwt') || raw.includes('sign in') || raw.includes('invalid login')) {
    return 'auth';
  }
  if (raw.includes('storage') || raw.includes('upload') || raw.includes('mime') || raw.includes('file')) {
    return 'upload';
  }
  if (raw.includes('realtime') || raw.includes('channel')) return 'realtime';
  if (raw.includes('too many') || raw.includes('rate')) return 'rate_limit';
  if (raw.includes('postgres') || raw.includes('pgrst') || raw.includes('sql')) return 'database';
  return fallback;
}

export function errorCodeOf(error: unknown) {
  return readCode(error);
}

export function isAuthSessionError(error: unknown) {
  const code = (readCode(error) ?? '').toLowerCase();
  if (code === '28000' || code === 'pgrst301' || code === '401') return true;
  const raw = readRawMessage(error).toLowerCase();
  return (
    raw.includes('sign in required') ||
    raw.includes('sign in to continue') ||
    raw.includes('jwt') ||
    raw.includes('not authenticated') ||
    raw.includes('invalid claim')
  );
}

export function isTimeoutError(error: unknown) {
  const code = (readCode(error) ?? '').toLowerCase();
  if (
    code === 'timeout' ||
    code === 'etimedout' ||
    code === 'econnaborted' ||
    code === 'enotfound' ||
    code === 'econnrefused' ||
    code === 'eai_again' ||
    code === 'und_err_connect_timeout'
  ) {
    return true;
  }
  const raw = readRawMessage(error).toLowerCase();
  return (
    raw.includes('timed out') ||
    raw.includes('timeout') ||
    raw.includes('aborted') ||
    raw.includes('abort') ||
    raw.includes('network request failed') ||
    raw.includes('failed to fetch') ||
    raw.includes('fetch failed') ||
    raw.includes('hostname could not be found') ||
    raw.includes('could not connect to the server') ||
    raw.includes('the internet connection appears to be offline') ||
    raw.includes('getaddrinfo') ||
    raw.includes('enotfound') ||
    raw.includes('network connection was lost')
  );
}
