import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireMobileAppPageAccess, hasAnyPermission, hasPermission } from '@/lib/rbac/server-access';
import MobileOrdersClient from './MobileOrdersClient';

export const instant = false;

export default async function MobileOrdersPage() {
  await connection();
  const { session, permissions, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }
  const canAccess = hasAnyPermission(permissions, ['d2c.view', 'd2c.orders']);

  if (!canAccess) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-gray-200 text-center space-y-2">
        <div className="text-sm font-bold text-black">D2C Orders Access Required</div>
        <p className="text-xs text-gray-500">Ask Super Admin to enable D2C Orders permission.</p>
      </div>
    );
  }

  const orders = await prisma.d2cOrder.findMany({
    take: 100,
    orderBy: { placedAt: 'desc' },
    include: {
      lines: { orderBy: { position: 'asc' } },
      documents: { orderBy: { issuedAt: 'desc' } },
      notes: { orderBy: { createdAt: 'desc' } },
      materialCheck: true,
      installAssignment: { include: { vehicle: true, partner: true } },
      erpJobOrder: { select: { id: true, jobNumber: true, status: true, productionStatus: true } },
    },
  });

  return (
    <MobileOrdersClient
      initialOrders={JSON.parse(JSON.stringify(orders))}
      canEdit={hasPermission(permissions, 'd2c.orders') || session.role === 'SUPER_ADMIN'}
      canRefund={hasPermission(permissions, 'd2c.refunds') || session.role === 'SUPER_ADMIN'}
      isSuperAdmin={session.role === 'SUPER_ADMIN'}
    />
  );
}
