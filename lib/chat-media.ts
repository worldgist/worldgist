import { compressImage } from '@/lib/compress-image';
import { logError } from '@/lib/log';
import { isLocalMediaUri } from '@/lib/post-id';
import { requireSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { assertUploadSize, mimeFromMagic, readFileBuffer, stripNullBytes } from '@/lib/validate';

export const CHAT_MEDIA_BUCKET = 'chat-media';
export const MAX_CHAT_FILE_BYTES = 50 * 1024 * 1024;

export type ChatMediaKind = 'image' | 'video' | 'audio' | 'file';

const FILE_META_PREFIX = '__wgfile__:';
const VOICE_META_PREFIX = '__wgvoice__:';

type FileMetaPayload = {
  n?: string;
  m?: string | null;
  s?: number | null;
  p?: string | null;
  c?: string | null;
};

type VoiceMetaPayload = {
  d?: number | null;
  m?: string | null;
};

export function encodeFileMessageBody(input: {
  fileName?: string;
  mimeType?: string | null;
  fileSize?: number | null;
  fileText?: string | null;
  caption?: string | null;
}) {
  const payload: FileMetaPayload = {
    n: stripNullBytes(input.fileName || 'Document').slice(0, 180),
    m: input.mimeType ? stripNullBytes(input.mimeType).slice(0, 120) : null,
    s: typeof input.fileSize === 'number' && Number.isFinite(input.fileSize) ? Math.max(0, Math.round(input.fileSize)) : null,
    p: input.fileText ? stripNullBytes(input.fileText).slice(0, 1500) : null,
    c: input.caption?.trim() ? stripNullBytes(input.caption.trim()).slice(0, 500) : null,
  };
  return `${FILE_META_PREFIX}${JSON.stringify(payload)}`;
}

export function decodeFileMessageBody(body?: string | null) {
  const raw = typeof body === 'string' ? body : '';
  if (!raw.startsWith(FILE_META_PREFIX)) {
    return {
      text: raw,
      fileName: undefined as string | undefined,
      mimeType: undefined as string | undefined,
      fileSize: undefined as number | undefined,
      fileText: undefined as string | undefined,
    };
  }
  try {
    const parsed = JSON.parse(raw.slice(FILE_META_PREFIX.length)) as FileMetaPayload;
    return {
      text: typeof parsed.c === 'string' ? parsed.c : '',
      fileName: typeof parsed.n === 'string' ? parsed.n : undefined,
      mimeType: typeof parsed.m === 'string' ? parsed.m : undefined,
      fileSize: typeof parsed.s === 'number' ? parsed.s : undefined,
      fileText: typeof parsed.p === 'string' ? parsed.p : undefined,
    };
  } catch {
    return {
      text: raw,
      fileName: undefined,
      mimeType: undefined,
      fileSize: undefined,
      fileText: undefined,
    };
  }
}

export function encodeVoiceMessageBody(input: { duration?: number | null; mimeType?: string | null }) {
  const payload: VoiceMetaPayload = {
    d:
      typeof input.duration === 'number' && Number.isFinite(input.duration)
        ? Math.max(0, Math.round(input.duration))
        : null,
    m: input.mimeType ? stripNullBytes(input.mimeType).slice(0, 120) : null,
  };
  return `${VOICE_META_PREFIX}${JSON.stringify(payload)}`;
}

export function decodeVoiceMessageBody(body?: string | null) {
  const raw = typeof body === 'string' ? body : '';
  if (!raw.startsWith(VOICE_META_PREFIX)) {
    return {
      text: raw || 'Voice message',
      duration: undefined as number | undefined,
      mimeType: undefined as string | undefined,
    };
  }
  try {
    const parsed = JSON.parse(raw.slice(VOICE_META_PREFIX.length)) as VoiceMetaPayload;
    return {
      text: 'Voice message',
      duration: typeof parsed.d === 'number' ? parsed.d : undefined,
      mimeType: typeof parsed.m === 'string' ? parsed.m : undefined,
    };
  } catch {
    return {
      text: 'Voice message',
      duration: undefined,
      mimeType: undefined,
    };
  }
}

function extFromName(fileName?: string | null, mime?: string | null, kind?: ChatMediaKind) {
  const fromName = (fileName ?? '').split('?')[0]?.split('#')[0]?.match(/\.([a-zA-Z0-9]+)$/)?.[1];
  if (fromName) return fromName.toLowerCase().slice(0, 12);
  if (mime?.includes('pdf')) return 'pdf';
  if (mime?.includes('png')) return 'png';
  if (mime?.includes('webp')) return 'webp';
  if (mime?.includes('gif')) return 'gif';
  if (mime?.includes('jpeg') || mime?.includes('jpg')) return 'jpg';
  if (mime?.includes('quicktime')) return 'mov';
  if (mime?.includes('webm')) return 'webm';
  if (mime?.includes('mp4')) return kind === 'audio' ? 'm4a' : 'mp4';
  if (mime?.includes('mpeg') || mime?.includes('mp3')) return 'mp3';
  if (mime?.includes('wav')) return 'wav';
  if (mime?.includes('aac')) return 'aac';
  if (kind === 'image') return 'jpg';
  if (kind === 'video') return 'mp4';
  if (kind === 'audio') return 'm4a';
  return 'bin';
}

function guessMime(fileName?: string | null, mime?: string | null, kind?: ChatMediaKind) {
  if (mime && mime.includes('/')) return mime.toLowerCase();
  const ext = extFromName(fileName, mime, kind);
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'heic') return 'image/heic';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'mov') return 'video/quicktime';
  if (ext === 'webm') return kind === 'audio' ? 'audio/webm' : 'video/webm';
  if (ext === 'mp4') return kind === 'audio' ? 'audio/mp4' : 'video/mp4';
  if (ext === 'mp3') return 'audio/mpeg';
  if (ext === 'm4a') return 'audio/mp4';
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'aac') return 'audio/aac';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'txt') return 'text/plain';
  if (ext === 'csv') return 'text/csv';
  if (ext === 'json') return 'application/json';
  if (ext === 'zip') return 'application/zip';
  if (ext === 'doc') return 'application/msword';
  if (ext === 'docx') return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (ext === 'xls') return 'application/vnd.ms-excel';
  if (ext === 'xlsx') return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (ext === 'ppt') return 'application/vnd.ms-powerpoint';
  if (ext === 'pptx') return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  if (kind === 'image') return 'image/jpeg';
  if (kind === 'video') return 'video/mp4';
  if (kind === 'audio') return 'audio/mp4';
  return 'application/octet-stream';
}

async function putChatObject(path: string, uri: string, mime: string, kind: ChatMediaKind) {
  const raw = await readFileBuffer(uri);
  if (kind === 'image' || kind === 'video') {
    assertUploadSize(raw.byteLength, kind);
  } else if (raw.byteLength > MAX_CHAT_FILE_BYTES) {
    throw new Error('That file is too large. Max 50 MB.');
  }
  let contentType = mime;
  if (kind === 'image' || kind === 'video') {
    const magic = mimeFromMagic(raw, kind);
    if (magic) contentType = magic;
  }
  const { error } = await supabase.storage.from(CHAT_MEDIA_BUCKET).upload(path, raw, {
    contentType,
    upsert: true,
  });
  if (error) {
    logError('upload', error, { path: path.slice(0, 80), kind });
    throw error;
  }
  const { data } = supabase.storage.from(CHAT_MEDIA_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path, mime: contentType, bytes: raw.byteLength };
}

/** Upload a chat attachment and return a public HTTPS URL for messages.media_url. */
export async function uploadChatMedia(input: {
  conversationId: string;
  messageId: string;
  uri: string;
  kind: ChatMediaKind;
  mimeType?: string | null;
  fileName?: string | null;
}) {
  if (!isLocalMediaUri(input.uri)) {
    return {
      url: input.uri,
      path: '',
      mime: guessMime(input.fileName, input.mimeType, input.kind),
      bytes: 0,
    };
  }
  const ownerId = await requireSession();
  const ext = extFromName(input.fileName, input.mimeType, input.kind);
  const path = `${ownerId}/${input.conversationId}/${input.messageId}.${ext}`;

  if (input.kind === 'image') {
    const compressed = await compressImage(input.uri, 'full');
    return putChatObject(path.replace(/\.[^.]+$/, '.jpg'), compressed.uri, 'image/jpeg', 'image');
  }

  return putChatObject(path, input.uri, guessMime(input.fileName, input.mimeType, input.kind), input.kind);
}
