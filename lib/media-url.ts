export type MediaVariant = 'avatar' | 'thumb' | 'card' | 'full';

const WIDTH: Record<MediaVariant, number> = {
  avatar: 96,
  thumb: 360,
  card: 720,
  full: 1280,
};

const QUALITY: Record<MediaVariant, number> = {
  avatar: 60,
  thumb: 45,
  card: 55,
  full: 70,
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

function isPostMediaObject(url: string) {
  return /\/storage\/v1\/object\/(?:public|sign)\/post-media\//.test(url);
}

function isProfileObject(url: string) {
  return /\/storage\/v1\/object\/(?:public|sign)\/(avatars|covers)\//.test(url);
}

/** Rewrite stored object URL to a sibling size file written at upload. */
function siblingVariant(url: string, variant: 'thumb' | 'preview') {
  if (url.includes(`.${variant}.`)) return url;
  if (variant === 'thumb') {
    if (url.includes('.preview.')) return url.replace('.preview.', '.thumb.');
    return url.replace(/(\.[a-zA-Z0-9]+)(\?.*)?$/, '.thumb$1$2');
  }
  if (url.includes('.thumb.')) return url.replace('.thumb.', '.preview.');
  return url.replace(/(\.[a-zA-Z0-9]+)(\?.*)?$/, '.preview$1$2');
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
    if (isStatusMediaObject(uri)) {
      const resize = variant === 'thumb' ? 'cover' : 'contain';
      return supabaseRender(uri, width, quality, resize) ?? uri;
    }
    if (isPostMediaObject(uri)) {
      // Prefer dedicated uploaded siblings over the full object.
      if (variant === 'thumb') {
        if (uri.includes('.thumb.')) return uri;
        return siblingVariant(uri, 'thumb');
      }
      if (uri.includes('.preview.') || uri.includes('.thumb.')) return uri;
      return siblingVariant(uri, 'preview');
    }
    return supabaseRender(uri, width, quality, variant === 'thumb' ? 'cover' : 'contain') ?? uri;
  }
  return supabaseRender(uri, width, quality) ?? uri;
}

export function mediaFallbacks(uri: string | undefined | null, variant: MediaVariant = 'card') {
  if (!uri) return [];
  const primary = mediaUrl(uri, variant);
  const rendered = isRemoteMediaUrl(uri) ? supabaseRender(uri, WIDTH[variant], QUALITY[variant]) : null;
  // Prefer sized URLs first; keep original last so a missing sibling can recover.
  const out = [primary, rendered, uri].filter(
    (item, index, list): item is string => Boolean(item) && list.indexOf(item) === index,
  );
  return out;
}

export function prefetchUrls(uris: Array<string | undefined | null>, variant: MediaVariant = 'card') {
  return uris.map((uri) => mediaUrl(uri, variant)).filter((item): item is string => Boolean(item));
}
