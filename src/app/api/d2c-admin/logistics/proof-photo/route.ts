import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { validateMediaUpload } from '@/lib/d2c/image-pipeline';
import { uploadD2cMedia } from '@/lib/d2c/storage';
import { DEFAULT_INSTALL_CHECKLIST, generateHandoverOtp } from '@/lib/d2c/delivery-rules';

export async function POST(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.logistics');
  if (auth.errorResponse) return auth.errorResponse;

  const form = await req.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ error: 'Multipart form data expected.' }, { status: 400 });
  }

  const orderId = String(form.get('orderId') || '').trim();
  const phase = String(form.get('phase') || 'after') === 'before' ? 'before' : 'after';
  const file = form.get('file');
  if (!orderId || !(file instanceof File)) {
    return NextResponse.json({ error: 'orderId and photo file are required.' }, { status: 400 });
  }

  const order = await prisma.d2cOrder.findUnique({
    where: { id: orderId },
    include: { installAssignment: true },
  });
  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const mime = file.type || 'image/webp';
  const validation = validateMediaUpload(buffer, mime, file.name);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  let url = '';
  try {
    const uploaded = await uploadD2cMedia(buffer, `install-proofs/${orderId}/${phase}`, file.name, mime);
    url = uploaded.url;
  } catch (err) {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Cloud storage upload failed.' },
        { status: 500 }
      );
    }
    const ext = (path.extname(file.name) || '.jpg').toLowerCase();
    const safeName = `${phase}-${Date.now()}${ext}`;
    const dir = path.join(process.cwd(), 'public', 'uploads', 'install-proofs', orderId);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, safeName), buffer);
    url = `/uploads/install-proofs/${encodeURIComponent(orderId)}/${safeName}`;
  }

  const existing = order.installAssignment;
  const nextBefore = phase === 'before' ? [...(existing?.beforePhotoUrls || []), url] : existing?.beforePhotoUrls || [];
  const nextAfter = phase === 'after' ? [...(existing?.afterPhotoUrls || []), url] : existing?.afterPhotoUrls || [];

  const assignment = await prisma.d2cInstallAssignment.upsert({
    where: { orderId },
    create: {
      orderId,
      status: 'installing',
      deliveryOtpCode: generateHandoverOtp(),
      checklistJson: DEFAULT_INSTALL_CHECKLIST as unknown as object,
      beforePhotoUrls: nextBefore,
      afterPhotoUrls: nextAfter,
      updatedById: auth.ctx.session.userId,
      updatedByName: auth.ctx.session.name,
    },
    update: {
      beforePhotoUrls: nextBefore,
      afterPhotoUrls: nextAfter,
      updatedById: auth.ctx.session.userId,
      updatedByName: auth.ctx.session.name,
    },
  });

  return NextResponse.json({ ok: true, url, assignment }, { status: 201 });
}
