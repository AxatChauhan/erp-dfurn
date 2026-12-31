import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireMobileAppPageAccess, hasAnyPermission, hasPermission } from '@/lib/rbac/server-access';
import MobileProductsClient from './MobileProductsClient';

export const instant = false;

export default async function MobileProductsPage() {
  await connection();
  const { session, permissions, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }
  const canD2c = hasAnyPermission(permissions, ['d2c.view', 'd2c.catalog']);
  const canErp = hasPermission(permissions, 'products.catalogue');

  if (!canD2c && !canErp) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-gray-200 text-center space-y-2">
        <div className="text-sm font-bold text-black">Products Access Required</div>
        <p className="text-xs text-gray-500">Ask Super Admin to enable Products permission.</p>
      </div>
    );
  }

  const [d2cProducts, masterProducts, categories, books] = await Promise.all([
    canD2c
      ? prisma.d2cProduct.findMany({
          take: 150,
          orderBy: { name: 'asc' },
          include: {
            category: { select: { name: true } },
            variants: { where: { isActive: true }, orderBy: [{ sizeCode: 'asc' }, { shadeCode: 'asc' }] },
          },
        })
      : Promise.resolve([]),
    canErp
      ? prisma.masterProduct.findMany({
          take: 150,
          orderBy: { name: 'asc' },
          include: {
            category: { select: { name: true } },
            _count: { select: { variants: true } },
          },
        })
      : Promise.resolve([]),
    canD2c
      ? prisma.d2cCategory.findMany({
          orderBy: { sortOrder: 'asc' },
          select: { id: true, slug: true, name: true, hsnCode: true, masterSpecsJson: true },
        })
      : Promise.resolve([]),
    canD2c
      ? prisma.d2cFabricBook.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
          include: {
            shades: {
              where: { isHidden: false },
              orderBy: { sortOrder: 'asc' },
              select: { id: true, code: true, name: true, hex: true, isHidden: true },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  return (
    <MobileProductsClient
      initialD2c={JSON.parse(JSON.stringify(d2cProducts))}
      initialMaster={JSON.parse(JSON.stringify(masterProducts))}
      categories={JSON.parse(JSON.stringify(categories))}
      books={JSON.parse(JSON.stringify(books))}
      isSuperAdmin={session.role === 'SUPER_ADMIN'}
      canCatalog={hasPermission(permissions, 'd2c.catalog') || session.role === 'SUPER_ADMIN'}
      canApprovePrice={hasPermission(permissions, 'd2c.pricingApprove') || session.role === 'SUPER_ADMIN'}
    />
  );
}
