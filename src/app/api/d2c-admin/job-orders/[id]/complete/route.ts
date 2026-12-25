import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { logD2cAudit } from '@/lib/d2c/audit';
import { revalidateD2cTags } from '@/lib/d2c/storefront-service';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermissionApi(req, 'd2c.orders');
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const job = await prisma.jobOrder.findUnique({
    where: { id },
    include: { d2cOrders: { include: { lines: true } } },
  });
  if (!job) {
    return NextResponse.json({ error: 'JobOrder not found.' }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const postFgInward = body?.postFgInward !== false;

  await prisma.$transaction(async (tx) => {
    await tx.jobOrder.update({
      where: { id: job.id },
      data: { status: 'Completed', productionStatus: 'Completed' },
    });

    for (const d2cOrd of job.d2cOrders) {
      if (d2cOrd.status === 'confirmed' || d2cOrd.status === 'in_production') {
        await tx.d2cOrder.update({
          where: { id: d2cOrd.id },
          data: { status: 'ready_to_ship' },
        });
        await tx.d2cOrderLine.updateMany({
          where: { orderId: d2cOrd.id },
          data: { currentStageIndex: 4 },
        });
      }

      if (postFgInward) {
        for (const l of d2cOrd.lines) {
          if (!l.productId) continue;
          const sku = `${l.slug.toUpperCase()}-${l.sizeCode.toUpperCase()}-${l.isOwnFabric ? 'OWN' : l.shadeCode || ''}`;
          await tx.d2cStockEntry.create({
            data: {
              sku,
              productId: l.productId,
              sizeCode: l.sizeCode,
              shadeCode: l.shadeCode || 'OWN',
              qty: l.qty,
              unitCostPaise: 0,
              sourceType: 'ERP_JOB_ORDER',
              referenceId: job.jobNumber,
              note: `Completed via ${job.jobNumber}`,
              createdById: auth.ctx.session.userId,
              createdByName: auth.ctx.session.name,
            },
          });
        }
      }
    }
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Inventory',
    action: `Completed JobOrder ${job.jobNumber} and updated linked D2C orders`,
    entity: 'fg',
    entityId: job.jobNumber,
  });

  revalidateD2cTags(['catalog']);
  return NextResponse.json({ ok: true, jobNumber: job.jobNumber });
}
