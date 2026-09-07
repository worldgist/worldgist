import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';

export const NOTIFICATION_KINDS = [
  'like',
  'comment',
  'reply',
  'mention',
  'follow',
  'post',
  'story',
  'message',
  'trending',
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** Post/feed notification kinds hidden in the chat-first app. */
export const POST_NOTIFICATION_KINDS = new Set<NotificationKind>([
  'like',
  'comment',
  'reply',
  'mention',
  'post',
  'trending',
]);

export function isPostNotificationKind(kind: NotificationKind) {
  return POST_NOTIFICATION_KINDS.has(kind);
}

export type NotificationPrefKey =
  | 'likes'
  | 'comments'
  | 'mentions'
  | 'posts'
  | 'stories'
  | 'messages'
  | 'trending';

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  actorId: string;
  actorName?: string;
  actorHandle?: string;
  actorAvatar?: string;
  actorVerified?: boolean;
  time: string;
  unread: boolean;
  preview?: string;
  postId?: string;
  /** Conversation id for message notifications (not message id). */
  chatId?: string;
  /** Underlying chat message id when the notification came from a DM. */
  messageId?: string;
  topicId?: string;
  topicLabel?: string;
  others?: number;
};

export const NOTIFICATION_PREFS: {
  key: NotificationPrefKey;
  title: string;
  subtitle: string;
  kinds: NotificationKind[];
}[] = [
  {
    key: 'likes',
    title: 'Likes',
    subtitle: 'When someone likes your post',
    kinds: ['like'],
  },
  {
    key: 'comments',
    title: 'Comments & replies',
    subtitle: 'When someone comments or replies',
    kinds: ['comment', 'reply'],
  },
  {
    key: 'mentions',
    title: 'Mentions',
    subtitle: 'When someone tags you in a post',
    kinds: ['mention'],
  },
  {
    key: 'posts',
    title: 'Posts',
    subtitle: 'When someone you know posts',
    kinds: ['post'],
  },
  {
    key: 'stories',
    title: 'Stories',
    subtitle: 'When someone posts a story',
    kinds: ['story'],
  },
  {
    key: 'messages',
    title: 'Messages',
    subtitle: 'Chat updates',
    kinds: ['message'],
  },
  {
    key: 'trending',
    title: 'Trending',
    subtitle: 'Topics picking up around you',
    kinds: ['trending'],
  },
];

export const KIND_META: Record<
  NotificationKind,
  { icon: ComponentProps<typeof Ionicons>['name']; color: string; pref: NotificationPrefKey }
> = {
  like: { icon: 'heart', color: '#FB7185', pref: 'likes' },
  comment: { icon: 'chatbubble', color: '#0EA5E9', pref: 'comments' },
  reply: { icon: 'arrow-undo', color: '#38BDF8', pref: 'comments' },
  mention: { icon: 'at', color: '#7B4DFF', pref: 'mentions' },
  follow: { icon: 'person-add', color: '#22C55E', pref: 'follows' },
  post: { icon: 'newspaper', color: '#F59E0B', pref: 'posts' },
  story: { icon: 'ellipse', color: '#7B4DFF', pref: 'stories' },
  message: { icon: 'chatbubble-ellipses', color: '#4F46E5', pref: 'messages' },
  trending: { icon: 'trending-up', color: '#EF4444', pref: 'trending' },
};

export const SEED_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'n-like-ai',
    kind: 'like',
    actorId: 'ahmed',
    time: '2m',
    unread: true,
    postId: 'me-ai-editors',
    others: 3,
  },
  {
    id: 'n-comment-bridge',
    kind: 'comment',
    actorId: 'adaeze',
    time: '12m',
    unread: true,
    postId: 'me-lagos-bridge',
    preview: 'This is the reporting we need more of.',
  },
  {
    id: 'n-follow-precious',
    kind: 'follow',
    actorId: 'precious',
    time: '28m',
    unread: true,
  },
  {
    id: 'n-mention-ai',
    kind: 'mention',
    actorId: 'techtoday',
    time: '1h',
    unread: true,
    postId: 'ai-studio',
    preview: 'The Yaba pilot is the right test for editors.',
  },
  {
    id: 'n-message-adaeze',
    kind: 'message',
    actorId: 'adaeze',
    time: '1h',
    unread: true,
    chatId: 'adaeze',
    preview: 'See you at the rooftop later 😊',
  },
  {
    id: 'n-story-adaeze',
    kind: 'story',
    actorId: 'adaeze',
    time: '2h',
    unread: true,
  },
  {
    id: 'n-trending-nigeria',
    kind: 'trending',
    actorId: 'worldgist',
    time: '3h',
    unread: true,
    topicId: 'nigeria',
    topicLabel: '#Nigeria',
  },
  {
    id: 'n-post-lagos',
    kind: 'post',
    actorId: 'worldgist',
    time: '4h',
    unread: true,
    postId: 'lagos-traffic',
    preview: 'Lagos introduces new traffic plan for the Third Mainland Bridge',
  },
  {
    id: 'n-reply-fintech',
    kind: 'reply',
    actorId: 'michael',
    time: '6h',
    unread: false,
    postId: 'me-fintech',
    preview: 'Would love a follow-up on what changes next week.',
  },
  {
    id: 'n-follow-daniel',
    kind: 'follow',
    actorId: 'daniel',
    time: '1d',
    unread: false,
  },
  {
    id: 'n-like-bridge',
    kind: 'like',
    actorId: 'sportszone',
    time: '1d',
    unread: false,
    postId: 'me-lagos-bridge',
    others: 11,
  },
  {
    id: 'n-comment-ai',
    kind: 'comment',
    actorId: 'ahmed',
    time: '2d',
    unread: false,
    postId: 'me-ai-editors',
    preview: 'Clear, useful, and on time. Bookmarking this.',
  },
  {
    id: 'n-message-michael',
    kind: 'message',
    actorId: 'michael',
    time: '2d',
    unread: false,
    chatId: 'michael',
    preview: 'Check this out',
  },
  {
    id: 'n-post-eagles',
    kind: 'post',
    actorId: 'sportszone',
    time: '3d',
    unread: false,
    postId: 'super-eagles',
    preview: 'Super Eagles hold camp in Uyo ahead of World Cup qualifier',
  },
];
