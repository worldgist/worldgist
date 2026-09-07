import { CHATS } from '@/constants/chats';
import {
  disappearLabel,
  visibilityLabel,
  type DisappearAfter,
  type Visibility,
  type WhoCanCall,
} from '@/context/app-settings-context';

export function isKnownContact(chatId?: string | null) {
  if (!chatId) return false;
  return CHATS.some((chat) => chat.id === chatId);
}

export function canSeeLastSeen(visibility: Visibility) {
  return visibility !== 'nobody';
}

export function canSeeOthersStatus(visibility: Visibility) {
  return visibility !== 'nobody';
}

export function othersSeeMyPhoto(visibility: Visibility) {
  return visibility !== 'nobody';
}

export function disappearMs(value: DisappearAfter) {
  switch (value) {
    case '24h':
      return 24 * 60 * 60 * 1000;
    case '7d':
      return 7 * 24 * 60 * 60 * 1000;
    case '90d':
      return 90 * 24 * 60 * 60 * 1000;
    default:
      return null;
  }
}

export function disappearRemaining(expiresAt: number, now = Date.now()) {
  const ms = expiresAt - now;
  if (ms <= 0) return 'Expired';
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

export function lastSeenSubtitle(
  visibility: Visibility,
  lastSeen: string | undefined,
  fallback: string,
) {
  if (!canSeeLastSeen(visibility)) return fallback;
  return lastSeen ? `last seen ${lastSeen}` : fallback;
}

export type PrivacyNotice = {
  title: string;
  message: string;
};

export function lastSeenNotice(value: Visibility): PrivacyNotice {
  if (value === 'nobody') {
    return {
      title: 'Updated!',
      message: 'Your last seen is hidden. You also will not see when other people were last online.',
    };
  }
  if (value === 'contacts') {
    return {
      title: 'Updated!',
      message: 'Only people in your chats can see when you were last online.',
    };
  }
  return {
    title: 'Updated!',
    message: 'Anyone on Worldgist can see when you were last online.',
  };
}

export function profilePhotoNotice(value: Visibility): PrivacyNotice {
  if (value === 'nobody') {
    return {
      title: 'Updated!',
      message: 'Your profile photo is hidden from other people. You can still see it on your profile.',
    };
  }
  if (value === 'contacts') {
    return {
      title: 'Updated!',
      message: 'Only people in your chats can see your profile photo.',
    };
  }
  return {
    title: 'Updated!',
    message: 'Anyone on Worldgist can see your profile photo.',
  };
}

export function statusNotice(value: Visibility): PrivacyNotice {
  if (value === 'nobody') {
    return {
      title: 'Updated!',
      message: 'Your status is only for you. Status from other people is hidden.',
    };
  }
  if (value === 'contacts') {
    return {
      title: 'Updated!',
      message: 'Only people in your chats can see your status.',
    };
  }
  return {
    title: 'Updated!',
    message: 'Anyone on Worldgist can see your status.',
  };
}

export function readReceiptsNotice(enabled: boolean): PrivacyNotice {
  return {
    title: 'Updated!',
    message: enabled
      ? 'People will see when you have read their messages.'
      : 'Read receipts are off. Your sent messages show a single tick, and you will not send seen receipts.',
  };
}

export function disappearingNotice(value: DisappearAfter): PrivacyNotice {
  if (value === 'off') {
    return {
      title: 'Updated!',
      message: 'New messages will stay in your chats until you delete them.',
    };
  }
  return {
    title: 'Updated!',
    message: `New messages will disappear after ${disappearLabel(value).toLowerCase()}.`,
  };
}

export function screenshotsNotice(enabled: boolean): PrivacyNotice {
  return {
    title: 'Updated!',
    message: enabled
      ? 'Chats will warn that screenshots are blocked.'
      : 'Screenshots are allowed in chats again.',
  };
}

export function whoCanCallNotice(value: WhoCanCall): PrivacyNotice {
  return {
    title: 'Updated!',
    message:
      value === 'contacts'
        ? 'Only people in your chats can call you. Unknown callers are blocked.'
        : 'Anyone can place a voice or video call to you.',
  };
}

export function visibilityPreview(value: Visibility) {
  return visibilityLabel(value);
}
