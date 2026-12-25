import { prisma } from '@/lib/prisma';
import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import SupportClient from '@/components/d2c-admin/SupportClient';

export default async function D2cSupportAdminPage() {
  const { permissions } = await requireAnyPagePermission(['d2c.view', 'd2c.support']);
  const canEdit = hasPermission(permissions, 'd2c.support');

  const [tickets, dealers, dataRequests, subscribers] = await Promise.all([
    prisma.d2cSupportTicket.findMany({ take: 100, orderBy: { createdAt: 'desc' } }),
    prisma.d2cDealerEnquiry.findMany({ take: 100, orderBy: { createdAt: 'desc' } }),
    prisma.d2cDataRequest.findMany({ take: 100, orderBy: { dueAt: 'asc' } }),
    prisma.d2cNewsletterSub.findMany({ take: 100, orderBy: { subscribedAt: 'desc' } }),
  ]);

  return (
    <SupportClient
      initialTickets={tickets}
      initialDealers={dealers}
      initialDataRequests={dataRequests}
      initialSubscribers={subscribers}
      canEdit={canEdit}
    />
  );
}
