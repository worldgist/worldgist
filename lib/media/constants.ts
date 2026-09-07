export const MEDIA_BUCKET = 'post-media';

export const IMAGE_VARIANTS = {
  thumb: { width: 480, quality: 0.55, file: 'thumb.jpg' },
  preview: { width: 640, quality: 0.62, file: 'preview.jpg' },
  full: { width: 1280, quality: 0.7, file: 'index.jpg' },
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
