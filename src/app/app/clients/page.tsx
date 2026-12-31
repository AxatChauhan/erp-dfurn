import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireMobileAppPageAccess, hasPermission } from '@/lib/rbac/server-access';
import MobileClientsClient from './MobileClientsClient';

export const instant = false;

export default async function MobileClientsPage() {
  await connection();
  const { session, permissions, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }

  if (!hasPermission(permissions, 'clients.view')) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-gray-200 text-center space-y-2">
        <div className="text-sm font-bold text-black">Clients Access Required</div>
        <p className="text-xs text-gray-500">Ask Super Admin to enable Clients permission.</p>
      </div>
    );
  }

  const clients = await prisma.client.findMany({
    where: { isActive: true },
    take: 150,
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { enquiries: true, quotations: true, jobOrders: true } },
    },
  });

  return (
    <MobileClientsClient
      initialClients={JSON.parse(JSON.stringify(clients))}
      canEdit={hasPermission(permissions, 'clients.edit') || session.role === 'SUPER_ADMIN'}
      isSuperAdmin={session.role === 'SUPER_ADMIN'}
    />
  );
}
