import { IMAGE_VARIANTS } from '@/lib/media/constants';
import { isLocalMediaUri } from '@/lib/post-id';
import { logError } from '@/lib/log';

export type CompressedImage = {
  uri: string;
  width?: number;
  height?: number;
};

export type CompressKind = keyof typeof IMAGE_VARIANTS | 'avatar';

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
  kind: CompressKind = 'full',
): Promise<CompressedImage> {
  if (!isLocalMediaUri(uri)) return { uri };
  const width = kind === 'avatar' ? 320 : IMAGE_VARIANTS[kind].width;
  const quality = kind === 'avatar' ? 0.62 : IMAGE_VARIANTS[kind].quality;
  try {
    return await manipulate(uri, width, quality);
  } catch (error) {
    logError('upload', error, { action: 'compress_image' });
    return { uri };
  }
}
