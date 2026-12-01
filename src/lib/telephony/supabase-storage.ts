import crypto from 'crypto';

const SUPABASE_BUCKET = 'call-recordings';

const MIME_MAP: Record<string, string> = {
  m4a: 'audio/m4a',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  aac: 'audio/aac',
  amr: 'audio/amr',
  '3gp': 'audio/3gpp',
  ogg: 'audio/ogg',
};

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

export async function uploadCallRecordingToSupabase({
  buffer,
  fileName,
  todayDate,
}: UploadRecordingOptions): Promise<UploadRecordingResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://mwvbjdifhphfpvrnqqhs.supabase.co';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  const today = todayDate || new Date().toISOString().split('T')[0];
  const ext = (fileName.split('.').pop() || 'm4a').toLowerCase();
  const mimeType = MIME_MAP[ext] || 'audio/m4a';

  const randomSuffix = crypto.randomBytes(3).toString('hex');
  const safeBaseName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storedFileName = `${Date.now()}_${randomSuffix}_${safeBaseName}`;
  const storagePath = `${today}/${storedFileName}`;

  if (!key) {
    console.warn('[Supabase Storage] SUPABASE_SERVICE_ROLE_KEY is not defined. Falling back to local storage.');
    return {
      success: false,
      publicUrl: `/uploads/callRecordings/${storagePath}`,
      storagePath,
      sizeBytes: buffer.length,
      error: 'Missing SUPABASE_SERVICE_ROLE_KEY',
    };
  }

  try {
    const uploadUrl = `${url}/storage/v1/object/${SUPABASE_BUCKET}/${storagePath}`;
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
      console.error(`[Supabase Storage] Upload failed (${res.status}): ${errText}`);
      return {
        success: false,
        publicUrl: `/uploads/callRecordings/${storagePath}`,
        storagePath,
        sizeBytes: buffer.length,
        error: `Supabase upload HTTP ${res.status}: ${errText}`,
      };
    }

    const publicUrl = `${url}/storage/v1/object/public/${SUPABASE_BUCKET}/${storagePath}`;
    console.log(`[Supabase Storage] Call recording uploaded: ${publicUrl} (${buffer.length} bytes)`);

    return {
      success: true,
      publicUrl,
      storagePath,
      sizeBytes: buffer.length,
    };
  } catch (err: any) {
    console.error('[Supabase Storage] Exception uploading call recording:', err);
    return {
      success: false,
      publicUrl: `/uploads/callRecordings/${storagePath}`,
      storagePath,
      sizeBytes: buffer.length,
      error: err.message,
    };
  }
}
