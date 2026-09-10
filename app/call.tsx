import { CallControl } from '@/components/call/call-control';
import { CallMedia, RemoteAudio } from '@/components/call/call-media';
import { LocalPreview } from '@/components/call/local-preview';
import { PulseAvatar } from '@/components/call/pulse-avatar';
import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { CHATS } from '@/constants/chats';
import { useCallLog } from '@/context/call-log-context';
import { useLiveCallSession } from '@/hooks/use-live-call';
import { callOutcome } from '@/lib/call-format';
import { isLivePostId } from '@/lib/post-id';
import { routeParamId } from '@/lib/open-account';
import { isWebRtcAvailable } from '@/lib/webrtc-runtime';
import { Ionicons } from '@expo/vector-icons';
import type { CameraType } from 'expo-camera';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Phase = 'incoming' | 'ringing' | 'connecting' | 'connected' | 'ended';

function formatTime(seconds: number) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export default function CallScreen() {
  useKeepAwake();
  const params = useLocalSearchParams<{
    name?: string;
    initials?: string;
    color?: string;
    video?: string;
    group?: string;
    incoming?: string;
    chatId?: string;
    callId?: string;
    avatar?: string;
  }>();

  const name = routeParamId(params.name) || 'Worldgist';
  const initials = routeParamId(params.initials) || 'WG';
  const color = routeParamId(params.color) || AuthColors.primary;
  const avatar = routeParamId(params.avatar) || undefined;
  const isGroup = routeParamId(params.group) === '1';
  const startedIncoming = routeParamId(params.incoming) === '1';
  const chatId = routeParamId(params.chatId) || CHATS.find((item) => item.name === name)?.id;
  const callId = routeParamId(params.callId);
  const live = Boolean(callId && isLivePostId(callId));
  const navigation = useNavigation();
  const { logCall } = useCallLog();
  const logged = useRef(false);

  const [video, setVideo] = useState(routeParamId(params.video) === '1');
  const [demoPhase, setDemoPhase] = useState<Phase>(startedIncoming ? 'incoming' : 'ringing');
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(routeParamId(params.video) === '1');
  const [cameraOn, setCameraOn] = useState(routeParamId(params.video) === '1');
  const [facing, setFacing] = useState<CameraType>('front');
  const [endMessage, setEndMessage] = useState('Call ended');

  const session = useLiveCallSession({
    callId: live ? callId : undefined,
    incoming: startedIncoming,
    wantVideo: video,
  });

  const phase: Phase = live ? session.phase : demoPhase;

  useEffect(() => {
    if (live || phase !== 'ringing') return;
    const connect = setTimeout(() => setDemoPhase('connected'), 2200);
    return () => clearTimeout(connect);
  }, [live, phase]);

  useEffect(() => {
    if (phase !== 'connected') return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'ended') return;
    if (live && !logged.current) {
      logged.current = true;
      const outcome = callOutcome({
        incoming: startedIncoming,
        connected: seconds > 0,
        video,
        seconds,
      });
      logCall({
        chatId,
        name,
        initials,
        color,
        video,
        isGroup,
        type: outcome.type,
        duration: outcome.duration,
        verified: Boolean(CHATS.find((item) => item.id === chatId)?.verified),
      });
    }
    const timeout = setTimeout(() => {
      if (router.canGoBack()) router.back();
    }, 1400);
    return () => clearTimeout(timeout);
  }, [chatId, color, initials, isGroup, live, logCall, name, phase, seconds, startedIncoming, video]);

  useEffect(() => {
    if (session.error) setEndMessage(session.error);
  }, [session.error]);

  useEffect(() => {
    if (!live) return;
    const hangUpLive = session.hangUp;
    const unsub = navigation.addListener('beforeRemove', () => {
      hangUpLive();
    });
    return unsub;
  }, [live, navigation, session.hangUp]);

  const status = useMemo(() => {
    if (phase === 'incoming') return `Incoming ${video ? 'video' : 'audio'} call`;
    if (phase === 'ringing') return video ? 'Ringing…' : 'Calling…';
    if (phase === 'connecting') return 'Connecting…';
    if (phase === 'connected') return formatTime(seconds);
    return endMessage;
  }, [endMessage, phase, seconds, video]);

  function recordAndEnd(message = 'Call ended', connected = phase === 'connected') {
    if (!logged.current) {
      logged.current = true;
      const outcome = callOutcome({
        incoming: startedIncoming,
        connected,
        video,
        seconds,
      });
      logCall({
        chatId,
        name,
        initials,
        color,
        video,
        isGroup,
        type: outcome.type,
        duration: outcome.duration,
        verified: Boolean(CHATS.find((item) => item.id === chatId)?.verified),
      });
    }
    setEndMessage(phase === 'incoming' ? 'Call declined' : message);
    if (!live) {
      setDemoPhase('ended');
      setCameraOn(false);
    }
  }

  function hangUp(message = 'Call ended') {
    recordAndEnd(message, phase === 'connected');
    if (live) session.hangUp();
  }

  function accept(asVideo = video) {
    setVideo(asVideo);
    setCameraOn(asVideo);
    setSpeaker(asVideo || speaker);
    if (live) {
      void session.accept(asVideo);
      return;
    }
    setDemoPhase('connected');
  }

  function enableVideo() {
    setVideo(true);
    setCameraOn(true);
    setSpeaker(true);
    if (live) void session.enableVideo();
  }

  const kind = video ? 'Video call' : 'Audio call';
  const showVideoStage = video && phase !== 'incoming' && phase !== 'ended';
  const remoteStream = live ? session.remoteStream : null;
  const localStream = live ? session.localStream : null;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {showVideoStage ? (
        <View style={styles.stage}>
          <View style={[styles.remote, { backgroundColor: color }]}>
            {remoteStream ? (
              <CallMedia stream={remoteStream} style={StyleSheet.absoluteFill} />
            ) : (
              <>
                <View style={styles.remoteDim} />
                <Avatar initials={initials} color={color} size={108} uri={avatar} />
              </>
            )}
            <View style={styles.remoteChip}>
              <Text style={styles.remoteChipText}>
                {phase === 'connected' ? (remoteStream ? name : 'Camera off') : 'Connecting…'}
              </Text>
            </View>
          </View>
          <View style={styles.pip}>
            {localStream ? (
              <CallMedia stream={localStream} mirror={facing === 'front'} muted zOrder={1} style={styles.pipFill} />
            ) : (
              <LocalPreview compact cameraOn={!live && cameraOn} muted={muted} facing={facing} />
            )}
          </View>
        </View>
      ) : (
        <View style={[styles.audioBg, { backgroundColor: '#160F24' }]}>
          {remoteStream ? <RemoteAudio stream={remoteStream} /> : null}
        </View>
      )}

      <SafeAreaView style={styles.overlay} edges={['top', 'bottom']}>
        <View style={styles.top}>
          <View style={styles.lockRow}>
            <Ionicons name="lock-closed" size={12} color={AuthColors.primaryMuted} />
            <Text style={styles.lock}>End-to-end encrypted</Text>
          </View>
          <Text style={styles.kind}>{kind}</Text>
        </View>

        {!showVideoStage || phase === 'ended' ? (
          <View style={styles.center}>
            <PulseAvatar
              initials={initials}
              color={color}
              group={isGroup}
              pulsing={phase === 'ringing' || phase === 'incoming'}
              uri={avatar}
            />
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.status}>{status}</Text>
            {muted && phase === 'connected' ? (
              <Text style={styles.hint}>Your microphone is off</Text>
            ) : null}
            {live && !session.mediaReady && phase !== 'ended' && !isWebRtcAvailable() ? (
              <Text style={styles.hint}>
                Live media needs a browser with camera/mic access (HTTPS) or a development build on
                phone.
              </Text>
            ) : null}
            {session.error && phase !== 'ended' ? <Text style={styles.hint}>{session.error}</Text> : null}
          </View>
        ) : (
          <View style={styles.videoMeta}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.status}>{status}</Text>
          </View>
        )}

        <View style={styles.bottom}>
          {phase === 'incoming' ? (
            <View style={styles.incomingRow}>
              <CallControl icon="call" label="Decline" end onPress={() => {
                if (live) session.decline();
                hangUp('Call declined');
              }} />
              {!video ? (
                <CallControl icon="videocam" label="Video" accept onPress={() => accept(true)} />
              ) : (
                <CallControl icon="call" label="Audio" accept onPress={() => accept(false)} />
              )}
              <CallControl
                icon={video ? 'videocam' : 'call'}
                label="Accept"
                accept
                onPress={() => accept(video)}
              />
            </View>
          ) : phase === 'ended' ? (
            <CallControl
              icon="close"
              label="Close"
              onPress={() => {
                if (router.canGoBack()) router.back();
              }}
            />
          ) : (
            <>
              <View style={styles.row}>
                <CallControl
                  icon={muted ? 'mic-off' : 'mic'}
                  label={muted ? 'Unmute' : 'Mute'}
                  muted={muted}
                  onPress={() => {
                    const next = !muted;
                    setMuted(next);
                    session.setMuted(next);
                  }}
                />
                {video ? (
                  <CallControl
                    icon={cameraOn ? 'videocam' : 'videocam-off'}
                    label="Camera"
                    active={cameraOn}
                    onPress={() => {
                      const next = !cameraOn;
                      setCameraOn(next);
                      session.setCameraEnabled(next);
                    }}
                  />
                ) : (
                  <CallControl icon="videocam" label="Video" onPress={enableVideo} />
                )}
                <CallControl
                  icon={speaker ? 'volume-high' : 'ear-outline'}
                  label={speaker ? 'Speaker' : 'Earpiece'}
                  active={speaker}
                  onPress={() => {
                    const next = !speaker;
                    setSpeaker(next);
                    session.setSpeaker(next);
                  }}
                />
                {video ? (
                  <CallControl
                    icon="camera-reverse"
                    label="Flip"
                    onPress={() => {
                      const next = facing === 'front' ? 'back' : 'front';
                      setFacing(next);
                      void session.flipCamera(next);
                    }}
                  />
                ) : (
                  <CallControl
                    icon="person-add"
                    label="Add"
                    onPress={() =>
                      Alert.alert('Add people', 'You can add participants when group calling is available.')
                    }
                  />
                )}
              </View>
              <View style={styles.endRow}>
                <CallControl icon="call" label="End" end onPress={() => hangUp()} />
              </View>
            </>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#120C1C',
  },
  stage: {
    ...StyleSheet.absoluteFill,
  },
  audioBg: {
    ...StyleSheet.absoluteFill,
  },
  remote: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  remoteDim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(10, 6, 18, 0.45)',
  },
  remoteChip: {
    marginTop: 16,
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  remoteChipText: {
    color: AuthColors.white,
    fontSize: 12,
    fontWeight: '600',
  },
  pip: {
    position: 'absolute',
    right: 16,
    bottom: 210,
    width: 112,
    height: 152,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  pipFill: {
    width: '100%',
    height: '100%',
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
  },
  top: {
    alignItems: 'center',
    paddingTop: 8,
  },
  lockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lock: {
    color: AuthColors.primaryMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  kind: {
    marginTop: 6,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '600',
  },
  center: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  videoMeta: {
    alignItems: 'center',
    marginTop: 12,
  },
  name: {
    fontSize: 28,
    fontWeight: '800',
    color: AuthColors.white,
    textAlign: 'center',
  },
  status: {
    marginTop: 8,
    color: AuthColors.primaryMuted,
    fontSize: 16,
    fontWeight: '600',
  },
  hint: {
    marginTop: 10,
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  bottom: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    alignItems: 'center',
  },
  row: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  incomingRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingBottom: 12,
  },
  endRow: {
    marginTop: 18,
  },
});
