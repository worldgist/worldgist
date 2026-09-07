import type { PushPayload } from '@/lib/push';
import { fetchLiveCall, peerForViewer } from '@/lib/live-call';
import { openCallScreen } from '@/lib/start-call';

const openedCallIds = new Set<string>();

export function resetOpenedCallPush(callId?: string) {
  if (callId) {
    openedCallIds.delete(callId);
    return;
  }
  openedCallIds.clear();
}

export async function openIncomingCallFromPush(
  payload: PushPayload,
  viewerId?: string | null,
  pathname?: string | null,
) {
  const callId = payload.callId?.trim();
  if (!callId || openedCallIds.has(callId)) return;
  if (pathname?.includes('/call')) return;

  openedCallIds.add(callId);

  const call = await fetchLiveCall(callId);
  if (call && call.status !== 'ringing') return;

  const peer = call && viewerId ? peerForViewer(call, viewerId) : null;

  openCallScreen({
    callId,
    name: peer?.name || payload.actorName || 'Worldgist user',
    initials: peer?.initials || payload.actorInitials || 'WG',
    color: peer?.color || payload.actorColor || '#7B4DFF',
    avatar: peer?.avatar || payload.actorAvatar || '',
    video: call ? call.kind === 'video' : payload.video === '1',
    incoming: true,
    chatId: call?.conversationId || payload.conversationId,
  });
}
