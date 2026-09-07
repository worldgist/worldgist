import { AuthColors } from '@/constants/auth';

/** WhatsApp-style status layout with brand purple rings. */
export const StatusUi = {
  unseen: AuthColors.primary,
  seen: '#C5C5C5',
  mineRing: AuthColors.primary,
  add: AuthColors.primary,
  header: AuthColors.primaryDark,
  headerIcon: AuthColors.lightMuted,
  text: AuthColors.lightText,
  muted: AuthColors.lightMuted,
  fill: AuthColors.lightFill,
  card: AuthColors.lightCard,
  border: AuthColors.lightBorder,
  ringWidth: 2.5,
  avatarSize: 58,
  cardWidth: 78,
  backgrounds: [
    AuthColors.primary,
    AuthColors.primaryDark,
    '#111827',
    '#4C1D95',
    '#5B21B6',
    '#1D4ED8',
    '#0F766E',
    '#BE123C',
  ] as const,
} as const;
