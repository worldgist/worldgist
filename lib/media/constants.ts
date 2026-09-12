export const MEDIA_BUCKET = 'post-media';

/** On-device JPEG variants written at upload time. */
export const IMAGE_VARIANTS = {
  /** Grids, avatars-in-list, progressive placeholders. */
  thumb: { width: 360, quality: 0.5, file: 'thumb.jpg' },
  /** Home / feed cards (phone-width). */
  preview: { width: 720, quality: 0.58, file: 'preview.jpg' },
  /** Detail / lightbox. */
  full: { width: 1280, quality: 0.68, file: 'index.jpg' },
} as const;

export const VIDEO_RENDITIONS = ['360p', '720p'] as const;

export type VideoRendition = (typeof VIDEO_RENDITIONS)[number];

export type MediaKind = 'image' | 'video';

export type MediaStatus = 'uploading' | 'processing' | 'ready' | 'failed';

export type MediaVariantRecord = {
  name: string;
  url: string;
  width?: number;
  height?: number;
  bytes?: number;
};

export type StoredMedia = {
  kind: MediaKind;
  bucket: string;
  object_key: string;
  url: string;
  thumb_url?: string | null;
  preview_url?: string | null;
  poster_url?: string | null;
  hls_url?: string | null;
  mime_type: string;
  bytes?: number;
  width?: number;
  height?: number;
  duration_ms?: number;
  sort_order: number;
  status: MediaStatus;
  variants: MediaVariantRecord[];
};
