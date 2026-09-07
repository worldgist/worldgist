import { CURRENT_USER } from '@/constants/chats';
import { NEWS, type NewsPost } from '@/constants/news';
import { PROFILE_POSTS } from '@/constants/profile';

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export type PublicAccount = {
  id: string;
  supabaseId?: string;
  name: string;
  handle: string;
  initials: string;
  color: string;
  verified?: boolean;
  verificationStatus?: VerificationStatus;
  bio: string;
  location: string;
  website: string;
  joined: string;
  coverLine: string;
  coverImage: string;
  avatarUri?: string;
  viewerFollowing?: boolean;
  followsViewer?: boolean;
  pinnedPostId?: string | null;
  stats: {
    posts: number;
    followers: number;
    following: number;
    likes: number;
    replies?: number;
    media?: number;
  };
};

export const BLANK_ACCOUNT: PublicAccount = {
  id: 'me',
  name: '',
  handle: '',
  initials: 'WG',
  color: '#7B4DFF',
  verified: false,
  verificationStatus: 'unverified',
  bio: '',
  location: '',
  website: '',
  joined: '',
  coverLine: '',
  coverImage: '',
  stats: { posts: 0, followers: 0, following: 0, likes: 0, replies: 0, media: 0 },
};

export const SELF_ACCOUNT: PublicAccount = {
  id: 'me',
  name: CURRENT_USER.name,
  handle: CURRENT_USER.username,
  initials: CURRENT_USER.initials,
  color: CURRENT_USER.color,
  verified: CURRENT_USER.verified,
  verificationStatus: CURRENT_USER.verified ? 'verified' : 'unverified',
  bio: CURRENT_USER.bio,
  location: CURRENT_USER.location,
  website: CURRENT_USER.website,
  joined: CURRENT_USER.joined,
  coverLine: CURRENT_USER.coverLine,
  coverImage: CURRENT_USER.coverImage,
  stats: CURRENT_USER.stats,
};

export const PUBLIC_ACCOUNTS: PublicAccount[] = [
  SELF_ACCOUNT,
  {
    id: 'worldgist',
    name: 'Worldgist',
    handle: '@worldgist',
    initials: 'WG',
    color: '#7B4DFF',
    verified: true,
    bio: 'News, people and ideas from Lagos to the world. Stay informed. Stay inspired.',
    location: 'Lagos, Nigeria',
    website: 'worldgist.com',
    joined: 'Joined January 2021',
    coverLine: 'Connect. Share. Stay Informed.',
    coverImage: 'https://picsum.photos/seed/worldgistcover/1400/700',
    stats: { posts: 4820, followers: 2100000, following: 128, likes: 8400000 },
  },
  {
    id: 'techtoday',
    name: 'Tech Today',
    handle: '@techtoday',
    initials: 'TT',
    color: '#0EA5E9',
    verified: true,
    bio: 'Tech news. Real reviews. Smart future. Coverage from Yaba to the rest of the continent.',
    location: 'Lagos, Nigeria',
    website: 'techtoday.com',
    joined: 'Joined March 2022',
    coverLine: 'Tech news. Real reviews. Smart future.',
    coverImage: 'https://picsum.photos/seed/techtodaycover/1400/700',
    stats: { posts: 1248, followers: 76300, following: 64, likes: 2100000 },
  },
  {
    id: 'sportszone',
    name: 'Sports Zone',
    handle: '@sportszone',
    initials: 'SZ',
    color: '#16A34A',
    verified: true,
    bio: 'Super Eagles, NPFL, and the stories behind the scoreline.',
    location: 'Abuja, Nigeria',
    website: 'sportszone.ng',
    joined: 'Joined June 2020',
    coverLine: 'The game, the grit, the glory.',
    coverImage: 'https://picsum.photos/seed/sportscover/1400/700',
    stats: { posts: 3012, followers: 412000, following: 89, likes: 5600000 },
  },
  {
    id: 'worlddesk',
    name: 'World Desk',
    handle: '@worlddesk',
    initials: 'WD',
    color: '#F59E0B',
    verified: true,
    bio: 'West Africa and the wider world, reported with context.',
    location: 'Accra, Ghana',
    website: 'worlddesk.africa',
    joined: 'Joined August 2019',
    coverLine: 'Africa in the world. The world in Africa.',
    coverImage: 'https://picsum.photos/seed/worlddeskcover/1400/700',
    stats: { posts: 890, followers: 54000, following: 210, likes: 980000 },
  },
  {
    id: 'bizdaily',
    name: 'Business Daily',
    handle: '@bizdaily',
    initials: 'BD',
    color: '#7C3AED',
    bio: 'Markets, policy, and the companies shaping the region.',
    location: 'Lagos, Nigeria',
    website: 'businessdaily.ng',
    joined: 'Joined February 2018',
    coverLine: 'The economy, explained.',
    coverImage: 'https://picsum.photos/seed/bizcover/1400/700',
    stats: { posts: 1560, followers: 98000, following: 142, likes: 1400000 },
  },
  {
    id: 'ahmed',
    name: 'Ahmed Bello',
    handle: '@ahmedbello',
    initials: 'AB',
    color: '#4F46E5',
    verified: true,
    bio: 'Building dreams, one step at a time. Product, cities, and late-night threads.',
    location: 'Lagos, Nigeria',
    website: 'ahmedbello.co',
    joined: 'Joined April 2021',
    coverLine: 'Make it useful. Make it local.',
    coverImage: 'https://picsum.photos/seed/ahmedcover/1400/700',
    stats: { posts: 186, followers: 125000, following: 412, likes: 840000 },
  },
  {
    id: 'adaeze',
    name: 'Adaeze Nwosu',
    handle: '@adaezen',
    initials: 'AN',
    color: '#F59E0B',
    verified: true,
    bio: 'Design, rooftops, and the next good conversation.',
    location: 'Lagos, Nigeria',
    website: 'adaeze.design',
    joined: 'Joined May 2022',
    coverLine: 'Color, craft, community.',
    coverImage: 'https://picsum.photos/seed/adaezecover/1400/700',
    stats: { posts: 94, followers: 84200, following: 301, likes: 510000 },
  },
  {
    id: 'michael',
    name: 'Michael Okafor',
    handle: '@michaelok',
    initials: 'MO',
    color: '#38BDF8',
    verified: true,
    bio: 'Yaba never sleeps. Photos, streets, and startup notes.',
    location: 'Lagos, Nigeria',
    website: 'michaelok.photo',
    joined: 'Joined July 2020',
    coverLine: 'Light, streets, stories.',
    coverImage: 'https://picsum.photos/seed/michaelcover/1400/700',
    stats: { posts: 210, followers: 67300, following: 188, likes: 390000 },
  },
  {
    id: 'precious',
    name: 'Precious Adeyemi',
    handle: '@preciousa',
    initials: 'PA',
    color: '#FB7185',
    verified: true,
    bio: 'Grateful, curious, always in the comments.',
    location: 'Ibadan, Nigeria',
    website: 'preciousa.me',
    joined: 'Joined November 2021',
    coverLine: 'Soft life, sharp takes.',
    coverImage: 'https://picsum.photos/seed/preciouscover/1400/700',
    stats: { posts: 67, followers: 54100, following: 520, likes: 220000 },
  },
  {
    id: 'daniel',
    name: 'Daniel Okonkwo',
    handle: '@danielok',
    initials: 'DO',
    color: '#34D399',
    bio: 'Weekend mood. Travel, food, and honest reviews.',
    location: 'Enugu, Nigeria',
    website: 'danielok.ng',
    joined: 'Joined March 2023',
    coverLine: 'Go, see, tell it straight.',
    coverImage: 'https://picsum.photos/seed/danielcover/1400/700',
    stats: { posts: 41, followers: 38600, following: 276, likes: 98000 },
  },
];

export function getAccount(id: string) {
  return PUBLIC_ACCOUNTS.find((item) => item.id === id);
}

const CHAT_ACCOUNT_IDS: Record<string, string> = {
  news: 'worldgist',
};

export function accountForChat(chatId?: string | null) {
  if (!chatId) return undefined;
  return getAccount(CHAT_ACCOUNT_IDS[chatId] ?? chatId);
}

export function chatIdForAccount(accountId: string) {
  const mapped = Object.entries(CHAT_ACCOUNT_IDS).find(([, id]) => id === accountId)?.[0];
  return mapped ?? accountId;
}

export function getAccountByHandle(handle: string) {
  const key = handle.startsWith('@') ? handle : `@${handle}`;
  return PUBLIC_ACCOUNTS.find((item) => item.handle.toLowerCase() === key.toLowerCase());
}

export function postsForAccount(id: string): NewsPost[] {
  if (id === 'me') return PROFILE_POSTS;
  return NEWS.filter((item) => item.authorId === id);
}
