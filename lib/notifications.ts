/**
 * Notification pipeline:
 *
 *   User likes a post
 *     → likes row
 *     → notification_jobs row
 *     → notifications row (same transaction; no worker required)
 *     → Realtime INSERT recipient_id=eq.{user}
 *     → recipient's NotificationsProvider
 *
 * A worker retries failed jobs and sends Expo push to registered devices.
 */
export const NOTIFICATION_WORKER_RPC = "process_notification_jobs";
