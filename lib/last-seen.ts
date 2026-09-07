import { isAuthSessionError } from '@/lib/errors';
import { logError } from '@/lib/log';
import { sessionUserId } from '@/lib/session';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';

export function formatLastSeen(iso?: string | null) {
  if (!iso) return '';
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return '';
  const now = new Date();
  const minutes = Math.max(0, Math.round((now.getTime() - then.getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const time = then.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDay = new Date(then.getFullYear(), then.getMonth(), then.getDate()).getTime();
  const dayDiff = Math.round((startOfToday - startOfDay) / 86_400_000);
  if (dayDiff <= 0) return `today at ${time}`;
  if (dayDiff === 1) return `yesterday at ${time}`;
  if (dayDiff < 7) {
    const weekday = then.toLocaleDateString(undefined, { weekday: 'long' });
    return `${weekday} at ${time}`;
  }
  return then.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: then.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

export function lastSeenLine(iso?: string | null, fallback?: string) {
  const label = formatLastSeen(iso) || fallback?.trim();
  return label ? `last seen ${label}` : '';
}

export async function touchOwnLastSeen(userId?: string | null) {
  if (!isSupabaseConfigured || !userId) return;
  const sessionId = await sessionUserId();
  if (!sessionId || sessionId !== userId) return;
  const { error } = await supabase.rpc('touch_own_last_seen');
  if (!error) return;
  if (!isMissingRpc(error) && !isAuthSessionError(error)) {
    logError('api', error, { action: 'touch_last_seen' });
    return;
  }
  if (isAuthSessionError(error)) return;
  const { error: updateError } = await supabase
    .from('profiles')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('id', userId);
  if (updateError && !isAuthSessionError(updateError)) {
    logError('api', updateError, { action: 'touch_last_seen' });
  }
}

export async function fetchLastSeenAt(userId: string) {
  if (!isSupabaseConfigured || !userId) return null;
  const { data, error } = await supabase.from('profiles').select('last_seen_at').eq('id', userId).maybeSingle();
  if (error) return null;
  return typeof data?.last_seen_at === 'string' ? data.last_seen_at : null;
}
