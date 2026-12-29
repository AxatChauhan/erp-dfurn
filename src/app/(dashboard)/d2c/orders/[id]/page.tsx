import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import OrderDetailClient from '@/components/d2c-admin/OrderDetailClient';

export default async function D2cOrderDetailAdminPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { permissions } = await requireAnyPagePermission(['d2c.view', 'd2c.orders']);
  const canEdit = hasPermission(permissions, 'd2c.orders');
  const canRefund = hasPermission(permissions, 'd2c.refunds');
  const { id } = await params;

  const order = await prisma.d2cOrder.findUnique({
    where: { id: decodeURIComponent(id) },
    include: {
      lines: { orderBy: { position: 'asc' } },
      payments: { orderBy: { createdAt: 'desc' } },
      refunds: { orderBy: { createdAt: 'desc' } },
      documents: { orderBy: { issuedAt: 'desc' } },
      notes: { orderBy: { createdAt: 'desc' } },
      installAssignment: { include: { vehicle: true, partner: true } },
      tickets: { orderBy: { createdAt: 'desc' } },
      erpJobOrder: { select: { id: true, jobNumber: true, status: true, productionStatus: true } },
      materialCheck: true,
    },
  });

  if (!order) notFound();

  return <OrderDetailClient initialOrder={order} canEdit={canEdit} canRefund={canRefund} />;
}
