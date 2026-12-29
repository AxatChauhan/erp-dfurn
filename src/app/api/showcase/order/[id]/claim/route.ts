import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeD2cOrderAccess } from '@/lib/d2c/customer-session-server';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const order = await prisma.d2cOrder.findUnique({
    where: { id },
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
  });
  if (!access.authorized) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const topic = String(body?.topic || 'Order Support / Return Claim').trim();
  const message = String(body?.message || '').trim();
  if (message.length < 10) {
    return NextResponse.json(
      { error: 'Please describe your issue in at least 10 characters.' },
      { status: 400 }
    );
  }

  const ticketCode = `DF-TKT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const ticket = await prisma.d2cSupportTicket.create({
    data: {
      ticketCode,
      customerId: order.customerId,
      mobile: order.mobile,
      orderId: order.id,
      topic,
      message,
      preferredContact: body?.preferredContact === 'call' ? 'call' : 'wa',
      status: 'Open',
    },
  });

  return NextResponse.json({ ok: true, ticket }, { status: 201 });
}
