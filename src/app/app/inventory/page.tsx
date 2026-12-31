import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireMobileAppPageAccess, hasAnyPermission, hasPermission } from '@/lib/rbac/server-access';
import { getRawMaterialsSnapshot } from '@/lib/inventory/raw-material-service';
import { getInventorySnapshot } from '@/lib/d2c/inventory-service';
import MobileInventoryClient from './MobileInventoryClient';

export const instant = false;

export default async function MobileInventoryPage() {
  await connection();
  const { session, permissions, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }

  const canRaw = hasPermission(permissions, 'inventory.view');
  const canFg = hasAnyPermission(permissions, ['d2c.view', 'd2c.inventory']);

  if (!canRaw && !canFg) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-gray-200 text-center space-y-2">
        <div className="text-sm font-bold text-black">Inventory Access Required</div>
        <p className="text-xs text-gray-500">Ask Super Admin to enable Inventory permission.</p>
      </div>
    );
  }

  const [rawSnap, fgSnap, variants] = await Promise.all([
    canRaw ? getRawMaterialsSnapshot() : Promise.resolve({ rows: [], recentChecks: [] }),
    canFg ? getInventorySnapshot() : Promise.resolve({ rows: [] }),
    canFg
      ? prisma.d2cProductVariant.findMany({
          where: { isActive: true },
          take: 150,
          select: { sku: true, sizeLabel: true, shadeName: true, product: { select: { name: true } } },
        })
      : Promise.resolve([]),
  ]);

  return (
    <MobileInventoryClient
      initialRaw={JSON.parse(JSON.stringify(rawSnap.rows))}
      initialChecks={JSON.parse(JSON.stringify(rawSnap.recentChecks))}
      initialFg={JSON.parse(JSON.stringify(fgSnap.rows))}
      variants={JSON.parse(JSON.stringify(variants))}
      canViewRaw={canRaw}
      canViewFg={canFg}
      canEditRaw={hasPermission(permissions, 'inventory.edit') || session.role === 'SUPER_ADMIN'}
      canEditFg={hasPermission(permissions, 'd2c.inventory') || session.role === 'SUPER_ADMIN'}
    />
  );
}
