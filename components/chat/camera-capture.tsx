import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

type CameraCaptureProps = {
  visible: boolean;
  onClose: () => void;
  onCapture: (uri: string) => void;
  confirmLabel?: string;
};

function pickPictureSize(sizes?: string[]) {
  if (!sizes?.length) return undefined;
  const ranked = sizes
    .map((size) => {
      const [a, b] = size.split('x').map((part) => Number(part) || 0);
      return { size, pixels: a * b, short: Math.min(a, b) };
    })
    .sort((a, b) => b.pixels - a.pixels);
  return ranked.find((item) => item.short >= 1080 && item.pixels <= 8_300_000)?.size ?? ranked[0]?.size;
}

export function CameraCapture({ visible, onClose, onCapture, confirmLabel = 'Send photo' }: CameraCaptureProps) {
  const cameraRef = useRef<CameraView>(null);
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [pictureSize, setPictureSize] = useState<string | undefined>();
  const topPad =
    Math.max(insets.top, Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 0 : 0) + 22;

  useEffect(() => {
    if (!visible) {
      setPreview(null);
      setReady(false);
      return;
    }
    void requestPermission();
  }, [requestPermission, visible]);

  async function onCameraReady() {
    setReady(true);
    try {
      const sizes = await cameraRef.current?.getAvailablePictureSizesAsync();
      setPictureSize(pickPictureSize(sizes));
    } catch {
      setPictureSize(undefined);
    }
  }

  async function ensurePermission() {
    if (permission?.granted) return true;
    const result = await requestPermission();
    return result.granted;
  }

  async function snap() {
    if (busy) return;
    const ok = await ensurePermission();
    if (!ok) return;
    if (!ready) return;
    setBusy(true);
    try {
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.92 });
      if (photo?.uri) setPreview(photo.uri);
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setPreview(null);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={close}>
      <View style={styles.root}>
        <StatusBar style="light" />
        {preview ? (
          <>
            <Image source={{ uri: preview }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <SafeAreaView style={styles.overlay} edges={['bottom']}>
              <Pressable
                style={[styles.topBtn, { marginTop: topPad }]}
                onPress={() => setPreview(null)}>
                <Ionicons name="refresh" size={22} color={AuthColors.white} />
                <Text style={styles.topLabel}>Retake</Text>
              </Pressable>
              <View style={styles.bottom}>
                <Pressable style={styles.send} onPress={() => onCapture(preview)}>
                  <Text style={styles.sendText}>{confirmLabel}</Text>
                  <Ionicons name="send" size={18} color={AuthColors.white} />
                </Pressable>
              </View>
            </SafeAreaView>
          </>
        ) : (
          <>
            {permission?.granted ? (
              <CameraView
                key={facing}
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing={facing}
                mode="picture"
                autofocus="off"
                animateShutter={false}
                pictureSize={pictureSize}
                onCameraReady={() => void onCameraReady()}
              />
            ) : (
              <View style={styles.denied}>
                <Ionicons name="camera-outline" size={42} color={AuthColors.primaryMuted} />
                <Text style={styles.deniedText}>Camera access is needed to take photos.</Text>
                <Pressable style={styles.permit} onPress={() => void requestPermission()}>
                  <Text style={styles.permitText}>Allow camera</Text>
                </Pressable>
              </View>
            )}
            <SafeAreaView style={styles.overlay} edges={['bottom']}>
              <View style={[styles.topRow, { paddingTop: topPad }]}>
                <Pressable
                  style={styles.cancel}
                  onPress={close}
                  hitSlop={12}
                  accessibilityLabel="Cancel">
                  <Ionicons name="close" size={20} color={AuthColors.white} />
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={styles.circle}
                  onPress={() => {
                    setReady(false);
                    setFacing((value) => (value === 'back' ? 'front' : 'back'));
                  }}>
                  <Ionicons name="camera-reverse" size={20} color={AuthColors.white} />
                </Pressable>
              </View>
              <View style={styles.shutterRow}>
                <Pressable style={styles.shutter} onPress={() => void snap()}>
                  {busy ? <ActivityIndicator color={AuthColors.primary} /> : <View style={styles.shutterInner} />}
                </Pressable>
              </View>
            </SafeAreaView>
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.55)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cancelText: {
    color: AuthColors.white,
    fontWeight: '700',
    fontSize: 15,
  },
  topBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginHorizontal: 16,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  topLabel: {
    color: AuthColors.white,
    fontWeight: '700',
  },
  shutterRow: {
    alignItems: 'center',
    paddingBottom: 28,
  },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: AuthColors.white,
  },
  bottom: {
    padding: 20,
  },
  send: {
    height: 52,
    borderRadius: 26,
    backgroundColor: AuthColors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sendText: {
    color: AuthColors.white,
    fontWeight: '800',
    fontSize: 16,
  },
  denied: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  deniedText: {
    color: AuthColors.white,
    textAlign: 'center',
    fontSize: 15,
  },
  permit: {
    marginTop: 8,
    backgroundColor: AuthColors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
  },
  permitText: {
    color: AuthColors.white,
    fontWeight: '700',
  },
});
