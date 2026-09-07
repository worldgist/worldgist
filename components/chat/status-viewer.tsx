import { AuthColors } from '@/constants/auth';
import type { StatusItem, StatusUpdate } from '@/constants/chats';
import { webTextShadow } from '@/lib/shadow';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from './avatar';

const TEXT_MS = 5000;
const IMAGE_MS = 6500;
const VIDEO_MAX_MS = 30000;
const SWIPE_CLOSE = 90;
const SWIPE_USER = 72;
const SWIPE_REPLY = 48;

function statusDurationMs(update: StatusUpdate) {
  if (update.type === 'video') {
    const seconds = update.duration ?? 15;
    return Math.min(VIDEO_MAX_MS, Math.max(3000, seconds * 1000));
  }
  return update.type === 'image' ? IMAGE_MS : TEXT_MS;
}

function StatusVideo({ uri, paused }: { uri: string; paused: boolean }) {
  const player = useVideoPlayer({ uri }, (instance) => {
    instance.loop = false;
    instance.play();
  });

  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [paused, player]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      nativeControls={false}
      contentFit="cover"
      pointerEvents="none"
    />
  );
}

export type StatusReplyPayload = {
  authorId: string;
  authorName: string;
  statusId: string;
  text: string;
};

type StatusViewerProps = {
  queue: StatusItem[] | null;
  startUpdateIndex?: number;
  onClose: () => void;
  onSeen: (userId: string, updateId: string) => void;
  onReply?: (payload: StatusReplyPayload) => void | Promise<void>;
  onLike?: (statusId: string) => void;
  onViewers?: (updateId: string) => void;
  viewersPaused?: boolean;
};

export function StatusViewer({
  queue,
  startUpdateIndex = 0,
  onClose,
  onSeen,
  onReply,
  onLike,
  onViewers,
  viewersPaused,
}: StatusViewerProps) {
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 0 : 0, 16) + 10;
  const bottomInset = Math.max(insets.bottom, 12);
  const [userIndex, setUserIndex] = useState(0);
  const [itemIndex, setItemIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reply, setReply] = useState('');
  const [replyOpen, setReplyOpen] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [tick, setTick] = useState(0);
  const [likeBurst, setLikeBurst] = useState(false);
  const lastTap = useRef(0);
  const replyInputRef = useRef<TextInput>(null);
  const progress = useSharedValue(0);
  const dragY = useSharedValue(0);
  const replyDrag = useSharedValue(0);
  const replyProgress = useSharedValue(0);
  const userSlideX = useSharedValue(0);
  const likeScale = useSharedValue(0);
  const holding = useSharedValue(0);
  const replyOpenSV = useSharedValue(0);
  const userIndexSV = useSharedValue(0);
  const queueLenSV = useSharedValue(0);
  const isMineSV = useSharedValue(0);
  const userIndexRef = useRef(0);
  const itemIndexRef = useRef(0);

  const user = queue?.[userIndex] ?? null;
  const updates = user?.updates ?? [];
  const update = updates[itemIndex];

  userIndexRef.current = userIndex;
  itemIndexRef.current = itemIndex;

  useEffect(() => {
    userIndexSV.value = userIndex;
    queueLenSV.value = queue?.length ?? 0;
    isMineSV.value = user?.isMe ? 1 : 0;
  }, [isMineSV, queue?.length, queueLenSV, user?.isMe, userIndex, userIndexSV]);

  useEffect(() => {
    replyOpenSV.value = replyOpen ? 1 : 0;
  }, [replyOpen, replyOpenSV]);

  useEffect(() => {
    setUserIndex(0);
    setItemIndex(Math.max(0, startUpdateIndex));
    setReply('');
    setReplyOpen(false);
    setSendingReply(false);
    setPaused(false);
    holding.value = 0;
    replyOpenSV.value = 0;
    dragY.value = 0;
    replyDrag.value = 0;
    replyProgress.value = 0;
    userSlideX.value = 0;
  }, [dragY, holding, queue, replyDrag, replyOpenSV, replyProgress, startUpdateIndex, userSlideX]);

  const goNext = useMemo(
    () => () => {
      if (!queue) return;
      const currentUser = queue[userIndexRef.current];
      if (!currentUser) {
        onClose();
        return;
      }
      if (itemIndexRef.current < currentUser.updates.length - 1) {
        setItemIndex((value) => value + 1);
        return;
      }
      if (userIndexRef.current < queue.length - 1) {
        setUserIndex((value) => value + 1);
        setItemIndex(0);
        return;
      }
      onClose();
    },
    [onClose, queue],
  );

  const goPrev = useCallback(() => {
    if (itemIndexRef.current > 0) {
      setItemIndex((value) => value - 1);
      return;
    }
    if (userIndexRef.current > 0) {
      const prev = queue?.[userIndexRef.current - 1];
      setUserIndex((value) => value - 1);
      setItemIndex(Math.max(0, (prev?.updates.length ?? 1) - 1));
      return;
    }
    progress.value = 0;
    setTick((value) => value + 1);
  }, [progress, queue]);

  const finishUserSwitch = useCallback(
    (nextUserIndex: number, nextItemIndex: number) => {
      setUserIndex(nextUserIndex);
      setItemIndex(nextItemIndex);
      setReply('');
      setReplyOpen(false);
      replyOpenSV.value = 0;
      replyProgress.value = 0;
      replyDrag.value = 0;
      userSlideX.value = 0;
      setTick((value) => value + 1);
    },
    [replyDrag, replyOpenSV, replyProgress, userSlideX],
  );

  const openReply = useCallback(() => {
    if (!user || user.isMe || !onReply) return;
    setReplyOpen(true);
    replyOpenSV.value = 1;
    setPaused(true);
    replyProgress.value = withSpring(1, { damping: 18, stiffness: 220 });
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTimeout(() => replyInputRef.current?.focus(), 80);
  }, [onReply, replyOpenSV, replyProgress, user]);

  const closeReply = useCallback(() => {
    setReplyOpen(false);
    replyOpenSV.value = 0;
    setPaused(false);
    replyProgress.value = withSpring(0, { damping: 18, stiffness: 220 });
    replyDrag.value = withSpring(0);
    Keyboard.dismiss();
  }, [replyDrag, replyOpenSV, replyProgress]);

  const animateToUser = useCallback(
    (direction: 'next' | 'prev') => {
      if (!queue) return;
      const current = userIndexRef.current;
      if (direction === 'next') {
        if (current >= queue.length - 1) {
          onClose();
          return;
        }
        userSlideX.value = withTiming(-screenWidth, { duration: 220 }, (done) => {
          if (done) runOnJS(finishUserSwitch)(current + 1, 0);
        });
        return;
      }
      if (current <= 0) {
        userSlideX.value = withSpring(0);
        return;
      }
      const prevUser = queue[current - 1];
      const lastIdx = Math.max(0, (prevUser?.updates.length ?? 1) - 1);
      userSlideX.value = withTiming(screenWidth, { duration: 220 }, (done) => {
        if (done) runOnJS(finishUserSwitch)(current - 1, lastIdx);
      });
    },
    [finishUserSwitch, onClose, queue, screenWidth, userSlideX],
  );

  useEffect(() => {
    if (!user || !update) return;
    onSeen(user.id, update.id);
  }, [onSeen, update, user]);

  useEffect(() => {
    progress.value = 0;
  }, [progress, tick, update?.id]);

  useEffect(() => {
    if (!viewersPaused) setPaused(false);
  }, [viewersPaused]);

  useEffect(() => {
    setReply('');
    setReplyOpen(false);
    replyOpenSV.value = 0;
    replyProgress.value = 0;
    replyDrag.value = 0;
  }, [replyDrag, replyOpenSV, replyProgress, update?.id]);

  useEffect(() => {
    if (!update || paused || viewersPaused) {
      cancelAnimation(progress);
      return;
    }
    const remaining = Math.max(80, (1 - progress.value) * statusDurationMs(update));
    progress.value = withTiming(1, { duration: remaining, easing: Easing.linear }, (finished) => {
      if (finished) runOnJS(goNext)();
    });
    return () => cancelAnimation(progress);
  }, [goNext, paused, progress, tick, update, viewersPaused]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dragY.value }, { translateX: userSlideX.value }],
    opacity: 1 - Math.min(0.45, Math.abs(dragY.value) / 420),
  }));

  const replySheetStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: interpolate(replyProgress.value, [0, 1], [72, 0]) + replyDrag.value * 0.2,
      },
    ],
    opacity: Math.max(replyProgress.value, Math.min(1, replyDrag.value / 120)),
  }));

  const replyHintStyle = useAnimatedStyle(() => ({
    opacity: interpolate(Math.max(replyProgress.value, replyDrag.value / 120), [0, 0.45, 1], [1, 0.35, 0]),
    transform: [{ translateY: interpolate(replyProgress.value, [0, 1], [0, 24]) }],
  }));

  const burstStyle = useAnimatedStyle(() => ({
    transform: [{ scale: likeScale.value }],
    opacity: likeScale.value,
  }));

  const triggerLike = useCallback(() => {
    if (!update || user?.isMe || !onLike || update.likedByMe) return;
    onLike(update.id);
    setLikeBurst(true);
    likeScale.value = 0;
    likeScale.value = withSpring(1.2, { damping: 8 }, () => {
      likeScale.value = withTiming(0, { duration: 220 });
    });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTimeout(() => setLikeBurst(false), 700);
  }, [likeScale, onLike, update, user?.isMe]);

  const panGesture = Gesture.Pan()
    .activeOffsetX([-18, 18])
    .activeOffsetY([-18, 18])
    .onUpdate((event) => {
      'worklet';
      if (holding.value) return;
      const tx = event.translationX;
      const ty = event.translationY;
      const mineStatus = isMineSV.value === 1;

      if (!mineStatus && ty < 0 && Math.abs(ty) > Math.abs(tx) * 0.85) {
        replyDrag.value = Math.min(Math.abs(ty), 140);
        dragY.value = 0;
        userSlideX.value = 0;
        return;
      }

      if (!mineStatus && replyOpenSV.value === 1 && ty > 0 && Math.abs(ty) > Math.abs(tx)) {
        replyDrag.value = Math.min(ty, 120);
        return;
      }

      dragY.value = Math.max(0, ty);
      if (Math.abs(tx) > Math.abs(ty) * 1.1) {
        const current = userIndexSV.value;
        const max = Math.max(0, queueLenSV.value - 1);
        let clamped = tx;
        if (current <= 0 && tx > 0) clamped = tx * 0.28;
        if (current >= max && tx < 0) clamped = tx * 0.28;
        userSlideX.value = clamped;
      }
    })
    .onEnd((event) => {
      'worklet';
      if (holding.value) {
        dragY.value = withSpring(0);
        userSlideX.value = withSpring(0);
        replyDrag.value = withSpring(0);
        return;
      }
      const tx = event.translationX;
      const ty = event.translationY;
      const mineStatus = isMineSV.value === 1;

      if (!mineStatus && replyOpenSV.value === 0 && ty < -SWIPE_REPLY && Math.abs(ty) > Math.abs(tx)) {
        runOnJS(openReply)();
        replyDrag.value = withSpring(0);
        return;
      }

      if (!mineStatus && replyOpenSV.value === 1 && ty > 36 && Math.abs(ty) > Math.abs(tx)) {
        runOnJS(closeReply)();
        return;
      }

      replyDrag.value = withSpring(0);

      if (ty > SWIPE_CLOSE && ty > Math.abs(tx)) {
        runOnJS(onClose)();
        return;
      }
      if (Math.abs(tx) > SWIPE_USER && Math.abs(tx) > Math.abs(ty)) {
        if (tx < 0) runOnJS(animateToUser)('next');
        else runOnJS(animateToUser)('prev');
        return;
      }
      dragY.value = withSpring(0);
      userSlideX.value = withSpring(0);
    });

  if (!queue || !user || !update) return null;

  const mine = Boolean(user.isMe);
  const liked = Boolean(update.likedByMe);

  function handlePress(side: 'left' | 'right') {
    if (holding.value) return;
    void Haptics.selectionAsync();
    if (side === 'left') goPrev();
    else goNext();
  }

  function handleDoubleTap() {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      triggerLike();
      lastTap.current = 0;
      return;
    }
    lastTap.current = now;
  }

  function sendReply() {
    const text = reply.trim();
    if (!text || !onReply || sendingReply || !user || !update) return;
    setSendingReply(true);
    void Promise.resolve(
      onReply({
        authorId: user.id,
        authorName: user.name,
        statusId: update.id,
        text,
      }),
    )
      .then(() => {
        setReply('');
        closeReply();
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      })
      .finally(() => setSendingReply(false));
  }

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View
        style={[
          styles.screen,
          sheetStyle,
          { backgroundColor: update.type === 'text' ? update.color : '#111111' },
        ]}>
        <StatusBar style="light" />
        {update.type === 'image' && update.uri ? (
          <Image source={{ uri: update.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : null}
        {update.type === 'video' && update.uri ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <StatusVideo key={update.id} uri={update.uri} paused={paused} />
          </View>
        ) : null}
        {update.type !== 'video' ? <View style={styles.dim} /> : <View style={styles.videoDim} />}

        <View style={[styles.safe, { paddingTop: topInset, paddingBottom: bottomInset }]}>
          <View style={styles.progressRow}>
            {updates.map((item, index) => (
              <View key={item.id} style={styles.track}>
                {index < itemIndex ? <View style={[styles.done, styles.complete]} /> : null}
                {index === itemIndex ? <Animated.View style={[styles.done, fillStyle]} /> : null}
              </View>
            ))}
          </View>

          <View style={styles.top}>
            <Avatar initials={user.initials} color={user.color} size={38} uri={user.avatarUri} />
            <View style={styles.meta}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {mine ? 'My status' : user.name}
                </Text>
                {user.verified ? (
                  <Ionicons name="checkmark-circle" size={15} color={AuthColors.white} />
                ) : null}
              </View>
              <Text style={styles.time}>
                {update.time}
                {queue.length > 1 ? ` · ${userIndex + 1}/${queue.length}` : ''}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={styles.iconBtn}>
              <Ionicons name="close" size={24} color={AuthColors.white} />
            </Pressable>
          </View>

          <GestureDetector gesture={panGesture}>
            <View style={styles.interactive}>
              <View style={styles.body}>
                <Pressable
                  style={styles.left}
                  onPress={() => handlePress('left')}
                  onLongPress={() => {
                    holding.value = 1;
                    setPaused(true);
                  }}
                  delayLongPress={160}
                  onPressOut={() => {
                    if (holding.value) {
                      holding.value = 0;
                      setPaused(false);
                    }
                  }}
                />
                <Pressable
                  style={styles.centerTap}
                  onPress={handleDoubleTap}
                  onLongPress={() => {
                    holding.value = 1;
                    setPaused(true);
                  }}
                  delayLongPress={160}
                  onPressOut={() => {
                    if (holding.value) {
                      holding.value = 0;
                      setPaused(false);
                    }
                  }}
                />
                <Pressable
                  style={styles.right}
                  onPress={() => handlePress('right')}
                  onLongPress={() => {
                    holding.value = 1;
                    setPaused(true);
                  }}
                  delayLongPress={160}
                  onPressOut={() => {
                    if (holding.value) {
                      holding.value = 0;
                      setPaused(false);
                    }
                  }}
                />
                {update.type === 'text' ? (
                  <View style={styles.captionWrap}>
                    <Text style={styles.caption}>{update.text || 'Status'}</Text>
                  </View>
                ) : update.text?.trim() ? (
                  <View style={styles.captionWrap}>
                    <Text style={[styles.caption, styles.captionOnImage]}>{update.text}</Text>
                  </View>
                ) : null}
                {likeBurst ? (
                  <Animated.View style={[styles.likeBurst, burstStyle]} pointerEvents="none">
                    <Ionicons name="heart" size={92} color="#FF4D6D" />
                  </Animated.View>
                ) : null}
              </View>

              <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.footer}>
                {mine ? (
                  onViewers ? (
                    <Pressable
                      style={styles.viewersBtn}
                      onPress={() => {
                        setPaused(true);
                        onViewers(update.id);
                      }}>
                      <Ionicons name="eye-outline" size={18} color={AuthColors.white} />
                      <Text style={styles.viewersText}>
                        {update.viewCount ? `Viewed by ${update.viewCount}` : 'Viewed by'}
                      </Text>
                      {update.likeCount ? (
                        <View style={styles.likeCountChip}>
                          <Ionicons name="heart" size={14} color="#FF4D6D" />
                          <Text style={styles.likeCountText}>{update.likeCount}</Text>
                        </View>
                      ) : null}
                    </Pressable>
                  ) : (
                    <View style={styles.viewersBtn} />
                  )
                ) : (
                  <View style={styles.replyWrap}>
                    {!replyOpen ? (
                      <Animated.View style={[styles.replyHintWrap, replyHintStyle]} pointerEvents={replyOpen ? 'none' : 'auto'}>
                        <Pressable style={styles.replyHint} onPress={openReply} accessibilityLabel="Reply to status">
                          <Ionicons name="chatbubble-ellipses-outline" size={18} color="rgba(255,255,255,0.9)" />
                          <Text style={styles.replyHintText}>Swipe up to reply</Text>
                          <Ionicons name="chevron-up" size={18} color="rgba(255,255,255,0.75)" />
                        </Pressable>
                      </Animated.View>
                    ) : null}
                    <Animated.View
                      style={[styles.replySheet, replySheetStyle]}
                      pointerEvents={replyOpen ? 'auto' : 'none'}>
                      <View style={styles.replyHandleRow}>
                        <View style={styles.replyHandle} />
                      </View>
                      <View style={styles.replyRow}>
                        <Pressable
                          style={[styles.likeBtn, liked && styles.likeBtnActive]}
                          onPress={() => {
                            if (!update.likedByMe) triggerLike();
                            else if (onLike) onLike(update.id);
                          }}
                          hitSlop={8}>
                          <Ionicons
                            name={liked ? 'heart' : 'heart-outline'}
                            size={22}
                            color={liked ? '#FF4D6D' : AuthColors.white}
                          />
                        </Pressable>
                        <TextInput
                          ref={replyInputRef}
                          style={styles.reply}
                          placeholder={`Reply to ${user.name.split(' ')[0]}...`}
                          placeholderTextColor="rgba(255,255,255,0.7)"
                          value={reply}
                          onChangeText={setReply}
                          onFocus={() => {
                            setReplyOpen(true);
                            replyOpenSV.value = 1;
                            setPaused(true);
                            replyProgress.value = withSpring(1, { damping: 18, stiffness: 220 });
                          }}
                          onBlur={() => {
                            if (!reply.trim()) closeReply();
                          }}
                          onSubmitEditing={sendReply}
                          returnKeyType="send"
                          editable={!sendingReply}
                        />
                        <Pressable
                          style={[styles.send, (!reply.trim() || sendingReply) && styles.sendDisabled]}
                          onPress={sendReply}
                          disabled={!reply.trim() || sendingReply}>
                          <Ionicons name="send" size={16} color={AuthColors.white} />
                        </Pressable>
                      </View>
                    </Animated.View>
                  </View>
                )}
              </KeyboardAvoidingView>
            </View>
          </GestureDetector>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  dim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  videoDim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.08)',
    pointerEvents: 'none',
  },
  safe: {
    flex: 1,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 10,
    paddingTop: 4,
  },
  track: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.35)',
    overflow: 'hidden',
  },
  done: {
    height: '100%',
    backgroundColor: AuthColors.white,
  },
  complete: {
    width: '100%',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
    zIndex: 3,
  },
  meta: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    color: AuthColors.white,
    fontWeight: '800',
    fontSize: 16,
    flexShrink: 1,
  },
  time: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    marginTop: 2,
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
  },
  interactive: {
    flex: 1,
  },
  left: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '28%',
    zIndex: 2,
  },
  centerTap: {
    position: 'absolute',
    left: '28%',
    right: '28%',
    top: 0,
    bottom: 0,
    zIndex: 2,
  },
  right: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '44%',
    zIndex: 2,
  },
  captionWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingBottom: 36,
    pointerEvents: 'none',
  },
  caption: {
    color: AuthColors.white,
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 36,
    ...webTextShadow(),
  },
  captionOnImage: {
    position: 'absolute',
    bottom: 24,
    fontSize: 20,
    lineHeight: 26,
  },
  likeBurst: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  footer: {
    zIndex: 4,
  },
  replyWrap: {
    minHeight: 58,
    justifyContent: 'flex-end',
  },
  replyHintWrap: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 8,
  },
  replyHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    backgroundColor: 'rgba(0,0,0,0.22)',
    paddingHorizontal: 16,
  },
  replyHintText: {
    flex: 1,
    color: 'rgba(255,255,255,0.92)',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  replySheet: {
    paddingBottom: 4,
  },
  replyHandleRow: {
    alignItems: 'center',
    paddingBottom: 6,
  },
  replyHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  replyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 8,
  },
  likeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  likeBtnActive: {
    backgroundColor: 'rgba(255,77,109,0.22)',
  },
  reply: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    paddingHorizontal: 16,
    color: AuthColors.white,
  },
  send: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: {
    opacity: 0.45,
  },
  viewersBtn: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    zIndex: 4,
  },
  viewersText: {
    color: AuthColors.white,
    fontWeight: '700',
  },
  likeCountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  likeCountText: {
    color: AuthColors.white,
    fontWeight: '700',
    fontSize: 12,
  },
});
