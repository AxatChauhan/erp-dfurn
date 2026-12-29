import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { syncErpJobToD2cOrders, syncOrderToErpJobTx } from '@/lib/d2c/orders-service';
import { logD2cAudit } from '@/lib/d2c/audit';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermissionApi(req, 'd2c.orders');
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const orderId = decodeURIComponent(id);

  const res = await prisma.$transaction((tx) => syncOrderToErpJobTx(tx, orderId));
  if (res.jobOrderId) {
    await syncErpJobToD2cOrders(res.jobOrderId).catch(() => {});
  }

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Orders',
    action: `Synced order ${orderId} to ERP JobOrder`,
    entity: 'order',
    entityId: orderId,
    after: res,
  });

  return NextResponse.json({ ok: true, ...res });
}
