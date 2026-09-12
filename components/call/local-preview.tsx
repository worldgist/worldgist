import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { CURRENT_USER } from '@/constants/chats';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { useEffect } from 'react';
import { Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

type LocalPreviewProps = {
  cameraOn: boolean;
  muted: boolean;
  facing: CameraType;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
};

export function LocalPreview({ cameraOn, muted, facing, style, compact }: LocalPreviewProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const nativeCamera = Platform.OS !== 'web';

  useEffect(() => {
    if (!nativeCamera) return;
    if (cameraOn && permission && !permission.granted) {
      void requestPermission();
    }
  }, [cameraOn, nativeCamera, permission, requestPermission]);

  const showCamera = nativeCamera && cameraOn && permission?.granted;

  return (
    <View style={[styles.frame, compact && styles.compact, style]}>
      {showCamera ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing={facing}
          mute={muted}
          mirror={facing === 'front'}
          mode="video"
          autofocus="off"
          videoQuality="1080p"
        />
      ) : (
        <View style={styles.fallback}>
          <Avatar initials={CURRENT_USER.initials} color={CURRENT_USER.color} size={compact ? 42 : 72} />
          <Text style={styles.fallbackText}>
            {cameraOn ? (nativeCamera ? 'Camera unavailable' : 'Starting camera…') : 'Camera off'}
          </Text>
        </View>
      )}
      {muted ? (
        <View style={styles.muteChip}>
          <Text style={styles.muteText}>Muted</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    backgroundColor: '#120C1C',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  compact: {
    width: 156,
    height: 208,
    borderRadius: 16,
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2A1F3D',
  },
  fallbackText: {
    fontSize: 11,
    color: AuthColors.primaryMuted,
    fontWeight: '600',
  },
  muteChip: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  muteText: {
    color: AuthColors.white,
    fontSize: 10,
    fontWeight: '700',
  },
});
