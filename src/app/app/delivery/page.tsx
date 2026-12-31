import { connection } from 'next/server';
import { requireMobileAppPageAccess, hasAnyPermission } from '@/lib/rbac/server-access';
import { getLogisticsBoardData } from '@/lib/d2c/logistics-service';
import MobileDeliveryClient from './MobileDeliveryClient';

export const instant = false;

export default async function MobileDeliveryPage() {
  await connection();
  const { session, permissions, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }
  const canAccess = hasAnyPermission(permissions, ['d2c.view', 'd2c.logistics', 'd2c.orders']);

  if (!canAccess) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-gray-200 text-center space-y-2">
        <div className="text-sm font-bold text-black">Delivery &amp; Installation Access Required</div>
        <p className="text-xs text-gray-500">Ask your Super Admin to enable D2C Logistics permission for your account.</p>
      </div>
    );
  }

  const data = await getLogisticsBoardData();
  const canEdit = Boolean(permissions['d2c.logistics'] || session.role === 'SUPER_ADMIN');

  return (
    <MobileDeliveryClient
      initialSchedule={JSON.parse(JSON.stringify(data.schedule))}
      initialCrew={JSON.parse(JSON.stringify(data.crew))}
      initialVehicles={JSON.parse(JSON.stringify(data.vehicles))}
      initialPartners={JSON.parse(JSON.stringify(data.partners))}
      initialKpis={data.kpis}
      todayIso={data.todayIso}
      canEdit={canEdit}
      isSuperAdmin={session.role === 'SUPER_ADMIN'}
    />
  );
}
