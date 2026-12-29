import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { getRawMaterialsSnapshot } from '@/lib/inventory/raw-material-service';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['inventory.view']);
  if (auth.errorResponse) return auth.errorResponse;

  const snapshot = await getRawMaterialsSnapshot();
  return NextResponse.json({ ok: true, ...snapshot });
}

export async function POST(req: Request) {
  const auth = await requirePermissionApi(req, 'inventory.edit');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const code = String(body?.code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '-');
  const name = String(body?.name || '').trim();
  if (!code || !name) {
    return NextResponse.json({ error: 'Material code and name are required.' }, { status: 400 });
  }

  const existing = await prisma.rawMaterial.findUnique({ where: { code } });
  if (existing) {
    return NextResponse.json({ error: `Material code "${code}" already exists.` }, { status: 409 });
  }

  const initialStock = Math.max(0, Number(body?.initialStock || 0));
  const unitCostPaise = Math.max(0, Math.round(Number(body?.unitCostInr || 0) * 100));

  const material = await prisma.$transaction(async (tx) => {
    const created = await tx.rawMaterial.create({
      data: {
        code,
        name,
        category: String(body?.category || 'Board').trim(),
        uom: String(body?.uom || 'Units').trim(),
        reorderLevel: Math.max(0, Number(body?.reorderLevel || 0)),
        minOrderQty: Math.max(1, Number(body?.minOrderQty || 1)),
        leadTimeDays: Math.max(1, Math.round(Number(body?.leadTimeDays || 5))),
        unitCostPaise,
        supplierName: body?.supplierName ? String(body.supplierName).trim() : null,
        notes: body?.notes ? String(body.notes).trim() : null,
      },
    });
    if (initialStock > 0) {
      await tx.rawMaterialStockEntry.create({
        data: {
          materialId: created.id,
          qty: initialStock,
          entryType: 'INWARD',
          referenceType: 'MANUAL',
          unitCostPaise,
          note: 'Opening stock',
          createdById: auth.ctx.session.userId,
          createdByName: auth.ctx.session.name,
        },
      });
    }
    return created;
  });

  return NextResponse.json({ ok: true, material }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requirePermissionApi(req, 'inventory.edit');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const id = String(body?.id || '').trim();
  if (!id) {
    return NextResponse.json({ error: 'Material id is required.' }, { status: 400 });
  }

  const updated = await prisma.rawMaterial.update({
    where: { id },
    data: {
      ...(typeof body?.name === 'string' && body.name.trim() ? { name: body.name.trim() } : {}),
      ...(typeof body?.category === 'string' ? { category: body.category.trim() } : {}),
      ...(typeof body?.uom === 'string' ? { uom: body.uom.trim() } : {}),
      ...(body?.reorderLevel != null ? { reorderLevel: Math.max(0, Number(body.reorderLevel)) } : {}),
      ...(body?.minOrderQty != null ? { minOrderQty: Math.max(1, Number(body.minOrderQty)) } : {}),
      ...(body?.leadTimeDays != null ? { leadTimeDays: Math.max(1, Math.round(Number(body.leadTimeDays))) } : {}),
      ...(body?.unitCostInr != null ? { unitCostPaise: Math.max(0, Math.round(Number(body.unitCostInr) * 100)) } : {}),
      ...(body?.supplierName !== undefined ? { supplierName: body.supplierName ? String(body.supplierName).trim() : null } : {}),
      ...(typeof body?.isActive === 'boolean' ? { isActive: body.isActive } : {}),
    },
  });

  return NextResponse.json({ ok: true, material: updated });
}
