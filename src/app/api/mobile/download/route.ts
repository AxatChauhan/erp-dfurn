import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const DEFAULT_APK_FILENAME = 'dfurn-field-crm.apk';
const LOCAL_APK_PATH = path.join(process.cwd(), 'public', 'downloads', DEFAULT_APK_FILENAME);
const DEFAULT_APP_VERSION = '4.1.0';
const DEFAULT_VERSION_CODE = 22;

function extractManifestMeta(data: any): {
  version?: string;
  versionCode?: number;
  sizeBytes?: number;
  sizeMb?: string;
} {
  if (!data || typeof data !== 'object') return {};
  const out: { version?: string; versionCode?: number; sizeBytes?: number; sizeMb?: string } = {};
  if (data.versionName) out.version = String(data.versionName);
  if (typeof data.versionCode === 'number' && data.versionCode > 0) {
    out.versionCode = data.versionCode;
  }
  if (typeof data.sizeBytes === 'number' && data.sizeBytes > 0) {
    out.sizeBytes = data.sizeBytes;
    out.sizeMb = (data.sizeBytes / (1024 * 1024)).toFixed(2);
  }
  return out;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const checkOnly = searchParams.get('meta') === '1';

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
  const cloudApkUrl = supabaseUrl
    ? `${supabaseUrl}/storage/v1/object/public/app-releases/${DEFAULT_APK_FILENAME}`
    : null;

  const cloudVersionUrl = supabaseUrl
    ? `${supabaseUrl}/storage/v1/object/public/app-releases/version.json`
    : null;
  const localVersionPath = path.join(process.cwd(), 'public', 'downloads', 'version.json');

  let localVersion = DEFAULT_APP_VERSION;
  let localVersionCode = DEFAULT_VERSION_CODE;
  try {
    if (fs.existsSync(localVersionPath)) {
      const localMeta = extractManifestMeta(JSON.parse(fs.readFileSync(localVersionPath, 'utf8')));
      if (localMeta.version) localVersion = localMeta.version;
      if (localMeta.versionCode) localVersionCode = localMeta.versionCode;
    }
  } catch {
    // Ignore malformed local version manifest
  }

  if (fs.existsSync(LOCAL_APK_PATH)) {
    const stat = fs.statSync(LOCAL_APK_PATH);
    if (checkOnly) {
      return NextResponse.json(
        {
          available: true,
          source: 'local',
          filename: DEFAULT_APK_FILENAME,
          sizeBytes: stat.size,
          sizeMb: (stat.size / (1024 * 1024)).toFixed(2),
          version: localVersion,
          versionCode: localVersionCode,
          cloudUrl: cloudApkUrl,
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const fileBuffer = fs.readFileSync(LOCAL_APK_PATH);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Disposition': `attachment; filename="${DEFAULT_APK_FILENAME}"`,
        'Content-Length': String(stat.size),
        'Cache-Control': 'no-store',
      },
    });
  }

  if (cloudApkUrl) {
    if (checkOnly) {
      let version = localVersion;
      let versionCode = localVersionCode;
      let sizeBytes: number | undefined;
      let sizeMb: string | undefined;

      try {
        const res = cloudVersionUrl ? await fetch(cloudVersionUrl, { cache: 'no-store' }) : null;
        if (res && res.ok) {
          const parsed = extractManifestMeta(await res.json());
          if (parsed.version) version = parsed.version;
          if (parsed.versionCode) versionCode = parsed.versionCode;
          sizeBytes = parsed.sizeBytes;
          sizeMb = parsed.sizeMb;
        } else if (fs.existsSync(localVersionPath)) {
          const parsed = extractManifestMeta(JSON.parse(fs.readFileSync(localVersionPath, 'utf8')));
          if (parsed.version) version = parsed.version;
          if (parsed.versionCode) versionCode = parsed.versionCode;
          sizeBytes = parsed.sizeBytes;
          sizeMb = parsed.sizeMb;
        }
      } catch {
        // Use defaults if version manifest fetch fails
      }

      return NextResponse.json(
        {
          available: true,
          source: 'supabase',
          filename: DEFAULT_APK_FILENAME,
          sizeBytes,
          sizeMb,
          version,
          versionCode,
          cloudUrl: cloudApkUrl,
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return NextResponse.redirect(cloudApkUrl, 302);
  }

  return NextResponse.json(
    { error: "d'furn Mobile ERP APK package has not been published yet." },
    { status: 404 }
  );
}
