import { errorCodeOf, errorKindFrom, isAuthSessionError, isTimeoutError, toSafeUserMessage, type ErrorKind } from '@/lib/errors';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';

type LogContext = Record<string, string | number | boolean | null | undefined>;

function sanitizeContext(context?: LogContext) {
  const out: Record<string, string | number | boolean | null> = {};
  if (!context) return out;
  for (const [key, value] of Object.entries(context)) {
    if (value === undefined) continue;
    out[key] = typeof value === 'string' ? value.slice(0, 120) : value;
  }
  return out;
}

export function logError(
  kind: ErrorKind,
  error: unknown,
  context?: LogContext,
  fallbackKind?: ErrorKind,
) {
  const resolved = kind || errorKindFrom(error, fallbackKind ?? 'api');
  const code = errorCodeOf(error);
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : error && typeof error === 'object' && 'message' in error
          ? String((error as { message?: unknown }).message ?? '')
          : toSafeUserMessage(error);
  const payload = {
    kind: resolved,
    code: code ?? null,
    message: toSafeUserMessage(error, raw.slice(0, 240) || 'Error'),
    context: sanitizeContext(context),
  };

  // Skip noisy / unreportable cases (offline, DNS, auth expiry, missing RPC).
  if (isMissingRpc(error) || isTimeoutError(error) || isAuthSessionError(error)) {
    if (__DEV__) {
      console.warn(`[${resolved}]`, raw, payload.context);
    }
    return;
  }

  if (__DEV__) {
    console.error(`[${resolved}]`, raw, payload.context);
  }

  if (!isSupabaseConfigured) return;
  void supabase
    .rpc('report_client_error', {
      p_kind: resolved,
      p_code: code ?? '',
      p_message: payload.message,
      p_context: payload.context,
    })
    .then(({ error: rpcError }) => {
      if (!rpcError || !__DEV__) return;
      // Don't cascade when reporting itself fails due to the same outage.
      if (isTimeoutError(rpcError) || isMissingRpc(rpcError)) return;
      console.error('[log] report_client_error failed', rpcError.message);
    });
}
