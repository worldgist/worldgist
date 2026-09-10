export type InAppBannerPayload = {
  kind?: string;
  actorId?: string;
  conversationId?: string;
  callId?: string;
  requestId?: string;
  postId?: string;
  [key: string]: string | undefined;
};

export type InAppBanner = {
  id: string;
  title: string;
  body: string;
  data?: InAppBannerPayload;
};

type Listener = (banner: InAppBanner | null) => void;

const listeners = new Set<Listener>();
let current: InAppBanner | null = null;
let hideTimer: ReturnType<typeof setTimeout> | null = null;

function emit() {
  for (const listener of listeners) listener(current);
}

export function subscribeInAppBanner(listener: Listener) {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissInAppBanner() {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  current = null;
  emit();
}

export function presentInAppBanner(input: {
  title: string;
  body: string;
  data?: InAppBannerPayload;
  durationMs?: number;
}) {
  if (hideTimer) clearTimeout(hideTimer);
  current = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: input.title,
    body: input.body,
    data: input.data,
  };
  emit();
  hideTimer = setTimeout(() => {
    current = null;
    emit();
    hideTimer = null;
  }, input.durationMs ?? 4500);
}
