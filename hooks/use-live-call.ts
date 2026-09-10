import { useAuth } from '@/context/auth-context';
import {
  answerLiveCall,
  callChannelName,
  endLiveCall,
  fetchLiveCall,
  saveCallSdp,
  type LiveCall,
} from '@/lib/live-call';
import { logError } from '@/lib/log';
import { broadcastSend, onRealtimeStatus, openSharedRealtimeChannel } from '@/lib/realtime';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  createPeerConnection,
  getCallMedia,
  getCameraTrack,
  isWebRtcAvailable,
  setSpeakerphone,
  setStreamEnabled,
  stopStream,
  type MediaStreamLike,
} from '@/lib/webrtc-runtime';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';

type Signal = {
  type: 'ready' | 'offer' | 'answer' | 'ice' | 'hangup';
  from?: string;
  sdp?: { type?: string; sdp?: string };
  candidate?: RTCIceCandidateInit;
};

export type LiveCallPhase = 'incoming' | 'ringing' | 'connecting' | 'connected' | 'ended';

const RING_MS = 45_000;

export function useLiveCallSession(options: {
  callId?: string;
  incoming: boolean;
  wantVideo: boolean;
}) {
  const { user } = useAuth();
  const myId = user?.id;
  const [call, setCall] = useState<LiveCall | null>(null);
  const [phase, setPhase] = useState<LiveCallPhase>(options.incoming ? 'incoming' : 'ringing');
  const [localStream, setLocalStream] = useState<MediaStreamLike | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStreamLike | null>(null);
  const [mediaReady, setMediaReady] = useState(isWebRtcAvailable());
  const [error, setError] = useState<string | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const localRef = useRef<MediaStreamLike | null>(null);
  const pendingOffer = useRef<string | null>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const makingOffer = useRef(false);
  const ended = useRef(false);
  const connectedAt = useRef<number | null>(null);
  const incomingRef = useRef(options.incoming);
  incomingRef.current = options.incoming;
  const videoRef = useRef(options.wantVideo);
  videoRef.current = options.wantVideo;
  const callIdRef = useRef(options.callId);
  callIdRef.current = options.callId;
  const myIdRef = useRef(myId);
  myIdRef.current = myId;

  const send = useCallback((payload: Signal) => {
    const channel = channelRef.current;
    const from = myIdRef.current;
    if (!channel || !from) return;
    void broadcastSend(channel, 'signal', { ...payload, from });
  }, []);

  const cleanupMedia = useCallback(() => {
    stopStream(localRef.current);
    localRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    const pc = pcRef.current;
    pcRef.current = null;
    if (pc) {
      try {
        pc.close();
      } catch {
        // already closed
      }
    }
  }, []);

  const finish = useCallback(
    async (status: 'ended' | 'missed' | 'declined') => {
      if (ended.current) return;
      ended.current = true;
      const callId = callIdRef.current;
      const seconds =
        connectedAt.current != null ? Math.max(0, Math.round((Date.now() - connectedAt.current) / 1000)) : 0;
      send({ type: 'hangup' });
      cleanupMedia();
      if (callId && isSupabaseConfigured) {
        try {
          await endLiveCall(callId, status, seconds);
        } catch (caught) {
          logError('api', caught, { action: 'end_call' });
        }
      }
      setPhase('ended');
    },
    [cleanupMedia, send],
  );

  const markConnected = useCallback(() => {
    connectedAt.current = connectedAt.current ?? Date.now();
    setPhase('connected');
  }, []);

  const applyRemoteSdp = useCallback(
    async (sdp: { type?: string; sdp?: string }) => {
      const pc = pcRef.current;
      if (!pc || !sdp?.sdp || !sdp.type || pc.signalingState === 'closed') return;
      await pc.setRemoteDescription({ type: sdp.type as RTCSdpType, sdp: sdp.sdp });
      if (sdp.type !== 'offer') return;
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      const local = pc.localDescription;
      const callId = callIdRef.current;
      if (local?.sdp && callId) {
        await saveCallSdp(callId, 'answer', local.sdp);
        send({ type: 'answer', sdp: { type: local.type, sdp: local.sdp } });
      }
    },
    [send],
  );

  const createOffer = useCallback(async () => {
    const pc = pcRef.current;
    const callId = callIdRef.current;
    if (!pc || !callId || makingOffer.current || pc.signalingState !== 'stable') return;
    makingOffer.current = true;
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      const local = pc.localDescription;
      if (local?.sdp) {
        await saveCallSdp(callId, 'offer', local.sdp);
        send({ type: 'offer', sdp: { type: local.type, sdp: local.sdp } });
      }
    } finally {
      makingOffer.current = false;
    }
  }, [send]);

  const attachPeer = useCallback(
    async (video: boolean) => {
      if (!isWebRtcAvailable()) {
        setMediaReady(false);
        setError('Use a development build for live voice and video on this device.');
        return null;
      }
      stopStream(localRef.current);
      const stream = await getCallMedia(video);
      localRef.current = stream;
      setLocalStream(stream);
      setMediaReady(true);
      const pc = createPeerConnection();
      pcRef.current = pc;
      stream.getTracks().forEach((track) => {
        pc.addTrack(track as unknown as MediaStreamTrack, stream as unknown as MediaStream);
      });
      setSpeakerphone(video);
      const queued = pendingIce.current;
      pendingIce.current = [];
      queued.forEach((candidate) => {
        void pc.addIceCandidate(candidate).catch(() => undefined);
      });
      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        const json = (
          'toJSON' in event.candidate ? event.candidate.toJSON() : event.candidate
        ) as RTCIceCandidateInit;
        send({ type: 'ice', candidate: json });
      };
      pc.ontrack = (event) => {
        const inbound = (event.streams[0] ?? null) as unknown as MediaStreamLike | null;
        if (inbound) setRemoteStream(inbound);
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') markConnected();
        if (pc.connectionState === 'failed') void finish('ended');
      };
      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
          markConnected();
        }
      };
      return pc;
    },
    [finish, markConnected, send],
  );

  useEffect(() => {
    const callId = options.callId;
    if (!isSupabaseConfigured || !callId || !myId) return;
    ended.current = false;
    connectedAt.current = null;
    pendingOffer.current = null;
    pendingIce.current = [];
    let alive = true;

    void fetchLiveCall(callId).then((row) => {
      if (!alive || !row) return;
      setCall(row);
      if (row.offerSdp) pendingOffer.current = row.offerSdp;
      if (row.status === 'ended' || row.status === 'missed' || row.status === 'declined') {
        ended.current = true;
        setPhase('ended');
      }
    });

    const channel = openSharedRealtimeChannel(callChannelName(callId), {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;
    channel
      .on('broadcast', { event: 'signal' }, (payload) => {
        const data = payload.payload as Signal;
        if (!data?.type || data.from === myIdRef.current) return;
        if (data.type === 'hangup') {
          void finish(connectedAt.current ? 'ended' : incomingRef.current ? 'missed' : 'missed');
          return;
        }
        if (data.type === 'offer' && data.sdp?.sdp) {
          pendingOffer.current = data.sdp.sdp;
          if (pcRef.current) void applyRemoteSdp(data.sdp);
        }
        if (data.type === 'answer' && data.sdp) void applyRemoteSdp(data.sdp);
        if (data.type === 'ice' && data.candidate) {
          if (pcRef.current) {
            void pcRef.current.addIceCandidate(data.candidate).catch(() => undefined);
          } else {
            pendingIce.current.push(data.candidate);
          }
        }
        if (data.type === 'ready' && !incomingRef.current) {
          void createOffer();
        }
      })
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'calls', filter: `id=eq.${callId}` },
        (payload) => {
          const next = payload.new as {
            status?: string;
            offer_sdp?: string | null;
            answer_sdp?: string | null;
          };
          if (next.status === 'ended' || next.status === 'missed' || next.status === 'declined') {
            if (!ended.current) {
              ended.current = true;
              cleanupMedia();
              setPhase('ended');
            }
            return;
          }
          if (next.status === 'accepted' && !incomingRef.current) {
            setPhase((current) => (current === 'ringing' ? 'connecting' : current));
            void createOffer();
          }
          if (next.offer_sdp) {
            pendingOffer.current = next.offer_sdp;
            if (pcRef.current && incomingRef.current) {
              void applyRemoteSdp({ type: 'offer', sdp: next.offer_sdp });
            }
          }
          if (next.answer_sdp && pcRef.current && !incomingRef.current) {
            void applyRemoteSdp({ type: 'answer', sdp: next.answer_sdp });
          }
        },
      )
      .subscribe((status, err) => {
        onRealtimeStatus('call')(status, err);
        if (status !== 'SUBSCRIBED' || incomingRef.current) return;
        void (async () => {
          try {
            const pc = await attachPeer(videoRef.current);
            if (!pc) return;
            setPhase('ringing');
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'Could not start the call.');
          }
        })();
      });

    const ringTimer = options.incoming
      ? undefined
      : setTimeout(() => {
          if (!ended.current && !connectedAt.current) void finish('missed');
        }, RING_MS);

    return () => {
      alive = false;
      if (ringTimer) clearTimeout(ringTimer);
      channelRef.current = null;
      void supabase.removeChannel(channel);
      if (!ended.current) cleanupMedia();
    };
  }, [applyRemoteSdp, attachPeer, cleanupMedia, createOffer, finish, markConnected, myId, options.callId, options.incoming, send]);

  const accept = useCallback(
    async (asVideo = videoRef.current) => {
      const callId = callIdRef.current;
      if (!callId) return;
      setPhase('connecting');
      try {
        const pc = await attachPeer(asVideo);
        if (!pc) return;
        await answerLiveCall(callId);
        send({ type: 'ready' });
        const offer = pendingOffer.current ?? (await fetchLiveCall(callId))?.offerSdp;
        if (offer) await applyRemoteSdp({ type: 'offer', sdp: offer });
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Could not join that call.');
        setPhase('ended');
      }
    },
    [applyRemoteSdp, attachPeer, send],
  );

  const setMuted = useCallback((muted: boolean) => {
    setStreamEnabled(localRef.current, 'audio', !muted);
  }, []);

  const setCameraEnabled = useCallback((on: boolean) => {
    setStreamEnabled(localRef.current, 'video', on);
  }, []);

  const setSpeaker = useCallback((on: boolean) => {
    setSpeakerphone(on);
  }, []);

  const flipCamera = useCallback(async (facing: 'front' | 'back') => {
    const pc = pcRef.current;
    if (!pc) return;
    try {
      const track = await getCameraTrack(facing);
      if (!track) return;
      const sender = pc.getSenders().find((item) => item.track?.kind === 'video');
      if (sender) await sender.replaceTrack(track as unknown as MediaStreamTrack);
      const previous = localRef.current?.getVideoTracks() ?? [];
      previous.forEach((item) => item.stop());
      localRef.current?.addTrack?.(track);
      setLocalStream(localRef.current);
    } catch (caught) {
      logError('api', caught, { action: 'flip_camera' });
    }
  }, []);

  const enableVideo = useCallback(async () => {
    if (localRef.current?.getVideoTracks().length) {
      setStreamEnabled(localRef.current, 'video', true);
      return;
    }
    try {
      const extra = await getCallMedia(true);
      const track = extra.getVideoTracks()[0];
      if (!track || !pcRef.current) return;
      pcRef.current.addTrack(track as unknown as MediaStreamTrack, extra as unknown as MediaStream);
      extra.getAudioTracks().forEach((item) => item.stop());
      localRef.current?.addTrack?.(track);
      setLocalStream(localRef.current);
      if (pcRef.current.signalingState === 'stable') await createOffer();
    } catch (caught) {
      logError('api', caught, { action: 'enable_video' });
    }
  }, [createOffer]);

  const decline = useCallback(() => {
    void finish('declined');
  }, [finish]);

  const hangUp = useCallback(() => {
    void finish(connectedAt.current ? 'ended' : incomingRef.current ? 'declined' : 'missed');
  }, [finish]);

  return {
    call,
    phase,
    error,
    mediaReady,
    localStream,
    remoteStream,
    accept,
    decline,
    hangUp,
    setMuted,
    setCameraEnabled,
    setSpeaker,
    flipCamera,
    enableVideo,
  };
}
