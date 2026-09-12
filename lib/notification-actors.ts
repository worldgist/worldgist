import type { AppNotification, NotificationKind } from '@/constants/notifications';
import { fetchAuthorsLite } from '@/lib/author-lite';
import { isLivePostId } from '@/lib/post-id';
import { accountName } from '@/lib/profile-format';

const FRIEND_NAME_KINDS = new Set<NotificationKind>(['friend_request', 'friend_accept', 'follow']);

export function isFriendNameKind(kind: NotificationKind) {
  return FRIEND_NAME_KINDS.has(kind);
}

export function notificationActorName(
  kind: NotificationKind,
  handle?: string | null,
  displayName?: string | null,
) {
  if (isFriendNameKind(kind)) return accountName(handle, displayName);
  const name = (displayName ?? '').trim();
  if (name) return name;
  return accountName(handle, displayName);
}

function needsActorLookup(item: AppNotification) {
  if (!isLivePostId(item.actorId)) return false;
  const handle = (item.actorHandle ?? '').replace(/^@/, '').trim();
  if (isFriendNameKind(item.kind) && !handle) return true;
  const name = (item.actorName ?? '').trim();
  return !handle && (!name || name.toLowerCase() === 'someone');
}

export async function attachNotificationActors(items: AppNotification[]): Promise<AppNotification[]> {
  const ids = [...new Set(items.filter(needsActorLookup).map((item) => item.actorId))];
  if (!ids.length) return items;
  const authors = await fetchAuthorsLite(ids);
  if (!authors.size) return items;
  return items.map((item) => {
    const author = authors.get(item.actorId);
    if (!author) return item;
    const username = (author.username ?? '').trim();
    return {
      ...item,
      actorName: username || item.actorName || author.name,
      actorHandle: author.handle || item.actorHandle,
      actorAvatar: item.actorAvatar || author.avatarUri,
      actorVerified: item.actorVerified || author.verified,
    };
  });
}

export function mergeNotificationActor(current: AppNotification, next: AppNotification): AppNotification {
  return {
    ...next,
    actorName: next.actorName || current.actorName,
    actorHandle: next.actorHandle || current.actorHandle,
    actorAvatar: next.actorAvatar || current.actorAvatar,
    actorVerified: next.actorVerified || current.actorVerified,
  };
}
