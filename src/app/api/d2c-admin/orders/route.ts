import type { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { calculateGstSplit } from '@/lib/d2c/pricing-engine';
import { generateD2cOrderId } from '@/lib/d2c/checkout-rules';
import { generateHandoverOtp } from '@/lib/d2c/delivery-rules';
import { issueOrderDocumentTx, syncOrderToErpJobTx } from '@/lib/d2c/orders-service';
import { logD2cAudit } from '@/lib/d2c/audit';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.orders']);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || undefined;
  const search = (searchParams.get('q') || '').trim();
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const limit = 30;

  const where = {
    ...(status === 'flagged' ? { flag: { not: null } } : status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { id: { contains: search, mode: 'insensitive' as const } },
            { mobile: { contains: search } },
            { customerName: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.d2cOrder.count({ where }),
    prisma.d2cOrder.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { placedAt: 'desc' },
      include: {
        lines: { take: 1, select: { title: true } },
        _count: { select: { lines: true } },
      },
    }),
  ]);

  return NextResponse.json({ ok: true, total, page, limit, rows });
}

export async function POST(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.orders');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const customerName = String(body?.customerName || '').trim();
  const rawMobile = String(body?.mobile || '').replace(/\D/g, '').slice(-10);
  const line1 = String(body?.addressLine1 || body?.line1 || '').trim();
  const city = String(body?.city || 'Ahmedabad').trim();
  const pincode = String(body?.pincode || '380015').replace(/\D/g, '').slice(0, 6);
  const state = String(body?.state || 'Gujarat').trim();
  const stateCode = String(body?.stateCode || '24').trim().padStart(2, '0');
  const itemTitle = String(body?.itemTitle || '').trim();
  const qty = Math.max(1, Math.min(50, Math.round(Number(body?.qty || 1))));
  const unitInr = Math.max(1, Math.round(Number(body?.unitInr || 0)));

  if (!customerName || rawMobile.length < 10 || !itemTitle || unitInr <= 0) {
    return NextResponse.json(
      { error: 'Customer name, 10-digit mobile, item title, and price (INR) are required.' },
      { status: 400 }
    );
  }

  const mobile = `+91${rawMobile}`;
  const unitPaise = unitInr * 100;
  const subtotalPaise = unitPaise * qty;
  const deliveryFeePaise = Math.max(0, Math.round(Number(body?.deliveryFeeInr || 0) * 100));
  const totalPaise = subtotalPaise + deliveryFeePaise;
  const markPaid = body?.markPaid !== false;
  const config = await prisma.d2cSiteConfig.findUnique({ where: { id: 'default' } });
  const gst = calculateGstSplit(totalPaise, config?.sellerStateCode || '24', stateCode);
  const installDate = body?.installDate ? String(body.installDate).trim() : null;
  const installTime = body?.installTime ? String(body.installTime).trim() : '10:00 AM to 1:00 PM';

  const order = await prisma.$transaction(async (tx) => {
    const baseCount = await tx.d2cOrder.count();
    let orderId = generateD2cOrderId(baseCount + 1);
    const exists = await tx.d2cOrder.findUnique({ where: { id: orderId }, select: { id: true } });
    if (exists) {
      orderId = `DFW-${100001 + baseCount + Math.floor(Date.now() % 9000)}`;
    }

    const created = await tx.d2cOrder.create({
      data: {
        id: orderId,
        mobile,
        customerName,
        customerEmail: String(body?.customerEmail || '').trim(),
        buyerGstin: body?.buyerGstin ? String(body.buyerGstin).trim().toUpperCase() : null,
        status: markPaid ? 'confirmed' : 'awaiting_payment',
        subtotalPaise,
        deliveryFeePaise,
        taxablePaise: gst.taxablePaise,
        gstPaise: gst.totalGstPaise,
        totalPaise,
        paidPaise: markPaid ? totalPaise : 0,
        paidAt: markPaid ? new Date() : null,
        stateCode,
        installDate,
        installTime: installDate ? installTime : null,
        trafficSource: 'Showroom / Assisted',
        addressSnapshotJson: {
          line1: line1 || city,
          city,
          state,
          pincode: pincode || '380015',
          stateCode,
          floor: String(body?.floor || ''),
          hasLift: Boolean(body?.hasLift),
        } as Prisma.InputJsonValue,
        lines: {
          create: [
            {
              position: 0,
              slug: String(body?.slug || 'custom-showroom-order'),
              title: itemTitle,
              hsnCode: '9403',
              sizeCode: 'STD',
              sizeLabel: String(body?.sizeLabel || 'Standard'),
              shadeName: String(body?.shadeName || 'Studio Finish'),
              qty,
              unitPaise,
              linePaise: subtotalPaise,
              currentStageIndex: markPaid ? 1 : 0,
            },
          ],
        },
        installAssignment: {
          create: {
            status: 'scheduled',
            deliveryOtpCode: generateHandoverOtp(),
            updatedById: auth.ctx.session.userId,
            updatedByName: auth.ctx.session.name,
          },
        },
      },
      include: { lines: true, installAssignment: true },
    });

    if (markPaid) {
      await issueOrderDocumentTx(tx, 'receipt', created.id);
      if (body?.syncJob !== false) {
        await syncOrderToErpJobTx(tx, created.id);
      }
    }
    return created;
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Orders',
    action: 'create_showroom_order',
    entity: 'order',
    entityId: order.id,
    after: { customerName, totalPaise: order.totalPaise, status: order.status },
  });

  await prisma.erpInAppNotification
    .create({
      data: {
        kind: 'd2c_order_created',
        title: `Assisted Order ${order.id}`,
        body: `${customerName} · ₹${Math.round(order.totalPaise / 100).toLocaleString('en-IN')}`,
        href: `/d2c/orders/${order.id}`,
      },
    })
    .catch(() => {});

  return NextResponse.json({ ok: true, order }, { status: 201 });
}
