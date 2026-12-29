import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeD2cOrderAccess } from '@/lib/d2c/customer-session-server';
import { canCustomerSelfCancel } from '@/lib/d2c/customer-session';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const order = await prisma.d2cOrder.findUnique({
    where: { id },
    include: {
      lines: { orderBy: { position: 'asc' } },
      payments: { orderBy: { createdAt: 'desc' }, take: 1 },
      documents: { select: { id: true, number: true, kind: true, issuedAt: true } },
    },
  });

  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  const access = await authorizeD2cOrderAccess({
    orderId: order.id,
    orderCustomerId: order.customerId,
    orderMobile: order.mobile,
    req,
  });
  if (!access.authorized) {
    return NextResponse.json(
      { error: 'Please sign in with the order mobile number to view tracking details.' },
      { status: 401 }
    );
  }

  return NextResponse.json({
    id: order.id,
    status: order.status,
    flag: order.flag,
    paymentStatus: order.payments[0]?.status ?? (order.paidPaise >= order.totalPaise ? 'paid' : 'pending'),
    totalInr: Math.round(order.totalPaise / 100),
    subtotalInr: Math.round(order.subtotalPaise / 100),
    discountInr: Math.round((order.setDiscountPaise + order.couponDiscountPaise) / 100),
    deliveryFeeInr: Math.round(order.deliveryFeePaise / 100),
    gstInr: Math.round(order.gstPaise / 100),
    installDate: order.installDate,
    installTime: order.installTime,
    placedAt: order.placedAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    isOwner: access.isOwner,
    canSelfCancel: access.isOwner && canCustomerSelfCancel(order.status, order.placedAt),
    customerName: order.customerName,
    address: order.addressSnapshotJson,
    documents: access.isOwner ? order.documents : [],
    lines: order.lines.map((l) => ({
      id: l.id,
      slug: l.slug,
      title: l.title,
      sizeLabel: l.sizeLabel,
      shadeName: l.shadeName,
      qty: l.qty,
      lineInr: Math.round(l.linePaise / 100),
      stages: Array.isArray(l.stagesJson) ? l.stagesJson : [],
      currentStageIndex: l.currentStageIndex,
      photoUrl: l.photoUrl,
    })),
  });
}
