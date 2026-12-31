import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import {
  buildVariantPriceEditPatch,
  shouldResetVariantVerification,
  validateMakerCheckerApproval,
} from '@/lib/d2c/catalog-admin-rules';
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

  const body = await req.json().catch(() => null);
  if (!body || !body.sizeCode) {
    return NextResponse.json({ error: 'sizeCode is required.' }, { status: 400 });
  }

  const sizeCode = String(body.sizeCode).trim();
  const isOwnFabric = Boolean(body.isOwnFabric);
  const shadeCode = isOwnFabric ? null : String(body.shadeCode || '').trim();
  if (!isOwnFabric && !shadeCode) {
    return NextResponse.json({ error: 'shadeCode is required for non-own-fabric variants.' }, { status: 400 });
  }

  const variantKey = `${sizeCode}:${isOwnFabric ? 'own' : shadeCode}`;
  const sku = `${slug.toUpperCase()}-${sizeCode.toUpperCase()}-${isOwnFabric ? 'OWN' : shadeCode}`;
  const existing = await prisma.d2cProductVariant.findUnique({
    where: { productId_variantKey: { productId: product.id, variantKey } },
  });

  const mrpPaise = body.mrpInr != null ? Math.round(Number(body.mrpInr) * 100) : existing?.mrpPaise ?? null;
  const discountPct =
    body.discountPct != null ? Math.max(0, Math.min(90, Math.round(Number(body.discountPct)))) : existing?.discountPct ?? 0;

  const needsVerificationReset = shouldResetVariantVerification({
    existing,
    nextMrpPaise: mrpPaise,
    nextDiscountPct: discountPct,
  });

  const pricePatch =
    mrpPaise != null && (body.mrpInr != null || body.discountPct != null) && needsVerificationReset
      ? buildVariantPriceEditPatch({
          mrpPaise,
          discountPct,
          actorId: auth.ctx.session.userId,
          actorName: auth.ctx.session.name,
        })
      : {};

  const variant = await prisma.d2cProductVariant.upsert({
    where: { productId_variantKey: { productId: product.id, variantKey } },
    create: {
      productId: product.id,
      variantKey,
      sku,
      sizeCode,
      sizeLabel: String(body.sizeLabel || sizeCode),
      shadeCode,
      shadeName: isOwnFabric ? 'Own Fabric' : String(body.shadeName || shadeCode),
      isOwnFabric,
      cutoutImageUrl: body.cutoutImageUrl ? String(body.cutoutImageUrl) : null,
      erpVariantId: body.erpVariantId ? String(body.erpVariantId) : null,
      isActive: body.isActive !== false,
      ...pricePatch,
    },
    update: {
      ...(body.sizeLabel ? { sizeLabel: String(body.sizeLabel) } : {}),
      ...(body.shadeName ? { shadeName: String(body.shadeName) } : {}),
      ...(body.cutoutImageUrl !== undefined
        ? { cutoutImageUrl: body.cutoutImageUrl ? String(body.cutoutImageUrl) : null }
        : {}),
      ...(body.erpVariantId !== undefined
        ? { erpVariantId: body.erpVariantId ? String(body.erpVariantId) : null }
        : {}),
      ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      ...pricePatch,
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Products',
    action: `Updated variant ${variantKey} on ${slug}`,
    entity: 'product',
    entityId: slug,
    before: existing ? { mrpPaise: existing.mrpPaise, discountPct: existing.discountPct } : null,
    after: { mrpPaise: variant.mrpPaise, discountPct: variant.discountPct },
  });

  revalidateD2cTags(['catalog']);
  return NextResponse.json({ ok: true, variant });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requirePermissionApi(req, 'd2c.pricingApprove');
  if (auth.errorResponse) return auth.errorResponse;

  const { slug } = await context.params;
  const product = await prisma.d2cProduct.findUnique({ where: { slug } });
  if (!product) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const variantKeys: string[] = Array.isArray(body?.variantKeys)
    ? body.variantKeys.map(String)
    : body?.variantKey
      ? [String(body.variantKey)]
      : [];

  if (!variantKeys.length) {
    return NextResponse.json({ error: 'Select at least one variant to verify.' }, { status: 400 });
  }

  const targets = await prisma.d2cProductVariant.findMany({
    where: { productId: product.id, variantKey: { in: variantKeys } },
  });

  const verifiedIds: string[] = [];
  const skippedSelf: string[] = [];

  for (const v of targets) {
    if (!v.mrpPaise || v.mrpPaise <= 0) continue;
    const guard = validateMakerCheckerApproval({
      typedById: v.typedById,
      actorId: auth.ctx.session.userId,
      actorRole: auth.ctx.session.role,
    });
    if (!guard.ok) {
      skippedSelf.push(v.variantKey);
      continue;
    }
    await prisma.d2cProductVariant.update({
      where: { id: v.id },
      data: {
        checkedById: auth.ctx.session.userId,
        checkedByName: auth.ctx.session.name,
        checkedAt: new Date(),
        checkedMrpPaise: v.mrpPaise,
        checkedDiscountPct: v.discountPct,
      },
    });
    verifiedIds.push(v.variantKey);
  }

  if (verifiedIds.length === 0 && skippedSelf.length > 0) {
    return NextResponse.json(
      {
        error: 'Maker-checker rule: another authorized staff member must verify prices you entered.',
      },
      { status: 403 }
    );
  }

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Products',
    action: `Verified ${verifiedIds.length} variant price(s) on ${slug}`,
    entity: 'product',
    entityId: slug,
    after: { verifiedIds, skippedSelf },
  });

  revalidateD2cTags(['catalog']);
  return NextResponse.json({ ok: true, verifiedIds, skippedSelf });
}

export async function PUT(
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

  const body = await req.json().catch(() => null);
  const mrpInr = Number(body?.mrpInr || 0);
  const discountPct = Math.max(0, Math.min(90, Math.round(Number(body?.discountPct ?? 0))));
  const sizeCode = body?.sizeCode && body.sizeCode !== 'all' ? String(body.sizeCode) : undefined;
  const variantKeys = Array.isArray(body?.variantKeys) ? body.variantKeys.map(String) : undefined;
  const autoVerify = Boolean(body?.autoVerify) && auth.ctx.session.role === 'SUPER_ADMIN';

  if (!(mrpInr > 0)) {
    return NextResponse.json({ error: 'Enter a valid MRP in INR greater than 0.' }, { status: 400 });
  }

  const targets = await prisma.d2cProductVariant.findMany({
    where: {
      productId: product.id,
      isActive: true,
      ...(sizeCode ? { sizeCode } : {}),
      ...(variantKeys && variantKeys.length > 0 ? { variantKey: { in: variantKeys } } : {}),
    },
    select: { id: true, variantKey: true },
  });

  if (targets.length === 0) {
    return NextResponse.json({ error: 'No matching active variants to update.' }, { status: 404 });
  }

  const pricePatch = buildVariantPriceEditPatch({
    mrpPaise: Math.round(mrpInr * 100),
    discountPct,
    actorId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
  });

  const verifyPatch = autoVerify
    ? {
        checkedById: auth.ctx.session.userId,
        checkedByName: auth.ctx.session.name,
        checkedAt: new Date(),
        checkedMrpPaise: pricePatch.mrpPaise,
        checkedDiscountPct: pricePatch.discountPct,
      }
    : {};

  await prisma.d2cProductVariant.updateMany({
    where: { id: { in: targets.map((t) => t.id) } },
    data: { ...pricePatch, ...verifyPatch },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Products',
    action: `Bulk priced ${targets.length} variants on ${slug} at ₹${Math.round(mrpInr)} (${discountPct}% off)`,
    entity: 'product',
    entityId: slug,
    after: { count: targets.length, sizeCode: sizeCode || 'all', mrpInr, discountPct, autoVerify },
  });

  revalidateD2cTags(['catalog']);
  return NextResponse.json({ ok: true, updatedCount: targets.length });
}
