import { isLocalMediaUri } from '@/lib/post-id';
import { logError } from '@/lib/log';

export type CompressedImage = {
  uri: string;
  width?: number;
  height?: number;
};

async function manipulate(
  uri: string,
  width: number,
  compress: number,
): Promise<CompressedImage> {
  const ImageManipulator = await import('expo-image-manipulator');
  const result = await ImageManipulator.manipulateAsync(uri, [{ resize: { width } }], {
    compress,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return { uri: result.uri, width: result.width, height: result.height };
}

export async function compressImage(
  uri: string,
  kind: 'full' | 'preview' | 'thumb' | 'avatar' = 'full',
): Promise<CompressedImage> {
  if (!isLocalMediaUri(uri)) return { uri };
  const width = kind === 'thumb' ? 480 : kind === 'preview' ? 640 : kind === 'avatar' ? 320 : 1280;
  const quality = kind === 'thumb' ? 0.55 : kind === 'preview' ? 0.62 : kind === 'avatar' ? 0.62 : 0.7;
  try {
    return await manipulate(uri, width, quality);
  } catch (error) {
    logError('upload', error, { action: 'compress_image' });
    return { uri };
  }
}
