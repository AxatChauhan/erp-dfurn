import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireMobileAppPageAccess, hasPermission } from '@/lib/rbac/server-access';
import MobileLeadsClient from './MobileLeadsClient';

export const instant = false;

export default async function MobileLeadsPage() {
  await connection();
  const { session, permissions, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }

  if (!hasPermission(permissions, 'leads.view')) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-gray-200 text-center space-y-2">
        <div className="text-sm font-bold text-black">Leads Access Required</div>
        <p className="text-xs text-gray-500">Ask Super Admin to enable Leads permission.</p>
      </div>
    );
  }

  const skipLeadsQuery = session.role === 'SALES' && !session.employeeId;
  const where: any = {};
  if (session.role === 'SALES' && session.employeeId) {
    where.assignedToId = session.employeeId;
  }

  const [leads, reps] = await Promise.all([
    skipLeadsQuery
      ? Promise.resolve([])
      : prisma.leadEngineItem.findMany({
          where,
          take: 150,
          orderBy: [{ isStarredByBoss: 'desc' }, { updatedAt: 'desc' }],
          include: {
            assignedTo: { select: { id: true, name: true } },
          },
        }),
    prisma.employee.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return (
    <MobileLeadsClient
      initialLeads={JSON.parse(JSON.stringify(leads))}
      salesReps={reps}
      canEdit={hasPermission(permissions, 'leads.edit') || session.role === 'SUPER_ADMIN'}
      canAdd={hasPermission(permissions, 'leads.addManual') || session.role === 'SUPER_ADMIN'}
      canConvert={hasPermission(permissions, 'leads.convert') || session.role === 'SUPER_ADMIN'}
      canAssign={hasPermission(permissions, 'leads.managePriority') || session.role === 'SUPER_ADMIN'}
      canDelete={hasPermission(permissions, 'leads.delete') || session.role === 'SUPER_ADMIN'}
    />
  );
}
