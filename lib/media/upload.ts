import { compressImage } from '@/lib/compress-image';
import { logError } from '@/lib/log';
import {
  IMAGE_VARIANTS,
  MEDIA_BUCKET,
  type MediaKind,
  type StoredMedia,
} from '@/lib/media/constants';
import { startTimer } from '@/lib/metrics';
import { isLocalMediaUri } from '@/lib/post-id';
import { requireSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { assertAllowedMime, mimeFromMagic, readFileBuffer, validateMediaBuffer } from '@/lib/validate';

function extFromUri(uri: string, kind: MediaKind) {
  const clean = uri.split('?')[0]?.split('#')[0] ?? '';
  const match = clean.match(/\.([a-zA-Z0-9]+)$/);
  const ext = (match?.[1] ?? (kind === 'video' ? 'mp4' : 'jpg')).toLowerCase();
  if (kind === 'video') return ext === 'mov' ? 'mov' : ext === 'webm' ? 'webm' : 'mp4';
  if (ext === 'jpeg' || ext === 'jpg' || ext === 'png' || ext === 'webp' || ext === 'gif' || ext === 'heic') {
    return ext === 'jpeg' ? 'jpg' : ext;
  }
  return 'jpg';
}

function mimeFromExt(ext: string, kind: MediaKind) {
  if (kind === 'video') {
    if (ext === 'webm') return 'video/webm';
    if (ext === 'mov') return 'video/quicktime';
    return 'video/mp4';
  }
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'heic') return 'image/heic';
  return 'image/jpeg';
}

async function putObject(path: string, uri: string, kind: MediaKind) {
  const ext = extFromUri(path, kind);
  const raw = await readFileBuffer(uri);
  const validated = await validateMediaBuffer(raw, kind);
  const mime = validated.mime || mimeFromExt(ext, kind);
  assertAllowedMime(mime, kind);
  const magic = mimeFromMagic(validated.bytes, kind);
  if (kind === 'image' && magic && magic !== mime && !mime.startsWith('image/')) {
    throw new Error('That image file is not valid.');
  }
  const done = startTimer();
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, validated.bytes, {
    contentType: mime,
    upsert: true,
  });
  if (error) {
    done('upload.latency', { kind, error: '1' });
    logError('upload', error, { path: path.slice(0, 80) });
    throw error;
  }
  done('upload.latency', { kind });
  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path, mime, bytes: validated.bytes.byteLength };
}

/**
 * Upload media to object storage and return Postgres metadata only.
 * Binaries never go into the database.
 *
 * Images: client writes full / preview / thumb JPEGs now.
 * Videos: original is stored immediately (playable). Thumbnail, 360p/720p
 * transcode, and HLS jobs are queued in `media_jobs` for a worker.
 */
export async function uploadPostMedia(
  userId: string,
  postId: string,
  item: { type: MediaKind; uri: string },
  index: number,
): Promise<StoredMedia> {
  const ownerId = await requireSession();
  const folder = `${ownerId}/${postId}`;
  if (userId && userId !== ownerId && __DEV__) {
    console.warn('[upload] ignored client user id');
  }

  if (item.type === 'image') {
    const full = await compressImage(item.uri, 'full');
    const preview = await compressImage(item.uri, 'preview');
    const thumb = await compressImage(item.uri, 'thumb');
    const fullPut = await putObject(`${folder}/${index}.${IMAGE_VARIANTS.full.file.replace('index.', '')}`, full.uri, 'image');
    let previewUrl: string | undefined;
    let thumbUrl: string | undefined;
    try {
      previewUrl = (await putObject(`${folder}/${index}.preview.jpg`, preview.uri, 'image')).url;
    } catch (error) {
      logError('upload', error, { variant: 'preview' });
      previewUrl = undefined;
    }
    try {
      thumbUrl = (await putObject(`${folder}/${index}.thumb.jpg`, thumb.uri, 'image')).url;
    } catch (error) {
      logError('upload', error, { variant: 'thumb' });
      thumbUrl = undefined;
    }
    return {
      kind: 'image',
      bucket: MEDIA_BUCKET,
      object_key: fullPut.path,
      url: fullPut.url,
      thumb_url: thumbUrl ?? null,
      preview_url: previewUrl ?? thumbUrl ?? null,
      mime_type: fullPut.mime,
      bytes: fullPut.bytes,
      width: full.width,
      height: full.height,
      sort_order: index,
      status: 'ready',
      variants: [
        { name: 'full', url: fullPut.url, width: full.width, height: full.height, bytes: fullPut.bytes },
        ...(previewUrl ? [{ name: 'preview', url: previewUrl, width: preview.width, height: preview.height }] : []),
        ...(thumbUrl ? [{ name: 'thumb', url: thumbUrl, width: thumb.width, height: thumb.height }] : []),
      ],
    };
  }

  const ext = extFromUri(item.uri, 'video');
  const original = await putObject(`${folder}/${index}.${ext}`, item.uri, 'video');

  let posterUrl: string | undefined;
  try {
    const { captureVideoPoster } = await import('@/lib/video-poster');
    const posterUri = await captureVideoPoster(item.uri);
    if (posterUri) {
      posterUrl = (await putObject(`${folder}/${index}.poster.jpg`, posterUri, 'image')).url;
    }
  } catch (error) {
    logError('upload', error, { variant: 'poster' });
  }

  return {
    kind: 'video',
    bucket: MEDIA_BUCKET,
    object_key: original.path,
    url: original.url,
    poster_url: posterUrl ?? null,
    thumb_url: posterUrl ?? null,
    preview_url: posterUrl ?? null,
    mime_type: original.mime,
    bytes: original.bytes,
    sort_order: index,
    status: 'ready',
    variants: [
      { name: 'original', url: original.url, bytes: original.bytes },
      ...(posterUrl ? [{ name: 'poster', url: posterUrl }] : []),
    ],
  };
}

export async function uploadStatusMedia(
  statusId: string,
  item: { type: MediaKind; uri: string },
): Promise<{ url: string; path: string }> {
  const ownerId = await requireSession();
  const folder = `${ownerId}/status/${statusId}`;
  if (item.type === 'image') {
    const full = await compressImage(item.uri, 'full');
    const put = await putObject(`${folder}/full.jpg`, full.uri, 'image');
    return { url: put.url, path: put.path };
  }
  const ext = extFromUri(item.uri, 'video');
  const put = await putObject(`${folder}/video.${ext}`, item.uri, 'video');
  return { url: put.url, path: put.path };
}

export async function storeRemoteMedia(
  uri: string,
  kind: MediaKind,
  index: number,
): Promise<StoredMedia> {
  return {
    kind,
    bucket: MEDIA_BUCKET,
    object_key: uri,
    url: uri,
    mime_type: kind === 'video' ? 'video/mp4' : 'image/jpeg',
    sort_order: index,
    status: 'ready',
    variants: [{ name: 'remote', url: uri }],
  };
}

export async function preparePostMedia(
  userId: string,
  postId: string,
  item: { type: MediaKind; uri: string },
  index: number,
): Promise<StoredMedia> {
  if (isLocalMediaUri(item.uri)) return uploadPostMedia(userId, postId, item, index);
  return storeRemoteMedia(item.uri, item.type, index);
}

export function mediaInsertRow(postId: string, media: StoredMedia) {
  return {
    post_id: postId,
    kind: media.kind,
    bucket: media.bucket,
    object_key: media.object_key,
    url: media.url,
    thumb_url: media.thumb_url ?? null,
    preview_url: media.preview_url ?? null,
    poster_url: media.poster_url ?? null,
    hls_url: media.hls_url ?? null,
    mime_type: media.mime_type,
    bytes: media.bytes ?? null,
    width: media.width ?? null,
    height: media.height ?? null,
    duration_ms: media.duration_ms ?? null,
    sort_order: media.sort_order,
    status: media.status,
    variants: media.variants,
  };
}
