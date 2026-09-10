import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { useProfile } from '@/context/profile-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type HomeHeaderProps = {
  searching?: boolean;
  onToggleSearch: () => void;
};

export function HomeHeader({ searching = false, onToggleSearch }: HomeHeaderProps) {
  const { profile } = useProfile();

  return (
    <View style={styles.wrap}>
      <View style={styles.brand}>
        <Text style={styles.brandTitle}>
          World<Text style={styles.brandAccent}>gist</Text>
        </Text>
        <Text style={styles.tagline}>Connect Share Belong</Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          style={styles.circleBtn}
          onPress={onToggleSearch}
          accessibilityLabel={searching ? 'Close search' : 'Search'}>
          <Ionicons
            name={searching ? 'close' : 'search'}
            size={22}
            color={AuthColors.lightText}
            style={styles.searchIcon}
          />
        </Pressable>

        <Pressable
          onPress={() => router.navigate('/(tabs)/profile')}
          style={styles.avatarBtn}
          accessibilityLabel="Open profile">
          <Avatar
            initials={profile.initials}
            color={profile.color}
            size={34}
            uri={profile.avatarUri}
            online
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 10,
    backgroundColor: AuthColors.white,
  },
  brand: {
    flexShrink: 1,
    paddingRight: 8,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: AuthColors.lightText,
    letterSpacing: -0.4,
  },
  brandAccent: {
    color: AuthColors.primary,
  },
  tagline: {
    marginTop: 1,
    fontSize: 11,
    fontWeight: '500',
    color: AuthColors.lightMuted,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AuthColors.lightFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchIcon: {
    fontWeight: '800',
  },
  avatarBtn: {
    marginLeft: 2,
  },
});
