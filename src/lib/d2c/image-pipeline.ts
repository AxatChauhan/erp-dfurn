export interface MediaValidationResult {
  ok: boolean;
  error?: string;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB

function matchesMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 4) return false;
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mime === 'video/mp4') {
    return buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (mime === 'video/webm') {
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  if (mime === 'application/pdf') {
    return buf.subarray(0, 4).toString('ascii') === '%PDF';
  }
  return false;
}

export function validateMediaUpload(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): MediaValidationResult {
  const mime = String(mimeType || '').toLowerCase().trim();
  const isVideo = mime.startsWith('video/');
  const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;

  if (!buffer || buffer.length === 0) {
    return { ok: false, error: 'Uploaded file is empty.' };
  }
  if (buffer.length > maxBytes) {
    return {
      ok: false,
      error: `File "${fileName}" exceeds ${isVideo ? '25 MB' : '5 MB'} upload limit.`,
    };
  }
  if (!matchesMagicBytes(buffer, mime)) {
    return {
      ok: false,
      error: `File "${fileName}" contents do not match declared type (${mime}).`,
    };
  }
  return { ok: true };
}

export function assertPersistentStorageConfigured(
  env: Record<string, string | undefined> = process.env
): MediaValidationResult {
  if (env.NODE_ENV !== 'production') {
    return { ok: true };
  }
  const supaUrl = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supaKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supaUrl || !supaKey) {
    return {
      ok: false,
      error:
        'Persistent media storage is not configured (NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required in production).',
    };
  }
  return { ok: true };
}
