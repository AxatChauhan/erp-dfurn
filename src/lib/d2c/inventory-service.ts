import { prisma } from '@/lib/prisma';

export type StockAgeBand = 'fresh' | 'old' | 'stale';

export interface StockLedgerEntryInput {
  qty: number;
  unitCostPaise: number;
  createdAt: Date;
}

export interface StockLayer {
  qty: number;
  unitCostPaise: number;
  days: number;
  band: StockAgeBand;
}

export function ageBandForDays(days: number): StockAgeBand {
  if (days >= 60) return 'stale';
  if (days >= 30) return 'old';
  return 'fresh';
}

export function computeFifoStockMetrics(
  entries: StockLedgerEntryInput[],
  setAsideQty: number,
  now: Date = new Date()
) {
  const sorted = [...entries].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const layers: Array<{ qty: number; unitCostPaise: number; createdAt: Date }> = [];

  for (const e of sorted) {
    if (e.qty > 0) {
      layers.push({ qty: e.qty, unitCostPaise: e.unitCostPaise, createdAt: e.createdAt });
    } else if (e.qty < 0) {
      let remove = Math.abs(e.qty);
      while (remove > 0 && layers.length > 0) {
        const head = layers[0];
        if (head.qty <= remove) {
          remove -= head.qty;
          layers.shift();
        } else {
          head.qty -= remove;
          remove = 0;
        }
      }
    }
  }

  const inStock = layers.reduce((sum, l) => sum + l.qty, 0);
  const setAside = Math.max(0, Math.min(inStock, Math.round(setAsideQty)));
  const free = Math.max(0, inStock - setAside);
  const costPaise = layers.reduce((sum, l) => sum + l.qty * l.unitCostPaise, 0);

  const enrichedLayers: StockLayer[] = layers.map((l) => {
    const days = Math.max(0, Math.floor((now.getTime() - l.createdAt.getTime()) / 86_400_000));
    return {
      qty: l.qty,
      unitCostPaise: l.unitCostPaise,
      days,
      band: ageBandForDays(days),
    };
  });

  const oldestDays = enrichedLayers.length ? Math.max(...enrichedLayers.map((l) => l.days)) : null;
  const ageBand: StockAgeBand = oldestDays == null ? 'fresh' : ageBandForDays(oldestDays);

  return {
    inStock,
    setAside,
    free,
    costPaise,
    oldestDays,
    ageBand,
    layers: enrichedLayers,
  };
}

export async function getInventorySnapshot() {
  const [entries, variants, openAssignedOrders] = await Promise.all([
    prisma.d2cStockEntry.findMany({ orderBy: { createdAt: 'asc' } }),
    prisma.d2cProductVariant.findMany({
      include: { product: { select: { id: true, slug: true, name: true, isPaused: true } } },
    }),
    prisma.d2cOrder.findMany({
      where: {
        status: { in: ['confirmed', 'in_production', 'ready_to_ship'] },
        installAssignment: { isNot: null },
      },
      include: { lines: true },
    }),
  ]);

  const setAsideBySku = new Map<string, number>();
  for (const ord of openAssignedOrders) {
    for (const line of ord.lines) {
      const key = `${line.slug.toUpperCase()}-${line.sizeCode.toUpperCase()}-${line.isOwnFabric ? 'OWN' : line.shadeCode || ''}`;
      setAsideBySku.set(key, (setAsideBySku.get(key) ?? 0) + line.qty);
    }
  }

  const entriesBySku = new Map<string, typeof entries>();
  for (const e of entries) {
    const list = entriesBySku.get(e.sku) ?? [];
    list.push(e);
    entriesBySku.set(e.sku, list);
  }

  const variantBySku = new Map(variants.map((v) => [v.sku, v]));
  const allSkus = new Set([...entriesBySku.keys(), ...setAsideBySku.keys()]);

  const now = new Date();
  const rows = Array.from(allSkus).map((sku) => {
    const v = variantBySku.get(sku);
    const skuEntries = entriesBySku.get(sku) ?? [];
    const metrics = computeFifoStockMetrics(skuEntries, setAsideBySku.get(sku) ?? 0, now);
    const sellingPaise = v?.sellingPaise ?? 0;

    return {
      sku,
      productId: v?.productId ?? skuEntries[0]?.productId ?? '',
      slug: v?.product.slug ?? '',
      title: v?.product.name ?? sku,
      sizeLabel: v?.sizeLabel ?? skuEntries[0]?.sizeCode ?? '',
      shadeName: v?.shadeName ?? skuEntries[0]?.shadeCode ?? '',
      photoUrl: v?.cutoutImageUrl ?? null,
      sellingPaise,
      stockValuePaise: metrics.inStock * sellingPaise,
      ...metrics,
    };
  });

  return { rows, variants };
}
