import type { ReportReason } from '@/lib/moderation';
import {
  blockAccount,
  muteAccount,
  reportContent,
  resolveModerationUserId,
  unblockAccount,
  unmuteAccount,
} from '@/lib/moderation';
import { isLivePostId } from '@/lib/post-id';
import { requireSession } from '@/lib/session';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type ContactDeleteScope = 'me' | 'everyone';

async function resolveTarget(chatOrUserId?: string | null, peerHint?: string | null) {
  const target = await resolveModerationUserId(chatOrUserId, peerHint);
  if (!target) throw new Error('Could not find that account.');
  return target;
}

/** Hide new messages from this contact (mute). */
export async function blockMessagesForContact(
  chatOrUserId?: string | null,
  peerHint?: string | null,
) {
  const target = await resolveTarget(chatOrUserId, peerHint);
  await muteAccount(target);
  return target;
}

export async function unblockMessagesForContact(
  chatOrUserId?: string | null,
  peerHint?: string | null,
) {
  const target = await resolveTarget(chatOrUserId, peerHint);
  await unmuteAccount(target);
  return target;
}

/** Full block — they cannot message you. */
export async function blockContact(chatOrUserId?: string | null, peerHint?: string | null) {
  const target = await resolveTarget(chatOrUserId, peerHint);
  await blockAccount(target);
  return target;
}

export async function unblockContact(chatOrUserId?: string | null, peerHint?: string | null) {
  const target = await resolveTarget(chatOrUserId, peerHint);
  await unblockAccount(target);
  return target;
}

/** Report a contact profile to Worldgist. */
export async function reportContact(
  chatOrUserId: string | null | undefined,
  reason: ReportReason,
  peerHint?: string | null,
  details?: string,
) {
  const target = await resolveTarget(chatOrUserId, peerHint);
  await reportContent({ type: 'profile', id: target, reason, details });
  return target;
}

/** Remove a conversation for you, or for everyone in the chat. */
export async function deleteContactConversation(
  conversationId: string,
  scope: ContactDeleteScope = 'me',
) {
  if (!conversationId) throw new Error('That chat is not available.');
  if (!isLivePostId(conversationId) || !isSupabaseConfigured) return { localOnly: true as const };

  await requireSession();
  const { error } = await supabase.rpc('delete_own_conversation', {
    p_conversation_id: conversationId,
    p_for_everyone: scope === 'everyone',
  });
  if (error) throw error;
  return { localOnly: false as const, id: conversationId, scope };
}
