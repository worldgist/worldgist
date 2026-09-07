import type { ChatCallInfo } from '@/constants/chats';
import { logError } from '@/lib/log';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';
import { requireSession } from '@/lib/session';

export type LiveCallKind = 'audio' | 'video';
export type LiveCallStatus = 'ringing' | 'accepted' | 'ended' | 'missed' | 'declined';

export type LiveCallPeer = {
  id?: string;
  name?: string;
  handle?: string;
  initials?: string;
  color?: string;
  avatar?: string | null;
  verified?: boolean;
};

export type LiveCall = {
  id: string;
  conversationId: string;
  callerId: string;
  calleeId: string;
  kind: LiveCallKind;
  status: LiveCallStatus;
  offerSdp?: string | null;
  answerSdp?: string | null;
  rtkMeetingId?: string | null;
  createdAt?: string;
  answeredAt?: string | null;
  endedAt?: string | null;
  durationSeconds?: number | null;
  caller?: LiveCallPeer | null;
  callee?: LiveCallPeer | null;
};

type CallRow = {
  id?: string;
  conversation_id?: string;
  caller_id?: string;
  callee_id?: string;
  kind?: string;
  status?: string;
  offer_sdp?: string | null;
  answer_sdp?: string | null;
  rtk_meeting_id?: string | null;
  created_at?: string;
  answered_at?: string | null;
  ended_at?: string | null;
  duration_seconds?: number | null;
  caller?: LiveCallPeer | null;
  callee?: LiveCallPeer | null;
};

export function mapLiveCall(row: CallRow | Record<string, unknown> | null | undefined): LiveCall | null {
  if (!row || typeof row !== 'object') return null;
  const rec = row as CallRow;
  if (typeof rec.id !== 'string' || !rec.id) return null;
  if (typeof rec.conversation_id !== 'string' || typeof rec.caller_id !== 'string' || typeof rec.callee_id !== 'string') {
    return null;
  }
  const kind: LiveCallKind = rec.kind === 'video' ? 'video' : 'audio';
  const status = (['ringing', 'accepted', 'ended', 'missed', 'declined'] as const).includes(
    rec.status as LiveCallStatus,
  )
    ? (rec.status as LiveCallStatus)
    : 'ringing';
  return {
    id: rec.id,
    conversationId: rec.conversation_id,
    callerId: rec.caller_id,
    calleeId: rec.callee_id,
    kind,
    status,
    offerSdp: rec.offer_sdp,
    answerSdp: rec.answer_sdp,
    rtkMeetingId: rec.rtk_meeting_id,
    createdAt: rec.created_at,
    answeredAt: rec.answered_at,
    endedAt: rec.ended_at,
    durationSeconds: rec.duration_seconds,
    caller: rec.caller,
    callee: rec.callee,
  };
}

export function peerForViewer(call: LiveCall, myId: string) {
  return call.callerId === myId ? call.callee : call.caller;
}

export function parseCallMessage(
  mediaKind?: string | null,
  mediaUrl?: string | null,
  body?: string | null,
  fromMe?: boolean,
): ChatCallInfo | undefined {
  if (mediaKind !== 'call') return undefined;
  let video = false;
  let status = '';
  let seconds = 0;
  try {
    const payload = mediaUrl ? (JSON.parse(mediaUrl) as { video?: boolean; status?: string; seconds?: number }) : {};
    video = Boolean(payload.video);
    status = payload.status ?? '';
    seconds = Number(payload.seconds ?? 0) || 0;
  } catch {
    video = /video/i.test(body ?? '');
  }
  const missed = status === 'missed' || /missed/i.test(body ?? '');
  const declined = status === 'declined' || /declined/i.test(body ?? '');
  return {
    video,
    direction: missed || (declined && !fromMe) ? 'missed' : fromMe ? 'outgoing' : 'incoming',
    durationLabel: body?.trim() || (seconds > 0 ? `${seconds} sec` : undefined),
  };
}

export async function startLiveCall(conversationId: string, video: boolean) {
  await requireSession();
  const { data, error } = await supabase.rpc('start_own_call', {
    p_conversation_id: conversationId,
    p_kind: video ? 'video' : 'audio',
  });
  if (error) {
    logError('api', error, { action: 'start_call' });
    throw error;
  }
  const call = mapLiveCall(data as CallRow);
  if (!call) throw new Error('Could not start that call.');
  return call;
}

export async function fetchLiveCall(callId: string) {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.rpc('get_own_call', { p_call_id: callId });
  if (!error && data) return mapLiveCall(data as CallRow);
  if (error && !isMissingRpc(error)) {
    logError('api', error, { action: 'get_call' });
  }
  const { data: row } = await supabase.from('calls').select('*').eq('id', callId).maybeSingle();
  return mapLiveCall(row as CallRow);
}

export async function answerLiveCall(callId: string) {
  const { data, error } = await supabase.rpc('answer_own_call', { p_call_id: callId });
  if (error) {
    logError('api', error, { action: 'answer_call' });
    throw error;
  }
  return mapLiveCall(data as CallRow);
}

export async function saveCallSdp(callId: string, role: 'offer' | 'answer', sdp: string) {
  const { error } = await supabase.rpc('save_call_sdp', {
    p_call_id: callId,
    p_role: role,
    p_sdp: sdp,
  });
  if (error && !isMissingRpc(error)) {
    logError('api', error, { action: 'save_call_sdp' });
  }
}

export async function endLiveCall(callId: string, status: 'ended' | 'missed' | 'declined' = 'ended', duration = 0) {
  const { data, error } = await supabase.rpc('end_own_call', {
    p_call_id: callId,
    p_status: status,
    p_duration: duration,
  });
  if (error) {
    if (!isMissingRpc(error)) logError('api', error, { action: 'end_call' });
    return null;
  }
  return mapLiveCall(data as CallRow);
}

export const callChannelName = (callId: string) => `wg:call:${callId}`;
