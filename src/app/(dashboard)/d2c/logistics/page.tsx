import { prisma } from '@/lib/prisma';
import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import LogisticsClient from '@/components/d2c-admin/LogisticsClient';

export default async function D2cLogisticsAdminPage() {
  const { permissions } = await requireAnyPagePermission(['d2c.view', 'd2c.logistics']);
  const canEdit = hasPermission(permissions, 'd2c.logistics');

  const [schedule, partners, crew, vehicles] = await Promise.all([
    prisma.d2cOrder.findMany({
      where: { status: { in: ['confirmed', 'in_production', 'ready_to_ship', 'out_for_installation', 'installed'] } },
      take: 100,
      orderBy: [{ installDate: 'asc' }, { placedAt: 'desc' }],
      include: { installAssignment: true },
    }),
    prisma.d2cLogisticsPartner.findMany({ orderBy: { name: 'asc' } }),
    prisma.d2cLogisticsCrew.findMany({ orderBy: { name: 'asc' } }),
    prisma.d2cLogisticsVehicle.findMany({ orderBy: { number: 'asc' } }),
  ]);

  const todayIso = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

  return (
    <LogisticsClient
      initialSchedule={schedule}
      initialPartners={partners}
      initialCrew={crew}
      initialVehicles={vehicles}
      todayIso={todayIso}
      canEdit={canEdit}
    />
  );
}
