import {
  ensureOutgoingQueueLoaded,
  flushOutgoingQueue,
  startOutgoingQueueWorker,
  subscribeOutgoingQueue,
  type OutgoingQueueEvent,
} from '@/lib/outgoing-message-queue';
import { useEffect } from 'react';

/** Boots the offline message queue once at the app root. */
export function useOutgoingMessageQueueWorker() {
  useEffect(() => {
    void ensureOutgoingQueueLoaded();
    return startOutgoingQueueWorker();
  }, []);
}

export function useOutgoingQueueEvents(
  conversationId: string | undefined,
  onEvent: (event: OutgoingQueueEvent) => void,
) {
  useEffect(() => {
    if (!conversationId) return;
    void flushOutgoingQueue({ conversationId });
    return subscribeOutgoingQueue((event) => {
      if (event.type === 'changed') return;
      if (event.conversationId !== conversationId) return;
      onEvent(event);
    });
  }, [conversationId, onEvent]);
}
