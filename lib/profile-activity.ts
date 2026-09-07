import { postsForAccount } from '@/constants/accounts';
import { NEWS, type NewsPost } from '@/constants/news';

export function likedPostsForAccount(
  accountId: string,
  likedIds: Iterable<string>,
  createdPosts: NewsPost[],
): NewsPost[] {
  const liked = likedIds instanceof Set ? likedIds : new Set(likedIds);
  if (accountId !== 'me' || liked.size === 0) return [];
  const pool = [...createdPosts, ...NEWS, ...postsForAccount(accountId)];
  const seen = new Set<string>();
  const out: NewsPost[] = [];
  for (const post of pool) {
    if (!liked.has(post.id) || seen.has(post.id)) continue;
    seen.add(post.id);
    out.push(post);
  }
  return out;
}
