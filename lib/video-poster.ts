import { compressImage } from '@/lib/compress-image';
import { logError } from '@/lib/log';
import { Platform } from 'react-native';

/**
 * Grab a still frame for feed posters so clients don't need the video file to paint.
 */
export async function captureVideoPoster(uri: string): Promise<string | null> {
  if (!uri) return null;

  if (Platform.OS === 'web') {
    try {
      return await capturePosterWeb(uri);
    } catch (error) {
      logError('upload', error, { action: 'video_poster_web' });
      return null;
    }
  }

  try {
    const VideoThumbnails = await import('expo-video-thumbnails');
    const result = await VideoThumbnails.getThumbnailAsync(uri, {
      time: 400,
      quality: 0.55,
    });
    if (!result.uri) return null;
    const compressed = await compressImage(result.uri, 'preview');
    return compressed.uri;
  } catch (error) {
    logError('upload', error, { action: 'video_poster_native' });
    return null;
  }
}

function capturePosterWeb(uri: string): Promise<string | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.crossOrigin = 'anonymous';
    video.src = uri;

    const fail = () => resolve(null);

    video.onerror = fail;
    video.onloadeddata = () => {
      try {
        video.currentTime = Math.min(0.4, (video.duration || 1) * 0.05);
      } catch {
        fail();
      }
    };
    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        const width = Math.min(720, video.videoWidth || 720);
        const height = Math.round(
          ((video.videoHeight || 405) / (video.videoWidth || 720)) * width,
        );
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          fail();
          return;
        }
        ctx.drawImage(video, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.58));
      } catch {
        fail();
      }
    };
  });
}
