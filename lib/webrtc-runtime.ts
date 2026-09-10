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
    { urls: 'stun:stun1.l.google.com:19302' },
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
  return new Peer({ iceServers: iceServers() });
}

export async function getCallMedia(video: boolean): Promise<MediaStreamLike> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera or microphone is not available.');
  }
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
    video: video ? { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 1280 } } : false,
  }) as unknown as MediaStreamLike;
}

export async function getCameraTrack(facing: 'front' | 'back'): Promise<MediaTrackLike | null> {
  const facingMode = facing === 'front' ? 'user' : 'environment';
  const stream = await getCallMedia(true);
  const track = stream.getVideoTracks()[0] ?? null;
  stream.getAudioTracks().forEach((item) => item.stop());
  if (track && 'applyConstraints' in track) {
    try {
      await (track as MediaStreamTrack).applyConstraints({ facingMode });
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
