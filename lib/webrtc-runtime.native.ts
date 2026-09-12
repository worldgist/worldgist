import { NativeModules } from 'react-native';

export type MediaTrackLike = {
  kind: string;
  enabled: boolean;
  stop: () => void;
};

export type MediaStreamLike = {
  id?: string;
  toURL?: () => string;
  getTracks: () => MediaTrackLike[];
  getAudioTracks: () => MediaTrackLike[];
  getVideoTracks: () => MediaTrackLike[];
  addTrack?: (track: MediaTrackLike) => void;
};

type IceServer = { urls: string | string[]; username?: string; credential?: string };

type NativeWebRtc = {
  RTCPeerConnection: new (config?: { iceServers?: IceServer[] }) => RTCPeerConnection;
  mediaDevices: {
    getUserMedia: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
    setSpeakerphoneOn?: (on: boolean) => void;
  };
  RTCView: unknown;
};

let nativeModule: NativeWebRtc | null | undefined;

function loadNative(): NativeWebRtc | null {
  if (nativeModule !== undefined) return nativeModule;
  // Expo Go and any binary without the native module. Do not require() the JS
  // package first — it throws at import time and Metro still surfaces a redbox.
  if (NativeModules.WebRTCModule == null) {
    nativeModule = null;
    return null;
  }
  try {
    // Prefer Cloudflare WebRTC fork. Stock react-native-webrtc is excluded from
    // native autolinking to avoid duplicate WebRTCModulePackage.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    nativeModule = require('@cloudflare/react-native-webrtc') as NativeWebRtc;
  } catch {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      nativeModule = require('react-native-webrtc') as NativeWebRtc;
    } catch {
      nativeModule = null;
    }
  }
  return nativeModule;
}

function iceServers(): IceServer[] {
  const servers: IceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];
  const turn = (process.env.EXPO_PUBLIC_TURN_URL ?? '').trim();
  if (turn) {
    servers.push({
      urls: turn,
      username: process.env.EXPO_PUBLIC_TURN_USERNAME || undefined,
      credential: process.env.EXPO_PUBLIC_TURN_CREDENTIAL || undefined,
    });
  }
  return servers;
}

export function isWebRtcAvailable() {
  return Boolean(loadNative()?.RTCPeerConnection);
}

export function getRtcView() {
  return loadNative()?.RTCView ?? null;
}

export function createPeerConnection() {
  const Ctor = loadNative()?.RTCPeerConnection;
  if (!Ctor) throw new Error('Voice and video calls need a development build on this device.');
  return new Ctor({
    iceServers: iceServers(),
    iceCandidatePoolSize: 4,
    // @ts-expect-error unified-plan is default on modern WebRTC
    sdpSemantics: 'unified-plan',
  });
}

async function requestCallPermissions() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Camera = require('expo-camera') as {
      requestCameraPermissionsAsync?: () => Promise<unknown>;
      requestMicrophonePermissionsAsync?: () => Promise<unknown>;
    };
    await Promise.all([
      Camera.requestMicrophonePermissionsAsync?.(),
      Camera.requestCameraPermissionsAsync?.(),
    ]);
  } catch {
    // WebRTC will prompt or throw from getUserMedia
  }
}

export async function getCallMedia(video: boolean): Promise<MediaStreamLike> {
  await requestCallPermissions();
  const constraints: MediaStreamConstraints = {
    audio: { echoCancellation: true, noiseSuppression: true },
    video: video
      ? {
          facingMode: 'user',
          width: { min: 640, ideal: 1280, max: 1920 },
          height: { min: 360, ideal: 720, max: 1080 },
          frameRate: { ideal: 30, max: 30 },
        }
      : false,
  };
  const native = loadNative();
  if (native?.mediaDevices?.getUserMedia) {
    return native.mediaDevices.getUserMedia(constraints) as unknown as MediaStreamLike;
  }
  throw new Error('Camera or microphone is not available.');
}

export async function getCameraTrack(facing: 'front' | 'back'): Promise<MediaTrackLike | null> {
  const facingMode = facing === 'front' ? 'user' : 'environment';
  const stream = await getCallMedia(true);
  const track = stream.getVideoTracks()[0] ?? null;
  stream.getAudioTracks().forEach((item) => item.stop());
  if (track && 'applyConstraints' in track) {
    try {
      await (track as MediaStreamTrack).applyConstraints({
        facingMode,
        width: { min: 640, ideal: 1280, max: 1920 },
        height: { min: 360, ideal: 720, max: 1080 },
        frameRate: { ideal: 30, max: 30 },
      });
    } catch {
      // device may ignore facingMode after capture
    }
  }
  return track;
}

export function setSpeakerphone(on: boolean) {
  loadNative()?.mediaDevices?.setSpeakerphoneOn?.(on);
}

export function stopStream(stream?: MediaStreamLike | null) {
  stream?.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // already stopped
    }
  });
}

export function setStreamEnabled(stream: MediaStreamLike | null | undefined, kind: 'audio' | 'video', enabled: boolean) {
  const tracks = kind === 'audio' ? stream?.getAudioTracks() : stream?.getVideoTracks();
  tracks?.forEach((track) => {
    track.enabled = enabled;
  });
}

export function streamUrl(stream?: MediaStreamLike | null) {
  if (!stream) return '';
  if (typeof stream.toURL === 'function') return stream.toURL();
  return '';
}
