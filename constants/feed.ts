export const FEED_TABS = [
  { id: 'for-you', label: 'For you' },
] as const;

export type FeedTab = (typeof FEED_TABS)[number]['id'];

export const LIVE_FEED_PAGE_SIZE = 12;
export const FEED_CACHE_TTL_MS = 10_000;

export const FEED_LIST = {
  estimatedItemSize: 220,
  initialNumToRender: 6,
  maxToRenderPerBatch: 6,
  windowSize: 7,
  updateCellsBatchingPeriod: 50,
  onEndReachedThreshold: 0.4,
  drawDistance: 480,
} as const;
