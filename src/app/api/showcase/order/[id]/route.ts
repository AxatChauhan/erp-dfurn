import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeD2cOrderAccess } from '@/lib/d2c/customer-session-server';
import { canCustomerSelfCancel } from '@/lib/d2c/customer-session';
import { INSTALL_STATUS_LABELS, normalizeInstallChecklist, type InstallStatus } from '@/lib/d2c/delivery-rules';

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
      installAssignment: {
        include: {
          vehicle: { select: { number: true, kind: true } },
          partner: { select: { name: true } },
        },
      },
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

  let installInfo: Record<string, any> | null = null;
  if (order.installAssignment) {
    const a = order.installAssignment;
    const crewMembers = a.crewIds.length
      ? await prisma.d2cLogisticsCrew.findMany({
          where: { id: { in: a.crewIds } },
          select: { name: true, role: true },
        })
      : [];
    const checklist = normalizeInstallChecklist(a.checklistJson);
    installInfo = {
      status: a.status,
      statusLabel: INSTALL_STATUS_LABELS[a.status as InstallStatus] || a.status,
      crewNames: crewMembers.map((c) => c.name.split(' ')[0]),
      vehicleNumber: a.vehicle?.number || null,
      partnerName: a.partner?.name || null,
      deliveryOtpCode: access.isOwner && a.status !== 'installed' ? a.deliveryOtpCode : null,
      otpVerified: Boolean(a.otpVerifiedAt),
      checklistDoneCount: checklist.filter((c) => c.done).length,
      checklistTotalCount: checklist.length,
      checklist: a.status === 'installed' ? checklist : [],
      afterPhotoUrls: a.status === 'installed' ? a.afterPhotoUrls : [],
      customerSignName: a.customerSignName,
      customerRating: a.customerRating,
      customerFeedback: a.customerFeedback,
      completedAt: a.completedAt?.toISOString() ?? null,
    };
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
    installInfo,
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

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const order = await prisma.d2cOrder.findUnique({
    where: { id },
    include: { installAssignment: true },
  });
  if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });

  const access = await authorizeD2cOrderAccess({
    orderId: order.id,
    orderCustomerId: order.customerId,
    orderMobile: order.mobile,
    req,
  });
  if (!access.authorized || !access.isOwner) {
    return NextResponse.json({ error: 'Sign in with order mobile to submit feedback.' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const rating = Math.max(1, Math.min(5, Math.round(Number(body?.rating || 5))));
  const feedback = String(body?.feedback || '').replaceAll('\u2014', '·').trim();

  if (order.installAssignment) {
    await prisma.d2cInstallAssignment.update({
      where: { orderId: order.id },
      data: {
        customerRating: rating,
        customerFeedback: feedback || null,
      },
    });
  }

  return NextResponse.json({ ok: true, rating });
}
