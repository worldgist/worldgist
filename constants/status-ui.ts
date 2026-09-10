import { AuthColors } from '@/constants/auth';

/** Facebook-style stories chrome with brand purple rings. */
export const StatusUi = {
  unseen: AuthColors.primary,
  seen: '#BCC0C4',
  mineRing: AuthColors.primary,
  add: '#1877F2',
  header: '#050505',
  headerIcon: '#050505',
  text: AuthColors.lightText,
  muted: '#65676B',
  fill: '#F0F2F5',
  card: AuthColors.white,
  border: '#E4E6EB',
  ringWidth: 2.5,
  avatarSize: 58,
  cardWidth: 78,
  backgrounds: [
    AuthColors.primary,
    AuthColors.primaryDark,
    '#111827',
    '#1877F2',
    '#0F766E',
    '#BE123C',
    '#B45309',
    '#4B5563',
  ] as const,
} as const;
