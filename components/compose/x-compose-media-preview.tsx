import { InlineVideo } from '@/components/media/inline-video';
import { XColors, XSpacing } from '@/constants/x-ui';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

export type ComposeMediaItem = {
  type: 'image' | 'video';
  uri: string;
  fileName?: string;
};

type XComposeMediaPreviewProps = {
  items: ComposeMediaItem[];
  onRemove: (uri: string) => void;
};

function MediaCell({
  item,
  onRemove,
  style,
}: {
  item: ComposeMediaItem;
  onRemove: (uri: string) => void;
  style?: object;
}) {
  return (
    <View style={[styles.cell, style]}>
      {item.type === 'image' ? (
        <Image source={{ uri: item.uri }} style={styles.media} contentFit="cover" />
      ) : (
        <InlineVideo uri={item.uri} style={styles.media} compact autoPlay={false} />
      )}
      {item.type === 'video' ? (
        <View style={styles.videoBadge}>
          <Ionicons name="play" size={14} color={XColors.background} />
        </View>
      ) : null}
      <Pressable onPress={() => onRemove(item.uri)} style={styles.remove} hitSlop={6}>
        <Ionicons name="close" size={14} color={XColors.background} />
      </Pressable>
    </View>
  );
}

export function XComposeMediaPreview({ items, onRemove }: XComposeMediaPreviewProps) {
  if (!items.length) return null;

  if (items.length === 1) {
    return (
      <View style={styles.wrap}>
        <MediaCell item={items[0]} onRemove={onRemove} style={styles.cellOne} />
      </View>
    );
  }

  if (items.length === 2) {
    return (
      <View style={[styles.wrap, styles.grid]}>
        {items.map((item) => (
          <MediaCell key={item.uri} item={item} onRemove={onRemove} style={styles.cellHalf} />
        ))}
      </View>
    );
  }

  if (items.length === 3) {
    return (
      <View style={[styles.wrap, styles.grid, styles.gridThree]}>
        <MediaCell item={items[0]} onRemove={onRemove} style={styles.cellThreeLeft} />
        <View style={styles.cellThreeRight}>
          <MediaCell item={items[1]} onRemove={onRemove} style={styles.cellThreeRightItem} />
          <MediaCell item={items[2]} onRemove={onRemove} style={styles.cellThreeRightItem} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, styles.grid]}>
      {items.slice(0, 4).map((item) => (
        <MediaCell key={item.uri} item={item} onRemove={onRemove} style={styles.cellHalf} />
      ))}
    </View>
  );
}

const GAP = 4;
const styles = StyleSheet.create({
  wrap: {
    marginTop: 12,
    borderRadius: XSpacing.mediaRadius,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: XColors.borderStrong,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    padding: GAP,
    backgroundColor: XColors.border,
  },
  gridThree: {
    flexWrap: 'nowrap',
    height: 220,
  },
  cell: {
    overflow: 'hidden',
    backgroundColor: XColors.skeleton,
    position: 'relative',
  },
  cellOne: {
    width: '100%',
    height: 220,
  },
  cellHalf: {
    width: '49%',
    height: 140,
  },
  cellThreeLeft: {
    flex: 1,
    height: '100%',
  },
  cellThreeRight: {
    flex: 1,
    gap: GAP,
  },
  cellThreeRightItem: {
    flex: 1,
  },
  media: {
    width: '100%',
    height: '100%',
  },
  videoBadge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(15, 20, 25, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  remove: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(15, 20, 25, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
