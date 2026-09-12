import { FeedImage } from '@/components/media/feed-image';
import { FeedVideo } from '@/components/media/feed-video';
import type { NewsPost } from '@/constants/news';
import { XColors, XSpacing } from '@/constants/x-ui';
import { postMediaPreview } from '@/lib/post-media';
import { StyleSheet, View } from 'react-native';

type PostMediaBlockProps = {
  post: NewsPost;
  recyclingKey: string;
  /** thumb = grid, card = feed, full = detail. */
  variant?: 'thumb' | 'card' | 'full';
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
        poster={post.videoPoster || (post.image && post.image !== post.video ? post.image : undefined)}
        postId={post.id}
        eager={variant === 'full'}
        recyclingKey={`${recyclingKey}-v`}
        style={[styles.media, styles.video, variant === 'full' && styles.mediaFull]}
      />
    );
  }

  const uri =
    variant === 'full' ? media.fullUri : variant === 'thumb' ? media.thumbUri : media.mediaUri;
  const placeholder = variant === 'full' || variant === 'card' ? media.thumbUri : undefined;

  return (
    <FeedImage
      uri={uri}
      placeholderUri={placeholder && placeholder !== uri ? placeholder : undefined}
      variant={variant === 'full' ? 'full' : variant === 'thumb' ? 'thumb' : 'card'}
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
  video: {
    minHeight: 200,
    maxHeight: 560,
    aspectRatio: 16 / 9,
  },
  mediaFull: {
    maxHeight: 560,
    minHeight: 220,
    borderRadius: 0,
    borderWidth: 0,
    marginTop: 0,
  },
});
