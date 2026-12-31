import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { advanceD2cOrderStatus } from '@/lib/d2c/orders-service';
import { rescheduleOrderInstallation } from '@/lib/d2c/logistics-service';
import { releaseOrderMaterialReservationsTx } from '@/lib/inventory/bom-explosion';
import { logD2cAudit } from '@/lib/d2c/audit';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.orders']);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const order = await prisma.d2cOrder.findUnique({
    where: { id: decodeURIComponent(id) },
    include: {
      lines: { orderBy: { position: 'asc' } },
      payments: { orderBy: { createdAt: 'desc' } },
      refunds: { orderBy: { createdAt: 'desc' } },
      documents: { orderBy: { issuedAt: 'desc' } },
      notes: { orderBy: { createdAt: 'desc' } },
      installAssignment: { include: { vehicle: true, partner: true } },
      tickets: { orderBy: { createdAt: 'desc' } },
      erpJobOrder: { select: { id: true, jobNumber: true, status: true, productionStatus: true } },
      materialCheck: true,
    },
  });
  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, order });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermissionApi(req, 'd2c.orders');
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const orderId = decodeURIComponent(id);
  const body = await req.json().catch(() => null);
  if (!body || !body.action) {
    return NextResponse.json({ error: 'action is required.' }, { status: 400 });
  }

  if (body.action === 'move_status') {
    const res = await advanceD2cOrderStatus(orderId, String(body.toStatus || ''), {
      userId: auth.ctx.session.userId,
      name: auth.ctx.session.name,
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'mark_checked') {
    const note = String(body.note || '').trim();
    if (!note) {
      return NextResponse.json({ error: 'Verification note is required.' }, { status: 400 });
    }
    await prisma.$transaction(async (tx) => {
      await tx.d2cOrder.update({
        where: { id: orderId },
        data: {
          flag: null,
          flagClearedNote: note,
          flagClearedById: auth.ctx.session.userId,
        },
      });
      await tx.d2cOrderNote.create({
        data: {
          orderId,
          authorId: auth.ctx.session.userId,
          authorName: auth.ctx.session.name,
          text: `Flag cleared: ${note}`,
        },
      });
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Orders',
      action: `Cleared payment flag on ${orderId}`,
      entity: 'order',
      entityId: orderId,
      after: { note },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'reschedule_install') {
    const res = await rescheduleOrderInstallation({
      orderId,
      installDate: String(body.installDate || ''),
      installTime: String(body.installTime || ''),
      reason: String(body.reason || 'Admin reschedule'),
      actor: { userId: auth.ctx.session.userId, name: auth.ctx.session.name },
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'cancel_order') {
    if (auth.ctx.session.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Only Super Admin can directly cancel orders.' }, { status: 403 });
    }
    const reason = String(body.reason || 'Admin cancellation').replaceAll('\u2014', '·').trim();
    const existing = await prisma.d2cOrder.findUnique({ where: { id: orderId } });
    if (!existing) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    if (existing.status === 'cancelled') {
      return NextResponse.json({ error: 'Order is already cancelled.' }, { status: 400 });
    }
    await prisma.$transaction(async (tx) => {
      await tx.d2cOrder.update({
        where: { id: orderId },
        data: { status: 'cancelled', cancelledAt: new Date(), cancelReason: reason },
      });
      if (existing.erpJobOrderId) {
        await tx.jobOrder.update({
          where: { id: existing.erpJobOrderId },
          data: { status: 'Cancelled', cancelledReason: reason },
        });
      }
      await tx.d2cOrderNote.create({
        data: {
          orderId,
          authorId: auth.ctx.session.userId,
          authorName: auth.ctx.session.name,
          text: `Order cancelled by Admin: ${reason}`,
        },
      });
      await releaseOrderMaterialReservationsTx(tx, orderId, `Cancelled: ${reason}`);
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Orders',
      action: `Cancelled order ${orderId}`,
      entity: 'order',
      entityId: orderId,
      after: { reason },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'add_note') {
    const text = String(body.text || '').trim();
    if (!text) {
      return NextResponse.json({ error: 'Note text is required.' }, { status: 400 });
    }
    const note = await prisma.d2cOrderNote.create({
      data: {
        orderId,
        authorId: auth.ctx.session.userId,
        authorName: auth.ctx.session.name,
        text,
      },
    });
    return NextResponse.json({ ok: true, note });
  }

  return NextResponse.json({ error: 'Unknown order action.' }, { status: 400 });
}
