import { useAuth } from '@/context/auth-context';
import { openIncomingCallFromPush } from '@/lib/open-call-push';
import {
  configurePush,
  ensureNotificationPermission,
  parsePushData,
  registerPushToken,
  subscribePushReceived,
  subscribePushResponse,
  unregisterPushToken,
  type PushPayload,
} from '@/lib/push';
import { chatThreadParams } from '@/lib/open-account';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

export function openPushPayload(payload: PushPayload, viewerId?: string | null, pathname?: string | null) {
  if (payload.kind === 'call' && payload.callId) {
    void openIncomingCallFromPush(payload, viewerId, pathname);
    return;
  }
  if (payload.kind === 'message' && payload.conversationId) {
    router.push(chatThreadParams(payload.conversationId, payload.actorId));
    return;
  }
  if (
    payload.postId &&
    (payload.kind === 'like' ||
      payload.kind === 'comment' ||
      payload.kind === 'reply' ||
      payload.kind === 'mention' ||
      payload.kind === 'post' ||
      payload.commentId ||
      payload.parentCommentId)
  ) {
    router.push({
      pathname: '/news/[id]',
      params: {
        id: payload.postId,
        ...(payload.parentCommentId || payload.commentId
          ? { commentId: payload.parentCommentId ?? payload.commentId }
          : {}),
        ...(payload.replyId ? { replyId: payload.replyId } : {}),
      },
    });
    return;
  }
  if (payload.actorId) {
    router.push({ pathname: '/user/[id]', params: { id: payload.actorId } });
    return;
  }
  router.push('/notifications');
}

export function usePushNotifications() {
  const { user } = useAuth();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const tokenRef = useRef<string | null>(null);
  const opened = useRef<string | null>(null);

  useEffect(() => {
    void configurePush();
    void ensureNotificationPermission();
    if (!user?.id) {
      if (tokenRef.current) {
        void unregisterPushToken(tokenRef.current);
        tokenRef.current = null;
      }
      return;
    }
    let alive = true;

    const syncToken = () => {
      void registerPushToken().then((token) => {
        if (!alive || !token) return;
        tokenRef.current = token;
      });
    };

    syncToken();
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncToken();
    });

    const handle = (payload: PushPayload) => {
      if (payload.kind === 'call') {
        void openIncomingCallFromPush(payload, user.id, pathRef.current);
        return;
      }
      const key = JSON.stringify(payload);
      if (opened.current === key) return;
      opened.current = key;
      openPushPayload(payload, user.id, pathRef.current);
    };

    const stopResponse = subscribePushResponse(handle);
    const stopReceived = subscribePushReceived((payload) => {
      if (payload.kind !== 'call') return;
      void openIncomingCallFromPush(payload, user.id, pathRef.current);
    });

    return () => {
      alive = false;
      appSub.remove();
      stopResponse();
      stopReceived();
    };
  }, [user?.id]);
}

export { parsePushData };
