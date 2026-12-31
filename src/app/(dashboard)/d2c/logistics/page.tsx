import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import { getLogisticsBoardData } from '@/lib/d2c/logistics-service';
import LogisticsClient from '@/components/d2c-admin/LogisticsClient';

export default async function D2cLogisticsAdminPage() {
  const { permissions, session } = await requireAnyPagePermission(['d2c.view', 'd2c.logistics']);
  const canEdit = hasPermission(permissions, 'd2c.logistics');
  const isSuperAdmin = session.role === 'SUPER_ADMIN';

  const data = await getLogisticsBoardData();

  return (
    <LogisticsClient
      initialSchedule={data.schedule}
      initialPartners={data.partners}
      initialCrew={data.crew}
      initialVehicles={data.vehicles}
      initialKpis={data.kpis}
      todayIso={data.todayIso}
      canEdit={canEdit}
      isSuperAdmin={isSuperAdmin}
    />
  );
}
