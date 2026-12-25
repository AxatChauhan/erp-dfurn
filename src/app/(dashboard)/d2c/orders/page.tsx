import { prisma } from '@/lib/prisma';
import { requireAnyPagePermission } from '@/lib/rbac/server-access';
import OrdersListClient from '@/components/d2c-admin/OrdersListClient';

export default async function D2cOrdersAdminPage() {
  await requireAnyPagePermission(['d2c.view', 'd2c.orders']);

  const [orders, statusGroups, flaggedCount] = await Promise.all([
    prisma.d2cOrder.findMany({
      take: 100,
      orderBy: { placedAt: 'desc' },
      include: { lines: { take: 1, select: { title: true } } },
    }),
    prisma.d2cOrder.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.d2cOrder.count({ where: { flag: { not: null } } }),
  ]);

  const counts: Record<string, number> = { all: 0, flagged: flaggedCount };
  for (const g of statusGroups) {
    counts[g.status] = g._count._all;
    counts.all += g._count._all;
  }

  return <OrdersListClient initialOrders={orders} counts={counts} />;
}
