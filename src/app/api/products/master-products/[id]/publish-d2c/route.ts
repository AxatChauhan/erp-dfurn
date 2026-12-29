import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';
import { logD2cAudit } from '@/lib/d2c/audit';
import { revalidateD2cTags } from '@/lib/d2c/storefront-service';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAnyPermissionApi(req, ['d2c.catalog', 'products.edit']);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const master = await prisma.masterProduct.findUnique({
    where: { id },
    include: {
      category: true,
      variants: { orderBy: { createdAt: 'asc' }, take: 5 },
    },
  });

  if (!master) {
    return NextResponse.json({ ok: false, error: 'Master product not found.' }, { status: 404 });
  }

  const existingD2c = await prisma.d2cProduct.findFirst({
    where: { masterProductId: master.id },
    select: { id: true, slug: true },
  });
  if (existingD2c) {
    return NextResponse.json({
      ok: true,
      alreadyLinked: true,
      slug: existingD2c.slug,
      d2cUrl: `/d2c/products/${existingD2c.slug}`,
    });
  }

  const categories = await prisma.d2cCategory.findMany({
    orderBy: { sortOrder: 'asc' },
    select: { id: true, slug: true, name: true, hsnCode: true },
  });
  if (categories.length === 0) {
    return NextResponse.json(
      { ok: false, error: 'No D2C categories found. Create a D2C category first.' },
      { status: 400 }
    );
  }

  const erpCatName = master.category.name.toLowerCase();
  const matchedCat =
    categories.find((c) => erpCatName.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(erpCatName)) ??
    categories[0];

  const baseSlug = master.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56) || master.code.toLowerCase();

  let slug = baseSlug;
  let suffix = 2;
  while (await prisma.d2cProduct.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const naked = (master.nakedDimensions && typeof master.nakedDimensions === 'object'
    ? master.nakedDimensions
    : { l: 1200, w: 600, h: 750 }) as { l?: number; w?: number; h?: number };

  const created = await prisma.d2cProduct.create({
    data: {
      slug,
      name: master.name,
      tagline: `${master.category.name} · ${master.code}`,
      categoryId: matchedCat.id,
      masterProductId: master.id,
      kind: matchedCat.slug.includes('sofa') ? 'sofa' : 'modular',
      materialFamily: 'Standard',
      hsnCode: matchedCat.hsnCode,
      sizesJson: [
        {
          code: 'std',
          label: 'Standard',
          lMm: Math.max(100, Math.round(Number(naked.l || 1200))),
          bMm: Math.max(100, Math.round(Number(naked.w || 600))),
          hMm: Math.max(100, Math.round(Number(naked.h || 750))),
          fabricMeters: 0,
        },
      ],
      offeredShadeCodes: [],
      isPaused: false,
      variants: master.variants[0]
        ? {
            create: {
              variantKey: 'std:base',
              sku: master.variants[0].code,
              sizeCode: 'std',
              sizeLabel: 'Standard',
              shadeCode: null,
              shadeName: 'Standard Finish',
              isOwnFabric: false,
              erpVariantId: master.variants[0].id,
              mrpPaise: Math.round((master.variants[0].baseSellingRate || master.baseSellingRate) * 100),
              discountPct: 0,
              sellingPaise: Math.round((master.variants[0].baseSellingRate || master.baseSellingRate) * 100),
              typedById: auth.ctx.session.userId,
              isActive: true,
            },
          }
        : undefined,
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Products',
    action: `Published ERP Master Product ${master.code} to D2C (${created.slug})`,
    entity: 'product',
    entityId: created.slug,
    after: { masterProductId: master.id, slug: created.slug },
  });

  revalidateD2cTags(['catalog']);
  return NextResponse.json(
    {
      ok: true,
      alreadyLinked: false,
      slug: created.slug,
      d2cUrl: `/d2c/products/${created.slug}`,
    },
    { status: 201 }
  );
}
