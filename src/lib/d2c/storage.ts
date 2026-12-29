import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertPersistentStorageConfigured } from './image-pipeline';

const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'mp4', 'webm', 'pdf']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
  'application/pdf',
]);

const D2C_BUCKET = process.env.D2C_MEDIA_BUCKET || 'site-photos';

export function isAllowedD2cMime(mimeType: string): boolean {
  return ALLOWED_MIME_TYPES.has(mimeType.toLowerCase().trim());
}

export function buildD2cStoragePath(folder: string, originalName: string): string {
  const safeFolder = folder
    .replace(/\\/g, '/')
    .replace(/\.\./g, '')
    .split('/')
    .map((seg) => seg.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/^-+|-+$/g, ''))
    .filter(Boolean)
    .join('/');

  const base = path.basename(originalName || 'asset.webp');
  const extMatch = base.toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch && ALLOWED_EXTENSIONS.has(extMatch[1]) ? extMatch[1] : 'webp';
  const stem = base
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'media';

  const nonce = crypto.randomBytes(4).toString('hex');
  const prefix = safeFolder ? `${safeFolder}/` : 'd2c/';
  return `${prefix}${stem}-${nonce}.${ext}`;
}

export function assertSupabaseUploadOk(ok: boolean, status: number, errText: string): void {
  if (!ok) {
    throw new Error(`Supabase storage upload failed (${status}): ${errText.slice(0, 200)}`);
  }
}

export async function uploadD2cMedia(
  buffer: Buffer,
  folder: string,
  originalName: string,
  contentType: string
): Promise<{ url: string; storagePath: string }> {
  if (!isAllowedD2cMime(contentType)) {
    throw new Error('Unsupported media file type. Use JPG, PNG, WebP, MP4, WebM, or PDF.');
  }

  const storagePath = buildD2cStoragePath(folder, originalName);
  const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
  const supaKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supaUrl && supaKey) {
    const encodedPath = storagePath.split('/').map(encodeURIComponent).join('/');
    const endpoint = `${supaUrl}/storage/v1/object/${encodeURIComponent(D2C_BUCKET)}/${encodedPath}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: supaKey,
        Authorization: `Bearer ${supaKey}`,
        'Content-Type': contentType,
        'x-upsert': 'true',
      },
      body: new Uint8Array(buffer),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => 'Upload error');
      assertSupabaseUploadOk(false, res.status, errText);
    }

    // Public URL for public showcase bucket, or proxy URL if private
    const publicUrl = `${supaUrl}/storage/v1/object/public/${encodeURIComponent(D2C_BUCKET)}/${encodedPath}`;
    return { url: publicUrl, storagePath };
  }

  const storageGuard = assertPersistentStorageConfigured();
  if (!storageGuard.ok) {
    throw new Error(storageGuard.error);
  }

  // Local filesystem fallback (dev / local preview)
  const localDir = path.join(process.cwd(), 'public', 'uploads', 'd2c', path.dirname(storagePath));
  await fs.mkdir(localDir, { recursive: true });
  const localFile = path.join(process.cwd(), 'public', 'uploads', 'd2c', storagePath);
  await fs.writeFile(localFile, buffer);
  return { url: `/uploads/d2c/${storagePath}`, storagePath };
}
