import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PublicAccount } from '@/constants/accounts';
import { cacheKeys } from '@/lib/cache-keys';

const memory = new Map<string, PublicAccount>();

function key(userId: string) {
  return `local:${cacheKeys.profile(userId)}`;
}

export function peekProfileCache(userId: string): PublicAccount | null {
  return memory.get(userId) ?? null;
}

export async function readProfileCache(userId: string): Promise<PublicAccount | null> {
  const mem = peekProfileCache(userId);
  if (mem?.name) return mem;
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PublicAccount;
    if (!parsed?.id) return null;
    memory.set(userId, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function writeProfileCache(userId: string, account: PublicAccount) {
  memory.set(userId, account);
  try {
    await AsyncStorage.setItem(key(userId), JSON.stringify(account));
  } catch {
    // Best-effort.
  }
}

export async function warmProfileCache(userId: string) {
  await readProfileCache(userId);
}

export async function clearProfileCache(userId: string) {
  memory.delete(userId);
  await AsyncStorage.removeItem(key(userId)).catch(() => undefined);
}
