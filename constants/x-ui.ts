/** X (Twitter) home timeline design tokens */
export const XColors = {
  background: '#FFFFFF',
  text: '#0F1419',
  textSecondary: '#536471',
  border: '#EFF3F4',
  borderStrong: '#CFD9DE',
  like: '#F91880',
  likeBg: 'rgba(249, 24, 128, 0.1)',
  repost: '#00BA7C',
  repostBg: 'rgba(0, 186, 124, 0.1)',
  reply: '#1D9BF0',
  replyBg: 'rgba(29, 155, 240, 0.1)',
  bookmark: '#1D9BF0',
  pill: '#1D9BF0',
  skeleton: '#EFF3F4',
} as const;

export const XTypography = {
  postText: { fontSize: 15, lineHeight: 20 },
  name: { fontSize: 15, fontWeight: '700' as const },
  meta: { fontSize: 15 },
  tab: { fontSize: 15, fontWeight: '700' as const },
  count: { fontSize: 13, fontWeight: '400' as const },
} as const;

export const XSpacing = {
  screenPadding: 16,
  avatarSize: 40,
  mediaRadius: 16,
  rowPaddingV: 12,
} as const;

/** X compose screen limits and copy */
export const XCompose = {
  charLimit: 280,
  charWarningAt: 20,
  maxMedia: 4,
  placeholder: "What's happening?",
  replyPlaceholder: 'Post your reply',
} as const;
