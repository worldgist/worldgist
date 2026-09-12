import type { ChatMessage } from '@/constants/chats';
import { uploadChatMedia, type ChatMediaKind } from '@/lib/chat-media';
import { isTimeoutError } from '@/lib/errors';
import { bumpInboxRefresh } from '@/lib/inbox-refresh';
import { insertLiveMessage } from '@/lib/send-live-message';
import { logError } from '@/lib/log';
import { isLocalMediaUri } from '@/lib/post-id';
import { isSupabaseConfigured } from '@/lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, type AppStateStatus } from 'react-native';

const STORAGE_KEY = 'wg:outgoing-message-queue:v1';
const FLUSH_INTERVAL_MS = 8_000;
const MAX_BACKOFF_MS = 30_000;

export type OutgoingQueueItem = {
  clientMessageId: string;
  conversationId: string;
  senderId: string;
  /** Encoded body ready for send_own_message. */
  body: string;
  mediaUrl?: string | null;
  mediaKind?: ChatMediaKind | null;
  replyToId?: string;
  /** Snapshot for restoring the bubble after relaunch. */
  message: ChatMessage;
  attempts: number;
  nextAttemptAt: number;
  updatedAt: string;
};

export type OutgoingQueueEvent =
  | { type: 'changed'; items: OutgoingQueueItem[] }
  | {
      type: 'sent';
      conversationId: string;
      clientMessageId: string;
      message: ChatMessage;
    }
  | {
      type: 'patch';
      conversationId: string;
      clientMessageId: string;
      patch: Partial<ChatMessage>;
    }
  | {
      type: 'failed';
      conversationId: string;
      clientMessageId: string;
      message: ChatMessage;
      error: unknown;
    };

type Listener = (event: OutgoingQueueEvent) => void;

let memory: OutgoingQueueItem[] = [];
let loaded = false;
let loadPromise: Promise<void> | null = null;
let flushing = false;
let workerStarted = false;
let flushTimer: ReturnType<typeof setInterval> | null = null;
const inFlight = new Set<string>();
const listeners = new Set<Listener>();

function emit(event: OutgoingQueueEvent) {
  listeners.forEach((listener) => {
    try {
      listener(event);
    } catch {
      // ignore subscriber errors
    }
  });
}

function backoffMs(attempts: number) {
  return Math.min(MAX_BACKOFF_MS, 1000 * 2 ** Math.max(0, attempts - 1));
}

export function isRetriableMessageSendError(error: unknown) {
  if (isTimeoutError(error)) return true;
  const raw =
    error instanceof Error
      ? error.message
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message?: unknown }).message ?? '')
        : String(error ?? '');
  const lower = raw.toLowerCase();
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  if (code === 'pgrst301' || code === '401' || code === '42501' || code === '22023') return false;
  return (
    lower.includes('network') ||
    lower.includes('offline') ||
    lower.includes('fetch failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('connection') ||
    lower.includes('econn') ||
    lower.includes('enotfound') ||
    lower.includes('socket') ||
    lower.includes('unavailable') ||
    lower.includes('503') ||
    lower.includes('502') ||
    lower.includes('504')
  );
}

async function persist() {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
  } catch (error) {
    logError('api', error, { action: 'outgoing_queue_persist' });
  }
}

export async function ensureOutgoingQueueLoaded() {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as OutgoingQueueItem[];
        if (Array.isArray(parsed)) {
          memory = parsed
            .filter((item) => item?.clientMessageId && item?.conversationId && item?.message)
            .map((item) => ({
              ...item,
              message: {
                ...item.message,
                status: 'sending' as const,
                delivered: false,
                read: false,
              },
              attempts: item.attempts ?? 0,
              nextAttemptAt: item.nextAttemptAt ?? 0,
            }));
        }
      }
    } catch (error) {
      logError('api', error, { action: 'outgoing_queue_load' });
      memory = [];
    } finally {
      loaded = true;
      loadPromise = null;
      emit({ type: 'changed', items: memory.slice() });
    }
  })();
  return loadPromise;
}

export function subscribeOutgoingQueue(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function peekOutgoingQueue() {
  return memory.slice();
}

export function peekOutgoingForConversation(conversationId: string): ChatMessage[] {
  if (!conversationId) return [];
  return memory
    .filter((item) => item.conversationId === conversationId)
    .map((item) => ({
      ...item.message,
      status: 'sending' as const,
      delivered: false,
      read: false,
    }));
}

async function writeQueue(next: OutgoingQueueItem[]) {
  memory = next;
  emit({ type: 'changed', items: memory.slice() });
  await persist();
}

export async function enqueueOutgoingMessage(input: {
  conversationId: string;
  senderId: string;
  body: string;
  mediaUrl?: string | null;
  mediaKind?: ChatMediaKind | null;
  replyToId?: string;
  message: ChatMessage;
}) {
  await ensureOutgoingQueueLoaded();
  const clientMessageId = input.message.clientMessageId || input.message.id;
  const item: OutgoingQueueItem = {
    clientMessageId,
    conversationId: input.conversationId,
    senderId: input.senderId,
    body: input.body,
    mediaUrl: input.mediaUrl,
    mediaKind: input.mediaKind,
    replyToId: input.replyToId,
    message: {
      ...input.message,
      id: input.message.id || clientMessageId,
      clientMessageId,
      status: 'sending',
      delivered: false,
      read: false,
    },
    attempts: 0,
    nextAttemptAt: 0,
    updatedAt: new Date().toISOString(),
  };
  const without = memory.filter((row) => row.clientMessageId !== clientMessageId);
  await writeQueue([...without, item]);
  void flushOutgoingQueue({ preferId: clientMessageId });
  return item;
}

export async function cancelOutgoingMessage(clientMessageId: string) {
  await ensureOutgoingQueueLoaded();
  if (!memory.some((item) => item.clientMessageId === clientMessageId)) return;
  await writeQueue(memory.filter((item) => item.clientMessageId !== clientMessageId));
}

async function sendOne(item: OutgoingQueueItem): Promise<'sent' | 'retry' | 'failed'> {
  if (!isSupabaseConfigured) return 'retry';
  let mediaUrl = item.mediaUrl ?? undefined;
  const mediaKind = item.mediaKind ?? undefined;

  try {
    if (mediaKind && mediaUrl && isLocalMediaUri(mediaUrl)) {
      const uploaded = await uploadChatMedia({
        conversationId: item.conversationId,
        messageId: item.clientMessageId,
        uri: mediaUrl,
        kind: mediaKind,
        mimeType: item.message.mimeType,
        fileName: item.message.fileName,
      });
      mediaUrl = uploaded.url;
      const patch: Partial<ChatMessage> = {
        uri: uploaded.url,
        fileSize: item.message.fileSize ?? uploaded.bytes,
        mimeType: item.message.mimeType ?? uploaded.mime,
      };
      item = {
        ...item,
        mediaUrl,
        message: { ...item.message, ...patch },
        updatedAt: new Date().toISOString(),
      };
      await writeQueue(
        memory.map((row) => (row.clientMessageId === item.clientMessageId ? item : row)),
      );
      emit({
        type: 'patch',
        conversationId: item.conversationId,
        clientMessageId: item.clientMessageId,
        patch,
      });
    }

    const inserted = await insertLiveMessage({
      id: item.message.id,
      clientMessageId: item.clientMessageId,
      conversationId: item.conversationId,
      senderId: item.senderId,
      body: item.body,
      mediaUrl,
      mediaKind,
      replyToId: item.replyToId,
    });

    const sent: ChatMessage = {
      ...item.message,
      id: inserted?.id || item.message.id,
      clientMessageId: inserted?.clientMessageId || item.clientMessageId,
      seq: inserted?.seq,
      createdAt: inserted?.createdAt || item.message.createdAt,
      uri: mediaUrl || item.message.uri,
      status: 'sent',
      delivered: false,
      read: false,
    };

    await writeQueue(memory.filter((row) => row.clientMessageId !== item.clientMessageId));
    emit({
      type: 'sent',
      conversationId: item.conversationId,
      clientMessageId: item.clientMessageId,
      message: sent,
    });
    bumpInboxRefresh();
    return 'sent';
  } catch (error) {
    if (isRetriableMessageSendError(error)) {
      const attempts = item.attempts + 1;
      const next: OutgoingQueueItem = {
        ...item,
        attempts,
        nextAttemptAt: Date.now() + backoffMs(attempts),
        updatedAt: new Date().toISOString(),
      };
      await writeQueue(
        memory.map((row) => (row.clientMessageId === item.clientMessageId ? next : row)),
      );
      return 'retry';
    }
    logError('api', error, { action: 'outgoing_queue_send' });
    await writeQueue(memory.filter((row) => row.clientMessageId !== item.clientMessageId));
    emit({
      type: 'failed',
      conversationId: item.conversationId,
      clientMessageId: item.clientMessageId,
      message: item.message,
      error,
    });
    return 'failed';
  }
}

export async function flushOutgoingQueue(options?: { preferId?: string; conversationId?: string }) {
  await ensureOutgoingQueueLoaded();
  if (flushing || !isSupabaseConfigured) return;
  flushing = true;
  try {
    const now = Date.now();
    const due = memory
      .filter((item) => {
        if (options?.conversationId && item.conversationId !== options.conversationId) return false;
        if (inFlight.has(item.clientMessageId)) return false;
        if (options?.preferId && item.clientMessageId === options.preferId) return true;
        return item.nextAttemptAt <= now;
      })
      .sort((a, b) => {
        if (options?.preferId) {
          if (a.clientMessageId === options.preferId) return -1;
          if (b.clientMessageId === options.preferId) return 1;
        }
        return (a.message.createdAt || '').localeCompare(b.message.createdAt || '');
      });

    for (const item of due) {
      inFlight.add(item.clientMessageId);
      try {
        await sendOne(item);
      } finally {
        inFlight.delete(item.clientMessageId);
      }
    }
  } finally {
    flushing = false;
  }
}

/** Background worker: resume sends when the app is active again. */
export function startOutgoingQueueWorker() {
  if (workerStarted) return;
  workerStarted = true;
  void ensureOutgoingQueueLoaded().then(() => {
    void flushOutgoingQueue();
  });

  const onAppState = (state: AppStateStatus) => {
    if (state === 'active') void flushOutgoingQueue();
  };
  const appSub = AppState.addEventListener('change', onAppState);
  flushTimer = setInterval(() => {
    if (AppState.currentState === 'active' && memory.length) {
      void flushOutgoingQueue();
    }
  }, FLUSH_INTERVAL_MS);

  return () => {
    workerStarted = false;
    appSub.remove();
    if (flushTimer) clearInterval(flushTimer);
    flushTimer = null;
  };
}
