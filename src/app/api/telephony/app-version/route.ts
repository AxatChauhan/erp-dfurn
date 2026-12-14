import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

export async function GET() {
  try {
    const versionFile = path.join(process.cwd(), 'public', 'downloads', 'version.json');
    let meta: Record<string, any> = {
      packageId: 'com.dfurn.app',
      versionCode: 20,
      versionName: '3.0.2',
      minSupportedVersionCode: 17,
      filename: 'dfurn-app.apk',
      releaseNotes: "Latest d'furn mobile release",
    };
    if (fs.existsSync(versionFile)) {
      const parsed = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
      meta = { ...meta, ...parsed };
    }
    return NextResponse.json({
      success: true,
      packageId: meta.packageId || 'com.dfurn.app',
      latestVersionCode: Number(meta.versionCode || 20),
      latestVersionName: String(meta.versionName || '3.0.2'),
      minSupportedVersionCode: Number(meta.minSupportedVersionCode || 17),
      downloadPath: '/download-app',
      releaseNotes: String(meta.releaseNotes || ''),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Version check failed' }, { status: 500 });
  }
}
