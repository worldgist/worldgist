import { Avatar } from '@/components/chat/avatar';
import { BrandLogo } from '@/components/brand-logo';
import { BellButton } from '@/components/notifications/bell-button';
import { XColors } from '@/constants/x-ui';
import { useProfile } from '@/context/profile-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

type FeedHeaderProps = {
  searching: boolean;
  onToggleSearch: () => void;
};

export function FeedHeader({ searching, onToggleSearch }: FeedHeaderProps) {
  const { profile } = useProfile();

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => router.navigate('/(tabs)/profile')}
        style={styles.avatarBtn}
        accessibilityLabel="Open profile">
        <Avatar
          initials={profile.initials}
          color={profile.color}
          size={32}
          uri={profile.avatarUri}
          verified={profile.verified}
        />
      </Pressable>

      <View style={styles.logoWrap} pointerEvents="none">
        <BrandLogo size="xs" />
      </View>

      <View style={styles.actions}>
        <Pressable hitSlop={10} style={styles.iconBtn} onPress={onToggleSearch} accessibilityLabel="Search">
          <Ionicons
            name={searching ? 'close' : 'search-outline'}
            size={22}
            color={XColors.text}
          />
        </Pressable>
        <BellButton color={XColors.text} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 6,
    backgroundColor: XColors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  avatarBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  iconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
