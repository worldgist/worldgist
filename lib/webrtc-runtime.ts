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
  const peer =
    typeof globalThis !== 'undefined'
      ? (globalThis as { RTCPeerConnection?: unknown }).RTCPeerConnection
      : undefined;
  return (
    typeof peer === 'function' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

export function getRtcView() {
  return null;
}

export function createPeerConnection() {
  const Peer =
    typeof globalThis !== 'undefined'
      ? (globalThis as { RTCPeerConnection?: typeof RTCPeerConnection }).RTCPeerConnection
      : undefined;
  if (typeof Peer !== 'function') {
    throw new Error('Voice and video calls are not available in this browser.');
  }
  return new Peer({ iceServers: iceServers(), iceCandidatePoolSize: 4 });
}

export async function getCallMedia(video: boolean): Promise<MediaStreamLike> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera or microphone is not available.');
  }
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
    video: video
      ? {
          facingMode: 'user',
          width: { min: 640, ideal: 1280, max: 1920 },
          height: { min: 360, ideal: 720, max: 1080 },
          frameRate: { ideal: 30, max: 30 },
        }
      : false,
  }) as unknown as MediaStreamLike;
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

export function setSpeakerphone(_on: boolean) {
  // Web uses the device’s default output.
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
