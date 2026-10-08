import type { NewsPost, PostAudience, PostKind } from '@/constants/news';
import { timeAgo } from '@/lib/post-id';
import { handleFromProfile, initialsFromName } from '@/lib/profile-format';

export type PostCardJson = {
  id: string;
  kind?: PostKind;
  body?: string | null;
  audience?: PostAudience | null;
  location?: string | null;
  reply_to_id?: string | null;
  quote_of_id?: string | null;
  repost_of_id?: string | null;
  like_count?: number | null;
  reply_count?: number | null;
  repost_count?: number | null;
  bookmark_count?: number | null;
  share_count?: number | null;
  rank_score?: number | null;
  created_at?: string | null;
  author?: {
    id?: string;
    name?: string;
    handle?: string;
    username?: string | null;
    initials?: string;
    color?: string;
    verified?: boolean;
    avatar?: string | null;
  } | null;
  media?: {
    kind?: string;
    url?: string;
    thumb_url?: string | null;
    preview_url?: string | null;
    poster_url?: string | null;
    hls_url?: string | null;
    sort?: number;
    status?: string;
    variants?: unknown;
  }[] | null;
  hashtags?: string[] | null;
  mentions?: { id?: string; handle?: string }[] | null;
  viewer_liked?: boolean | null;
  viewer_bookmarked?: boolean | null;
  quoted?: PostCardJson | null;
  reposted?: PostCardJson | null;
};

function headlineFromBody(body: string, kind?: PostKind) {
  const line = body.trim().split('\n')[0]?.trim() ?? '';
  if (line) return line;
  if (kind === 'repost') return 'Repost';
  if (kind === 'quote') return 'Quote';
  if (kind === 'reply') return 'Reply';
  return '';
}

function isVideoKind(kind?: string | null) {
  return kind?.toLowerCase() === 'video';
}

function resolveVideoUrl(
  item: NonNullable<PostCardJson['media']>[number],
  quality: 'feed' | 'full' = 'feed',
) {
  const variants = Array.isArray(item.variants) ? item.variants : [];
  const byName = (name: string) => {
    for (const variant of variants) {
      const record = variant as { name?: string; url?: string };
      const url = record.url?.trim();
      if (url && record.name === name) return url;
    }
    return undefined;
  };

  const hls = item.hls_url?.trim();
  const v360 = byName('360p');
  const v720 = byName('720p');
  const original = byName('original') || item.url?.trim();

  if (quality === 'feed') {
    // Prefer adaptive / smaller renditions for the home feed.
    return hls || v360 || v720 || original || undefined;
  }
  return hls || v720 || original || v360 || undefined;
}

export function mapPostCard(card: PostCardJson, viewerId?: string | null): NewsPost {
  const body = (card.body ?? '').trim();
  const media = [...(card.media ?? [])].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const imageItem = media.find((item) => item.kind === 'image' && (item.preview_url || item.thumb_url || item.url));
  const videoItem = media.find((item) => isVideoKind(item.kind) && resolveVideoUrl(item));
  const imageFull = imageItem?.url || undefined;
  const imageThumb =
    imageItem?.thumb_url || imageItem?.preview_url || imageItem?.url || videoItem?.poster_url || undefined;
  const image =
    imageItem?.preview_url ||
    imageItem?.thumb_url ||
    imageItem?.url ||
    videoItem?.poster_url ||
    undefined;
  const video = videoItem ? resolveVideoUrl(videoItem) : undefined;
  const name = card.author?.name?.trim() || 'Worldgist user';
  const authorId = viewerId && card.author?.id === viewerId ? 'me' : (card.author?.id ?? 'worldgist');
  const handle = handleFromProfile(card.author?.id, null, card.author?.handle);
  const likes = Math.max(0, (card.like_count ?? 0) - (card.viewer_liked ? 1 : 0));
  const headline = headlineFromBody(body, card.kind);
  const rest = body.includes('\n') ? body.split('\n').slice(1).join('\n').trim() : '';

  const mapped: NewsPost = {
    id: card.id,
    source: name,
    handle: handle || '@worldgist',
    authorId,
    initials: card.author?.initials || initialsFromName(name),
    color: card.author?.color || '#7B4DFF',
    verified: Boolean(card.author?.verified),
    time: timeAgo(card.created_at),
    headline,
    summary: rest && rest !== headline ? rest : '',
    body,
    image,
    imageThumb,
    imageFull,
    video,
    videoPoster: videoItem?.poster_url || undefined,
    location: card.location ?? undefined,
    audience: card.audience ?? 'public',
    category: 'nigeria',
    featured: Boolean(video || !image || card.kind === 'quote' || card.kind === 'repost'),
    likes,
    viewerLiked: Boolean(card.viewer_liked),
    comments: card.reply_count ?? 0,
    shares: (card.share_count ?? 0) + (card.repost_count ?? 0),
    kind: card.kind ?? 'post',
    createdAt: card.created_at ?? undefined,
    rankScore: card.rank_score ?? undefined,
    avatarUri: card.author?.avatar ?? undefined,
    hashtags: card.hashtags ?? undefined,
    mentions: (card.mentions ?? [])
      .filter((item): item is { id: string; handle: string } => Boolean(item.id && item.handle))
      .map((item) => ({ id: item.id, handle: item.handle })),
    replyToId: card.reply_to_id ?? undefined,
  };

  if (card.quoted) mapped.quoteOf = mapPostCard(card.quoted, viewerId);
  if (card.reposted) mapped.repostOf = mapPostCard(card.reposted, viewerId);
  return mapped;
}

export function commentFromPost(post: NewsPost, threadPostId?: string) {
  const replyTo = post.replyToId ?? undefined;
  const rootId = threadPostId ?? replyTo ?? '';
  const nestedUnderComment = Boolean(replyTo && rootId && replyTo !== rootId);
  return {
    id: post.id,
    postId: rootId,
    parentId: nestedUnderComment ? replyTo : undefined,
    authorId: post.authorId,
    name: post.source,
    handle: post.handle,
    initials: post.initials,
    color: post.color,
    text: post.body,
    time: post.time,
    createdAt: post.createdAt,
    likes: post.likes,
    likedByMe: Boolean(post.viewerLiked),
    avatarUri: post.avatarUri,
    verified: post.verified,
    mentions: post.mentions,
    attachment: post.video
      ? { type: 'video' as const, uri: post.video }
      : post.image
        ? { type: 'image' as const, uri: post.image }
        : undefined,
  };
}

export function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!item.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}
