import { prisma } from '@/lib/prisma';
import { requirePagePermission, hasPermission } from '@/lib/rbac/server-access';
import { getRawMaterialsSnapshot } from '@/lib/inventory/raw-material-service';
import RawInventoryClient from '@/components/inventory/RawInventoryClient';

export default async function MainInventoryPage() {
  const { permissions } = await requirePagePermission('inventory.view');
  const canEdit = hasPermission(permissions, 'inventory.edit');
  const canProcure = hasPermission(permissions, 'inventory.procure');

  const [snapshot, recentAlerts] = await Promise.all([
    getRawMaterialsSnapshot(),
    prisma.erpInAppNotification.findMany({
      where: { kind: { in: ['LOW_STOCK_ALERT', 'D2C_ORDER_ARRIVED'] } },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  return (
    <RawInventoryClient
      initialRows={snapshot.rows}
      initialChecks={snapshot.recentChecks}
      recentAlerts={recentAlerts}
      canEdit={canEdit}
      canProcure={canProcure}
    />
  );
}
