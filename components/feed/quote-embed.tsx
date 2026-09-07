import { FeedImage } from '@/components/media/feed-image';
import { FeedVideo } from '@/components/media/feed-video';
import { MentionText } from '@/components/mentions/mention-text';
import { XColors, XSpacing } from '@/constants/x-ui';
import type { NewsPost } from '@/constants/news';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

function postBody(post: NewsPost) {
  return (post.body || post.headline || post.summary || '').trim();
}

export function QuoteEmbed({ post }: { post: NewsPost }) {
  const text = postBody(post);

  return (
    <Pressable
      style={styles.quote}
      onPress={() => router.push({ pathname: '/news/[id]', params: { id: post.id } })}>
      <Text style={styles.quoteMeta} numberOfLines={1}>
        {post.source} {post.handle}
      </Text>
      {text ? (
        <MentionText text={text} mentions={post.mentions} style={styles.quoteBody} numberOfLines={4} />
      ) : null}
      {post.video ? (
        <FeedVideo
          uri={post.video}
          poster={post.videoPoster || post.image}
          recyclingKey={`${post.id}-q-v`}
          style={styles.quoteMedia}
        />
      ) : post.image ? (
        <FeedImage uri={post.image} variant="thumb" recyclingKey={`${post.id}-q`} style={styles.quoteMedia} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  quote: {
    marginTop: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: XColors.borderStrong,
    borderRadius: XSpacing.mediaRadius,
    padding: 12,
    overflow: 'hidden',
  },
  quoteMeta: {
    fontSize: 15,
    fontWeight: '700',
    color: XColors.textSecondary,
  },
  quoteBody: {
    marginTop: 4,
    fontSize: 15,
    lineHeight: 20,
    color: XColors.text,
  },
  quoteMedia: {
    marginTop: 8,
    width: '100%',
    height: 140,
    borderRadius: 12,
  },
});
