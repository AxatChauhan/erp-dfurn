import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { normalizeIndianMobile } from '@/lib/d2c/customer-session';
import { getAuthenticatedD2cCustomer } from '@/lib/d2c/customer-session-server';

export async function POST(req: Request) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'local';

  const oneHourAgo = new Date(Date.now() - 3_600_000);
  const recent = await prisma.d2cFormAttempt.count({
    where: { form: 'support_ticket', ip, createdAt: { gte: oneHourAgo } },
  });
  if (recent >= 8) {
    return NextResponse.json(
      { error: 'Too many support requests from this connection. Try again later.' },
      { status: 429 }
    );
  }
  await prisma.d2cFormAttempt.create({ data: { form: 'support_ticket', ip } });

  const body = await req.json().catch(() => null);
  const customer = await getAuthenticatedD2cCustomer().catch(() => null);
  const mobile =
    normalizeIndianMobile(String(body?.mobile || '')) ||
    (customer ? normalizeIndianMobile(customer.mobile) : null);

  const topic = String(body?.topic || '').trim();
  const message = String(body?.message || '').trim();
  const orderId = String(body?.orderId || '').trim() || null;
  const preferredContact = body?.preferredContact === 'call' ? 'call' : 'wa';

  if (!mobile || !topic || message.length < 10) {
    return NextResponse.json(
      { error: '10-digit mobile number, topic, and a message (min 10 chars) are required.' },
      { status: 400 }
    );
  }

  let validOrderId: string | null = null;
  if (orderId) {
    const cleanOrder = await prisma.d2cOrder.findUnique({
      where: { id: orderId },
      select: { id: true },
    });
    if (cleanOrder) validOrderId = cleanOrder.id;
  }

  const ticketCode = `DFT-${crypto.randomInt(100000, 999999)}`;
  const ticket = await prisma.d2cSupportTicket.create({
    data: {
      ticketCode,
      customerId: customer?.id ?? null,
      mobile,
      orderId: validOrderId,
      topic,
      message,
      preferredContact,
      status: 'Open',
    },
  });

  return NextResponse.json(
    { ok: true, ticketCode: ticket.ticketCode, id: ticket.id },
    { status: 201 }
  );
}
