import type { NewsPost } from '@/constants/news';

export type PostMediaPreview = {
  type: 'image' | 'video';
  thumbUri: string;
  mediaUri: string;
};

export function postMediaPreview(post: NewsPost): PostMediaPreview | null {
  if (post.video) {
    const poster =
      post.videoPoster ||
      (post.image && post.image !== post.video ? post.image : undefined) ||
      '';
    return {
      type: 'video',
      thumbUri: poster || post.video,
      mediaUri: post.video,
    };
  }
  if (post.image) {
    return {
      type: 'image',
      thumbUri: post.image,
      mediaUri: post.image,
    };
  }
  return null;
}

export function postHasVideo(post: NewsPost) {
  return Boolean(post.video);
}

export function postHasPhoto(post: NewsPost) {
  return Boolean(post.image && !post.video);
}

export function filterProfileMedia(posts: NewsPost[], filter: 'all' | 'photos' | 'videos') {
  const withMedia = posts.filter((post) => postMediaPreview(post));
  if (filter === 'photos') return withMedia.filter(postHasPhoto);
  if (filter === 'videos') return withMedia.filter(postHasVideo);
  return withMedia;
}
