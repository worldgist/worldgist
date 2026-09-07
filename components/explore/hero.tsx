import { GlobeMark } from '@/components/explore/globe-mark';
import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type HeroBannerProps = {
  onTrending: () => void;
};

export function ExploreHero({ onTrending }: HeroBannerProps) {
  return (
    <LinearGradient
      colors={['#9B6DFF', '#7B4DFF', '#5B21B6']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.banner}>
      <View style={styles.copy}>
        <Text style={styles.title}>Stay informed.{'\n'}Stay inspired.</Text>
        <Text style={styles.sub}>Discover stories, people and ideas that matter to you.</Text>
        <Pressable onPress={onTrending} style={styles.cta}>
          <Ionicons name="compass" size={16} color={AuthColors.primary} />
          <Text style={styles.ctaText}>See what's trending</Text>
        </Pressable>
      </View>
      <GlobeMark />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginHorizontal: 20,
    marginTop: 8,
    borderRadius: 24,
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  copy: {
    flex: 1,
    paddingRight: 4,
  },
  title: {
    color: AuthColors.white,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
  },
  sub: {
    marginTop: 8,
    color: 'rgba(255,255,255,0.86)',
    fontSize: 13,
    lineHeight: 18,
  },
  cta: {
    marginTop: 14,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AuthColors.white,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 17,
  },
  ctaText: {
    color: AuthColors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
});
