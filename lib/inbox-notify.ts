import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type InboxSignal = {
  conversationId: string;
  senderId: string;
  messageId?: string;
  body?: string | null;
  mediaKind?: string | null;
  createdAt?: string;
};

/** Tell the peer's inbox channel a message landed — no global messages subscription. */
export function notifyPeerInbox(peerId: string | undefined | null, payload: InboxSignal) {
  if (!isSupabaseConfigured || !peerId || !payload.conversationId) return;
  const channel = supabase.channel(`wg:inbox:${peerId}`);
  void Promise.resolve(
    channel.httpSend('inbox', {
      conversationId: payload.conversationId,
      senderId: payload.senderId,
      id: payload.messageId,
      body: payload.body,
      mediaKind: payload.mediaKind,
      createdAt: payload.createdAt,
    }),
  )
    .catch(() => undefined)
    .finally(() => {
      void supabase.removeChannel(channel);
    });
}
