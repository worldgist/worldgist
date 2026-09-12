import { notifyPeerInbox } from '@/lib/inbox-notify';
import { logError } from '@/lib/log';
import { createId } from '@/lib/post-id';
import { startTimer } from '@/lib/metrics';
import { requireSession } from '@/lib/session';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { utf8ToBase64, stripNullBytes, validateMessageBody } from '@/lib/validate';

export type InsertedLiveMessage = {
  id: string;
  clientMessageId?: string;
  createdAt?: string;
  seq?: number;
  peerId?: string;
};

/**
 * Persist one chat message via send_own_message.
 * Kept in a leaf module so the offline queue can import it without circular deps
 * (Hermes: "Property 'insertLiveMessage' doesn't exist").
 */
export async function insertLiveMessage(input: {
  id?: string;
  clientMessageId?: string;
  conversationId: string;
  senderId?: string;
  body: string;
  mediaUrl?: string;
  mediaKind?: 'image' | 'video' | 'audio' | 'file';
  replyToId?: string;
}): Promise<InsertedLiveMessage | null> {
  if (!isSupabaseConfigured) return null;
  const senderId = input.senderId || (await requireSession());
  const done = startTimer();
  const id = input.id ?? createId();
  const clientMessageId = input.clientMessageId ?? id;
  const body = validateMessageBody(input.body);
  const mediaUrl = input.mediaUrl ? stripNullBytes(input.mediaUrl).slice(0, 2000) : null;
  const rpcArgs: Record<string, string | null> = {
    p_conversation_id: input.conversationId,
    p_body_b64: utf8ToBase64(body),
    p_media_url: mediaUrl,
    p_media_kind: input.mediaKind ?? null,
    p_id: id,
    p_client_message_id: clientMessageId,
  };
  if (input.replyToId) {
    rpcArgs.p_reply_to_id = input.replyToId;
  }

  const finish = (data: unknown): InsertedLiveMessage => {
    const payload = data as {
      id?: string;
      client_message_id?: string;
      created_at?: string;
      seq?: number | string;
      peer_id?: string;
    } | null;
    const seqRaw = payload?.seq;
    const seq =
      typeof seqRaw === 'number'
        ? seqRaw
        : typeof seqRaw === 'string' && seqRaw.trim()
          ? Number(seqRaw)
          : undefined;
    const peerId = typeof payload?.peer_id === 'string' && payload.peer_id ? payload.peer_id : undefined;
    const inserted: InsertedLiveMessage = {
      id: payload?.id || id,
      clientMessageId: payload?.client_message_id || clientMessageId,
      createdAt: typeof payload?.created_at === 'string' ? payload.created_at : undefined,
      seq: typeof seq === 'number' && Number.isFinite(seq) ? seq : undefined,
      peerId,
    };
    notifyPeerInbox(inserted.peerId, {
      conversationId: input.conversationId,
      senderId,
      messageId: inserted.id,
      body,
      mediaKind: input.mediaKind,
      createdAt: inserted.createdAt,
    });
    return inserted;
  };

  const { data, error } = await supabase.rpc('send_own_message', rpcArgs);
  if (error) {
    // Pre-migration servers reject the new arg — retry without it (p_id still dedupes when honored).
    const missingClientId =
      /p_client_message_id|could not find.*function.*send_own_message/i.test(error.message ?? '') ||
      error.code === 'PGRST202';
    if (missingClientId) {
      const { p_client_message_id: _drop, ...legacy } = rpcArgs;
      const retry = await supabase.rpc('send_own_message', legacy);
      if (retry.error) {
        done('db.latency', { rpc: 'send_own_message', error: '1' });
        logError('api', retry.error, { action: 'send_message' });
        throw retry.error;
      }
      done('db.latency', { rpc: 'send_own_message' });
      done('api.latency', { action: 'send_message' });
      return finish(retry.data);
    }
    done('db.latency', { rpc: 'send_own_message', error: '1' });
    logError('api', error, { action: 'send_message' });
    throw error;
  }
  done('db.latency', { rpc: 'send_own_message' });
  done('api.latency', { action: 'send_message' });
  return finish(data);
}
