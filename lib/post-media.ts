import type { NewsPost } from '@/constants/news';

export type PostMediaPreview = {
  type: 'image' | 'video';
  /** Small — grids / progressive placeholder. */
  thumbUri: string;
  /** Medium — feed cards. */
  mediaUri: string;
  /** Full — detail / lightbox. */
  fullUri: string;
};

export function postMediaPreview(post: NewsPost): PostMediaPreview | null {
  if (post.video) {
    const poster =
      post.videoPoster ||
      (post.image && post.image !== post.video ? post.image : undefined) ||
      post.imageThumb ||
      '';
    // Never use the video file itself as a "thumbnail" — that forces a full download.
    const thumb = poster || '';
    return {
      type: 'video',
      thumbUri: thumb,
      mediaUri: post.video,
      fullUri: post.video,
    };
  }
  if (post.image || post.imageThumb || post.imageFull) {
    const medium = post.image || post.imageThumb || post.imageFull!;
    const thumb = post.imageThumb || post.image || post.imageFull!;
    const full = post.imageFull || post.image || post.imageThumb!;
    return {
      type: 'image',
      thumbUri: thumb,
      mediaUri: medium,
      fullUri: full,
    };
  }
  return null;
}

export function postHasVideo(post: NewsPost) {
  return Boolean(post.video);
}

export function postHasPhoto(post: NewsPost) {
  return Boolean((post.image || post.imageThumb || post.imageFull) && !post.video);
}

export function filterProfileMedia(posts: NewsPost[], filter: 'all' | 'photos' | 'videos') {
  const withMedia = posts.filter((post) => postMediaPreview(post));
  if (filter === 'photos') return withMedia.filter(postHasPhoto);
  if (filter === 'videos') return withMedia.filter(postHasVideo);
  return withMedia;
}
