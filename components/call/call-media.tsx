import { createElement, useEffect, useRef, type ComponentType, type CSSProperties } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { getRtcView, streamUrl, type MediaStreamLike } from '@/lib/webrtc-runtime';

type CallMediaProps = {
  stream?: MediaStreamLike | null;
  mirror?: boolean;
  muted?: boolean;
  zOrder?: number;
  style?: StyleProp<ViewStyle>;
};

function flattenDomStyle(style?: StyleProp<ViewStyle>, mirror?: boolean): CSSProperties {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const out: CSSProperties = {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  };
  for (const [key, value] of Object.entries(flat)) {
    if (value == null || key === 'transform') continue;
    (out as Record<string, unknown>)[key] = value;
  }
  if (mirror) out.transform = 'scaleX(-1)';
  return out;
}

function WebMedia({ stream, muted, mirror, style }: CallMediaProps) {
  const node = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = node.current;
    if (!el) return;
    el.srcObject = (stream as unknown as MediaStream) ?? null;
    el.muted = Boolean(muted);
    void el.play().catch(() => undefined);
    return () => {
      el.srcObject = null;
    };
  }, [muted, stream]);

  return createElement('video', {
    autoPlay: true,
    playsInline: true,
    muted: Boolean(muted),
    ref: node,
    style: flattenDomStyle(style, mirror),
  });
}

export function CallMedia({ stream, mirror, muted, style, zOrder = 0 }: CallMediaProps) {
  const RTCView = getRtcView() as
    | ComponentType<{
        streamURL: string;
        objectFit?: string;
        mirror?: boolean;
        zOrder?: number;
        style?: StyleProp<ViewStyle>;
      }>
    | null;

  if (Platform.OS === 'web') {
    if (!stream) return <View style={style} />;
    return <WebMedia stream={stream} muted={muted} mirror={mirror} style={style} />;
  }
  if (!RTCView || !stream) {
    return <View style={style} />;
  }
  return (
    <RTCView
      streamURL={streamUrl(stream)}
      objectFit="cover"
      mirror={Boolean(mirror)}
      zOrder={zOrder}
      style={style}
    />
  );
}

export function RemoteAudio({ stream }: { stream?: MediaStreamLike | null }) {
  if (Platform.OS !== 'web' || !stream) return null;
  return <WebMedia stream={stream} muted={false} />;
}
