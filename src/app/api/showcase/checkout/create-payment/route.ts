import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeD2cOrderAccess } from '@/lib/d2c/customer-session-server';
import {
  createRazorpayPaymentOrder,
  settleRazorpayWebhook,
} from '@/lib/d2c/checkout-service';

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const orderId = String(body?.orderId || '').trim();
  const explicitToken = body?.orderAccessToken ? String(body.orderAccessToken) : null;
  const simulateSandboxSuccess = Boolean(body?.simulateSandboxSuccess);

  if (!orderId) {
    return NextResponse.json({ error: 'orderId is required.' }, { status: 400 });
  }

  const order = await prisma.d2cOrder.findUnique({
    where: { id: orderId },
    select: { id: true, customerId: true, mobile: true },
  });
  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  const access = await authorizeD2cOrderAccess({
    orderId: order.id,
    orderCustomerId: order.customerId,
    orderMobile: order.mobile,
    req,
    explicitToken,
  });
  if (!access.authorized) {
    return NextResponse.json(
      { error: 'Please sign in or open payment from your checkout session.' },
      { status: 401 }
    );
  }

  const created = await createRazorpayPaymentOrder(orderId);
  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: created.status });
  }

  if (
    simulateSandboxSuccess &&
    created.mode === 'sandbox' &&
    process.env.NODE_ENV !== 'production'
  ) {
    const settled = await settleRazorpayWebhook({
      eventId: `dev_evt_${crypto.randomBytes(6).toString('hex')}`,
      eventName: 'payment.captured',
      gatewayOrderId: created.gatewayOrderId,
      gatewayPaymentId: `pay_dev_${crypto.randomBytes(6).toString('hex')}`,
      orderIdNote: created.orderId,
      capturedPaise: created.amountPaise,
      method: 'upi_sandbox',
    });
    return NextResponse.json({ ...created, sandboxSettled: settled });
  }

  return NextResponse.json(created);
}
