import { ChatUi } from '@/constants/chat-ui';
import { StyleSheet, View } from 'react-native';

/** Flat Messenger-style thread background. */
export function ChatWallpaper() {
  return <View style={styles.wrap} pointerEvents="none" />;
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFill,
    backgroundColor: ChatUi.wallpaper,
  },
});
