import { prisma } from '@/lib/prisma';
import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import { evaluateProductReadiness } from '@/lib/d2c/readiness';
import ProductListClient, { type AdminProductRow, type AdminSpaceRow } from '@/components/d2c-admin/ProductListClient';

export default async function D2cProductsAdminPage() {
  const { session, permissions } = await requireAnyPagePermission(['d2c.view', 'd2c.catalog']);
  const canEdit = hasPermission(permissions, 'd2c.catalog');
  const canApprove = hasPermission(permissions, 'd2c.pricingApprove');
  const isSuperAdmin = session.role === 'SUPER_ADMIN';

  const [productsDb, spacesDb, shades, booksDb, masterProducts] = await Promise.all([
    prisma.d2cProduct.findMany({
      take: 150,
      orderBy: [{ isBestseller: 'desc' }, { updatedAt: 'desc' }],
      include: {
        category: { select: { id: true, slug: true, name: true, masterSpecsJson: true } },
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
    prisma.d2cSpace.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        categories: {
          orderBy: { sortOrder: 'asc' },
          include: { _count: { select: { products: true } } },
        },
      },
    }),
    prisma.d2cShade.findMany({ select: { code: true, name: true, isHidden: true } }),
    prisma.d2cFabricBook.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        shades: {
          where: { isHidden: false },
          orderBy: { sortOrder: 'asc' },
          select: { id: true, code: true, name: true, hex: true, isHidden: true },
        },
      },
    }),
    prisma.masterProduct.findMany({
      take: 200,
      orderBy: { name: 'asc' },
      select: { id: true, code: true, name: true, baseSellingRate: true, nakedDimensions: true },
    }),
  ]);

  const initialProducts: AdminProductRow[] = productsDb.map((p) => {
    const report = evaluateProductReadiness(p, p.variants, shades, p.category);
    const verifiedPrices = p.variants.filter(
      (v) => v.sellingPaise && v.checkedById && v.checkedMrpPaise === v.mrpPaise
    );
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
      variantCount: p._count.variants,
      mediaCount: p._count.media,
      startingPaise,
      mainImage:
        p.variants.find((v) => v.variantKey === p.mainVariantKey)?.cutoutImageUrl ??
        p.variants[0]?.cutoutImageUrl ??
        null,
    };
  });

  const initialSpaces: AdminSpaceRow[] = spacesDb.map((s) => ({
    id: s.id,
    slug: s.slug,
    name: s.name,
    isActive: s.isActive,
    categories: s.categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      hsnCode: c.hsnCode,
      masterSpecsJson: c.masterSpecsJson,
      isActive: c.isActive,
      showComingSoon: c.showComingSoon,
      _count: c._count,
    })),
  }));

  return (
    <ProductListClient
      initialProducts={initialProducts}
      initialSpaces={initialSpaces}
      books={booksDb}
      masterProducts={JSON.parse(JSON.stringify(masterProducts))}
      canEdit={canEdit}
      canApprove={canApprove}
      isSuperAdmin={isSuperAdmin}
    />
  );
}
