import { toSafeUserMessage } from '@/lib/errors';
import { startLiveCall } from '@/lib/live-call';
import { isLivePostId } from '@/lib/post-id';
import { isSupabaseConfigured } from '@/lib/supabase';
import { router } from 'expo-router';
import { Alert } from 'react-native';

export type StartCallArgs = {
  name: string;
  initials: string;
  color: string;
  video?: boolean;
  group?: boolean;
  incoming?: boolean;
  chatId?: string;
  callId?: string;
  avatar?: string;
};

export function openCallScreen(args: StartCallArgs) {
  router.push({
    pathname: '/call',
    params: {
      callId: args.callId ?? '',
      name: args.name,
      initials: args.initials,
      color: args.color,
      video: args.video ? '1' : '0',
      group: args.group ? '1' : '0',
      incoming: args.incoming ? '1' : '0',
      chatId: args.chatId ?? '',
      avatar: args.avatar ?? '',
    },
  });
}

export async function startCall(args: StartCallArgs) {
  if (args.group) {
    Alert.alert('Group call', 'Group calling is not available yet. Call someone from a 1:1 chat.');
    return;
  }
  if (args.callId) {
    openCallScreen(args);
    return;
  }
  if (isSupabaseConfigured && args.chatId && isLivePostId(args.chatId) && !args.incoming) {
    try {
      const call = await startLiveCall(args.chatId, Boolean(args.video));
      openCallScreen({ ...args, callId: call.id, video: call.kind === 'video' });
      return;
    } catch (error) {
      Alert.alert('Call', toSafeUserMessage(error, 'Could not start that call.'));
      return;
    }
  }
  openCallScreen(args);
}
