import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const LOCAL_APK_PATH = path.join(process.cwd(), 'public', 'downloads', 'dfurn-field-crm.apk');

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const checkOnly = searchParams.get('meta') === '1';

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
  const cloudApkUrl = supabaseUrl
    ? `${supabaseUrl}/storage/v1/object/public/app-releases/dfurn-field-crm.apk`
    : null;

  if (fs.existsSync(LOCAL_APK_PATH)) {
    const stat = fs.statSync(LOCAL_APK_PATH);
    if (checkOnly) {
      return NextResponse.json({
        available: true,
        source: 'local',
        filename: 'dfurn-field-crm.apk',
        sizeBytes: stat.size,
        sizeMb: (stat.size / (1024 * 1024)).toFixed(2),
        version: '2.2.5',
        cloudUrl: cloudApkUrl,
      });
    }

    const fileBuffer = fs.readFileSync(LOCAL_APK_PATH);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Disposition': 'attachment; filename="dfurn-field-crm.apk"',
        'Content-Length': String(stat.size),
        'Cache-Control': 'no-store',
      },
    });
  }

  if (cloudApkUrl) {
    if (checkOnly) {
      return NextResponse.json({
        available: true,
        source: 'supabase',
        filename: 'dfurn-field-crm.apk',
        version: '2.2.5',
        cloudUrl: cloudApkUrl,
      });
    }
    return NextResponse.redirect(cloudApkUrl, 302);
  }

  return NextResponse.json(
    { error: 'Field CRM APK package has not been published yet.' },
    { status: 404 }
  );
}
