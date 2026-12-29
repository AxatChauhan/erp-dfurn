import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import { evaluateProductReadiness } from '@/lib/d2c/readiness';
import ProductEditorClient from '@/components/d2c-admin/ProductEditorClient';

export default async function D2cProductDetailAdminPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { session, permissions } = await requireAnyPagePermission(['d2c.view', 'd2c.catalog']);
  const canEdit = hasPermission(permissions, 'd2c.catalog');
  const canApprove = hasPermission(permissions, 'd2c.pricingApprove');
  const { slug } = await params;

  const [product, shades, books, masterProducts, erpVariants] = await Promise.all([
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
    prisma.masterProduct.findMany({
      select: { id: true, code: true, name: true, processChart: true, bom: true },
      orderBy: { name: 'asc' },
      take: 500,
    }),
    prisma.variant.findMany({
      select: { id: true, code: true, name: true, masterProductId: true },
      orderBy: { code: 'asc' },
      take: 500,
    }),
  ]);

  if (!product) notFound();

  const readiness = evaluateProductReadiness(product, product.variants, shades, product.category);

  return (
    <ProductEditorClient
      initialProduct={product}
      initialReadiness={readiness}
      books={books}
      shades={shades}
      masterProducts={masterProducts}
      erpVariants={erpVariants}
      currentUserId={session.userId}
      canEdit={canEdit}
      canApprove={canApprove}
    />
  );
}
