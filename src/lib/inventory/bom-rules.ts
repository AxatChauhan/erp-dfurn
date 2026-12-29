export type RawMaterialEntryType = 'INWARD' | 'CONSUME' | 'RESERVE' | 'RELEASE' | 'ADJUSTMENT';

export interface MaterialLedgerEntryInput {
  materialId: string;
  qty: number;
  entryType: string;
  unitCostPaise?: number;
}

export interface MaterialBalance {
  onHand: number;
  reserved: number;
  available: number;
  valuePaise: number;
}

export interface BomPartRequirement {
  code?: string;
  name?: string;
  materialId?: string;
  materialCode?: string;
  qtyPerUnit?: number;
  wastagePct?: number;
}

export interface OrderMaterialLineInput {
  slug: string;
  sku: string;
  title: string;
  qty: number;
  sizeCode: string;
  shadeCode: string | null;
  isOwnFabric: boolean;
  fgFreeQty: number;
  fabricMetersPerUnit?: number;
  bomParts?: BomPartRequirement[];
  shadeMaterialCodes?: string[];
}

export interface RawMaterialCatalogInput {
  id: string;
  code: string;
  name: string;
  uom: string;
  reorderLevel: number;
  minOrderQty: number;
  leadTimeDays: number;
  unitCostPaise: number;
  availableQty: number;
}

export interface MaterialRequirementRow {
  materialId: string;
  code: string;
  name: string;
  uom: string;
  requiredQty: number;
  availableQty: number;
  remainingAfter: number;
  reorderLevel: number;
  shortageQty: number;
  recommendedOrderQty: number;
  needsOrder: boolean;
  belowReorder: boolean;
  leadTimeDays: number;
  usedByProducts: string[];
}

export interface OrderMaterialEvaluation {
  fgCoveredUnits: number;
  mtoUnits: number;
  hasShortage: boolean;
  shortageCount: number;
  lowStockCount: number;
  materialsRequired: MaterialRequirementRow[];
  unmappedLines: Array<{ slug: string; sku: string; reason: string }>;
}

function roundQty(val: number): number {
  return Math.round(val * 1000) / 1000;
}

export function allocateFgFromPool(
  fgPool: Map<string, number>,
  sku: string,
  requestedQty: number
): number {
  const avail = Math.max(0, Math.floor(fgPool.get(sku) ?? 0));
  const used = Math.min(Math.max(0, Math.round(requestedQty)), avail);
  fgPool.set(sku, avail - used);
  return used;
}

export function computeMaterialBalances(
  entries: MaterialLedgerEntryInput[]
): Map<string, MaterialBalance> {
  const acc = new Map<string, { onHand: number; reserved: number; valuePaise: number }>();

  for (const e of entries) {
    const cur = acc.get(e.materialId) ?? { onHand: 0, reserved: 0, valuePaise: 0 };
    const qty = Number(e.qty) || 0;
    const unitCost = Number(e.unitCostPaise) || 0;

    if (e.entryType === 'RESERVE') {
      cur.reserved += Math.abs(qty);
    } else if (e.entryType === 'RELEASE') {
      cur.reserved = Math.max(0, cur.reserved - Math.abs(qty));
    } else {
      cur.onHand += qty;
      cur.valuePaise += Math.round(qty * unitCost);
    }
    acc.set(e.materialId, cur);
  }

  const out = new Map<string, MaterialBalance>();
  for (const [id, v] of acc.entries()) {
    const onHand = roundQty(Math.max(0, v.onHand));
    const reserved = roundQty(Math.max(0, v.reserved));
    const available = roundQty(Math.max(0, onHand - reserved));
    out.set(id, {
      onHand,
      reserved,
      available,
      valuePaise: Math.max(0, v.valuePaise),
    });
  }
  return out;
}

export function calculateOrderMaterialRequirements(input: {
  lines: OrderMaterialLineInput[];
  materials: RawMaterialCatalogInput[];
}): OrderMaterialEvaluation {
  const byId = new Map(input.materials.map((m) => [m.id, m]));
  const byCode = new Map(input.materials.map((m) => [m.code.toUpperCase(), m]));

  const reqAcc = new Map<string, { qty: number; products: Set<string> }>();
  const unmappedLines: Array<{ slug: string; sku: string; reason: string }> = [];

  let fgCoveredUnits = 0;
  let mtoUnits = 0;

  const addRequirement = (mat: RawMaterialCatalogInput, qty: number, label: string) => {
    if (qty <= 0) return;
    const cur = reqAcc.get(mat.id) ?? { qty: 0, products: new Set<string>() };
    cur.qty = roundQty(cur.qty + qty);
    cur.products.add(label);
    reqAcc.set(mat.id, cur);
  };

  for (const line of input.lines) {
    const lineQty = Math.max(0, Math.round(line.qty));
    const fgCovered = Math.min(lineQty, Math.max(0, Math.floor(line.fgFreeQty)));
    const mto = Math.max(0, lineQty - fgCovered);
    fgCoveredUnits += fgCovered;
    mtoUnits += mto;
    if (mto === 0) continue;

    let mappedAny = false;
    for (const part of line.bomParts ?? []) {
      const mat =
        (part.materialId ? byId.get(part.materialId) : undefined) ||
        (part.materialCode ? byCode.get(part.materialCode.toUpperCase()) : undefined);
      if (mat) {
        const rawQty = part.qtyPerUnit == null ? 1 : Number(part.qtyPerUnit);
        const perUnit = Number.isFinite(rawQty) ? Math.max(0, rawQty) : 0;
        if (perUnit > 0) {
          const rawWastage = Number(part.wastagePct ?? 0);
          const wastageFactor = 1 + (Number.isFinite(rawWastage) ? Math.max(0, rawWastage) : 0) / 100;
          addRequirement(mat, perUnit * wastageFactor * mto, line.title);
          mappedAny = true;
        }
      }
    }

    if (!line.isOwnFabric && (line.fabricMetersPerUnit ?? 0) > 0 && (line.shadeMaterialCodes?.length ?? 0) > 0) {
      for (const codeOrId of line.shadeMaterialCodes ?? []) {
        const mat = byId.get(codeOrId) || byCode.get(codeOrId.toUpperCase());
        if (mat) {
          addRequirement(mat, (line.fabricMetersPerUnit ?? 0) * mto, line.title);
          mappedAny = true;
        }
      }
    }

    if (!mappedAny) {
      unmappedLines.push({
        slug: line.slug,
        sku: line.sku,
        reason: 'No BOM raw materials or shade fabric code linked for MTO production.',
      });
    }
  }

  const materialsRequired: MaterialRequirementRow[] = [];
  let shortageCount = 0;
  let lowStockCount = 0;

  for (const [matId, need] of reqAcc.entries()) {
    const mat = byId.get(matId);
    if (!mat) continue;
    const requiredQty = roundQty(need.qty);
    const availableQty = roundQty(mat.availableQty);
    const remainingAfter = roundQty(availableQty - requiredQty);
    const shortageQty = roundQty(Math.max(0, requiredQty - availableQty));
    const needsOrder = shortageQty > 0;
    const belowReorder = needsOrder || remainingAfter <= mat.reorderLevel;
    const recommendedOrderQty = needsOrder
      ? roundQty(Math.max(shortageQty, mat.minOrderQty || shortageQty))
      : 0;

    if (needsOrder) shortageCount++;
    if (belowReorder) lowStockCount++;

    materialsRequired.push({
      materialId: mat.id,
      code: mat.code,
      name: mat.name,
      uom: mat.uom,
      requiredQty,
      availableQty,
      remainingAfter,
      reorderLevel: mat.reorderLevel,
      shortageQty,
      recommendedOrderQty,
      needsOrder,
      belowReorder,
      leadTimeDays: mat.leadTimeDays,
      usedByProducts: Array.from(need.products),
    });
  }

  materialsRequired.sort((a, b) => Number(b.needsOrder) - Number(a.needsOrder) || b.shortageQty - a.shortageQty);

  return {
    fgCoveredUnits,
    mtoUnits,
    hasShortage: shortageCount > 0,
    shortageCount,
    lowStockCount,
    materialsRequired,
    unmappedLines,
  };
}
