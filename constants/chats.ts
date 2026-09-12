export type StatusUpdate = {
  id: string;
  type: 'text' | 'image' | 'video';
  text?: string;
  uri?: string;
  color: string;
  time: string;
  duration?: number;
  viewCount?: number;
  likeCount?: number;
  likedByMe?: boolean;
};

export type StatusItem = {
  id: string;
  name: string;
  time: string;
  initials: string;
  color: string;
  isMe?: boolean;
  viewed?: boolean;
  verified?: boolean;
  caption?: string;
  avatarUri?: string;
  updates: StatusUpdate[];
};

export type ChatItem = {
  id: string;
  name: string;
  preview: string;
  time: string;
  initials: string;
  color: string;
  unread?: number;
  pinned?: boolean;
  isGroup?: boolean;
  verified?: boolean;
  lastFromMe?: boolean;
  read?: boolean;
  hasPhoto?: boolean;
  about?: string;
  aboutDate?: string;
  mediaCount?: number;
  starredCount?: number;
  lastSeen?: string;
  peerUserId?: string;
  avatarUri?: string;
};

export type CallDirection = 'incoming' | 'outgoing' | 'missed';

export type CallItem = {
  id: string;
  chatId?: string;
  name: string;
  initials: string;
  color: string;
  time: string;
  type: CallDirection;
  video?: boolean;
  duration?: string;
  verified?: boolean;
  isGroup?: boolean;
  ring?: boolean;
};

export type MessageType = 'text' | 'image' | 'video' | 'file' | 'voice' | 'call';

export type ChatCallInfo = {
  video: boolean;
  direction: CallDirection;
  durationLabel?: string;
};

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read';

export type ChatMessage = {
  id: string;
  /** Stable send id — matches optimistic UI to realtime / DB rows. */
  clientMessageId?: string;
  /** Server-assigned per-conversation order (preferred sort key). */
  seq?: number;
  text: string;
  fromMe: boolean;
  time: string;
  createdAt?: string;
  read?: boolean;
  delivered?: boolean;
  status?: MessageStatus;
  type?: MessageType;
  uri?: string;
  fileName?: string;
  fileSize?: number;
  duration?: number;
  mimeType?: string;
  call?: ChatCallInfo;
  fileText?: string;
  replyTo?: {
    id: string;
    text: string;
    fromMe: boolean;
  };
  statusReply?: {
    id: string;
    type: 'text' | 'image' | 'video';
    text?: string;
    uri?: string;
    color: string;
    authorName?: string;
  };
  expiresAt?: number;
};

export function messagePreview(
  message: Pick<ChatMessage, 'text' | 'type' | 'fileName' | 'call'>,
): string {
  switch (message.type) {
    case 'image':
      return message.text?.trim() ? message.text : 'Photo';
    case 'video':
      return message.text?.trim() ? message.text : 'Video';
    case 'voice':
      return 'Voice message';
    case 'file':
      if (message.fileName) return message.fileName;
      if (message.text?.startsWith('__wgfile__:')) return 'Document';
      return message.text || 'Document';
    case 'call':
      if (message.call?.direction === 'missed') {
        return message.call.video ? 'Missed video call' : 'Missed voice call';
      }
      if (message.call?.direction === 'incoming') {
        return message.call.video ? 'Incoming video call' : 'Incoming voice call';
      }
      return message.call?.video ? 'Video call' : 'Voice call';
    default:
      return message.text;
  }
}

export const CURRENT_USER = {
  name: 'Mustapha Suleiman',
  username: '@mustapha_s',
  initials: 'MS',
  color: '#7B4DFF',
  status: 'Connect. Share. Stay Informed.',
  bio: 'Founder of Worldgist. Tech news, real reviews, and stories that keep Lagos connected to the world.',
  location: 'Lagos, Nigeria',
  website: 'worldgist.com',
  joined: 'Joined March 2022',
  verified: true,
  coverLine: 'Tech news. Real reviews. Smart future.',
  coverImage: 'https://picsum.photos/seed/worldgistcover/1400/700',
  stats: {
    posts: 1248,
    followers: 76300,
    following: 64,
    likes: 2100000,
    replies: 412,
    media: 86,
  },
};

export const MY_STATUS: StatusItem = {
  id: 'me',
  name: 'My status',
  time: 'Tap to add status',
  initials: 'MS',
  color: '#7B4DFF',
  isMe: true,
  updates: [],
};

export const RECENT_STATUSES: StatusItem[] = [
  {
    id: 'adaeze',
    name: 'Adaeze Nwosu',
    time: '5m ago',
    initials: 'AN',
    color: '#F59E0B',
    caption: 'Rooftop plans loading ✨',
    updates: [
      {
        id: 'adaeze-1',
        type: 'text',
        text: 'Rooftop plans loading ✨',
        color: '#F59E0B',
        time: '5m ago',
      },
      {
        id: 'adaeze-2',
        type: 'text',
        text: 'Who is coming through tonight?',
        color: '#7C3AED',
        time: '4m ago',
      },
    ],
  },
  {
    id: 'michael',
    name: 'Michael Okafor',
    time: '12m ago',
    initials: 'MO',
    color: '#38BDF8',
    caption: 'Yaba never sleeps.',
    updates: [
      {
        id: 'michael-1',
        type: 'image',
        uri: 'https://picsum.photos/seed/yaba/800/1400',
        text: 'Yaba never sleeps.',
        color: '#38BDF8',
        time: '12m ago',
      },
      {
        id: 'michael-2',
        type: 'text',
        text: 'Street art stop after work.',
        color: '#0F766E',
        time: '9m ago',
      },
    ],
  },
  {
    id: 'precious',
    name: 'Precious Adeyemi',
    time: '32m ago',
    initials: 'PA',
    color: '#FB7185',
    caption: 'Grateful for today ❤️',
    updates: [
      {
        id: 'precious-1',
        type: 'text',
        text: 'Grateful for today ❤️',
        color: '#FB7185',
        time: '32m ago',
      },
      {
        id: 'precious-2',
        type: 'video',
        uri: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        text: 'Evening light.',
        color: '#111827',
        time: '28m ago',
        duration: 15,
      },
    ],
  },
  {
    id: 'daniel',
    name: 'Daniel Okonkwo',
    time: '1h ago',
    initials: 'DO',
    color: '#34D399',
    caption: 'Weekend mood.',
    updates: [
      {
        id: 'daniel-1',
        type: 'image',
        uri: 'https://picsum.photos/seed/weekend/800/1400',
        text: 'Weekend mood.',
        color: '#34D399',
        time: '1h ago',
      },
      {
        id: 'daniel-2',
        type: 'text',
        text: 'Let’s catch up this weekend',
        color: '#1D4ED8',
        time: '48m ago',
      },
    ],
  },
];

export const VIEWED_STATUSES: StatusItem[] = [
  {
    id: 'chioma',
    name: 'Chioma Bello',
    time: 'Today, 8:45 AM',
    initials: 'CB',
    color: '#A78BFA',
    viewed: true,
    caption: 'Flight day!',
    updates: [
      {
        id: 'chioma-1',
        type: 'text',
        text: 'Flight day!',
        color: '#A78BFA',
        time: 'Today, 8:45 AM',
      },
      {
        id: 'chioma-2',
        type: 'image',
        uri: 'https://picsum.photos/seed/flight/800/1400',
        text: 'See you on the other side ✈️',
        color: '#7B4DFF',
        time: 'Today, 8:46 AM',
      },
    ],
  },
  {
    id: 'news-status',
    name: 'Worldgist News',
    time: 'Today, 7:12 AM',
    initials: 'WG',
    color: '#7B4DFF',
    viewed: true,
    verified: true,
    caption: 'Lagos morning briefing is live.',
    updates: [
      {
        id: 'news-1',
        type: 'text',
        text: 'Lagos morning briefing is live.',
        color: '#7B4DFF',
        time: 'Today, 7:12 AM',
      },
    ],
  },
  {
    id: 'tunde',
    name: 'Tunde Bakare',
    time: 'Yesterday, 9:02 PM',
    initials: 'TB',
    color: '#F97316',
    viewed: true,
    caption: 'Studio session wrapped.',
    updates: [
      {
        id: 'tunde-1',
        type: 'text',
        text: 'Studio session wrapped.',
        color: '#F97316',
        time: 'Yesterday, 9:02 PM',
      },
    ],
  },
];

export const STATUSES: StatusItem[] = [MY_STATUS, ...RECENT_STATUSES];

export function unseenUpdates(item: StatusItem, seen: Set<string>) {
  return item.updates.filter((update) => !seen.has(update.id));
}

export const CHATS: ChatItem[] = [
  {
    id: 'ahmed',
    name: 'Ahmed Bello',
    preview: 'Anytime, brother. 👊',
    time: '9:37 AM',
    initials: 'AB',
    color: '#4F46E5',
    verified: true,
    about: 'Building dreams, one step at a time.',
    aboutDate: 'Jan 12, 2024',
    lastSeen: 'today at 9:37 AM',
    mediaCount: 128,
    starredCount: 12,
  },
  {
    id: 'adaeze',
    name: 'Adaeze Nwosu',
    preview: 'See you at the rooftop later 😊',
    time: '9:41 AM',
    initials: 'AN',
    color: '#F59E0B',
    unread: 2,
    pinned: true,
    lastSeen: 'today at 9:41 AM',
  },
  {
    id: 'michael',
    name: 'Michael Okafor',
    preview: 'Check this out',
    time: '9:12 AM',
    initials: 'MO',
    color: '#38BDF8',
    unread: 3,
    hasPhoto: true,
    lastSeen: 'today at 9:12 AM',
  },
  {
    id: 'news',
    name: 'Worldgist News',
    preview: 'Breaking: Lagos traffic update...',
    time: 'Mon',
    initials: 'WG',
    color: '#7B4DFF',
    verified: true,
    lastSeen: 'today at 7:12 AM',
  },
  {
    id: 'precious',
    name: 'Precious Adeyemi',
    preview: 'Thank you so much ❤️',
    time: 'Sun',
    initials: 'PA',
    color: '#FB7185',
    lastFromMe: true,
    read: true,
    lastSeen: 'yesterday at 6:20 PM',
  },
  {
    id: 'daniel',
    name: 'Daniel Okonkwo',
    preview: 'Let’s catch up this weekend',
    time: 'Sat',
    initials: 'DO',
    color: '#34D399',
    lastFromMe: true,
    read: true,
    lastSeen: 'Saturday at 4:11 PM',
  },
];

export const CALLS: CallItem[] = [
  {
    id: '7',
    chatId: 'ahmed',
    name: 'Ahmed Bello',
    initials: 'AB',
    color: '#4F46E5',
    time: '9:29 AM',
    type: 'outgoing',
    duration: '1 min 20 sec',
    verified: true,
  },
  {
    id: '1',
    chatId: 'adaeze',
    name: 'Adaeze Nwosu',
    initials: 'AN',
    color: '#F59E0B',
    time: '9:30 AM',
    type: 'outgoing',
    video: true,
    duration: '2 min 14 sec',
    ring: true,
  },
  {
    id: '2',
    chatId: 'michael',
    name: 'Michael Okafor',
    initials: 'MO',
    color: '#38BDF8',
    time: '8:12 AM',
    type: 'missed',
    duration: 'Missed audio call',
  },
  {
    id: '4',
    chatId: 'news',
    name: 'Worldgist News',
    initials: 'WG',
    color: '#7B4DFF',
    time: 'Yesterday',
    type: 'incoming',
    duration: '4 min 41 sec',
    verified: true,
    ring: true,
  },
  {
    id: '5',
    chatId: 'precious',
    name: 'Precious Adeyemi',
    initials: 'PA',
    color: '#FB7185',
    time: 'Sun',
    type: 'outgoing',
    video: true,
    duration: '11 min 09 sec',
  },
  {
    id: '6',
    chatId: 'daniel',
    name: 'Daniel Okonkwo',
    initials: 'DO',
    color: '#34D399',
    time: 'Sun',
    type: 'missed',
    video: true,
    duration: 'Missed video call',
  },
];

export const MESSAGES: Record<string, ChatMessage[]> = {
  ahmed: [
    {
      id: 'call-7',
      text: 'Voice call',
      fromMe: true,
      time: '9:29 AM',
      read: true,
      type: 'call',
      call: { video: false, direction: 'outgoing', durationLabel: '1 min 20 sec' },
    },
    { id: '1', text: 'Hi Ahmed! How are you doing?', fromMe: true, time: '9:30 AM', read: true },
    { id: '2', text: "Hi Mustapha! I'm good, thanks. How about you?", fromMe: false, time: '9:31 AM' },
    {
      id: '3',
      text: "I'm doing great! Just working on some new ideas for Worldgist.",
      fromMe: true,
      time: '9:32 AM',
      read: true,
    },
    {
      id: '4',
      text: "That's awesome! Would love to see what you're building.",
      fromMe: false,
      time: '9:33 AM',
    },
    { id: '5', text: "Sure! I'll share it with you soon.", fromMe: true, time: '9:34 AM', read: true },
    { id: '6', text: 'Can’t wait! Let me know if you need any help.', fromMe: false, time: '9:35 AM' },
    { id: '7', text: 'Thanks, I appreciate it! 🙌', fromMe: true, time: '9:36 AM', read: true },
    {
      id: 'clip-1',
      text: 'Quick look at the prototype',
      fromMe: true,
      time: '9:36 AM',
      read: true,
      type: 'video',
      uri: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
      duration: 15,
    },
    {
      id: '8',
      text: 'Anytime, brother. 👊',
      fromMe: false,
      time: '9:37 AM',
      replyTo: { id: '7', text: 'Thanks, I appreciate it! 🙌', fromMe: true },
    },
  ],
  adaeze: [
    { id: '1', text: 'Are we still on for tonight?', fromMe: true, time: '9:18 AM', read: true },
    { id: '2', text: 'Yes! I already left the office.', fromMe: false, time: '9:22 AM' },
    { id: '3', text: 'I’ll grab a table near the window.', fromMe: true, time: '9:28 AM', read: true },
    {
      id: 'call-1',
      text: 'Video call',
      fromMe: true,
      time: '9:30 AM',
      read: true,
      type: 'call',
      call: { video: true, direction: 'outgoing', durationLabel: '2 min 14 sec' },
    },
    { id: '4', text: 'See you at the rooftop later 😊', fromMe: false, time: '9:41 AM' },
  ],
  michael: [
    {
      id: 'call-2',
      text: 'Missed voice call',
      fromMe: false,
      time: '8:12 AM',
      type: 'call',
      call: { video: false, direction: 'missed', durationLabel: 'Missed audio call' },
    },
    { id: '1', text: 'You need to see this street art in Yaba.', fromMe: false, time: '9:05 AM' },
    { id: '2', text: 'Check this out', fromMe: false, time: '9:12 AM' },
  ],
  news: [
    { id: '1', text: 'Morning briefing is live on Worldgist.', fromMe: false, time: 'Mon' },
    { id: '2', text: 'Breaking: Lagos traffic update around Third Mainland Bridge. Leave earlier if you’re heading to the Island.', fromMe: false, time: 'Mon' },
    {
      id: 'call-4',
      text: 'Incoming voice call',
      fromMe: false,
      time: 'Yesterday',
      type: 'call',
      call: { video: false, direction: 'incoming', durationLabel: '4 min 41 sec' },
    },
  ],
  precious: [
    { id: '1', text: 'The notes you shared really helped.', fromMe: false, time: 'Sun' },
    { id: '2', text: 'Thank you so much ❤️', fromMe: true, time: 'Sun', read: true },
    {
      id: 'call-5',
      text: 'Video call',
      fromMe: true,
      time: 'Sun',
      read: true,
      type: 'call',
      call: { video: true, direction: 'outgoing', durationLabel: '11 min 09 sec' },
    },
  ],
  daniel: [
    { id: '1', text: 'It’s been too long, my guy.', fromMe: false, time: 'Sat' },
    { id: '2', text: 'Let’s catch up this weekend', fromMe: true, time: 'Sat', read: true },
    {
      id: 'call-6',
      text: 'Missed video call',
      fromMe: false,
      time: 'Sun',
      type: 'call',
      call: { video: true, direction: 'missed', durationLabel: 'Missed video call' },
    },
  ],
};
