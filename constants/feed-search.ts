import { MORE_NEWS, NEWS } from '@/constants/news';

export type PopularSearch = {
  term: string;
  label: string;
};

export const WORLDGIST_SEARCHES: PopularSearch[] = [
  { term: 'Lagos traffic', label: '24.1K searches' },
  { term: 'Super Eagles', label: '41.8K searches' },
  { term: 'fintech', label: '18.4K searches' },
  { term: 'oil prices', label: '12.6K searches' },
  { term: 'CBN rate', label: '9.2K searches' },
  { term: 'Nollywood AI', label: '7.8K searches' },
  { term: 'Blue Line', label: '6.4K searches' },
  { term: 'Super Falcons', label: '15.3K searches' },
  { term: 'naira savings', label: '8.6K searches' },
  { term: 'NPFL', label: '11.2K searches' },
  { term: 'flood alerts', label: '5.7K searches' },
  { term: 'school meals', label: '4.1K searches' },
];

let recentSearches: string[] = [];

export function getRecentFeedSearches() {
  return recentSearches;
}

export function rememberFeedSearch(term: string) {
  const next = term.trim();
  if (next.length < 2) return;
  recentSearches = [next, ...recentSearches.filter((item) => item.toLowerCase() !== next.toLowerCase())].slice(
    0,
    8,
  );
}

export function clearRecentFeedSearches() {
  recentSearches = [];
}

export function removeFeedSearch(term: string) {
  const needle = term.trim().toLowerCase();
  recentSearches = recentSearches.filter((item) => item.toLowerCase() !== needle);
}

export function matchingHeadlines(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return [...NEWS, ...MORE_NEWS]
    .filter(
      (item) =>
        item.headline.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q),
    )
    .slice(0, 6);
}

export function matchingPopular(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return WORLDGIST_SEARCHES;
  return WORLDGIST_SEARCHES.filter((item) => item.term.toLowerCase().includes(q));
}
