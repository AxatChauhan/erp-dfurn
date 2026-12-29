import crypto from 'node:crypto';
import { after, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  D2C_CUSTOMER_SESSION_COOKIE,
  canCustomerSelfCancel,
} from '@/lib/d2c/customer-session';
import {
  buildCustomerSessionCookieOptions,
  getAuthenticatedD2cCustomer,
} from '@/lib/d2c/customer-session-server';
import { sendD2cSms } from '@/lib/d2c/notify-service';
import { releaseOrderMaterialReservationsTx } from '@/lib/inventory/bom-explosion';

export async function GET(req: Request) {
  const customer = await getAuthenticatedD2cCustomer();
  if (!customer) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Math.round(Number(searchParams.get('page') ?? '1') || 1));
  const limit = Math.max(1, Math.min(30, Math.round(Number(searchParams.get('limit') ?? '10') || 10)));
  const skip = (page - 1) * limit;

  const clean = customer.mobile.replace(/\D/g, '').slice(-10);
  const mobileCandidates = Array.from(new Set([customer.mobile, clean, `+91${clean}`]));
  const orderWhere = {
    OR: [{ customerId: customer.id }, { mobile: { in: mobileCandidates } }],
  };

  const [orders, ordersTotal, tickets, dataRequests] = await Promise.all([
    prisma.d2cOrder.findMany({
      where: orderWhere,
      orderBy: { placedAt: 'desc' },
      skip,
      take: limit,
      include: {
        lines: true,
        payments: { orderBy: { createdAt: 'desc' }, take: 1 },
        documents: { select: { id: true, number: true, kind: true, issuedAt: true } },
        refunds: { select: { id: true, amountPaise: true, reason: true, status: true, createdAt: true } },
      },
    }),
    prisma.d2cOrder.count({ where: orderWhere }),
    prisma.d2cSupportTicket.findMany({
      where: orderWhere,
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
    prisma.d2cDataRequest.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  return NextResponse.json({
    customer: {
      id: customer.id,
      mobile: customer.mobile,
      name: customer.name,
      email: customer.email,
      buyerGstin: customer.buyerGstin,
      marketingOptIn: customer.marketingOptIn,
      whatsappUpdates: customer.whatsappUpdates,
      addresses: customer.addresses,
    },
    orders: orders.map((o) => ({
      id: o.id,
      status: o.status,
      paymentStatus: o.payments[0]?.status ?? (o.paidPaise >= o.totalPaise ? 'paid' : 'pending'),
      totalInr: Math.round(o.totalPaise / 100),
      subtotalInr: Math.round(o.subtotalPaise / 100),
      discountInr: Math.round((o.setDiscountPaise + o.couponDiscountPaise) / 100),
      deliveryFeeInr: Math.round(o.deliveryFeePaise / 100),
      installDay: o.installDate,
      installSlot: o.installTime,
      placedAt: o.placedAt.toISOString(),
      canSelfCancel: canCustomerSelfCancel(o.status, o.placedAt),
      lines: o.lines.map((l) => ({
        id: l.id,
        title: l.title,
        sizeLabel: l.sizeLabel,
        shadeName: l.shadeName,
        qty: l.qty,
        lineInr: Math.round(l.linePaise / 100),
        currentStageIndex: l.currentStageIndex,
      })),
      documents: o.documents,
      refunds: o.refunds,
    })),
    ordersTotal,
    ordersPage: page,
    ordersHasMore: skip + orders.length < ordersTotal,
    tickets,
    dataRequests,
  });
}

export async function PATCH(req: Request) {
  const customer = await getAuthenticatedD2cCustomer();
  if (!customer) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const action = String(body?.action || 'update_profile');

  if (action === 'sign_out_everywhere') {
    await prisma.d2cCustomer.update({
      where: { id: customer.id },
      data: { sessionKey: crypto.randomUUID() },
    });
    const res = NextResponse.json({ ok: true, signedOutEverywhere: true });
    res.cookies.set(D2C_CUSTOMER_SESSION_COOKIE, '', buildCustomerSessionCookieOptions(0));
    return res;
  }

  if (action === 'add_address') {
    const line1 = String(body?.line1 || '').trim();
    const city = String(body?.city || '').trim();
    const state = String(body?.state || '').trim();
    const stateCode = String(body?.stateCode || '24').trim();
    const pincode = String(body?.pincode || '').replace(/\D/g, '').slice(0, 6);
    if (!line1 || !city || !state || pincode.length !== 6) {
      return NextResponse.json(
        { error: 'Address line, city, state, and 6-digit pincode are required.' },
        { status: 400 }
      );
    }
    const addr = await prisma.d2cCustomerAddress.create({
      data: {
        customerId: customer.id,
        tag: String(body?.tag || 'Home').trim(),
        line1,
        landmark: String(body?.landmark || '').trim(),
        city,
        state,
        stateCode,
        pincode,
        floor: String(body?.floor || '').trim(),
        hasLift: Boolean(body?.hasLift),
        isDefault: Boolean(body?.isDefault),
      },
    });
    return NextResponse.json({ ok: true, address: addr }, { status: 201 });
  }

  if (action === 'delete_address') {
    const addressId = String(body?.addressId || '');
    await prisma.d2cCustomerAddress.deleteMany({
      where: { id: addressId, customerId: customer.id },
    });
    return NextResponse.json({ ok: true });
  }

  const updated = await prisma.d2cCustomer.update({
    where: { id: customer.id },
    data: {
      ...(typeof body?.name === 'string' ? { name: body.name.trim() } : {}),
      ...(typeof body?.email === 'string' ? { email: body.email.trim().toLowerCase() } : {}),
      ...(body?.buyerGstin !== undefined
        ? { buyerGstin: String(body.buyerGstin || '').trim().toUpperCase() || null }
        : {}),
      ...(typeof body?.marketingOptIn === 'boolean' ? { marketingOptIn: body.marketingOptIn } : {}),
      ...(typeof body?.whatsappUpdates === 'boolean' ? { whatsappUpdates: body.whatsappUpdates } : {}),
    },
  });

  return NextResponse.json({ ok: true, customer: updated });
}

export async function POST(req: Request) {
  const customer = await getAuthenticatedD2cCustomer();
  if (!customer) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (body?.action !== 'cancel_order') {
    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  }

  const orderId = String(body?.orderId || '').trim();
  const reason = String(body?.reason || 'Cancelled by customer within 24 hours').trim();
  const clean = customer.mobile.replace(/\D/g, '').slice(-10);
  const mobileCandidates = Array.from(new Set([customer.mobile, clean, `+91${clean}`]));

  const order = await prisma.d2cOrder.findFirst({
    where: {
      id: orderId,
      OR: [{ customerId: customer.id }, { mobile: { in: mobileCandidates } }],
    },
  });
  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  if (!canCustomerSelfCancel(order.status, order.placedAt)) {
    return NextResponse.json(
      {
        error:
          'Online self-cancellation is available within 24 hours while the order has not entered production. Raise a support request for assistance.',
      },
      { status: 400 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.d2cOrder.update({
      where: { id: order.id },
      data: {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelReason: reason,
      },
    });
    await releaseOrderMaterialReservationsTx(tx, order.id, 'Customer cancelled order');
    if (order.paidPaise > 0) {
      await tx.d2cRefund.create({
        data: {
          orderId: order.id,
          amountPaise: order.paidPaise,
          reason,
          status: 'pending',
        },
      });
    }
  });

  after(() => sendD2cSms(clean, 'order_cancelled', { orderId: order.id }));

  return NextResponse.json({ ok: true, orderId: order.id, status: 'cancelled' });
}
