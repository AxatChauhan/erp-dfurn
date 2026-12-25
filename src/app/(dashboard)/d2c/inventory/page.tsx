import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import { getInventorySnapshot } from '@/lib/d2c/inventory-service';
import InventoryClient from '@/components/d2c-admin/InventoryClient';

export default async function D2cInventoryAdminPage() {
  const { permissions } = await requireAnyPagePermission(['d2c.view', 'd2c.inventory']);
  const canEdit = hasPermission(permissions, 'd2c.inventory');
  const snap = await getInventorySnapshot();

  return (
    <InventoryClient
      initialRows={snap.rows}
      variants={snap.variants.map((v) => ({
        sku: v.sku,
        sizeLabel: v.sizeLabel,
        shadeName: v.shadeName,
        product: { name: v.product.name },
      }))}
      canEdit={canEdit}
    />
  );
}
