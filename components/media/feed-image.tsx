import { AuthColors } from '@/constants/auth';
import { mediaFallbacks, mediaUrl, type MediaVariant } from '@/lib/media-url';
import { recordMetric } from '@/lib/metrics';
import { Image } from 'expo-image';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, type ImageStyle, type StyleProp } from 'react-native';

type FeedImageProps = {
  uri?: string | null;
  /** Optional small image shown while the main URI loads. */
  placeholderUri?: string | null;
  variant?: MediaVariant;
  recyclingKey?: string;
  style?: StyleProp<ImageStyle>;
  priority?: 'low' | 'normal' | 'high';
};

function FeedImageInner({
  uri,
  placeholderUri,
  variant = 'card',
  recyclingKey,
  style,
  priority = 'low',
}: FeedImageProps) {
  const sources = useMemo(() => mediaFallbacks(uri, variant), [uri, variant]);
  const placeholder = useMemo(() => {
    if (!placeholderUri) return undefined;
    return mediaUrl(placeholderUri, 'thumb');
  }, [placeholderUri]);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    setIndex(0);
  }, [uri, variant]);
  const src = sources[Math.min(index, Math.max(0, sources.length - 1))];
  const started = useRef(Date.now());
  useEffect(() => {
    started.current = Date.now();
  }, [src]);
  if (!src) return null;
  return (
    <Image
      source={{ uri: src }}
      placeholder={placeholder ? { uri: placeholder } : undefined}
      placeholderContentFit="cover"
      style={[styles.fill, style]}
      contentFit="cover"
      cachePolicy="memory-disk"
      recyclingKey={recyclingKey}
      priority={priority}
      transition={120}
      onLoad={() => recordMetric('image.load', Date.now() - started.current)}
      onError={() => {
        if (index < sources.length - 1) setIndex((current) => current + 1);
      }}
    />
  );
}

export const FeedImage = memo(FeedImageInner);

const styles = StyleSheet.create({
  fill: {
    backgroundColor: AuthColors.lightFill,
  },
});
