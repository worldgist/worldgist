import {
  CHATS,
  messagePreview,
  type CallDirection,
  type CallItem,
  type ChatMessage,
} from '@/constants/chats';

export const SEED_CALL_IDS = new Set(['1', '2', '3', '4', '5', '6', '7']);

export function formatCallDuration(seconds: number) {
  if (seconds < 1) return '0 sec';
  if (seconds < 60) return `${seconds} sec`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes} min ${String(rest).padStart(2, '0')} sec`;
}

export function chatIdForCall(item: Pick<CallItem, 'chatId' | 'name'>) {
  if (item.chatId) return item.chatId;
  return CHATS.find((chat) => chat.name === item.name)?.id;
}

export function callToMessage(item: CallItem): ChatMessage {
  const info = {
    video: Boolean(item.video),
    direction: item.type,
    durationLabel: item.duration,
  };
  return {
    id: `call-${item.id}`,
    text: messagePreview({ type: 'call', text: '', call: info }),
    fromMe: item.type === 'outgoing',
    time: item.time,
    read: true,
    type: 'call',
    call: info,
  };
}

export function callOutcome(input: {
  incoming: boolean;
  connected: boolean;
  video: boolean;
  seconds: number;
}): { type: CallDirection; duration: string } {
  if (input.incoming && !input.connected) {
    return {
      type: 'missed',
      duration: input.video ? 'Missed video call' : 'Missed audio call',
    };
  }
  if (!input.connected) {
    return { type: 'outgoing', duration: 'No answer' };
  }
  return {
    type: input.incoming ? 'incoming' : 'outgoing',
    duration: formatCallDuration(input.seconds),
  };
}
