import { prisma } from '@/lib/prisma';
import { computeMaterialBalances } from './bom-rules';

export { computeMaterialBalances, type MaterialBalance, type MaterialLedgerEntryInput, type RawMaterialEntryType } from './bom-rules';

export async function getRawMaterialsSnapshot() {
  const [materials, entries, recentChecks] = await Promise.all([
    prisma.rawMaterial.findMany({
      where: { isActive: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    }),
    prisma.rawMaterialStockEntry.findMany({
      orderBy: { createdAt: 'asc' },
      select: { materialId: true, qty: true, entryType: true, unitCostPaise: true },
    }),
    prisma.d2cOrderMaterialCheck.findMany({
      where: { hasShortage: true },
      take: 25,
      orderBy: { checkedAt: 'desc' },
      include: {
        order: { select: { id: true, customerName: true, status: true, placedAt: true } },
      },
    }),
  ]);

  const balances = computeMaterialBalances(entries);
  const rows = materials.map((m) => {
    const bal = balances.get(m.id) ?? { onHand: 0, reserved: 0, available: 0, valuePaise: 0 };
    const status =
      bal.available <= 0
        ? 'OUT_OF_STOCK'
        : bal.available <= m.reorderLevel
          ? 'LOW_STOCK'
          : 'IN_STOCK';
    return {
      ...m,
      onHand: bal.onHand,
      reserved: bal.reserved,
      available: bal.available,
      stockValuePaise: Math.round(bal.onHand * m.unitCostPaise),
      status,
    };
  });

  return { rows, recentChecks };
}
