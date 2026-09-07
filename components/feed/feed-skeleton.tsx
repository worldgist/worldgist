import { XColors, XSpacing } from '@/constants/x-ui';
import { View, StyleSheet } from 'react-native';

function Block({ style }: { style?: object }) {
  return <View style={[styles.block, style]} />;
}

function CardSkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Block style={styles.avatar} />
        <View style={styles.meta}>
          <Block style={styles.name} />
          <Block style={styles.lineMeta} />
        </View>
      </View>
      <Block style={styles.line} />
      <Block style={[styles.line, styles.lineShort]} />
      <Block style={styles.hero} />
      <View style={styles.actions}>
        <Block style={styles.action} />
        <Block style={styles.action} />
        <Block style={styles.action} />
        <Block style={styles.action} />
      </View>
    </View>
  );
}

export function FeedSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View>
      {Array.from({ length: count }, (_, index) => (
        <CardSkeleton key={index} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: XSpacing.screenPadding,
    paddingVertical: XSpacing.rowPaddingV,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  header: {
    flexDirection: 'row',
    gap: 12,
  },
  avatar: {
    width: XSpacing.avatarSize,
    height: XSpacing.avatarSize,
    borderRadius: XSpacing.avatarSize / 2,
  },
  meta: {
    flex: 1,
    gap: 8,
    paddingTop: 4,
  },
  name: {
    width: '36%',
    height: 14,
    borderRadius: 7,
  },
  lineMeta: {
    width: '52%',
    height: 12,
    borderRadius: 6,
  },
  line: {
    marginTop: 12,
    marginLeft: 52,
    height: 14,
    borderRadius: 7,
  },
  lineShort: {
    width: '75%',
    marginTop: 8,
  },
  hero: {
    marginTop: 12,
    marginLeft: 52,
    height: 180,
    borderRadius: XSpacing.mediaRadius,
  },
  actions: {
    marginTop: 12,
    marginLeft: 52,
    flexDirection: 'row',
    justifyContent: 'space-between',
    maxWidth: 320,
  },
  action: {
    width: 36,
    height: 14,
    borderRadius: 7,
  },
  block: {
    backgroundColor: XColors.skeleton,
  },
});
