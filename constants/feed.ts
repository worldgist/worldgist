export const FEED_TABS = [
  { id: 'for-you', label: 'For you' },
] as const;

export type FeedTab = (typeof FEED_TABS)[number]['id'];

export const LIVE_FEED_PAGE_SIZE = 12;
export const FEED_CACHE_TTL_MS = 10_000;

export const FEED_LIST = {
  /** FlashList: how far ahead (dp) to keep recycled cells warm. */
  drawDistance: 480,
  onEndReachedThreshold: 0.4,
} as const;
