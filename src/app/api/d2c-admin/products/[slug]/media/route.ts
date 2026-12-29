import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { uploadD2cMedia } from '@/lib/d2c/storage';
import { validateMediaUpload } from '@/lib/d2c/image-pipeline';
import { validateDualPersonMediaApproval } from '@/lib/d2c/catalog-admin-rules';
import { logD2cAudit } from '@/lib/d2c/audit';
import { revalidateD2cTags } from '@/lib/d2c/storefront-service';

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requirePermissionApi(req, 'd2c.catalog');
  if (auth.errorResponse) return auth.errorResponse;

  const { slug } = await context.params;
  const product = await prisma.d2cProduct.findUnique({ where: { slug } });
  if (!product) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  const form = await req.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ error: 'Multipart form data expected.' }, { status: 400 });
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'File upload is required.' }, { status: 400 });
  }

  const target = String(form.get('target') || 'lifestyle');
  const kind = String(form.get('kind') || 'room');
  const shadeCode = form.get('shadeCode') ? String(form.get('shadeCode')) : null;
  const variantKey = form.get('variantKey') ? String(form.get('variantKey')) : null;
  const altText = String(form.get('altText') || `${product.name} architectural view`);

  const buffer = Buffer.from(await file.arrayBuffer());
  const mime = file.type || 'image/webp';
  const validation = validateMediaUpload(buffer, mime, file.name);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }
  const uploaded = await uploadD2cMedia(buffer, `products/${slug}`, file.name, mime);

  if (target === 'variant' && variantKey) {
    const updated = await prisma.d2cProductVariant.updateMany({
      where: { productId: product.id, variantKey },
      data: { cutoutImageUrl: uploaded.url },
    });
    revalidateD2cTags(['catalog']);
    return NextResponse.json({ ok: true, url: uploaded.url, updatedCount: updated.count });
  }

  const asset = await prisma.d2cMediaAsset.create({
    data: {
      productId: product.id,
      kind,
      url: uploaded.url,
      shadeCode,
      altText,
      uses: ['gallery'],
      uploadedById: auth.ctx.session.userId,
      uploadedByName: auth.ctx.session.name,
      approved: false,
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Products',
    action: `Uploaded ${kind} media on ${slug}`,
    entity: 'product',
    entityId: slug,
    after: { mediaId: asset.id, url: asset.url },
  });

  return NextResponse.json({ ok: true, asset }, { status: 201 });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requirePermissionApi(req, 'd2c.pricingApprove');
  if (auth.errorResponse) return auth.errorResponse;

  const { slug } = await context.params;
  const body = await req.json().catch(() => null);
  const mediaId = String(body?.mediaId || '');
  const asset = await prisma.d2cMediaAsset.findUnique({ where: { id: mediaId } });
  if (!asset) {
    return NextResponse.json({ error: 'Media asset not found.' }, { status: 404 });
  }

  if (body?.approve === true) {
    const guard = validateDualPersonMediaApproval({
      uploadedById: asset.uploadedById,
      actorId: auth.ctx.session.userId,
      actorRole: auth.ctx.session.role,
    });
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }
  }

  const updated = await prisma.d2cMediaAsset.update({
    where: { id: mediaId },
    data: {
      ...(body?.approve !== undefined
        ? {
            approved: Boolean(body.approve),
            approvedById: body.approve ? auth.ctx.session.userId : null,
            approvedByName: body.approve ? auth.ctx.session.name : null,
            approvedAt: body.approve ? new Date() : null,
          }
        : {}),
      ...(Array.isArray(body?.uses) ? { uses: body.uses.map(String) } : {}),
      ...(body?.altText !== undefined ? { altText: String(body.altText) } : {}),
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Products',
    action: `${updated.approved ? 'Approved' : 'Updated'} media ${updated.id} on ${slug}`,
    entity: 'product',
    entityId: slug,
  });

  revalidateD2cTags(['catalog']);
  return NextResponse.json({ ok: true, asset: updated });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requirePermissionApi(req, 'd2c.catalog');
  if (auth.errorResponse) return auth.errorResponse;

  const { slug } = await context.params;
  const { searchParams } = new URL(req.url);
  const mediaId = searchParams.get('mediaId') || '';
  if (!mediaId) {
    return NextResponse.json({ error: 'mediaId required.' }, { status: 400 });
  }

  await prisma.d2cMediaAsset.delete({ where: { id: mediaId } });
  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Products',
    action: `Removed media ${mediaId} on ${slug}`,
    entity: 'product',
    entityId: slug,
  });

  revalidateD2cTags(['catalog']);
  return NextResponse.json({ ok: true });
}
