import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { evaluateProductReadiness, parseSizesJson } from '@/lib/d2c/readiness';
import { computeVariantMatrixPlan } from '@/lib/d2c/variant-matrix';
import { buildVariantPriceEditPatch } from '@/lib/d2c/catalog-admin-rules';
import { slugifyProductName } from '@/lib/d2c/product-defaults';
import { logD2cAudit } from '@/lib/d2c/audit';
import { revalidateD2cTags } from '@/lib/d2c/storefront-service';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.catalog']);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const categorySlug = searchParams.get('category') || undefined;
  const search = (searchParams.get('q') || '').trim();
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 40)));

  const where = {
    ...(categorySlug ? { category: { slug: categorySlug } } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { slug: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [total, products, shades, spaces] = await Promise.all([
    prisma.d2cProduct.count({ where }),
    prisma.d2cProduct.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ isBestseller: 'desc' }, { updatedAt: 'desc' }],
      include: {
        category: { select: { id: true, slug: true, name: true, masterSpecsJson: true, hsnCode: true } },
        variants: {
          select: {
            variantKey: true,
            sizeCode: true,
            shadeCode: true,
            isOwnFabric: true,
            mrpPaise: true,
            discountPct: true,
            sellingPaise: true,
            typedById: true,
            checkedById: true,
            checkedMrpPaise: true,
            checkedDiscountPct: true,
            cutoutImageUrl: true,
            isActive: true,
          },
        },
        _count: { select: { media: true, variants: true } },
      },
    }),
    prisma.d2cShade.findMany({ select: { code: true, name: true, isHidden: true } }),
    prisma.d2cSpace.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        categories: {
          orderBy: { sortOrder: 'asc' },
          include: { _count: { select: { products: true } } },
        },
      },
    }),
  ]);

  const enriched = products.map((p) => {
    const report = evaluateProductReadiness(p, p.variants, shades, p.category);
    const verifiedPrices = p.variants.filter((v) => v.sellingPaise && v.checkedById && v.checkedMrpPaise === v.mrpPaise);
    const startingPaise = verifiedPrices.length
      ? Math.min(...verifiedPrices.map((v) => v.sellingPaise ?? Infinity))
      : null;

    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      tagline: p.tagline,
      categorySlug: p.category.slug,
      categoryName: p.category.name,
      isPaused: p.isPaused,
      isBestseller: p.isBestseller,
      readinessState: report.state,
      checks: report.checks,
      variantCount: p._count.variants,
      mediaCount: p._count.media,
      startingPaise,
      mainImage:
        p.variants.find((v) => v.variantKey === p.mainVariantKey)?.cutoutImageUrl ??
        p.variants[0]?.cutoutImageUrl ??
        null,
    };
  });

  return NextResponse.json({ ok: true, total, page, limit, products: enriched, spaces });
}

export async function POST(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.catalog');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  if (!body || !body.name || !body.categoryId) {
    return NextResponse.json({ error: 'Name and category are required.' }, { status: 400 });
  }

  const rawSlug = slugifyProductName(String(body.slug || body.name));

  if (!rawSlug) {
    return NextResponse.json({ error: 'Valid slug is required.' }, { status: 400 });
  }

  const [existing, category, shades] = await Promise.all([
    prisma.d2cProduct.findUnique({ where: { slug: rawSlug }, select: { id: true } }),
    prisma.d2cCategory.findUnique({ where: { id: String(body.categoryId) } }),
    prisma.d2cShade.findMany({ select: { code: true, name: true, isHidden: true } }),
  ]);

  if (existing) {
    return NextResponse.json({ error: `Product slug "${rawSlug}" already exists.` }, { status: 409 });
  }
  if (!category) {
    return NextResponse.json({ error: 'Selected category not found.' }, { status: 404 });
  }

  const productName = String(body.name).trim();
  const tagline = String(body.tagline || '').trim();
  const materialFamily = String(body.materialFamily || 'Boucle');
  const sizesJson = parseSizesJson(body.sizes);
  const offeredShadeCodes: string[] = Array.isArray(body.offeredShadeCodes)
    ? body.offeredShadeCodes.map(String)
    : [];
  const ownFabricSend = Boolean(body.ownFabricSend);
  const ownFabricCollect = Boolean(body.ownFabricCollect);

  const shadeMap = new Map(shades.map((s) => [s.code, s]));

  const mergedSpecs =
    body.specsValuesJson && typeof body.specsValuesJson === 'object'
      ? body.specsValuesJson
      : {};

  const seoTitle = body.seoTitle ? String(body.seoTitle).trim() : null;
  const seoDescription = body.seoDescription ? String(body.seoDescription).trim() : null;
  const intro = body.intro ? String(body.intro).trim() : '';
  const descriptionParagraphs: string[] = Array.isArray(body.descriptionParagraphs)
    ? body.descriptionParagraphs.map((p: unknown) => String(p).trim()).filter(Boolean)
    : [];
  const highlights: string[] = Array.isArray(body.highlights)
    ? body.highlights.map((h: unknown) => String(h).trim()).filter(Boolean)
    : [];
  const altTextsJson =
    body.altTextsJson && typeof body.altTextsJson === 'object'
      ? body.altTextsJson
      : {};

  const sizePriceMap = new Map<string, { mrpInr: number; discountPct: number }>();
  if (Array.isArray(body.sizePricing)) {
    for (const sp of body.sizePricing) {
      if (sp?.sizeCode && Number(sp.mrpInr) > 0) {
        sizePriceMap.set(String(sp.sizeCode), {
          mrpInr: Number(sp.mrpInr),
          discountPct: Number(sp.discountPct ?? body.discountPct ?? 0),
        });
      }
    }
  }
  const fallbackMrpInr = Number(body.baseMrpInr || 0);
  const fallbackDisc = Math.max(0, Math.min(90, Math.round(Number(body.discountPct ?? 15))));
  const canAutoVerify = Boolean(body.autoVerify) && auth.ctx.session.role === 'SUPER_ADMIN';

  const plan = computeVariantMatrixPlan({
    slug: rawSlug,
    sizes: sizesJson.map((s) => ({ code: s.code, label: s.label })),
    offeredShadeCodes,
    ownFabricSend,
    ownFabricCollect,
    existingVariants: [],
    shadeMap,
  });
  const starterVariantKey = plan.toCreate[0]?.variantKey ?? null;

  const created = await prisma.$transaction(async (tx) => {
    const product = await tx.d2cProduct.create({
      data: {
        slug: rawSlug,
        name: productName,
        tagline,
        categoryId: category.id,
        masterProductId: body.masterProductId ? String(body.masterProductId) : null,
        kind: String(body.kind || 'sofa'),
        materialFamily,
        hsnCode: body.hsnCode ? String(body.hsnCode).trim() : category.hsnCode,
        leadTimeText: body.leadTimeText ? String(body.leadTimeText).trim() : '14 to 18 Business Days',
        warrantyText: body.warrantyText ? String(body.warrantyText).trim() : '5-Year Structural Warranty',
        isBestseller: Boolean(body.isBestseller),
        allowExtendedFabricBooks: body.allowExtendedFabricBooks !== false,
        sizesJson: sizesJson as unknown as object,
        offeredShadeCodes,
        ownFabricSend,
        ownFabricCollect,
        specsValuesJson: mergedSpecs as object,
        extraSpecsJson: Array.isArray(body.extraSpecsJson) ? body.extraSpecsJson : [],
        extraOptionsJson: Array.isArray(body.extraOptionsJson) ? body.extraOptionsJson : [],
        faqsJson: Array.isArray(body.faqsJson) ? body.faqsJson : [],
        intro,
        descriptionParagraphs,
        highlights,
        seoTitle,
        seoDescription,
        altTextsJson: altTextsJson as object,
        mainVariantKey: body.mainVariantKey ? String(body.mainVariantKey) : starterVariantKey,
        isPaused: Boolean(body.isPaused),
      },
    });

    for (const item of plan.toCreate) {
      const szPricing = sizePriceMap.get(item.sizeCode);
      const mrpInr = szPricing?.mrpInr ?? fallbackMrpInr;
      const disc = szPricing?.discountPct ?? fallbackDisc;
      const pricePatch =
        mrpInr > 0
          ? buildVariantPriceEditPatch({
              mrpPaise: Math.round(mrpInr * 100),
              discountPct: disc,
              actorId: auth.ctx.session.userId,
              actorName: auth.ctx.session.name,
            })
          : {};
      const verifyPatch =
        mrpInr > 0 && canAutoVerify
          ? {
              checkedById: auth.ctx.session.userId,
              checkedByName: auth.ctx.session.name,
              checkedAt: new Date(),
              checkedMrpPaise: Math.round(mrpInr * 100),
              checkedDiscountPct: Math.max(0, Math.min(90, Math.round(disc))),
            }
          : {};

      await tx.d2cProductVariant.create({
        data: {
          productId: product.id,
          variantKey: item.variantKey,
          sku: item.sku,
          sizeCode: item.sizeCode,
          sizeLabel: item.sizeLabel,
          shadeCode: item.shadeCode,
          shadeName: item.shadeName,
          isOwnFabric: item.isOwnFabric,
          isActive: true,
          ...pricePatch,
          ...verifyPatch,
        },
      });
    }

    return tx.d2cProduct.findUniqueOrThrow({
      where: { id: product.id },
      include: {
        category: true,
        variants: true,
        media: true,
      },
    });
  });

  const readiness = evaluateProductReadiness(created, created.variants, shades, created.category);
  await prisma.d2cProduct.update({
    where: { id: created.id },
    data: {
      readinessCacheJson: readiness as unknown as object,
      ...(readiness.state === 'live' ? { everLive: true } : {}),
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Products',
    action: `Created D2C product ${created.name} (${created.variants.length} variants)`,
    entity: 'product',
    entityId: created.slug,
    after: { slug: created.slug, categoryId: created.categoryId, state: readiness.state },
  });

  revalidateD2cTags(['catalog']);
  return NextResponse.json(
    { ok: true, product: created, readiness, starterVariantKey },
    { status: 201 }
  );
}
