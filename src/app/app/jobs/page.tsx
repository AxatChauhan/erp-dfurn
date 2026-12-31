import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireMobileAppPageAccess, hasAnyPermission } from '@/lib/rbac/server-access';
import MobileJobsClient from './MobileJobsClient';

export const instant = false;

export default async function MobileJobsPage() {
  await connection();
  const { session, permissions, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }
  const canAccess = hasAnyPermission(permissions, ['jobOrders.view', 'd2c.orders']);

  if (!canAccess) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-gray-200 text-center space-y-2">
        <div className="text-sm font-bold text-black">Job Orders Access Required</div>
        <p className="text-xs text-gray-500">Ask Super Admin to enable Job Orders permission.</p>
      </div>
    );
  }

  const [jobOrders, clients, wonQuotes] = await Promise.all([
    prisma.jobOrder.findMany({
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true, clientCode: true } },
        d2cOrders: { select: { id: true, status: true } },
      },
    }),
    prisma.client.findMany({
      where: { isActive: true },
      take: 100,
      orderBy: { name: 'asc' },
      select: { id: true, name: true, clientCode: true },
    }),
    prisma.quotation.findMany({
      where: { status: { in: ['Converted', 'Approved'] } },
      take: 50,
      orderBy: { createdAt: 'desc' },
      select: { id: true, quotationNumber: true, code: true, client: { select: { name: true } } },
    }),
  ]);

  return (
    <MobileJobsClient
      initialJobs={JSON.parse(JSON.stringify(jobOrders))}
      clients={clients}
      wonQuotes={wonQuotes}
      canEdit={hasAnyPermission(permissions, ['jobOrders.edit', 'd2c.orders']) || session.role === 'SUPER_ADMIN'}
    />
  );
}
