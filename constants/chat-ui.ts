import { AuthColors } from '@/constants/auth';

/** WhatsApp chat chrome, painted with Worldgist purple. */
export const ChatUi = {
  header: AuthColors.primaryDark,
  headerIcon: AuthColors.white,
  unread: AuthColors.primary,
  outgoing: '#EDE4FF',
  incoming: '#FFFFFF',
  wallpaper: '#EDE8F7',
  composerBg: '#F0F2F5',
  composerSend: '#00A884',
  composerReply: '#00A884',
  send: AuthColors.primary,
  tickRead: AuthColors.primary,
  tickSent: '#8696A0',
  quote: AuthColors.primary,
  name: AuthColors.lightText,
  muted: AuthColors.lightMuted,
} as const;
