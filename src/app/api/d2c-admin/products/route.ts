import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { evaluateProductReadiness } from '@/lib/d2c/readiness';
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

  const rawSlug = String(body.slug || body.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  if (!rawSlug) {
    return NextResponse.json({ error: 'Valid slug is required.' }, { status: 400 });
  }

  const existing = await prisma.d2cProduct.findUnique({ where: { slug: rawSlug }, select: { id: true } });
  if (existing) {
    return NextResponse.json({ error: `Product slug "${rawSlug}" already exists.` }, { status: 409 });
  }

  const created = await prisma.d2cProduct.create({
    data: {
      slug: rawSlug,
      name: String(body.name).trim(),
      tagline: String(body.tagline || '').trim(),
      categoryId: String(body.categoryId),
      masterProductId: body.masterProductId ? String(body.masterProductId) : null,
      kind: String(body.kind || 'sofa'),
      materialFamily: String(body.materialFamily || 'Boucle'),
      hsnCode: body.hsnCode ? String(body.hsnCode).trim() : null,
      allowExtendedFabricBooks: body.allowExtendedFabricBooks !== false,
      sizesJson: Array.isArray(body.sizes) ? body.sizes : [],
      offeredShadeCodes: Array.isArray(body.offeredShadeCodes) ? body.offeredShadeCodes : [],
      ownFabricSend: Boolean(body.ownFabricSend),
      ownFabricCollect: Boolean(body.ownFabricCollect),
      highlights: Array.isArray(body.highlights) ? body.highlights : [],
      isPaused: false,
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Products',
    action: `Created D2C product ${created.name}`,
    entity: 'product',
    entityId: created.slug,
    after: { slug: created.slug, categoryId: created.categoryId },
  });

  revalidateD2cTags(['catalog']);
  return NextResponse.json({ ok: true, product: created }, { status: 201 });
}
