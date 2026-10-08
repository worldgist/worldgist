export type CommentAttachment = {
  type: 'image' | 'video' | 'file';
  uri: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  textPreview?: string;
  duration?: number;
};

export type PostComment = {
  id: string;
  postId: string;
  parentId?: string;
  /** Who this reply was aimed at (when nested under a reply, not the root). */
  replyToName?: string;
  replyToHandle?: string;
  authorId?: string;
  name: string;
  handle: string;
  initials: string;
  color: string;
  text: string;
  time: string;
  createdAt?: string;
  likes: number;
  likedByMe?: boolean;
  avatarUri?: string;
  verified?: boolean;
  mentions?: { id: string; handle: string }[];
  attachment?: CommentAttachment;
};

const PEOPLE = [
  { name: 'Ahmed Bello', handle: '@ahmedbello', initials: 'AB', color: '#4F46E5' },
  { name: 'Adaeze Nwosu', handle: '@adaezen', initials: 'AN', color: '#F59E0B' },
  { name: 'Michael Okafor', handle: '@michaelok', initials: 'MO', color: '#38BDF8' },
  { name: 'Precious Adeyemi', handle: '@preciousa', initials: 'PA', color: '#FB7185' },
  { name: 'Daniel Okonkwo', handle: '@danielok', initials: 'DO', color: '#34D399' },
];

const LINES = [
  'This is the reporting we need more of.',
  'Clear, useful, and on time. Bookmarking this.',
  'Would love a follow-up on what changes next week.',
  'Sending this to a few people now.',
  'The details here actually help, not just the headline.',
  'Lagos stories like this keep people prepared.',
];

const REPLY_LINES = [
  'Agreed. A part two would help.',
  'This is exactly how I read it too.',
  'Thanks for adding that context.',
];

const POST_IDS = [
  'lagos-traffic',
  'fintech-round',
  'super-eagles',
  'oil-prices',
  'sahel-talks',
  'naira-note',
  'ai-studio',
  'afcon-draw',
  'me-ai-editors',
  'me-lagos-bridge',
  'me-fintech',
];

const ROOTS: PostComment[] = POST_IDS.flatMap((postId, postIndex) =>
  PEOPLE.slice(0, 3).map((person, index) => ({
    id: `${postId}-c${index}`,
    postId,
    ...person,
    text: LINES[(postIndex + index) % LINES.length],
    time: index === 0 ? '1h' : index === 1 ? '3h' : '1d',
    likes: 12 - index * 3 + postIndex,
  })),
);

const REPLIES: PostComment[] = POST_IDS.flatMap((postId, postIndex) => [
  {
    id: `${postId}-r0`,
    postId,
    parentId: `${postId}-c0`,
    ...PEOPLE[3],
    text: REPLY_LINES[postIndex % REPLY_LINES.length],
    time: '45m',
    likes: 5 + (postIndex % 4),
  },
  ...(postIndex % 2 === 0
    ? [
        {
          id: `${postId}-r1`,
          postId,
          parentId: `${postId}-c0`,
          ...PEOPLE[4],
          text: 'I’m watching this closely from here.',
          time: '20m',
          likes: 2,
        },
      ]
    : []),
]);

export const SEED_COMMENTS: PostComment[] = [
  ...ROOTS,
  ...REPLIES,
  {
    id: 'lagos-traffic-photo',
    postId: 'lagos-traffic',
    name: 'Michael Okafor',
    handle: '@michaelok',
    initials: 'MO',
    color: '#38BDF8',
    text: 'Saw this from the island this morning.',
    time: '38m',
    likes: 9,
    attachment: {
      type: 'image',
      uri: 'https://picsum.photos/seed/commentbridge/900/640',
      fileName: 'bridge.jpg',
    },
  },
  {
    id: 'lagos-traffic-video',
    postId: 'lagos-traffic',
    name: 'Adaeze Nwosu',
    handle: '@adaezen',
    initials: 'AN',
    color: '#F59E0B',
    text: 'The queue from this side too.',
    time: '22m',
    likes: 6,
    attachment: {
      type: 'video',
      uri: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
      fileName: 'lagos-queue.mp4',
      duration: 15,
    },
  },
];
