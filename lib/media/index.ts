/**
 * Media pipeline (object storage only — never bytea / large objects in Postgres).
 *
 *   User
 *     → Supabase Storage (`post-media` bucket)
 *     → Image processing (client JPEG variants today; worker can replace later)
 *     → Optimized versions (thumb / preview / full, plus video renditions)
 *     → CDN (Supabase public + image transform URLs; swap host in media-url.ts)
 *     → Worldgist
 *
 * Videos (queued in `media_jobs`, claimed by a service-role worker):
 *   thumbnail  — poster frame
 *   transcode  — 360p / 720p compressed MP4
 *   hls        — ABR playlist for streaming
 *
 * Playback prefers HLS / 360p when present; otherwise the original until workers finish.
 * Feed clients only mount one visible player and show posters for the rest.
 * `claim_media_jobs` / `complete_media_job` are the worker contract.
 */
export { MEDIA_BUCKET, VIDEO_RENDITIONS } from '@/lib/media/constants';
export { mediaInsertRow, preparePostMedia, uploadPostMedia, uploadStatusMedia } from '@/lib/media/upload';
export type { StoredMedia } from '@/lib/media/constants';
