import { ChatUi } from '@/constants/chat-ui';
import { StyleSheet, View } from 'react-native';

/** Soft WhatsApp-like wash using Worldgist purple, no logo icons. */
export function ChatWallpaper() {
  return (
    <View style={styles.wrap} pointerEvents="none">
      <View style={styles.washA} />
      <View style={styles.washB} />
      <View style={styles.doodle} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: ChatUi.wallpaper,
    overflow: 'hidden',
  },
  washA: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(123, 77, 255, 0.05)',
    top: -80,
    right: -90,
  },
  washB: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(100, 54, 232, 0.04)',
    bottom: 80,
    left: -100,
  },
  doodle: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.04,
    backgroundColor: 'transparent',
    borderWidth: 40,
    borderColor: 'rgba(100, 54, 232, 0.35)',
    transform: [{ rotate: '12deg' }, { scale: 1.4 }],
  },
});
