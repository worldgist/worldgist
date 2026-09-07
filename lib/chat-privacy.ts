import {
  disappearLabel,
  type DisappearAfter,
} from '@/context/app-settings-context';
import { disappearMs, disappearingNotice } from '@/lib/privacy';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'worldgist.chat-privacy.v1';

type ChatPrivacyMap = Record<string, { disappearing?: DisappearAfter }>;

let cache: ChatPrivacyMap | null = null;

async function readMap(): Promise<ChatPrivacyMap> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    cache = raw ? (JSON.parse(raw) as ChatPrivacyMap) : {};
  } catch {
    cache = {};
  }
  return cache;
}

async function writeMap(next: ChatPrivacyMap) {
  cache = next;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export async function getChatDisappearing(
  conversationId: string,
  fallback: DisappearAfter = 'off',
): Promise<DisappearAfter> {
  if (!conversationId) return fallback;
  const map = await readMap();
  return map[conversationId]?.disappearing ?? fallback;
}

export async function setChatDisappearing(conversationId: string, value: DisappearAfter) {
  if (!conversationId) return;
  const map = await readMap();
  const prev = map[conversationId] ?? {};
  if (value === 'off') {
    const { disappearing: _removed, ...rest } = prev;
    if (Object.keys(rest).length === 0) {
      const { [conversationId]: _drop, ...others } = map;
      await writeMap(others);
      return;
    }
    await writeMap({ ...map, [conversationId]: rest });
    return;
  }
  await writeMap({
    ...map,
    [conversationId]: { ...prev, disappearing: value },
  });
}

export function chatDisappearLabel(value: DisappearAfter) {
  return disappearLabel(value);
}

export function chatDisappearNotice(value: DisappearAfter) {
  return disappearingNotice(value);
}

/** Attach expiresAt from chat timer + message createdAt (client-side enforcement). */
export function applyDisappearExpiry<T extends { createdAt?: string; expiresAt?: number }>(
  items: T[],
  timer: DisappearAfter,
  now = Date.now(),
): T[] {
  const ms = disappearMs(timer);
  if (!ms) return items;
  return items.map((item) => {
    if (item.expiresAt) return item;
    const created = item.createdAt ? Date.parse(item.createdAt) : NaN;
    const base = Number.isFinite(created) ? created : now;
    return { ...item, expiresAt: base + ms };
  });
}

export function filterExpiredMessages<T extends { expiresAt?: number }>(items: T[], now = Date.now()) {
  return items.filter((item) => !item.expiresAt || item.expiresAt > now);
}

export function expiresAtForNewMessage(timer: DisappearAfter, now = Date.now()) {
  const ms = disappearMs(timer);
  return ms ? now + ms : undefined;
}
