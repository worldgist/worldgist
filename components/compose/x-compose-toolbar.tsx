import { XColors } from '@/constants/x-ui';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

export type ComposeToolbarAction = 'media' | 'gif' | 'poll' | 'emoji' | 'schedule' | 'location';

type XComposeToolbarProps = {
  active?: Partial<Record<ComposeToolbarAction, boolean>>;
  onAction: (action: ComposeToolbarAction) => void;
};

const ACTIONS: { id: ComposeToolbarAction; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'media', icon: 'image-outline' },
  { id: 'gif', icon: 'gift-outline' },
  { id: 'poll', icon: 'stats-chart-outline' },
  { id: 'emoji', icon: 'happy-outline' },
  { id: 'schedule', icon: 'calendar-outline' },
  { id: 'location', icon: 'location-outline' },
];

export function XComposeToolbar({ active = {}, onAction }: XComposeToolbarProps) {
  return (
    <View style={styles.bar}>
      {ACTIONS.map((action) => (
        <Pressable
          key={action.id}
          onPress={() => onAction(action.id)}
          hitSlop={8}
          style={styles.btn}
          accessibilityLabel={action.id}>
          <Ionicons
            name={action.icon}
            size={22}
            color={active[action.id] ? XColors.reply : XColors.reply}
            style={active[action.id] ? styles.active : undefined}
          />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: XColors.border,
  },
  btn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: {
    opacity: 1,
  },
});
