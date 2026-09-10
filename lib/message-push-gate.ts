/** Module flags so realtime can gate chat banners without circular imports. */

type MuteChecker = (conversationId: string, peerUserId?: string | null) => boolean;

let messagesEnabled = true;
let isMuted: MuteChecker = () => false;

export function setMessagePushEnabled(enabled: boolean) {
  messagesEnabled = enabled;
}

export function setMessagePushMuteChecker(checker: MuteChecker) {
  isMuted = checker;
}

export function canPresentMessagePush(conversationId: string, senderId?: string | null) {
  if (!messagesEnabled) return false;
  if (isMuted(conversationId, senderId)) return false;
  return true;
}
