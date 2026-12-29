import { notFound } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import CategorySpecsClient from '@/components/d2c-admin/CategorySpecsClient';

export default async function D2cCategorySpecsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { permissions } = await requireAnyPagePermission(['d2c.view', 'd2c.catalog']);
  const canEdit = hasPermission(permissions, 'd2c.catalog');
  const { slug } = await params;

  const [category, books] = await Promise.all([
    prisma.d2cCategory.findUnique({
      where: { slug },
      include: { space: { select: { name: true } } },
    }),
    prisma.d2cFabricBook.findMany({
      orderBy: { sortOrder: 'asc' },
      select: { code: true, name: true, cardCategory: true, tier: true, isActive: true },
    }),
  ]);
  if (!category) notFound();

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <Link
        href="/d2c/products"
        prefetch={true}
        className="text-[12.5px] font-semibold text-[#6B7280] hover:text-[#000000]"
      >
        ← Back to D2C Products
      </Link>
      <CategorySpecsClient category={category} books={books} canEdit={canEdit} />
    </div>
  );
}
