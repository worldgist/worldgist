import { FeedImage } from '@/components/media/feed-image';
import type { NewsPost } from '@/constants/news';
import { filterProfileMedia, postMediaPreview } from '@/lib/post-media';
import { XColors } from '@/constants/x-ui';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'photos', label: 'Photos' },
  { id: 'videos', label: 'Videos' },
] as const;

type MediaFilter = (typeof FILTERS)[number]['id'];

type ProfileMediaGridProps = {
  posts: NewsPost[];
  onOpenPost: (postId: string) => void;
  onLoadMore?: () => void;
  loadingMore?: boolean;
  hasMore?: boolean;
  compact?: boolean;
};

export function ProfileMediaGrid({
  posts,
  onOpenPost,
  onLoadMore,
  loadingMore,
  hasMore,
  compact,
}: ProfileMediaGridProps) {
  const [filter, setFilter] = useState<MediaFilter>('all');

  const items = useMemo(() => {
    const next = filterProfileMedia(posts, compact ? 'all' : filter);
    return compact ? next.slice(0, 3) : next;
  }, [compact, filter, posts]);

  if (!posts.length) {
    return compact ? null : <Text style={styles.empty}>No photos or videos yet.</Text>;
  }

  return (
    <View style={styles.wrap}>
      {compact ? null : (
      <View style={styles.filters}>
        {FILTERS.map((item) => {
          const active = filter === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setFilter(item.id)}
              style={[styles.filterChip, active && styles.filterChipOn]}>
              <Text style={[styles.filterText, active && styles.filterTextOn]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      )}

      {items.length ? (
        <View style={styles.grid}>
          {items.map((post) => {
            const media = postMediaPreview(post);
            if (!media) return null;
            return (
              <Pressable
                key={post.id}
                style={styles.cell}
                onPress={() => onOpenPost(post.id)}
                accessibilityLabel={media.type === 'video' ? 'Open video post' : 'Open photo post'}>
                <FeedImage
                  uri={media.thumbUri}
                  variant="thumb"
                  recyclingKey={`profile-media-${post.id}`}
                  style={styles.thumb}
                  priority="normal"
                />
                {media.type === 'video' ? (
                  <>
                    <View style={styles.videoDim} pointerEvents="none" />
                    <View style={styles.playBadge} pointerEvents="none">
                      <Ionicons name="play" size={14} color={XColors.background} />
                    </View>
                  </>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text style={styles.empty}>
          {filter === 'photos' ? 'No photos yet.' : filter === 'videos' ? 'No videos yet.' : 'No media yet.'}
        </Text>
      )}

      {hasMore && onLoadMore && !compact ? (
        <Pressable style={styles.loadMore} disabled={loadingMore} onPress={onLoadMore}>
          {loadingMore ? (
            <ActivityIndicator color={XColors.textSecondary} />
          ) : (
            <Text style={styles.loadMoreText}>Show more</Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingTop: 2,
  },
  filters: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: XColors.borderStrong,
    backgroundColor: XColors.background,
  },
  filterChipOn: {
    backgroundColor: XColors.text,
    borderColor: XColors.text,
  },
  filterText: {
    fontSize: 14,
    fontWeight: '700',
    color: XColors.text,
  },
  filterTextOn: {
    color: XColors.background,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
  },
  cell: {
    width: '33.1%',
    aspectRatio: 1,
    backgroundColor: XColors.border,
    overflow: 'hidden',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  videoDim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 20, 25, 0.12)',
  },
  playBadge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 20, 25, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  loadMore: {
    paddingVertical: 18,
    alignItems: 'center',
  },
  loadMoreText: {
    fontSize: 14,
    fontWeight: '700',
    color: XColors.reply,
  },
  empty: {
    textAlign: 'center',
    color: XColors.textSecondary,
    fontSize: 15,
    lineHeight: 20,
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
});
