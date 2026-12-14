import crypto from 'crypto';

const DEFAULT_RECORDINGS_BUCKET = 'call-recordings';
export const ALLOWED_MEDIA_BUCKETS = new Set(['call-recordings', 'site-photos']);

function isSafeStoragePath(storagePath: string): boolean {
  if (!storagePath || storagePath.length > 512) return false;
  if (storagePath.startsWith('/') || storagePath.includes('..') || storagePath.includes('\\') || storagePath.includes('\0')) {
    return false;
  }
  return true;
}

export function buildProxyMediaUrl(bucket: string, storagePath: string): string {
  return `/api/telephony/media?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(storagePath)}`;
}

export function parseSecureMediaRef(rawUrl: string | null | undefined): { bucket: string; storagePath: string } | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = trimmed.startsWith('/')
      ? new URL(trimmed, 'http://localhost')
      : new URL(trimmed);

    if (parsed.pathname === '/api/telephony/media') {
      const bucket = (parsed.searchParams.get('bucket') || '').trim();
      const storagePath = (parsed.searchParams.get('path') || '').trim();
      if (!ALLOWED_MEDIA_BUCKETS.has(bucket) || !isSafeStoragePath(storagePath)) return null;
      return { bucket, storagePath };
    }

    const supaMatch = parsed.pathname.match(/^\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/);
    if (supaMatch) {
      const bucket = decodeURIComponent(supaMatch[1]);
      const storagePath = decodeURIComponent(supaMatch[2]);
      if (!ALLOWED_MEDIA_BUCKETS.has(bucket) || !isSafeStoragePath(storagePath)) return null;
      return { bucket, storagePath };
    }
  } catch {
    return null;
  }

  return null;
}

export function toSecureMediaUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const ref = parseSecureMediaRef(trimmed);
  if (!ref) return trimmed;
  return buildProxyMediaUrl(ref.bucket, ref.storagePath);
}

export async function createSignedStorageUrl(
  bucket: string,
  storagePath: string,
  expiresInSeconds = 300
): Promise<string | null> {
  if (!ALLOWED_MEDIA_BUCKETS.has(bucket) || !isSafeStoragePath(storagePath)) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;

  const encodedPath = storagePath.split('/').map(encodeURIComponent).join('/');
  const signEndpoint = `${url}/storage/v1/object/sign/${encodeURIComponent(bucket)}/${encodedPath}`;
  try {
    const res = await fetch(signEndpoint, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const signedPath: string | undefined = data?.signedURL || data?.signedUrl;
    if (!signedPath) return null;
    if (/^https?:\/\//i.test(signedPath)) return signedPath;
    const normalized = signedPath.startsWith('/storage/v1')
      ? signedPath
      : `/storage/v1${signedPath.startsWith('/') ? signedPath : `/${signedPath}`}`;
    return `${url}${normalized}`;
  } catch {
    return null;
  }
}

const MIME_MAP: Record<string, string> = {
  m4a: 'audio/m4a',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  aac: 'audio/aac',
  amr: 'audio/amr',
  '3gp': 'audio/3gpp',
  ogg: 'audio/ogg',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
};

export interface UploadMediaOptions {
  bucket: string;
  buffer: Buffer;
  fileName: string;
  contentType?: string;
  todayDate?: string;
}

export interface UploadRecordingOptions {
  buffer: Buffer;
  fileName: string;
  todayDate?: string;
}

export interface UploadRecordingResult {
  success: boolean;
  publicUrl: string;
  proxyUrl?: string;
  storagePath: string;
  sizeBytes: number;
  error?: string;
}

export async function uploadMediaToSupabase({
  bucket,
  buffer,
  fileName,
  contentType,
  todayDate,
}: UploadMediaOptions): Promise<UploadRecordingResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  const today = todayDate || new Date().toISOString().split('T')[0];
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  const mimeType = contentType || MIME_MAP[ext] || 'application/octet-stream';

  const randomSuffix = crypto.randomBytes(3).toString('hex');
  const safeBaseName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storedFileName = `${Date.now()}_${randomSuffix}_${safeBaseName}`;
  const storagePath = `${today}/${storedFileName}`;

  if (!url || !key) {
    return {
      success: false,
      publicUrl: '',
      storagePath,
      sizeBytes: buffer.length,
      error: !key ? 'Missing SUPABASE_SERVICE_ROLE_KEY' : 'Missing NEXT_PUBLIC_SUPABASE_URL',
    };
  }

  try {
    const uploadUrl = `${url}/storage/v1/object/${bucket}/${storagePath}`;
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': mimeType,
        'x-upsert': 'true',
      },
      body: new Uint8Array(buffer) as any,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        success: false,
        publicUrl: '',
        storagePath,
        sizeBytes: buffer.length,
        error: `Supabase upload HTTP ${res.status}: ${errText}`,
      };
    }

    const proxyUrl = ALLOWED_MEDIA_BUCKETS.has(bucket)
      ? buildProxyMediaUrl(bucket, storagePath)
      : `${url}/storage/v1/object/public/${bucket}/${storagePath}`;
    return {
      success: true,
      publicUrl: proxyUrl,
      proxyUrl,
      storagePath,
      sizeBytes: buffer.length,
    };
  } catch (err: any) {
    return {
      success: false,
      publicUrl: '',
      storagePath,
      sizeBytes: buffer.length,
      error: err.message || 'Supabase storage upload failed',
    };
  }
}

export async function uploadCallRecordingToSupabase({
  buffer,
  fileName,
  todayDate,
}: UploadRecordingOptions): Promise<UploadRecordingResult> {
  return uploadMediaToSupabase({
    bucket: DEFAULT_RECORDINGS_BUCKET,
    buffer,
    fileName,
    todayDate,
  });
}
