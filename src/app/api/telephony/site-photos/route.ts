import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyTelephonyDeviceAuth } from '@/lib/telephony/webhook-security';
import { uploadMediaToSupabase } from '@/lib/telephony/supabase-storage';

const MAX_IMAGE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB limit
const SITE_PHOTOS_BUCKET = process.env.SUPABASE_SITE_PHOTOS_BUCKET || 'call-recordings';

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyTelephonyDeviceAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json({ error: 'Multipart form data is required' }, { status: 400 });
    }

    const file = formData.get('photo') as File | null;
    const leadId = String(formData.get('leadId') || '');
    const siteVisitId = String(formData.get('siteVisitId') || '') || null;
    const category = String(formData.get('category') || 'SITE_PHOTO');
    const caption = String(formData.get('caption') || '');
    const agentName = String(formData.get('agentName') || (typeof auth === 'object' ? auth.name : 'Field Agent'));

    if (!file || !leadId) {
      return NextResponse.json({ error: 'Photo file and leadId are required' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
      return NextResponse.json({ error: 'Photo exceeds 15 MB limit' }, { status: 400 });
    }

    const today = new Date().toISOString().split('T')[0];
    const safeFileName = `sitePhotos/${file.name || 'photo.jpg'}`;
    const upload = await uploadMediaToSupabase({
      bucket: SITE_PHOTOS_BUCKET,
      buffer,
      fileName: safeFileName,
      contentType: file.type || 'image/jpeg',
      todayDate: today,
    });

    if (!upload.success || !upload.publicUrl) {
      return NextResponse.json(
        { error: `Cloud storage upload failed: ${upload.error || 'Storage unavailable'}` },
        { status: 503 }
      );
    }

    const attachment = await prisma.leadAttachment.create({
      data: {
        leadId,
        siteVisitId,
        category,
        originalName: file.name || 'photo.jpg',
        mimeType: file.type || 'image/jpeg',
        sizeBytes: buffer.length,
        url: upload.publicUrl,
        caption: caption || null,
        uploadedByName: agentName,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Site photo uploaded and linked successfully',
      attachment,
    });
  } catch (err: any) {
    console.error('Telephony site-photos POST error:', err);
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
