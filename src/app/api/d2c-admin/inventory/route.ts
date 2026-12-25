import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { getInventorySnapshot } from '@/lib/d2c/inventory-service';
import { logD2cAudit } from '@/lib/d2c/audit';
import { revalidateD2cTags } from '@/lib/d2c/storefront-service';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.inventory']);
  if (auth.errorResponse) return auth.errorResponse;

  const snap = await getInventorySnapshot();
  return NextResponse.json({ ok: true, rows: snap.rows });
}

export async function POST(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.inventory');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const sku = String(body?.sku || '').trim();
  const qty = Math.round(Number(body?.qty || 0));
  const unitCostInr = Number(body?.unitCostInr || 0);
  const note = String(body?.note || '').trim();

  if (!sku || qty === 0) {
    return NextResponse.json({ error: 'SKU and non-zero quantity are required.' }, { status: 400 });
  }

  const variant = await prisma.d2cProductVariant.findUnique({ where: { sku } });
  if (!variant) {
    return NextResponse.json({ error: `Variant SKU ${sku} not found.` }, { status: 404 });
  }

  const entry = await prisma.d2cStockEntry.create({
    data: {
      sku: variant.sku,
      productId: variant.productId,
      sizeCode: variant.sizeCode,
      shadeCode: variant.shadeCode || 'OWN',
      qty,
      unitCostPaise: Math.max(0, Math.round(unitCostInr * 100)),
      sourceType: qty > 0 ? 'MANUAL' : 'ADJUSTMENT',
      note: note || (qty > 0 ? 'Manual FG inward' : 'Manual FG adjustment'),
      createdById: auth.ctx.session.userId,
      createdByName: auth.ctx.session.name,
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Inventory',
    action: `${qty > 0 ? 'Added' : 'Adjusted'} ${qty} unit(s) for ${sku}`,
    entity: 'fg',
    entityId: sku,
    after: { qty, unitCostInr, note },
  });

  revalidateD2cTags(['catalog']);
  return NextResponse.json({ ok: true, entry }, { status: 201 });
}
