type Listener = () => void;

const listeners = new Set<Listener>();

/** Subscribe to inbox refresh signals (friend accept, new chat, etc.). */
export function subscribeInboxRefresh(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Ask every `useConversations` hook to reload the Chats list. */
export function bumpInboxRefresh() {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}
