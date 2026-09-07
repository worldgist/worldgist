import { AuthColors } from '@/constants/auth';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type SectionHeaderProps = {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: ReactNode;
  muted?: boolean;
};

export function SectionHeader({
  title,
  actionLabel,
  onAction,
  actionIcon,
  muted = false,
}: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <Text style={[styles.title, muted && styles.mutedTitle]}>{title}</Text>
      {actionIcon ? (
        <Pressable onPress={onAction} hitSlop={10}>
          {actionIcon}
        </Pressable>
      ) : actionLabel ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Text style={styles.action}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  mutedTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: AuthColors.lightMuted,
  },
  action: {
    fontSize: 14,
    fontWeight: '700',
    color: AuthColors.primary,
  },
});
