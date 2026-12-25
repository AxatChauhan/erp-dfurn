import { prisma } from '@/lib/prisma';
import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import CataloguesClient from '@/components/d2c-admin/CataloguesClient';

export default async function D2cCataloguesAdminPage() {
  const { permissions } = await requireAnyPagePermission(['d2c.view', 'd2c.catalog']);
  const canEdit = hasPermission(permissions, 'd2c.catalog');

  const [books, products] = await Promise.all([
    prisma.d2cFabricBook.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { shades: { orderBy: { sortOrder: 'asc' } } },
    }),
    prisma.d2cProduct.findMany({
      select: { name: true, offeredShadeCodes: true },
    }),
  ]);

  const usageByShade: Record<string, string[]> = {};
  for (const p of products) {
    for (const code of p.offeredShadeCodes) {
      (usageByShade[code] ??= []).push(p.name);
    }
  }

  return <CataloguesClient initialBooks={books} usageByShade={usageByShade} canEdit={canEdit} />;
}
