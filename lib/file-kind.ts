export function fileExtension(fileName?: string, mimeType?: string) {
  const fromName = fileName?.split('.').pop()?.trim();
  if (fromName && fromName !== fileName && fromName.length <= 5) {
    return fromName.toUpperCase();
  }
  const mime = (mimeType ?? '').toLowerCase();
  if (mime.includes('pdf')) return 'PDF';
  if (mime.includes('word') || mime.includes('msword')) return 'DOC';
  if (mime.includes('sheet') || mime.includes('excel')) return 'XLS';
  if (mime.includes('presentation') || mime.includes('powerpoint')) return 'PPT';
  if (mime.startsWith('text/plain')) return 'TXT';
  if (mime.includes('json')) return 'JSON';
  if (mime.includes('csv')) return 'CSV';
  if (mime.includes('markdown')) return 'MD';
  return 'FILE';
}

export function isTextDocument(fileName?: string, mimeType?: string) {
  const mime = (mimeType ?? '').toLowerCase();
  if (mime.startsWith('text/')) return true;
  if (mime.includes('json') || mime.includes('csv') || mime.includes('xml')) return true;
  const ext = fileName?.split('.').pop()?.toLowerCase();
  return ['txt', 'md', 'csv', 'json', 'log', 'xml', 'html'].includes(ext ?? '');
}

export function formatDocumentMeta(fileName?: string, mimeType?: string, fileSize?: number) {
  const ext = fileExtension(fileName, mimeType);
  const size = formatFileSize(fileSize);
  return [ext, size].filter(Boolean).join(' · ');
}

export function formatFileSize(bytes?: number) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function readTextDocument(uri: string) {
  try {
    if (!/^https?:\/\//i.test(uri)) {
      try {
        const { File } = await import('expo-file-system');
        const text = await new File(uri).text();
        return text.replace(/\u0000/g, '').replace(/\r\n/g, '\n').trimEnd().slice(0, 50000);
      } catch {
        const { EncodingType, readAsStringAsync } = await import('expo-file-system/legacy');
        const text = await readAsStringAsync(uri, { encoding: EncodingType.UTF8 });
        return text.replace(/\u0000/g, '').replace(/\r\n/g, '\n').trimEnd().slice(0, 50000);
      }
    }
    const response = await fetch(uri);
    const text = await response.text();
    return text.replace(/\u0000/g, '').replace(/\r\n/g, '\n').trimEnd().slice(0, 50000);
  } catch {
    return null;
  }
}
