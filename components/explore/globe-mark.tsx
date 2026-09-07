import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

export function GlobeMark() {
  return (
    <View style={styles.wrap}>
      <View style={[styles.orbit, styles.orbitA]} />
      <View style={[styles.orbit, styles.orbitB]} />
      <LinearGradient colors={['#C4B5FD', '#7B4DFF', '#4C1D95']} style={styles.globe}>
        <View style={styles.shine} />
        <View style={[styles.meridian, { left: 18 }]} />
        <View style={[styles.meridian, { left: 30 }]} />
        <View style={[styles.parallel, { top: 16 }]} />
        <View style={[styles.parallel, { top: 28 }]} />
      </LinearGradient>
      <View style={[styles.satellite, styles.satA]} />
      <View style={[styles.satellite, styles.satB]} />
      <View style={[styles.satellite, styles.satC]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 118,
    height: 118,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbit: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: 999,
  },
  orbitA: {
    width: 108,
    height: 56,
    transform: [{ rotate: '-18deg' }],
  },
  orbitB: {
    width: 92,
    height: 92,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  globe: {
    width: 72,
    height: 72,
    borderRadius: 36,
    overflow: 'hidden',
  },
  shine: {
    position: 'absolute',
    top: 8,
    left: 10,
    width: 22,
    height: 16,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  meridian: {
    position: 'absolute',
    top: 6,
    width: 1.5,
    height: 60,
    backgroundColor: 'rgba(255,255,255,0.28)',
    borderRadius: 1,
  },
  parallel: {
    position: 'absolute',
    left: 8,
    right: 8,
    height: 1.5,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  satellite: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#F5F3FF',
  },
  satA: {
    top: 10,
    right: 18,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#DDD6FE',
  },
  satB: {
    bottom: 22,
    left: 8,
    backgroundColor: '#A78BFA',
  },
  satC: {
    top: 36,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
