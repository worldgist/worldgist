export type MediaVariant = 'avatar' | 'thumb' | 'card' | 'full';

const WIDTH: Record<MediaVariant, number> = {
  avatar: 96,
  thumb: 240,
  card: 640,
  full: 1080,
};

const QUALITY: Record<MediaVariant, number> = {
  avatar: 60,
  thumb: 45,
  card: 55,
  full: 72,
};

function picsumSized(url: string, width: number) {
  return url.replace(/\/\d+\/\d+(?:$|\?)/, `/${width}/${Math.round(width * 0.6)}${url.includes('?') ? '?' : ''}`);
}

function unsplashSized(url: string, width: number, quality: number) {
  try {
    const next = new URL(url);
    next.searchParams.set('w', String(width));
    next.searchParams.set('q', String(quality));
    next.searchParams.set('fit', 'crop');
    next.searchParams.set('auto', 'format');
    return next.toString();
  } catch {
    return url;
  }
}

function supabaseRender(url: string, width: number, quality: number, resize: 'contain' | 'cover' = 'contain') {
  if (!url.includes('/storage/v1/object/')) return null;
  const rendered = url.replace('/storage/v1/object/', '/storage/v1/render/image/');
  const join = rendered.includes('?') ? '&' : '?';
  return `${rendered}${join}width=${width}&height=${width}&resize=${resize}&quality=${quality}`;
}

function isStatusMediaObject(url: string) {
  return /\/post-media\/[^/]+\/status\//.test(url);
}

function siblingThumb(url: string) {
  if (url.includes('.thumb.')) return url;
  return url.replace(/(\.[a-zA-Z0-9]+)(\?.*)?$/, '.thumb$1$2');
}

function isPostMediaObject(url: string) {
  return /\/storage\/v1\/object\/(?:public|sign)\/post-media\//.test(url);
}

function isProfileObject(url: string) {
  return /\/storage\/v1\/object\/(?:public|sign)\/(avatars|covers)\//.test(url);
}

export function isRemoteMediaUrl(uri?: string | null) {
  return Boolean(uri && /^https?:\/\//i.test(uri));
}

export function mediaUrl(uri: string | undefined | null, variant: MediaVariant = 'card') {
  if (!uri) return undefined;
  if (!isRemoteMediaUrl(uri)) return uri;
  const width = WIDTH[variant];
  const quality = QUALITY[variant];
  if (uri.includes('picsum.photos')) return picsumSized(uri, width);
  if (uri.includes('images.unsplash.com') || uri.includes('unsplash.com')) return unsplashSized(uri, width, quality);
  if (variant === 'full') return uri;
  if (isProfileObject(uri) || variant === 'avatar') return uri;
  if (variant === 'thumb' || variant === 'card') {
    if (uri.includes('.thumb.') || uri.includes('.preview.')) return uri;
    if (isStatusMediaObject(uri)) {
      const resize = variant === 'thumb' ? 'cover' : 'contain';
      return supabaseRender(uri, width, quality, resize) ?? uri;
    }
    if (isPostMediaObject(uri)) {
      const thumb = siblingThumb(uri);
      if (thumb !== uri) return thumb;
    }
    return supabaseRender(uri, width, quality, variant === 'thumb' ? 'cover' : 'contain') ?? uri;
  }
  return supabaseRender(uri, width, quality) ?? uri;
}

export function mediaFallbacks(uri: string | undefined | null, variant: MediaVariant = 'card') {
  if (!uri) return [];
  const primary = mediaUrl(uri, variant);
  const rendered = isRemoteMediaUrl(uri) ? supabaseRender(uri, WIDTH[variant], QUALITY[variant]) : null;
  const out = [primary, rendered, uri].filter((item, index, list): item is string => Boolean(item) && list.indexOf(item) === index);
  return out;
}

export function prefetchUrls(uris: Array<string | undefined | null>, variant: MediaVariant = 'card') {
  return uris.map((uri) => mediaUrl(uri, variant)).filter((item): item is string => Boolean(item));
}
