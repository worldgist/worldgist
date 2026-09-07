import { FeedImage } from '@/components/media/feed-image';
import { FeedVideo } from '@/components/media/feed-video';
import type { NewsPost } from '@/constants/news';
import { XColors, XSpacing } from '@/constants/x-ui';
import { postMediaPreview } from '@/lib/post-media';
import { StyleSheet, View } from 'react-native';

type PostMediaBlockProps = {
  post: NewsPost;
  recyclingKey: string;
  variant?: 'card' | 'full';
  priority?: 'low' | 'normal' | 'high';
};

/** X-style inline photo/video block for feed and profile posts. */
export function PostMediaBlock({
  post,
  recyclingKey,
  variant = 'card',
  priority = 'normal',
}: PostMediaBlockProps) {
  const media = postMediaPreview(post);
  if (!media) return null;

  if (media.type === 'video') {
    return (
      <FeedVideo
        uri={media.mediaUri}
        poster={post.videoPoster || post.image}
        recyclingKey={`${recyclingKey}-v`}
        style={[styles.media, variant === 'full' && styles.mediaFull]}
      />
    );
  }

  return (
    <FeedImage
      uri={media.mediaUri}
      variant={variant}
      recyclingKey={`${recyclingKey}-img`}
      style={[styles.media, variant === 'full' && styles.mediaFull]}
      priority={priority}
    />
  );
}

const styles = StyleSheet.create({
  media: {
    marginTop: 12,
    width: '100%',
    minHeight: 180,
    maxHeight: 420,
    borderRadius: XSpacing.mediaRadius,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: XColors.border,
  },
  mediaFull: {
    maxHeight: 520,
    minHeight: 220,
  },
});
