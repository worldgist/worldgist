import { FeedImage } from '@/components/media/feed-image';
import { InlineVideo } from '@/components/media/inline-video';
import { AuthColors } from '@/constants/auth';
import { AppSettingsContext } from '@/context/app-settings-context';
import { useFeedVideo } from '@/context/feed-video-context';
import { isRemoteMediaUrl } from '@/lib/media-url';
import { Ionicons } from '@expo/vector-icons';
import { memo, useContext, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type FeedVideoProps = {
  uri: string;
  poster?: string;
  postId?: string;
  /** Detail screens: mount player immediately (still one video). */
  eager?: boolean;
  recyclingKey?: string;
  style?: StyleProp<ViewStyle>;
};

function isImagePoster(uri?: string) {
  if (!uri || !uri.trim()) return false;
  const lower = uri.toLowerCase().split('?')[0] ?? '';
  if (/\.(mp4|mov|m4v|webm|m3u8)$/.test(lower)) return false;
  if (isRemoteMediaUrl(uri) && /\/post-media\/.+\.(mp4|mov|m4v|webm)(\?|$)/i.test(uri)) return false;
  return true;
}

function FeedVideoInner({ uri, poster, postId, eager, recyclingKey, style }: FeedVideoProps) {
  const feedVideo = useFeedVideo();
  const saveData = Boolean(useContext(AppSettingsContext)?.settings?.saveData);
  const [userOpened, setUserOpened] = useState(false);
  const showPoster = isImagePoster(poster);

  useEffect(() => {
    setUserOpened(false);
  }, [uri, recyclingKey, postId]);

  const visibleActive = Boolean(postId && feedVideo?.isActive(postId));
  // Only the visible feed video (or an explicit tap / detail) may download bytes.
  const shouldMountPlayer = userOpened || Boolean(eager) || (visibleActive && !saveData);

  useEffect(() => {
    if (!feedVideo || !postId) return;
    if (feedVideo.activeId !== postId && !feedVideo.warmIds.has(postId)) {
      setUserOpened(false);
    }
  }, [feedVideo, feedVideo?.activeId, feedVideo?.warmIds, postId]);

  if (shouldMountPlayer) {
    return (
      <InlineVideo
        uri={uri}
        style={[styles.frame, style]}
        autoPlay
        userInitiated={userOpened || Boolean(eager)}
        defaultMuted={!userOpened}
      />
    );
  }

  return (
    <Pressable
      onPress={(event) => {
        event.stopPropagation?.();
        setUserOpened(true);
        if (postId) feedVideo?.requestPlay(postId);
      }}
      style={[styles.frame, styles.box, style]}
      accessibilityLabel="Play video">
      {showPoster ? (
        <FeedImage
          uri={poster!}
          variant="card"
          recyclingKey={recyclingKey}
          style={StyleSheet.absoluteFill}
          priority={postId && feedVideo?.isWarm(postId) ? 'normal' : 'low'}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.fallback]} />
      )}
      <View style={styles.playWrap} pointerEvents="none">
        <View style={styles.play}>
          <Ionicons name="play" size={22} color={AuthColors.white} />
        </View>
      </View>
    </Pressable>
  );
}

export const FeedVideo = memo(FeedVideoInner);

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 16 / 9,
    minHeight: 200,
  },
  box: {
    overflow: 'hidden',
    backgroundColor: '#111111',
  },
  fallback: {
    backgroundColor: '#1A1A1A',
  },
  playWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  play: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
  },
});
