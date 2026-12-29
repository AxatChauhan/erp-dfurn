import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getInventorySnapshot } from '@/lib/d2c/inventory-service';
import {
  calculateOrderMaterialRequirements,
  computeMaterialBalances,
  type BomPartRequirement,
  type OrderMaterialEvaluation,
  type OrderMaterialLineInput,
  type RawMaterialCatalogInput,
} from './bom-rules';

export {
  calculateOrderMaterialRequirements,
  type BomPartRequirement,
  type MaterialRequirementRow,
  type OrderMaterialEvaluation,
  type OrderMaterialLineInput,
  type RawMaterialCatalogInput,
} from './bom-rules';

function extractBomParts(rawBom: unknown): BomPartRequirement[] {
  if (!rawBom || typeof rawBom !== 'object') return [];
  const sections = (rawBom as Record<string, unknown>).sections;
  if (!sections || typeof sections !== 'object') return [];
  const parts: BomPartRequirement[] = [];
  for (const sec of Object.values(sections as Record<string, unknown>)) {
    if (!sec || typeof sec !== 'object') continue;
    const list = (sec as Record<string, unknown>).parts;
    if (!Array.isArray(list)) continue;
    for (const p of list) {
      if (!p || typeof p !== 'object') continue;
      const obj = p as Record<string, unknown>;
      parts.push({
        code: obj.code ? String(obj.code) : undefined,
        name: obj.name ? String(obj.name) : undefined,
        materialId: obj.materialId ? String(obj.materialId) : undefined,
        materialCode: obj.materialCode ? String(obj.materialCode) : undefined,
        qtyPerUnit: obj.qtyPerUnit != null ? Number(obj.qtyPerUnit) : obj.qty != null ? Number(obj.qty) : 1,
      });
    }
  }
  return parts;
}

export async function evaluateOrderRawMaterials(orderId: string): Promise<OrderMaterialEvaluation | null> {
  const order = await prisma.d2cOrder.findUnique({
    where: { id: orderId },
    include: { lines: true },
  });
  if (!order) return null;

  const slugs = Array.from(new Set(order.lines.map((l) => l.slug)));
  const shadeCodes = Array.from(
    new Set(order.lines.map((l) => l.shadeCode).filter((c): c is string => Boolean(c)))
  );

  const [fgSnap, products, shades, materials, entries] = await Promise.all([
    getInventorySnapshot(),
    prisma.d2cProduct.findMany({
      where: { slug: { in: slugs } },
      include: {
        masterProduct: { select: { bom: true } },
        variants: {
          include: { erpVariant: { select: { bom: true } } },
        },
      },
    }),
    shadeCodes.length
      ? prisma.d2cShade.findMany({
          where: { code: { in: shadeCodes } },
          include: { catalogueEntry: { select: { materialIds: true } } },
        })
      : Promise.resolve([]),
    prisma.rawMaterial.findMany({ where: { isActive: true } }),
    prisma.rawMaterialStockEntry.findMany({
      select: { materialId: true, qty: true, entryType: true, unitCostPaise: true },
    }),
  ]);

  const fgFreeBySku = new Map(fgSnap.rows.map((r) => [r.sku, r.free]));
  const productBySlug = new Map(products.map((p) => [p.slug, p]));
  const shadeByCode = new Map(shades.map((s) => [s.code, s]));
  const balances = computeMaterialBalances(entries);

  const linesInput: OrderMaterialLineInput[] = order.lines.map((l) => {
    const sku = `${l.slug.toUpperCase()}-${l.sizeCode.toUpperCase()}-${l.isOwnFabric ? 'OWN' : l.shadeCode || ''}`;
    const product = productBySlug.get(l.slug);
    const variantKey = `${l.sizeCode}:${l.isOwnFabric ? 'own' : l.shadeCode || ''}`;
    const d2cVar = product?.variants.find((v) => v.variantKey === variantKey);
    const bomRaw = d2cVar?.erpVariant?.bom ?? product?.masterProduct?.bom;
    const sizes = Array.isArray(product?.sizesJson) ? (product.sizesJson as Array<Record<string, unknown>>) : [];
    const sizeSpec = sizes.find((s) => String(s.code || '') === l.sizeCode);
    const fabricMeters = sizeSpec?.fabricMeters != null ? Number(sizeSpec.fabricMeters) : undefined;
    const shade = l.shadeCode ? shadeByCode.get(l.shadeCode) : undefined;

    return {
      slug: l.slug,
      sku,
      title: l.title,
      qty: l.qty,
      sizeCode: l.sizeCode,
      shadeCode: l.shadeCode,
      isOwnFabric: l.isOwnFabric,
      fgFreeQty: fgFreeBySku.get(sku) ?? 0,
      fabricMetersPerUnit: fabricMeters,
      bomParts: extractBomParts(bomRaw),
      shadeMaterialCodes: shade?.catalogueEntry?.materialIds ?? [],
    };
  });

  const materialCatalog: RawMaterialCatalogInput[] = materials.map((m) => ({
    id: m.id,
    code: m.code,
    name: m.name,
    uom: m.uom,
    reorderLevel: m.reorderLevel,
    minOrderQty: m.minOrderQty,
    leadTimeDays: m.leadTimeDays,
    unitCostPaise: m.unitCostPaise,
    availableQty: balances.get(m.id)?.available ?? 0,
  }));

  return calculateOrderMaterialRequirements({
    lines: linesInput,
    materials: materialCatalog,
  });
}

export async function persistOrderMaterialCheckTx(
  tx: Prisma.TransactionClient,
  orderId: string,
  evaluation: OrderMaterialEvaluation
) {
  const existing = await tx.d2cOrderMaterialCheck.findUnique({ where: { orderId } });
  if (existing) return existing;

  const created = await tx.d2cOrderMaterialCheck.create({
    data: {
      orderId,
      fgCoveredUnits: evaluation.fgCoveredUnits,
      mtoUnits: evaluation.mtoUnits,
      hasShortage: evaluation.hasShortage,
      shortageCount: evaluation.shortageCount,
      lowStockCount: evaluation.lowStockCount,
      breakdownJson: evaluation.materialsRequired as unknown as Prisma.InputJsonValue,
      unmappedLines: evaluation.unmappedLines as unknown as Prisma.InputJsonValue,
    },
  });

  for (const row of evaluation.materialsRequired) {
    const reserveQty = Math.min(row.availableQty, row.requiredQty);
    if (reserveQty > 0) {
      await tx.rawMaterialStockEntry.create({
        data: {
          materialId: row.materialId,
          qty: -reserveQty,
          entryType: 'RESERVE',
          referenceType: 'D2C_ORDER',
          referenceId: orderId,
          unitCostPaise: 0,
          note: `Reserved for D2C order ${orderId}`,
        },
      });
    }
  }

  return created;
}
