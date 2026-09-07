import { PUBLIC_ACCOUNTS } from '@/constants/accounts';
import { NEWS, formatCount, type NewsCategoryId, type NewsPost } from '@/constants/news';
import type { HashtagSearchHit, TopicSearchHit, UserSearchHit } from '@/lib/search';

export const EXPLORE_CATEGORIES = [
  { id: 'for-you', label: 'For You' },
  { id: 'trending', label: 'Trending' },
  { id: 'news', label: 'News' },
  { id: 'people', label: 'People' },
  { id: 'videos', label: 'Videos' },
  { id: 'photos', label: 'Photos' },
  { id: 'sports', label: 'Sports' },
] as const;

export type ExploreCategoryId = (typeof EXPLORE_CATEGORIES)[number]['id'];

export type ExploreSection = 'topics' | 'creators' | 'news' | 'photos' | 'videos' | 'sports' | 'trending';

export type ExploreTopic = {
  id: string;
  tag: string;
  posts: number;
  icon:
    | 'trending-up'
    | 'globe-outline'
    | 'bar-chart'
    | 'phone-portrait-outline'
    | 'football-outline'
    | 'location-outline'
    | 'flash-outline'
    | 'business-outline'
    | 'leaf-outline';
  color: string;
  background: string;
  category: Exclude<NewsCategoryId, 'for-you'>;
};

export type ExploreCreator = {
  id: string;
  name: string;
  handle: string;
  followers: number;
  initials: string;
  color: string;
  verified?: boolean;
  avatarUri?: string;
};

export const EXPLORE_TOPICS: ExploreTopic[] = [
  {
    id: 'nigeria',
    tag: '#Nigeria',
    posts: 32400,
    icon: 'trending-up',
    color: '#7B4DFF',
    background: '#EFE8FF',
    category: 'nigeria',
  },
  {
    id: 'world',
    tag: '#WorldNews',
    posts: 28100,
    icon: 'globe-outline',
    color: '#16A34A',
    background: '#E8F8EE',
    category: 'world',
  },
  {
    id: 'business',
    tag: '#Business',
    posts: 19800,
    icon: 'bar-chart',
    color: '#F97316',
    background: '#FFF1E6',
    category: 'business',
  },
  {
    id: 'tech',
    tag: '#Tech',
    posts: 15600,
    icon: 'phone-portrait-outline',
    color: '#0EA5E9',
    background: '#E0F2FE',
    category: 'tech',
  },
  {
    id: 'sports',
    tag: '#Sports',
    posts: 22100,
    icon: 'football-outline',
    color: '#DC2626',
    background: '#FEE2E2',
    category: 'sports',
  },
  {
    id: 'lagos',
    tag: '#Lagos',
    posts: 14200,
    icon: 'location-outline',
    color: '#7B4DFF',
    background: '#EFE8FF',
    category: 'nigeria',
  },
  {
    id: 'fintech',
    tag: '#Fintech',
    posts: 9800,
    icon: 'flash-outline',
    color: '#0EA5E9',
    background: '#E0F2FE',
    category: 'tech',
  },
  {
    id: 'afcon',
    tag: '#AFCON',
    posts: 17300,
    icon: 'football-outline',
    color: '#16A34A',
    background: '#E8F8EE',
    category: 'sports',
  },
  {
    id: 'startups',
    tag: '#Startups',
    posts: 12100,
    icon: 'business-outline',
    color: '#F97316',
    background: '#FFF1E6',
    category: 'business',
  },
  {
    id: 'climate',
    tag: '#Climate',
    posts: 8600,
    icon: 'leaf-outline',
    color: '#16A34A',
    background: '#E8F8EE',
    category: 'world',
  },
];

export const EXPLORE_CREATORS: ExploreCreator[] = PUBLIC_ACCOUNTS.filter((item) => item.id !== 'me').map(
  (item) => ({
    id: item.id,
    name: item.name,
    handle: item.handle,
    followers: item.stats.followers,
    initials: item.initials,
    color: item.color,
    verified: item.verified,
  }),
);

const TOPIC_ICONS: ExploreTopic['icon'][] = [
  'trending-up',
  'globe-outline',
  'bar-chart',
  'phone-portrait-outline',
  'football-outline',
  'location-outline',
  'flash-outline',
  'business-outline',
  'leaf-outline',
];

const TOPIC_CATEGORIES: ExploreTopic['category'][] = ['trending', 'nigeria', 'world', 'business', 'tech', 'sports'];

function asTopicIcon(value?: string | null): ExploreTopic['icon'] {
  return TOPIC_ICONS.includes(value as ExploreTopic['icon']) ? (value as ExploreTopic['icon']) : 'trending-up';
}

function asTopicCategory(value?: string | null): ExploreTopic['category'] {
  return TOPIC_CATEGORIES.includes(value as ExploreTopic['category'])
    ? (value as ExploreTopic['category'])
    : 'nigeria';
}

export function topicFromSearch(hit: TopicSearchHit): ExploreTopic {
  const name = hit.name.trim() || hit.slug;
  return {
    id: hit.slug || hit.id,
    tag: name.startsWith('#') ? name : `#${name.replace(/\s+/g, '')}`,
    posts: hit.posts,
    icon: asTopicIcon(hit.icon),
    color: hit.color || '#7B4DFF',
    background: hit.background || '#EFE8FF',
    category: asTopicCategory(hit.category),
  };
}

export function creatorFromAccount(account: {
  id: string;
  supabaseId?: string;
  name: string;
  handle: string;
  initials: string;
  color: string;
  verified?: boolean;
  avatarUri?: string;
  stats: { followers: number };
}): ExploreCreator {
  return {
    id: account.supabaseId || account.id,
    name: account.name,
    handle: account.handle,
    followers: account.stats.followers,
    initials: account.initials,
    color: account.color,
    verified: account.verified,
    avatarUri: account.avatarUri,
  };
}

export function topicFromHashtag(hit: HashtagSearchHit): ExploreTopic {
  const tag = hit.tag.replace(/^#/, '');
  return {
    id: hit.id || tag,
    tag: `#${tag}`,
    posts: hit.posts,
    icon: 'trending-up',
    color: '#7B4DFF',
    background: '#EFE8FF',
    category: 'trending',
  };
}

export function mergeExploreTopics(topics: ExploreTopic[], extra: ExploreTopic[] = []) {
  const seen = new Set<string>();
  const merged: ExploreTopic[] = [];
  for (const item of [...topics, ...extra]) {
    const key = item.tag.replace(/^#/, '').toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged.sort((a, b) => b.posts - a.posts);
}

export function creatorFromSearch(hit: UserSearchHit): ExploreCreator {
  return {
    id: hit.id,
    name: hit.name,
    handle: hit.handle,
    followers: hit.followers ?? 0,
    initials: hit.account.initials,
    color: hit.account.color,
    verified: hit.verified,
    avatarUri: hit.avatar ?? hit.account.avatarUri,
  };
}

export function getTopic(id: string) {
  const needle = id.replace(/^#/, '').toLowerCase();
  return EXPLORE_TOPICS.find(
    (item) =>
      item.id === id ||
      item.id.toLowerCase() === needle ||
      item.tag.replace('#', '').toLowerCase() === needle,
  );
}

export function postsForTopic(topicId: string): NewsPost[] {
  const topic = getTopic(topicId);
  const needle = (topic?.tag.replace('#', '') ?? topicId.replace(/^#/, '')).toLowerCase();
  const list = NEWS.filter((item) => {
    if (topic && item.category === topic.category) return true;
    return (
      item.headline.toLowerCase().includes(needle) ||
      item.summary.toLowerCase().includes(needle) ||
      item.body.toLowerCase().includes(needle)
    );
  });
  return list.length ? list : NEWS.filter((item) => item.trending);
}

export function exploreNews(section: ExploreSection): NewsPost[] {
  if (section === 'sports') return NEWS.filter((item) => item.category === 'sports');
  if (section === 'videos') return NEWS.filter((item) => Boolean(item.video));
  if (section === 'photos') return NEWS.filter((item) => Boolean(item.image));
  if (section === 'news') return NEWS;
  return NEWS.filter((item) => item.trending || item.featured);
}

export { formatCount };
