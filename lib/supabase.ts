import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';

type ExtraConfig = {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as ExtraConfig;
const url = (process.env.EXPO_PUBLIC_SUPABASE_URL || extra.supabaseUrl || '').trim();
const anonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || extra.supabaseAnonKey || '').trim();

export const isSupabaseConfigured = Boolean(url && anonKey);

/**
 * Phoenix puts the JWT in the WebSocket subprotocol list. React Native's
 * WebSocket often fails that handshake (onConnError → CHANNEL_ERROR on every
 * channel). Auth still rides on setAuth / the join payload.
 */
function RnWebSocket(url: string, _protocols?: string | string[]) {
  return new WebSocket(url);
}

export const supabase = createClient(url || 'https://placeholder.supabase.co', anonKey || 'public-anon-key', {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // Web OAuth / magic-link redirects put tokens in the URL hash/query.
    detectSessionInUrl: Platform.OS === 'web',
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
    // RN timers throttle in background; longer interval cuts false heartbeat timeouts.
    heartbeatIntervalMs: 30_000,
    timeout: 20_000,
    reconnectAfterMs: (tries: number) => Math.min(1000 * 2 ** tries, 15_000),
    ...(Platform.OS === 'web' ? {} : { transport: RnWebSocket as unknown as typeof WebSocket }),
  },
});

if (isSupabaseConfigured) {
  let lastAppState = AppState.currentState;
  AppState.addEventListener('change', (state) => {
    if (state === lastAppState) return;
    lastAppState = state;
    if (state === 'active') {
      void supabase.auth.startAutoRefresh();
      // Fresh socket after background — avoids stuck channels after heartbeat timeout.
      try {
        supabase.realtime.connect();
      } catch {
        // ignore
      }
    } else {
      void supabase.auth.stopAutoRefresh();
      // Stop heartbeats while inactive so channels do not spam CHANNEL_ERROR.
      try {
        supabase.realtime.disconnect();
      } catch {
        // ignore
      }
    }
  });
}

export function isMissingRpc(error: { code?: string; message?: string } | null | unknown) {
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: string; message?: string };
  const message = (record.message ?? '').toLowerCase();
  return (
    record.code === 'PGRST202' ||
    message.includes('could not find the function') ||
    message.includes('schema cache')
  );
}

/** SQL the client already has a table-query fallback for (e.g. plpgsql vs column name clash). */
export function isBrokenRpc(error: { code?: string; message?: string } | null | unknown) {
  if (isMissingRpc(error)) return true;
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: string; message?: string };
  const message = (record.message ?? '').toLowerCase();
  return record.code === '42702' || message.includes('ambiguous');
}

export function timeoutError() {
  const error = new Error('Request timed out. Check your connection.');
  (error as Error & { code: string }).code = 'timeout';
  return error;
}

export function isAbortError(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const name = (error as { name?: string }).name;
  const message = String((error as { message?: string }).message ?? '').toLowerCase();
  return name === 'AbortError' || message.includes('aborted');
}

export async function rpcTimed(name: string, args: Record<string, unknown>, ms = 8_000) {
  const { startTimer } = await import('@/lib/metrics');
  const done = startTimer();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const result = await supabase.rpc(name, args).abortSignal(controller.signal);
    if (result.error && (controller.signal.aborted || isAbortError(result.error))) {
      throw timeoutError();
    }
    done('db.latency', { rpc: name, error: result.error ? '1' : '0' });
    return result;
  } catch (error) {
    done('db.latency', { rpc: name, error: '1' });
    if (controller.signal.aborted || isAbortError(error)) throw timeoutError();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
