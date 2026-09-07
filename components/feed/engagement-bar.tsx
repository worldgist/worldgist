import { formatCount } from '@/constants/news';
import { XColors, XTypography } from '@/constants/x-ui';
import { useEngagement } from '@/context/engagement-context';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthColors } from '@/constants/auth';

type EngagementBarProps = {
  id: string;
  title: string;
  message: string;
  likes: number;
  comments: number;
  shares?: number;
  compact?: boolean;
  variant?: 'default' | 'x';
  onReply?: () => void;
  onRepost?: () => void;
};

function XAction({
  icon,
  activeIcon,
  active,
  activeColor,
  count,
  countColor,
  onPress,
  disabled,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon?: keyof typeof Ionicons.glyphMap;
  active?: boolean;
  activeColor?: string;
  count?: number;
  countColor?: string;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const color = active && activeColor ? activeColor : XColors.textSecondary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      hitSlop={6}
      style={[styles.xAction, disabled && styles.xDisabled]}>
      <Ionicons name={active && activeIcon ? activeIcon : icon} size={18} color={color} />
      {count !== undefined && count > 0 ? (
        <Text style={[styles.xCount, countColor ? { color: countColor } : null]}>
          {formatCount(count)}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function EngagementBar({
  id,
  title,
  message,
  likes,
  comments,
  shares = 0,
  compact,
  variant = 'default',
  onReply,
  onRepost,
}: EngagementBarProps) {
  const {
    isLoved,
    isLiked,
    isSaved,
    loveCount,
    likeCount,
    commentCount,
    shareCount,
    toggleLove,
    toggleLike,
    toggleSave,
    shareItem,
    openComments,
  } = useEngagement();

  const loved = isLoved(id);
  const liked = isLiked(id);
  const saved = isSaved(id);
  const icon = compact ? 16 : 18;

  if (variant === 'x') {
    const views = Math.max(likes + comments + shares, shares);
    const replies = commentCount(id, comments);
    const reposts = shareCount(id, shares);
    const hearts = likeCount(id, likes);

    return (
      <View style={styles.xRow}>
        <XAction
          icon="chatbubble-outline"
          count={replies}
          onPress={onReply ?? (() => openComments(id, title))}
        />
        <XAction icon="repeat-outline" count={reposts} onPress={onRepost} disabled={!onRepost} />
        <XAction
          icon="heart-outline"
          activeIcon="heart"
          active={liked}
          activeColor={XColors.like}
          count={hearts}
          countColor={liked ? XColors.like : undefined}
          onPress={() => toggleLike(id)}
        />
        <XAction icon="bar-chart-outline" count={views > 0 ? views : undefined} />
        <XAction
          icon="bookmark-outline"
          activeIcon="bookmark"
          active={saved}
          activeColor={XColors.bookmark}
          onPress={() => toggleSave(id)}
        />
        <XAction icon="share-outline" onPress={() => void shareItem(id, message)} />
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <Pressable onPress={() => toggleLove(id)} hitSlop={8} style={styles.action}>
        <Ionicons name={loved ? 'heart' : 'heart-outline'} size={icon} color={loved ? '#E11D48' : AuthColors.lightMuted} />
        <Text style={[styles.count, loved && styles.loveCount]}>
          {formatCount(loveCount(id, likes))}
        </Text>
      </Pressable>
      <Pressable onPress={() => toggleLike(id)} hitSlop={8} style={styles.action}>
        <Ionicons
          name={liked ? 'thumbs-up' : 'thumbs-up-outline'}
          size={icon - 1}
          color={liked ? AuthColors.primary : AuthColors.lightMuted}
        />
        <Text style={[styles.count, liked && styles.likeCount]}>{formatCount(likeCount(id, likes))}</Text>
      </Pressable>
      <Pressable onPress={() => openComments(id, title)} hitSlop={8} style={styles.action}>
        <Ionicons name="chatbubble-outline" size={icon - 1} color={AuthColors.lightMuted} />
        <Text style={styles.count}>{formatCount(commentCount(id, comments))}</Text>
      </Pressable>
      <Pressable onPress={() => void shareItem(id, message)} hitSlop={8} style={styles.action}>
        <Ionicons name="arrow-redo-outline" size={icon} color={AuthColors.lightMuted} />
        <Text style={styles.count}>{formatCount(shareCount(id, shares))}</Text>
      </Pressable>
      <View style={styles.spacer} />
      <Pressable onPress={() => toggleSave(id)} hitSlop={8}>
        <Ionicons
          name={saved ? 'bookmark' : 'bookmark-outline'}
          size={icon}
          color={saved ? AuthColors.primary : AuthColors.lightMuted}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  count: {
    fontSize: 13,
    fontWeight: '600',
    color: AuthColors.lightMuted,
  },
  loveCount: {
    color: '#E11D48',
  },
  likeCount: {
    color: AuthColors.primary,
  },
  spacer: {
    flex: 1,
  },
  xRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    maxWidth: 425,
  },
  xAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 20,
    paddingVertical: 2,
  },
  xDisabled: {
    opacity: 0.35,
  },
  xCount: {
    ...XTypography.count,
    color: XColors.textSecondary,
    marginLeft: 2,
  },
});
