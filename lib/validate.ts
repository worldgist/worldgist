import type { MediaKind } from '@/lib/media/constants';

export const MAX_POST_BODY = 4000;
export const MAX_MESSAGE_BODY = 4000;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
export const MAX_COVER_BYTES = 8 * 1024 * 1024;

const IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic']);
const VIDEO_MIME = new Set(['video/mp4', 'video/quicktime', 'video/webm']);

function header(bytes: Uint8Array, length: number) {
  return Array.from(bytes.subarray(0, length));
}

function looksLikeJpeg(bytes: Uint8Array) {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function looksLikePng(bytes: Uint8Array) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  return bytes.length >= 8 && sig.every((value, index) => bytes[index] === value);
}

function looksLikeGif(bytes: Uint8Array) {
  const ascii = String.fromCharCode(...header(bytes, 6));
  return ascii === 'GIF87a' || ascii === 'GIF89a';
}

function looksLikeWebp(bytes: Uint8Array) {
  const riff = String.fromCharCode(...header(bytes, 4));
  const webp = String.fromCharCode(...header(bytes.subarray(8), 4));
  return riff === 'RIFF' && webp === 'WEBP';
}

function looksLikeHeic(bytes: Uint8Array) {
  if (bytes.length < 12) return false;
  const brand = String.fromCharCode(...header(bytes.subarray(4), 4));
  if (brand !== 'ftyp') return false;
  const major = String.fromCharCode(...header(bytes.subarray(8), 4)).toLowerCase();
  return major === 'heic' || major === 'heix' || major === 'mif1' || major === 'msf1' || major === 'hevc';
}

function looksLikeMp4(bytes: Uint8Array) {
  const brand = String.fromCharCode(...header(bytes.subarray(4), 4));
  return brand === 'ftyp';
}

export function mimeFromMagic(bytes: Uint8Array, kind: MediaKind): string | null {
  if (kind === 'image') {
    if (looksLikeJpeg(bytes)) return 'image/jpeg';
    if (looksLikePng(bytes)) return 'image/png';
    if (looksLikeGif(bytes)) return 'image/gif';
    if (looksLikeWebp(bytes)) return 'image/webp';
    if (looksLikeHeic(bytes)) return 'image/heic';
    return null;
  }
  if (looksLikeMp4(bytes)) return 'video/mp4';
  const riff = String.fromCharCode(...header(bytes, 4));
  if (riff === 'RIFF') return 'video/webm';
  return null;
}

export function assertAllowedMime(mime: string, kind: MediaKind) {
  const allowed = kind === 'video' ? VIDEO_MIME : IMAGE_MIME;
  if (!allowed.has(mime.toLowerCase())) {
    throw new Error(kind === 'video' ? 'That video type is not supported.' : 'That image type is not supported.');
  }
}

export function assertUploadSize(bytes: number, kind: MediaKind | 'avatar' | 'cover') {
  const limit =
    kind === 'video' ? MAX_VIDEO_BYTES : kind === 'avatar' ? MAX_AVATAR_BYTES : kind === 'cover' ? MAX_COVER_BYTES : MAX_IMAGE_BYTES;
  if (bytes > limit) {
    const mb = Math.round(limit / (1024 * 1024));
    throw new Error(`That file is too large. Max ${mb} MB.`);
  }
}

function base64ToBytes(base64: string) {
  const binary = globalThis.atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

/** Read local or remote file bytes. Prefer FileSystem on device — fetch fails for many Android URIs. */
export async function readFileBuffer(uri: string) {
  if (/^https?:\/\//i.test(uri) || uri.startsWith('blob:') || uri.startsWith('data:')) {
    const response = await fetch(uri);
    if (!response.ok && !uri.startsWith('blob:') && !uri.startsWith('data:')) {
      throw new Error('Could not read that file.');
    }
    return new Uint8Array(await response.arrayBuffer());
  }

  try {
    const { File } = await import('expo-file-system');
    const bytes = await new File(uri).bytes();
    return bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  } catch {
    // fall through
  }

  try {
    const { EncodingType, readAsStringAsync } = await import('expo-file-system/legacy');
    const base64 = await readAsStringAsync(uri, { encoding: EncodingType.Base64 });
    return base64ToBytes(base64);
  } catch {
    // fall through
  }

  try {
    const response = await fetch(uri);
    // Android local fetches often report status 0 with a usable body.
    if (response.ok || response.status === 0) {
      return new Uint8Array(await response.arrayBuffer());
    }
  } catch {
    // ignore
  }

  throw new Error('Could not read that file.');
}

export async function validateMediaBuffer(bytes: Uint8Array, kind: MediaKind) {
  assertUploadSize(bytes.byteLength, kind);
  const magic = mimeFromMagic(bytes, kind);
  if (kind === 'image' && !magic) throw new Error('That image file is not valid.');
  if (magic) assertAllowedMime(magic, kind);
  return { bytes, mime: magic ?? (kind === 'video' ? 'video/mp4' : 'image/jpeg') };
}

export const MAX_STATUS_BODY = 700;

/** Postgres text/jsonb reject U+0000; Android/iOS keyboards sometimes insert it. */
export function stripNullBytes(value: string) {
  const raw = String(value ?? '');
  let jsonSafe = raw;
  try {
    jsonSafe = JSON.parse(JSON.stringify(raw).replace(/\\u0000/gi, '')) as string;
  } catch {
    jsonSafe = raw;
  }
  let out = '';
  for (const ch of jsonSafe) {
    const code = ch.codePointAt(0) ?? 0;
    if (code === 0) continue;
    if (code < 32 && code !== 9 && code !== 10 && code !== 13) continue;
    if (code === 0xfeff) continue;
    out += ch;
  }
  return out.split('\0').join('');
}

export function utf8ToBase64(value: string) {
  const safe = stripNullBytes(value);
  const bytes: number[] = [];
  for (let i = 0; i < safe.length; i += 1) {
    const code = safe.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < safe.length) {
      const next = safe.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        const cp = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        i += 1;
        bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
        continue;
      }
      continue;
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const remain = bytes.length - i;
    const n = (bytes[i] << 16) | ((remain > 1 ? bytes[i + 1] : 0) << 8) | (remain > 2 ? bytes[i + 2] : 0);
    out += alphabet[(n >> 18) & 63] + alphabet[(n >> 12) & 63];
    out += remain > 1 ? alphabet[(n >> 6) & 63] : '=';
    out += remain > 2 ? alphabet[n & 63] : '=';
  }
  return out;
}

export function validatePostBody(text: string) {
  const body = stripNullBytes(text).trim();
  if (body.length > MAX_POST_BODY) throw new Error('That post is too long.');
  return body;
}

export function validatePostLocation(value?: string | null) {
  if (!value) return null;
  const location = stripNullBytes(value).trim();
  if (!location) return null;
  return location.slice(0, 80);
}

export function validateStatusBody(text: string, required = false) {
  const body = stripNullBytes(text).trim();
  if (required && !body) throw new Error('Type a status first.');
  if (body.length > MAX_STATUS_BODY) throw new Error('That status is too long.');
  return body;
}

export function validateMessageBody(text: string) {
  const body = stripNullBytes(text);
  if (body.length > MAX_MESSAGE_BODY) throw new Error('That message is too long.');
  return body;
}
