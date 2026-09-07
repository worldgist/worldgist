import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type MediaViewerProps = {
  message: {
    uri?: string;
    type?: string;
    text?: string;
    fileName?: string;
    fileText?: string;
  } | null;
  onClose: () => void;
};

function VideoPlayerView({ uri }: { uri: string }) {
  const player = useVideoPlayer({ uri }, (instance) => {
    instance.loop = true;
    instance.muted = false;
    instance.play();
  });

  return <VideoView player={player} style={styles.video} nativeControls contentFit="contain" />;
}

export function MediaViewer({ message, onClose }: MediaViewerProps) {
  if (!message || (!message.uri && !message.fileText)) return null;
  const isFile = message.type === 'file';
  const title =
    message.fileName ||
    message.text ||
    (message.type === 'video' ? 'Video' : message.type === 'file' ? 'Document' : 'Photo');

  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <View style={[styles.root, isFile && styles.rootDoc]}>
        <StatusBar style={isFile ? 'dark' : 'light'} />
        {message.type === 'video' && message.uri ? (
          <VideoPlayerView uri={message.uri} />
        ) : isFile ? (
          <SafeAreaView style={styles.docSafe} edges={['top', 'bottom']}>
            <View style={styles.docBar}>
              <Pressable style={styles.docClose} onPress={onClose}>
                <Ionicons name="close" size={22} color={AuthColors.lightText} />
              </Pressable>
              <Text style={styles.docTitle} numberOfLines={1}>
                {title}
              </Text>
              <View style={styles.docClose} />
            </View>
            <ScrollView contentContainerStyle={styles.docScroll}>
              <Text style={styles.docText}>
                {message.fileText?.trim() || 'This document cannot be previewed here.'}
              </Text>
            </ScrollView>
          </SafeAreaView>
        ) : (
          <Image source={{ uri: message.uri }} style={styles.image} contentFit="contain" />
        )}
        {!isFile ? (
          <SafeAreaView style={styles.top} edges={['top']}>
            <Pressable style={styles.close} onPress={onClose}>
              <Ionicons name="close" size={22} color={AuthColors.white} />
            </Pressable>
            <Text style={styles.caption} numberOfLines={1}>
              {title}
            </Text>
          </SafeAreaView>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  video: {
    width: '100%',
    height: '70%',
  },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    flex: 1,
    color: AuthColors.white,
    fontWeight: '700',
  },
  rootDoc: {
    backgroundColor: AuthColors.white,
    justifyContent: 'flex-start',
  },
  docSafe: {
    flex: 1,
    backgroundColor: AuthColors.white,
  },
  docBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
  },
  docClose: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  docScroll: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    paddingBottom: 40,
  },
  docText: {
    fontSize: 16,
    lineHeight: 26,
    color: AuthColors.lightText,
  },
});
