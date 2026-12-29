import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';
import { processStatusOf, bomStatusOf, packingStatusOf } from '@/lib/products/status';
import { ensureDefaultProcessesSeeded } from '@/lib/products/default-processes';
import { computeMaterialBalances } from '@/lib/inventory/bom-rules';

/**
 * GET /api/products/config?entityType=...&id=...
 * Returns the 5 configuration summaries for the workspace.
 */
export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAnyPermissionApi(req, [
    'products.catalogue',
    'products.hierarchy',
    'products.processes',
    'products.edit',
  ]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const entityType = searchParams.get('entityType') || 'master-products';
    const id = searchParams.get('id');
    const lookupOnly = searchParams.get('lookup') === '1';

    if (!id && !lookupOnly) {
      return NextResponse.json({ ok: false, error: 'Entity ID is required' }, { status: 400 });
    }

    await ensureDefaultProcessesSeeded();

    const [availableProcesses, materialsRaw, stockEntries] = await Promise.all([
      prisma.manufacturingProcess.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          code: true,
          name: true,
          departmentId: true,
          categoryTag: true,
          defaultMinutes: true,
          laborCostInr: true,
          energyCostInr: true,
        },
      }),
      prisma.rawMaterial.findMany({
        where: { isActive: true },
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          code: true,
          name: true,
          category: true,
          uom: true,
          unitCostPaise: true,
          reorderLevel: true,
        },
      }),
      prisma.rawMaterialStockEntry.findMany({
        select: { materialId: true, qty: true, entryType: true, unitCostPaise: true },
      }),
    ]);

    const balances = computeMaterialBalances(stockEntries);
    const rawMaterials = materialsRaw.map((m) => {
      const bal = balances.get(m.id);
      return {
        ...m,
        availableQty: bal?.available ?? 0,
        unitCostInr: Math.round((m.unitCostPaise || 0) / 100),
      };
    });

    if (lookupOnly || !id) {
      return NextResponse.json({ ok: true, availableProcesses, rawMaterials });
    }

    if (entityType === 'master-products') {
      const product = await prisma.masterProduct.findUnique({
        where: { id },
        include: {
          category: true,
          subCategory: true,
        },
      });
      if (!product) return NextResponse.json({ ok: false, error: 'Product not found' }, { status: 404 });

      const departments = await prisma.department.findMany({
        where: { id: { in: product.departmentIds } },
      });

      return NextResponse.json({
        ok: true,
        entity: {
          id: product.id,
          code: product.code,
          name: product.name,
          baseSellingRate: product.baseSellingRate,
          departmentIds: product.departmentIds,
          departments,
          processChart: product.processChart || {},
          bom: product.bom || { configured: false, sections: {} },
          packingList: product.packingList || { configured: false, boxes: [] },
          costing: null,
          statuses: {
            process: processStatusOf(product),
            bom: bomStatusOf(product.bom),
            packing: packingStatusOf(product.packingList),
          },
        },
        availableProcesses,
        rawMaterials,
      });
    }

    if (entityType === 'variants') {
      const variant = await prisma.variant.findUnique({
        where: { id },
        include: {
          masterProduct: true,
        },
      });
      if (!variant) return NextResponse.json({ ok: false, error: 'Variant not found' }, { status: 404 });

      const departments = await prisma.department.findMany({
        where: { id: { in: variant.departmentIds } },
      });

      return NextResponse.json({
        ok: true,
        entity: {
          id: variant.id,
          code: variant.code,
          name: variant.name,
          baseSellingRate: variant.baseSellingRate,
          departmentIds: variant.departmentIds,
          departments,
          processChart: variant.processChart || {},
          bom: variant.bom || { configured: false, sections: {} },
          packingList: variant.packingList || { configured: false, boxes: [] },
          costing: variant.costing || null,
          statuses: {
            process: processStatusOf(variant),
            bom: bomStatusOf(variant.bom),
            packing: packingStatusOf(variant.packingList),
          },
        },
        availableProcesses,
        rawMaterials,
      });
    }

    return NextResponse.json({ ok: false, error: 'Invalid entityType' }, { status: 400 });
  } catch (err: any) {
    console.error('[config/GET] Error:', err);
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error' }, { status: 500 });
  }
}

/**
 * PUT /api/products/config
 * Updates a configuration step (processChart, bom, packingList, costing).
 * Body: { entityType: 'master-products' | 'variants', id: string, step: string, data: any }
 */
export async function PUT(req: NextRequest) {
  const { errorResponse } = await requireAnyPermissionApi(req, ['products.edit', 'products.processes']);
  if (errorResponse) return errorResponse;

  try {

    const body = await req.json();
    const { entityType, id, step, data } = body;

    if (!id || !step || data === undefined) {
      return NextResponse.json({ ok: false, error: 'id, step, and data are required' }, { status: 400 });
    }

    const updatePayload: any = {};
    if (step === 'process') updatePayload.processChart = data;
    else if (step === 'bom') updatePayload.bom = data;
    else if (step === 'packing') updatePayload.packingList = data;
    else if (step === 'costing') updatePayload.costing = data;
    else return NextResponse.json({ ok: false, error: 'Invalid step' }, { status: 400 });

    if (entityType === 'master-products') {
      const updated = await prisma.masterProduct.update({
        where: { id },
        data: updatePayload,
      });
      try {
        revalidateTag('products-catalog', { expire: 0 });
      } catch {}
      return NextResponse.json({ ok: true, data: updated });
    }

    if (entityType === 'variants') {
      const updated = await prisma.variant.update({
        where: { id },
        data: updatePayload,
      });
      try {
        revalidateTag('products-catalog', { expire: 0 });
      } catch {}
      return NextResponse.json({ ok: true, data: updated });
    }

    return NextResponse.json({ ok: false, error: 'Invalid entityType' }, { status: 400 });
  } catch (err: any) {
    console.error('[config/PUT] Error:', err);
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error' }, { status: 500 });
  }
}
