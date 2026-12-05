import crypto from 'crypto';

const DEFAULT_RECORDINGS_BUCKET = 'call-recordings';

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

    const publicUrl = `${url}/storage/v1/object/public/${bucket}/${storagePath}`;
    return {
      success: true,
      publicUrl,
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
