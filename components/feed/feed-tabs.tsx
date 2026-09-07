import { FEED_TABS, type FeedTab } from '@/constants/feed';
import { XColors, XTypography } from '@/constants/x-ui';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type FeedTabsProps = {
  active: FeedTab;
  onChange: (tab: FeedTab) => void;
};

export function FeedTabs({ active, onChange }: FeedTabsProps) {
  return (
    <View style={styles.wrap}>
      {FEED_TABS.map((item) => {
        const on = active === item.id;
        return (
          <Pressable
            key={item.id}
            onPress={() => onChange(item.id)}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}>
            <Text style={[styles.label, on && styles.labelOn]}>{item.label}</Text>
            <View style={styles.indicatorSlot}>
              {on ? <View style={styles.indicator} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: XColors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 0,
  },
  label: {
    ...XTypography.tab,
    color: XColors.textSecondary,
  },
  labelOn: {
    color: XColors.text,
  },
  indicatorSlot: {
    height: 4,
    marginTop: 12,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  indicator: {
    width: 56,
    height: 4,
    borderRadius: 2,
    backgroundColor: XColors.text,
  },
});
