import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { computeMaterialBalances } from '@/lib/inventory/raw-material-service';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAnyPermissionApi(req, ['inventory.view']);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const [material, entries] = await Promise.all([
    prisma.rawMaterial.findUnique({ where: { id } }),
    prisma.rawMaterialStockEntry.findMany({
      where: { materialId: id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ]);
  if (!material) {
    return NextResponse.json({ error: 'Raw material not found.' }, { status: 404 });
  }
  const bal = computeMaterialBalances(entries).get(id) ?? {
    onHand: 0,
    reserved: 0,
    available: 0,
    valuePaise: 0,
  };
  return NextResponse.json({ ok: true, material, balance: bal, entries });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermissionApi(req, 'inventory.edit');
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const material = await prisma.rawMaterial.findUnique({ where: { id } });
  if (!material) {
    return NextResponse.json({ error: 'Raw material not found.' }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const rawQty = Number(body?.qty || 0);
  const entryType = ['INWARD', 'CONSUME', 'RESERVE', 'RELEASE', 'ADJUSTMENT'].includes(String(body?.entryType))
    ? String(body.entryType)
    : 'INWARD';

  if (!rawQty || Number.isNaN(rawQty)) {
    return NextResponse.json({ error: 'Non-zero quantity is required.' }, { status: 400 });
  }

  const signedQty =
    entryType === 'CONSUME' || entryType === 'RESERVE'
      ? -Math.abs(rawQty)
      : entryType === 'INWARD' || entryType === 'RELEASE'
        ? Math.abs(rawQty)
        : rawQty;

  if (signedQty < 0) {
    const existing = await prisma.rawMaterialStockEntry.findMany({
      where: { materialId: id },
      select: { materialId: true, qty: true, entryType: true, unitCostPaise: true },
    });
    const bal = computeMaterialBalances(existing).get(id)?.onHand ?? 0;
    if (entryType !== 'RESERVE' && bal + signedQty < 0 && !body?.allowNegativeOverride) {
      return NextResponse.json(
        { error: `Insufficient on-hand stock (${bal} ${material.uom} available).` },
        { status: 400 }
      );
    }
  }

  const entry = await prisma.rawMaterialStockEntry.create({
    data: {
      materialId: id,
      qty: signedQty,
      entryType,
      referenceType: String(body?.referenceType || 'MANUAL'),
      referenceId: body?.referenceId ? String(body.referenceId) : null,
      unitCostPaise:
        body?.unitCostInr != null
          ? Math.max(0, Math.round(Number(body.unitCostInr) * 100))
          : material.unitCostPaise,
      note: String(body?.note || '').trim(),
      createdById: auth.ctx.session.userId,
      createdByName: auth.ctx.session.name,
    },
  });

  return NextResponse.json({ ok: true, entry }, { status: 201 });
}
