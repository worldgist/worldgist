import { accountForChat } from '@/constants/accounts';
import { isLivePostId } from '@/lib/post-id';
import { requireSession } from '@/lib/session';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type ReportReason = 'spam' | 'harassment' | 'hate' | 'impersonation' | 'violence' | 'other';
export type ReportTargetType = 'post' | 'profile' | 'message';

/** Prefer an explicit peer user id; never treat a conversation UUID as a user by default. */
export function resolveLiveUserId(chatOrAccountId?: string | null, peerHint?: string | null) {
  if (peerHint && isLivePostId(peerHint)) return peerHint;
  if (!chatOrAccountId) return null;
  const account = accountForChat(chatOrAccountId);
  if (account?.supabaseId && isLivePostId(account.supabaseId)) return account.supabaseId;
  if (account?.id && isLivePostId(account.id)) return account.id;
  // Seed/demo account ids are not UUIDs; live profile ids are.
  if (isLivePostId(chatOrAccountId) && account) return chatOrAccountId;
  return null;
}

/** Resolve a chat/conversation/profile id to the user id used by blocks/mutes. */
export async function resolveModerationUserId(
  chatOrUserId?: string | null,
  peerHint?: string | null,
) {
  const hinted = resolveLiveUserId(chatOrUserId, peerHint);
  if (hinted) return hinted;
  if (!chatOrUserId || !isLivePostId(chatOrUserId) || !isSupabaseConfigured) return null;

  const { data: peerId, error } = await supabase.rpc('conversation_peer_id', {
    p_conversation_id: chatOrUserId,
  });
  if (!error && typeof peerId === 'string' && isLivePostId(peerId)) return peerId;

  // Fall back: treat as a profile id (block from user profile).
  return chatOrUserId;
}

async function callModeration(name: string, userId: string) {
  await requireSession();
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.rpc(name, { p_user_id: userId });
  if (error) throw error;
}

export async function blockAccount(userId: string) {
  await callModeration('block_user', userId);
}

export async function unblockAccount(userId: string) {
  await callModeration('unblock_user', userId);
}

export async function muteAccount(userId: string) {
  await callModeration('mute_user', userId);
}

export async function unmuteAccount(userId: string) {
  await callModeration('unmute_user', userId);
}

export async function reportContent(input: {
  type: ReportTargetType;
  id: string;
  reason: ReportReason;
  details?: string;
}) {
  await requireSession();
  if (!isSupabaseConfigured) return;
  if (!isLivePostId(input.id)) return;
  const { error } = await supabase.rpc('report_content', {
    p_target_type: input.type,
    p_target_id: input.id,
    p_reason: input.reason,
    p_details: input.details ?? null,
  });
  if (error) throw error;
}

export async function fetchBlockedIds() {
  if (!isSupabaseConfigured) return [] as string[];
  const { data, error } = await supabase.from('blocks').select('blocked_id');
  if (error || !data) return [];
  return data.map((row) => row.blocked_id as string).filter(Boolean);
}

export async function fetchMutedIds() {
  if (!isSupabaseConfigured) return [] as string[];
  const { data, error } = await supabase.from('mutes').select('muted_id');
  if (error || !data) return [];
  return data.map((row) => row.muted_id as string).filter(Boolean);
}
