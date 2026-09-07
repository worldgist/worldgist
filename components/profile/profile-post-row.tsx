import { FeedPostRow } from '@/components/feed/feed-post-row';
import type { NewsPost } from '@/constants/news';

type ProfilePostRowProps = {
  post: NewsPost;
  pinned?: boolean;
  onPress?: () => void;
};

/** X-style profile post row — delegates to the shared feed post row. */
export function ProfilePostRow({ post, pinned, onPress }: ProfilePostRowProps) {
  return <FeedPostRow post={post} showPinned={pinned} onPress={onPress ?? (() => undefined)} />;
}
