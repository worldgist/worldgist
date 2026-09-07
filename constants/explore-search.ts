import { EXPLORE_TOPICS, formatCount, type ExploreTopic } from '@/constants/explore';
import { WORLDGIST_SEARCHES } from '@/constants/feed-search';

export const EXPLORE_SEARCH_TABS = [
  { id: 'top', label: 'Top' },
  { id: 'latest', label: 'Latest' },
  { id: 'people', label: 'People' },
  { id: 'media', label: 'Media' },
] as const;

export type ExploreSearchTab = (typeof EXPLORE_SEARCH_TABS)[number]['id'];

export type ExploreTrend = {
  id: string;
  category: string;
  title: string;
  posts: number;
  tag?: string;
};

const CATEGORY_LABELS: Record<string, string> = {
  nigeria: 'Trending in Nigeria',
  world: 'Trending worldwide',
  business: 'Business · Trending',
  tech: 'Technology · Trending',
  sports: 'Sports · Trending',
  trending: 'Trending on Worldgist',
};

function topicToTrend(topic: ExploreTopic): ExploreTrend {
  return {
    id: topic.id,
    category: CATEGORY_LABELS[topic.category] ?? 'Trending on Worldgist',
    title: topic.tag.replace(/^#/, ''),
    posts: topic.posts,
    tag: topic.tag.replace(/^#/, ''),
  };
}

export function defaultExploreTrends(topics: ExploreTopic[] = EXPLORE_TOPICS): ExploreTrend[] {
  const fromTopics = topics.slice(0, 8).map(topicToTrend);
  const fromPopular = WORLDGIST_SEARCHES.slice(0, 4).map((item, index) => ({
    id: `popular-${index}`,
    category: 'Trending on Worldgist',
    title: item.term,
    posts: parseTrendCount(item.label),
  }));
  const seen = new Set<string>();
  return [...fromTopics, ...fromPopular].filter((item) => {
    const key = item.title.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function parseTrendCount(label: string) {
  const match = label.match(/([\d.]+)\s*K/i);
  if (match) return Math.round(Number(match[1]) * 1000);
  const digits = label.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function trendPostsLabel(count: number) {
  if (count <= 0) return 'Trending';
  return `${formatCount(count)} posts`;
}
