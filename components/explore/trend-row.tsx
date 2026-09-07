import { XColors, XTypography } from '@/constants/x-ui';
import type { ExploreTrend } from '@/constants/explore-search';
import { trendPostsLabel } from '@/constants/explore-search';
import { Ionicons } from '@expo/vector-icons';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

type TrendRowProps = {
  trend: ExploreTrend;
  onPress: () => void;
};

export function TrendRow({ trend, onPress }: TrendRowProps) {
  function openMenu() {
    Alert.alert(trend.title, undefined, [
      { text: 'Not interested in this', onPress: () => undefined },
      { text: 'This trend is harmful or spammy', style: 'destructive', onPress: () => undefined },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.copy}>
        <Text style={styles.category}>{trend.category}</Text>
        <Text style={styles.title}>{trend.title}</Text>
        <Text style={styles.meta}>{trendPostsLabel(trend.posts)}</Text>
      </View>
      <Pressable
        onPress={(event) => {
          event.stopPropagation();
          openMenu();
        }}
        hitSlop={10}
        style={styles.menu}>
        <Ionicons name="ellipsis-horizontal" size={16} color={XColors.textSecondary} />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  pressed: {
    backgroundColor: 'rgba(15, 20, 25, 0.03)',
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  category: {
    fontSize: 13,
    color: XColors.textSecondary,
  },
  title: {
    marginTop: 2,
    ...XTypography.name,
    color: XColors.text,
  },
  meta: {
    marginTop: 4,
    fontSize: 13,
    color: XColors.textSecondary,
  },
  menu: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
});
