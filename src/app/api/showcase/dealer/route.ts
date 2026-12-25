import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { normalizeIndianMobile } from '@/lib/d2c/customer-session';

export async function POST(req: Request) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'local';

  const oneHourAgo = new Date(Date.now() - 3_600_000);
  const recent = await prisma.d2cFormAttempt.count({
    where: { form: 'dealer_enquiry', ip, createdAt: { gte: oneHourAgo } },
  });
  if (recent >= 5) {
    return NextResponse.json(
      { error: 'Too many dealer applications from this connection. Please try again later.' },
      { status: 429 }
    );
  }
  await prisma.d2cFormAttempt.create({ data: { form: 'dealer_enquiry', ip } });

  const body = await req.json().catch(() => null);
  const name = String(body?.name || '').trim();
  const firm = String(body?.firm || '').trim();
  const mobile = normalizeIndianMobile(String(body?.mobile || ''));
  const email = String(body?.email || '').trim().toLowerCase();
  const city = String(body?.city || '').trim();
  const gstin = String(body?.gstin || '').trim().toUpperCase();
  const message = String(body?.message || '').trim();

  if (!name || !mobile || !city) {
    return NextResponse.json(
      { error: 'Name, valid 10-digit mobile number, and city are required.' },
      { status: 400 }
    );
  }

  const enquiry = await prisma.d2cDealerEnquiry.create({
    data: {
      name,
      firm,
      mobile,
      email,
      city,
      gstin,
      message,
      status: 'NEW',
    },
  });

  return NextResponse.json({ ok: true, id: enquiry.id }, { status: 201 });
}
