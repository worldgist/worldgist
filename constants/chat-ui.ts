import { AuthColors } from '@/constants/auth';

/** Facebook Messenger–style chat chrome (Worldgist purple accent). */
export const ChatUi = {
  header: AuthColors.white,
  headerIcon: AuthColors.lightText,
  headerMuted: '#65676B',
  unread: AuthColors.primary,
  outgoing: AuthColors.primary,
  outgoingText: AuthColors.white,
  incoming: '#E4E6EB',
  incomingText: AuthColors.lightText,
  wallpaper: '#F0F2F5',
  composerBg: AuthColors.white,
  composerSend: AuthColors.primary,
  composerReply: AuthColors.primary,
  send: AuthColors.primary,
  tickRead: AuthColors.white,
  tickSent: 'rgba(255,255,255,0.75)',
  quote: AuthColors.primary,
  name: AuthColors.lightText,
  muted: '#65676B',
  divider: '#E4E6EB',
  press: '#F0F2F5',
} as const;
