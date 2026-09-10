import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';

export const NOTIFICATION_KINDS = [
  'like',
  'comment',
  'reply',
  'mention',
  'follow',
  'friend_request',
  'friend_accept',
  'post',
  'story',
  'message',
  'trending',
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** Post/feed notification kinds (shown in Facebook-style Notifications). */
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

/** Kinds shown in the bell / Notifications screen (excludes DMs and calls). */
export function isBellNotificationKind(kind: NotificationKind | string) {
  return kind !== 'message' && kind !== 'call';
}

export const BELL_EXCLUDED_KINDS = ['message', 'call'] as const;

export type NotificationPrefKey =
  | 'likes'
  | 'comments'
  | 'mentions'
  | 'posts'
  | 'stories'
  | 'messages'
  | 'friends'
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
  /** Root feed post to open (or reply id until client resolves). */
  postId?: string;
  /** Top-level or focused comment id (scroll target). */
  commentId?: string;
  /** Parent comment when kind is a nested reply (Facebook: land on this bubble). */
  parentCommentId?: string;
  /** The reply that triggered the notification (highlight under parent). */
  replyId?: string;
  /** Conversation id for message notifications (not message id). */
  chatId?: string;
  /** Underlying chat message id when the notification came from a DM. */
  messageId?: string;
  /** Pending friend request id when available. */
  requestId?: string;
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
    key: 'messages',
    title: 'Messages',
    subtitle: 'Push alerts when someone messages you',
    kinds: ['message'],
  },
  {
    key: 'friends',
    title: 'Friend requests',
    subtitle: 'When someone adds you or accepts your request',
    kinds: ['friend_request', 'friend_accept', 'follow'],
  },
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
  like: { icon: 'heart', color: '#F33E58', pref: 'likes' },
  comment: { icon: 'chatbubble', color: '#1877F2', pref: 'comments' },
  reply: { icon: 'arrow-undo', color: '#1877F2', pref: 'comments' },
  mention: { icon: 'at', color: '#1877F2', pref: 'mentions' },
  follow: { icon: 'person-add', color: '#1877F2', pref: 'friends' },
  friend_request: { icon: 'person-add', color: '#1877F2', pref: 'friends' },
  friend_accept: { icon: 'people', color: '#31A24C', pref: 'friends' },
  post: { icon: 'newspaper', color: '#F59E0B', pref: 'posts' },
  story: { icon: 'ellipse', color: '#A855F7', pref: 'stories' },
  message: { icon: 'chatbubble-ellipses', color: '#1877F2', pref: 'messages' },
  trending: { icon: 'trending-up', color: '#EF4444', pref: 'trending' },
};

export const SEED_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'n-friend-request',
    kind: 'friend_request',
    actorId: 'adaeze',
    time: '2m',
    unread: true,
    requestId: 'seed-req-1',
  },
  {
    id: 'n-like-1',
    kind: 'like',
    actorId: 'michael',
    time: '12m',
    unread: true,
    postId: 'lagos-traffic',
    preview: 'Liked your post',
  },
  {
    id: 'n-comment-1',
    kind: 'comment',
    actorId: 'precious',
    time: '40m',
    unread: true,
    postId: 'lagos-traffic',
    commentId: 'lagos-traffic-c1',
    preview: 'This is really insightful — thanks for sharing!',
  },
  {
    id: 'n-friend-accept',
    kind: 'friend_accept',
    actorId: 'daniel',
    time: '1h',
    unread: true,
  },
  {
    id: 'n-reply-1',
    kind: 'reply',
    actorId: 'ahmed',
    time: '3h',
    unread: false,
    postId: 'lagos-traffic',
    parentCommentId: 'lagos-traffic-c0',
    replyId: 'lagos-traffic-r0',
    preview: 'Agreed — that update changes everything.',
  },
  {
    id: 'n-story-adaeze',
    kind: 'story',
    actorId: 'adaeze',
    time: '5h',
    unread: false,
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
];
