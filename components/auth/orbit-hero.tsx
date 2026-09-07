import { AuthColors } from '@/constants/auth';
import { webShadow } from '@/lib/shadow';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

type OrbitHeroProps = {
  theme?: 'dark' | 'light';
  compact?: boolean;
};

const AVATARS = ['#F59E0B', '#38BDF8', '#FB7185', '#A3E635'];

export function OrbitHero({ theme = 'dark', compact = false }: OrbitHeroProps) {
  const size = compact ? 168 : 210;
  const globe = compact ? 78 : 96;
  const ring = compact ? 138 : 168;

  return (
    <View style={[styles.stage, { height: size, width: size }]}>
      <View
        style={[
          styles.ring,
          {
            width: ring,
            height: ring,
            borderRadius: ring / 2,
            borderColor: theme === 'dark' ? 'rgba(123, 77, 255, 0.45)' : 'rgba(123, 77, 255, 0.28)',
          },
        ]}
      />
      <View
        style={[
          styles.globe,
          {
            width: globe,
            height: globe,
            borderRadius: globe / 2,
          },
        ]}>
        <View style={styles.meridian} />
        <View style={[styles.meridian, styles.meridianTilt]} />
        <View style={styles.equator} />
        <Ionicons name="globe-outline" size={compact ? 36 : 44} color="rgba(255,255,255,0.95)" />
      </View>

      <View style={[styles.avatar, styles.avatarTL, { backgroundColor: AVATARS[0] }]}>
        <Ionicons name="person" size={12} color={AuthColors.white} />
      </View>
      <View style={[styles.avatar, styles.avatarTR, { backgroundColor: AVATARS[1] }]}>
        <Ionicons name="person" size={12} color={AuthColors.white} />
      </View>
      <View style={[styles.avatar, styles.avatarBL, { backgroundColor: AVATARS[2] }]}>
        <Ionicons name="person" size={12} color={AuthColors.white} />
      </View>
      <View style={[styles.avatar, styles.avatarBR, { backgroundColor: AVATARS[3] }]}>
        <Ionicons name="person" size={12} color={AuthColors.white} />
      </View>

      <View style={[styles.badge, styles.heart]}>
        <Ionicons name="heart" size={14} color="#F43F5E" />
      </View>
      <View style={[styles.badge, styles.like]}>
        <Ionicons name="thumbs-up" size={13} color={AuthColors.primary} />
      </View>
      <View style={[styles.badge, styles.chat]}>
        <Ionicons name="chatbubble" size={12} color={AuthColors.primary} />
      </View>
      <View style={[styles.badge, compact ? styles.hashCompact : styles.hash]}>
        <FontAwesome name="hashtag" size={12} color={AuthColors.primary} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  globe: {
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...webShadow(AuthColors.primary, 8, 18, 0.45, 8),
  },
  meridian: {
    position: 'absolute',
    width: '62%',
    height: '100%',
    borderColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1.2,
    borderRadius: 999,
  },
  meridianTilt: {
    transform: [{ rotate: '28deg' }],
  },
  equator: {
    position: 'absolute',
    width: '100%',
    height: '38%',
    borderColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1.2,
    borderRadius: 999,
  },
  avatar: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: AuthColors.white,
  },
  avatarTL: { top: 18, left: 22 },
  avatarTR: { top: 10, right: 28 },
  avatarBL: { bottom: 22, left: 16 },
  avatarBR: { bottom: 16, right: 20 },
  badge: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...webShadow('#000', 2, 6, 0.12, 3),
  },
  heart: { top: 46, right: 8 },
  like: { bottom: 48, left: 4 },
  chat: { top: 58, left: 6 },
  hash: { bottom: 42, right: 6 },
  hashCompact: { bottom: 36, right: 4 },
});
