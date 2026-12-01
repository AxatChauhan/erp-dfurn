import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const MAX_IMAGE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB limit

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json({ error: 'Multipart form data is required' }, { status: 400 });
    }

    const file = formData.get('photo') as File | null;
    const leadId = String(formData.get('leadId') || '');
    const siteVisitId = String(formData.get('siteVisitId') || '') || null;
    const category = String(formData.get('category') || 'SITE_PHOTO');
    const caption = String(formData.get('caption') || '');
    const agentName = String(formData.get('agentName') || 'Field Agent');

    if (!file || !leadId) {
      return NextResponse.json({ error: 'Photo file and leadId are required' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
      return NextResponse.json({ error: 'Photo exceeds 15 MB limit' }, { status: 400 });
    }

    // Save locally into public/uploads/sitePhotos/<today>
    const today = new Date().toISOString().split('T')[0];
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'sitePhotos', today);
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const randomSuffix = crypto.randomBytes(3).toString('hex');
    const safeName = (file.name || 'photo.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
    const storedFileName = `${Date.now()}_${randomSuffix}_${safeName}`;
    const localFilePath = path.join(uploadDir, storedFileName);
    fs.writeFileSync(localFilePath, buffer);

    const publicUrl = `/uploads/sitePhotos/${today}/${storedFileName}`;

    // Create database LeadAttachment record
    const attachment = await prisma.leadAttachment.create({
      data: {
        leadId,
        siteVisitId,
        category,
        originalName: file.name || 'photo.jpg',
        mimeType: file.type || 'image/jpeg',
        sizeBytes: buffer.length,
        url: publicUrl,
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
