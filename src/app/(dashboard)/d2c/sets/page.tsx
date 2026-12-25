import { prisma } from '@/lib/prisma';
import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import SetsClient from '@/components/d2c-admin/SetsClient';

export default async function D2cSetsAdminPage() {
  const { permissions } = await requireAnyPagePermission([
    'd2c.view',
    'd2c.sets',
    'd2c.promotions',
  ]);
  const canEdit =
    hasPermission(permissions, 'd2c.sets') ||
    hasPermission(permissions, 'd2c.promotions');

  const [sets, products, spacesRaw] = await Promise.all([
    prisma.d2cBundleSet.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.d2cProduct.findMany({ select: { slug: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.d2cSpace.findMany({ select: { slug: true, name: true }, orderBy: { sortOrder: 'asc' } }),
  ]);

  const spaces = spacesRaw.map((s) => ({ slug: s.slug, title: s.name }));

  return (
    <SetsClient
      initialSets={sets}
      products={products}
      spaces={spaces}
      canEdit={canEdit}
    />
  );
}
