import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';
import { syncErpJobToD2cOrders } from '@/lib/d2c/orders-service';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAnyPermissionApi(req, ['jobOrders.edit', 'd2c.orders']);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const existing = await prisma.jobOrder.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Job Order not found.' }, { status: 404 });
  }

  const updated = await prisma.jobOrder.update({
    where: { id },
    data: {
      ...(body.status !== undefined ? { status: String(body.status) } : {}),
      ...(body.bomStatus !== undefined ? { bomStatus: String(body.bomStatus) } : {}),
      ...(body.procurementStatus !== undefined ? { procurementStatus: String(body.procurementStatus) } : {}),
      ...(body.productionStatus !== undefined ? { productionStatus: String(body.productionStatus) } : {}),
      ...(body.projectManagerName !== undefined
        ? { projectManagerName: body.projectManagerName ? String(body.projectManagerName).trim() : null }
        : {}),
      ...(body.productionDueDate !== undefined
        ? { productionDueDate: body.productionDueDate ? new Date(String(body.productionDueDate)) : null }
        : {}),
      ...(body.holdReason !== undefined
        ? { holdReason: body.holdReason ? String(body.holdReason).trim() : null }
        : {}),
      ...(body.cancelledReason !== undefined
        ? { cancelledReason: body.cancelledReason ? String(body.cancelledReason).trim() : null }
        : {}),
      ...(Array.isArray(body.boqLines) ? { boqLines: body.boqLines } : {}),
    },
    include: {
      client: { select: { id: true, name: true, clientCode: true } },
      d2cOrders: { select: { id: true, status: true } },
    },
  });

  if (updated.d2cOrders.length > 0) {
    await syncErpJobToD2cOrders(updated.id).catch(() => {});
  }

  return NextResponse.json({ ok: true, jobOrder: updated });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAnyPermissionApi(req, ['jobOrders.edit']);
  if (auth.errorResponse) return auth.errorResponse;
  if (auth.ctx.session.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Only Super Admin can delete Job Orders.' }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.jobOrder.findUnique({
    where: { id },
    include: { d2cOrders: { select: { id: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Job Order not found.' }, { status: 404 });
  }
  if (existing.d2cOrders.length > 0) {
    return NextResponse.json(
      { error: `Linked to D2C order ${existing.d2cOrders[0].id}. Cancel or unlink the order first.` },
      { status: 409 }
    );
  }

  await prisma.jobOrder.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
