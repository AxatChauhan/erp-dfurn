import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { evaluateProductReadiness, parseSizesJson } from '@/lib/d2c/readiness';
import { computeVariantMatrixPlan } from '@/lib/d2c/variant-matrix';
import { logD2cAudit } from '@/lib/d2c/audit';
import { revalidateD2cTags } from '@/lib/d2c/storefront-service';

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.catalog']);
  if (auth.errorResponse) return auth.errorResponse;

  const { slug } = await context.params;
  const [product, shades, books] = await Promise.all([
    prisma.d2cProduct.findUnique({
      where: { slug },
      include: {
        category: true,
        variants: { orderBy: [{ sizeCode: 'asc' }, { shadeCode: 'asc' }] },
        media: { orderBy: { sortOrder: 'asc' } },
      },
    }),
    prisma.d2cShade.findMany({ orderBy: { sortOrder: 'asc' } }),
    prisma.d2cFabricBook.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: { shades: { orderBy: { sortOrder: 'asc' } } },
    }),
  ]);

  if (!product) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  const readiness = evaluateProductReadiness(product, product.variants, shades, product.category);
  return NextResponse.json({ ok: true, product, readiness, books, shades });
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requirePermissionApi(req, 'd2c.catalog');
  if (auth.errorResponse) return auth.errorResponse;

  const { slug } = await context.params;
  const existing = await prisma.d2cProduct.findUnique({
    where: { slug },
    include: { category: true, variants: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  }

  const updated = await prisma.d2cProduct.update({
    where: { slug },
    data: {
      ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
      ...(body.tagline !== undefined ? { tagline: String(body.tagline).trim() } : {}),
      ...(body.masterProductId !== undefined
        ? { masterProductId: body.masterProductId ? String(body.masterProductId) : null }
        : {}),
      ...(body.hsnCode !== undefined ? { hsnCode: body.hsnCode ? String(body.hsnCode).trim() : null } : {}),
      ...(body.allowExtendedFabricBooks !== undefined
        ? { allowExtendedFabricBooks: Boolean(body.allowExtendedFabricBooks) }
        : {}),
      ...(body.isPaused !== undefined ? { isPaused: Boolean(body.isPaused) } : {}),
      ...(body.isBestseller !== undefined ? { isBestseller: Boolean(body.isBestseller) } : {}),
      ...(body.bestsellerRank !== undefined
        ? { bestsellerRank: body.bestsellerRank == null ? null : Number(body.bestsellerRank) }
        : {}),
      ...(body.intro !== undefined ? { intro: String(body.intro) } : {}),
      ...(Array.isArray(body.descriptionParagraphs)
        ? { descriptionParagraphs: body.descriptionParagraphs.map(String) }
        : {}),
      ...(Array.isArray(body.highlights) ? { highlights: body.highlights.map(String) } : {}),
      ...(body.faqsJson !== undefined ? { faqsJson: body.faqsJson } : {}),
      ...(body.specsValuesJson !== undefined ? { specsValuesJson: body.specsValuesJson } : {}),
      ...(Array.isArray(body.hiddenSpecs) ? { hiddenSpecs: body.hiddenSpecs.map(String) } : {}),
      ...(body.extraSpecsJson !== undefined ? { extraSpecsJson: body.extraSpecsJson } : {}),
      ...(body.sizesJson !== undefined ? { sizesJson: body.sizesJson } : {}),
      ...(Array.isArray(body.offeredShadeCodes)
        ? { offeredShadeCodes: body.offeredShadeCodes.map(String) }
        : {}),
      ...(body.ownFabricSend !== undefined ? { ownFabricSend: Boolean(body.ownFabricSend) } : {}),
      ...(body.ownFabricCollect !== undefined ? { ownFabricCollect: Boolean(body.ownFabricCollect) } : {}),
      ...(body.extraOptionsJson !== undefined ? { extraOptionsJson: body.extraOptionsJson } : {}),
      ...(body.seoTitle !== undefined ? { seoTitle: body.seoTitle ? String(body.seoTitle) : null } : {}),
      ...(body.seoDescription !== undefined
        ? { seoDescription: body.seoDescription ? String(body.seoDescription) : null }
        : {}),
      ...(body.mainVariantKey !== undefined
        ? { mainVariantKey: body.mainVariantKey ? String(body.mainVariantKey) : null }
        : {}),
      ...(body.altTextsJson !== undefined ? { altTextsJson: body.altTextsJson } : {}),
      ...(body.calloutsJson !== undefined ? { calloutsJson: body.calloutsJson } : {}),
      ...(body.leadTimeText !== undefined ? { leadTimeText: String(body.leadTimeText) } : {}),
      ...(body.warrantyText !== undefined ? { warrantyText: String(body.warrantyText) } : {}),
    },
    include: { category: true, variants: true },
  });

  const shades = await prisma.d2cShade.findMany({
    select: { code: true, name: true, isHidden: true },
  });
  const shadeMap = new Map(shades.map((s) => [s.code, s]));

  // Auto-sync Size x Shade (+ Own Fabric) variant matrix when sizes, shades, or ownFabric flags change
  const shouldSyncMatrix =
    body.sizesJson !== undefined ||
    Array.isArray(body.offeredShadeCodes) ||
    body.ownFabricSend !== undefined ||
    body.ownFabricCollect !== undefined;

  if (shouldSyncMatrix) {
    const sizes = parseSizesJson(updated.sizesJson);
    const plan = computeVariantMatrixPlan({
      slug: updated.slug,
      sizes,
      offeredShadeCodes: updated.offeredShadeCodes,
      ownFabricSend: updated.ownFabricSend,
      ownFabricCollect: updated.ownFabricCollect,
      existingVariants: updated.variants.map((v) => ({
        id: v.id,
        variantKey: v.variantKey,
        isActive: v.isActive,
        mrpPaise: v.mrpPaise,
        checkedById: v.checkedById,
      })),
      shadeMap,
    });

    await prisma.$transaction(async (tx) => {
      for (const item of plan.toCreate) {
        await tx.d2cProductVariant.create({
          data: {
            productId: updated.id,
            variantKey: item.variantKey,
            sku: item.sku,
            sizeCode: item.sizeCode,
            sizeLabel: item.sizeLabel,
            shadeCode: item.shadeCode,
            shadeName: item.shadeName,
            isOwnFabric: item.isOwnFabric,
            isActive: true,
          },
        });
      }
      for (const item of plan.toReactivate) {
        await tx.d2cProductVariant.update({
          where: { id: item.id },
          data: { isActive: true, sizeLabel: item.sizeLabel, shadeName: item.shadeName },
        });
      }
      if (plan.toDeactivate.length > 0) {
        await tx.d2cProductVariant.updateMany({
          where: { id: { in: plan.toDeactivate.map((d) => d.id) } },
          data: { isActive: false },
        });
      }
    });
  }

  const refreshed = await prisma.d2cProduct.findUniqueOrThrow({
    where: { id: updated.id },
    include: {
      category: true,
      variants: { orderBy: [{ sizeCode: 'asc' }, { shadeCode: 'asc' }] },
      media: { orderBy: { sortOrder: 'asc' } },
    },
  });

  const readiness = evaluateProductReadiness(refreshed, refreshed.variants, shades, refreshed.category);
  const becameLive = readiness.state === 'live' && !refreshed.everLive;

  await prisma.d2cProduct.update({
    where: { id: refreshed.id },
    data: {
      readinessCacheJson: readiness as unknown as object,
      ...(becameLive ? { everLive: true } : {}),
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Products',
    action: `Updated product ${refreshed.name}`,
    entity: 'product',
    entityId: refreshed.slug,
    before: { isPaused: existing.isPaused, mainVariantKey: existing.mainVariantKey },
    after: { isPaused: refreshed.isPaused, mainVariantKey: refreshed.mainVariantKey, state: readiness.state },
  });

  revalidateD2cTags(['catalog', 'sets']);
  return NextResponse.json({ ok: true, product: refreshed, readiness });
}
