import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { evaluateProductReadiness } from '@/lib/d2c/readiness';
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

  const shades = await prisma.d2cShade.findMany({ select: { code: true, name: true, isHidden: true } });
  const readiness = evaluateProductReadiness(updated, updated.variants, shades, updated.category);
  const becameLive = readiness.state === 'live' && !updated.everLive;

  await prisma.d2cProduct.update({
    where: { id: updated.id },
    data: {
      readinessCacheJson: readiness as unknown as object,
      ...(becameLive ? { everLive: true } : {}),
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Products',
    action: `Updated product ${updated.name}`,
    entity: 'product',
    entityId: updated.slug,
    before: { isPaused: existing.isPaused, mainVariantKey: existing.mainVariantKey },
    after: { isPaused: updated.isPaused, mainVariantKey: updated.mainVariantKey, state: readiness.state },
  });

  revalidateD2cTags(['catalog', 'sets']);
  return NextResponse.json({ ok: true, product: updated, readiness });
}
