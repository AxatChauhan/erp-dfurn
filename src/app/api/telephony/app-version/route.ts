import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

export async function GET() {
  try {
    const versionFile = path.join(process.cwd(), 'public', 'downloads', 'version.json');
    let meta: Record<string, any> = {
      packageId: 'com.dfurn.app',
      versionCode: 21,
      versionName: '4.0.0',
      minSupportedVersionCode: 21,
      filename: 'dfurn-field-crm.apk',
      releaseNotes:
        "d'furn Mobile ERP v4.0.0 · All 13 ERP modules with role-based access, instant PDF & print export, camera & delivery checklists, and real-time push alerts.",
    };
    if (fs.existsSync(versionFile)) {
      const parsed = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
      meta = { ...meta, ...parsed };
    }
    return NextResponse.json({
      success: true,
      packageId: meta.packageId || 'com.dfurn.app',
      latestVersionCode: Number(meta.versionCode || 21),
      latestVersionName: String(meta.versionName || '4.0.0'),
      minSupportedVersionCode: Number(meta.minSupportedVersionCode || 21),
      downloadPath: '/download-app',
      releaseNotes: String(meta.releaseNotes || ''),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Version check failed' }, { status: 500 });
  }
}
