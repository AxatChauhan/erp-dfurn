import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  D2C_CUSTOMER_SESSION_COOKIE,
  evaluateOtpVerifyAttempt,
  normalizeIndianMobile,
  verifyOtpHash,
} from '@/lib/d2c/customer-session';
import {
  buildCustomerSessionCookieOptions,
  checkShowcaseRateLimit,
  createCustomerSessionCookieValue,
  extractClientIp,
} from '@/lib/d2c/customer-session-server';

export async function POST(req: Request) {
  const ip = extractClientIp(req);
  const ipAllowed = await checkShowcaseRateLimit('verify_otp', ip, 25);
  if (!ipAllowed) {
    return NextResponse.json(
      { error: 'Too many verification attempts. Please wait and try again.' },
      { status: 429 }
    );
  }
  const body = await req.json().catch(() => null);
  const mobile = normalizeIndianMobile(String(body?.mobile || ''));
  const otp = String(body?.otp || '').replace(/\D/g, '');
  const name = String(body?.name || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();

  if (!mobile || otp.length !== 6) {
    return NextResponse.json(
      { error: 'Valid 10-digit mobile number and 6-digit OTP are required.' },
      { status: 400 }
    );
  }

  const challenge = await prisma.d2cOtpChallenge.findFirst({
    where: { mobile },
    orderBy: { createdAt: 'desc' },
  });

  if (!challenge) {
    return NextResponse.json(
      { error: 'No active OTP challenge found. Request a new OTP.' },
      { status: 400 }
    );
  }

  const guard = evaluateOtpVerifyAttempt({
    attempts: challenge.attempts,
    expiresAtMs: challenge.expiresAt.getTime(),
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.reason }, { status: 400 });
  }

  if (!verifyOtpHash(mobile, otp, challenge.codeHash)) {
    await prisma.d2cOtpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
    });
    return NextResponse.json({ error: 'Incorrect OTP code.' }, { status: 401 });
  }

  await prisma.d2cOtpChallenge.deleteMany({ where: { mobile } });

  const e164 = `+91${mobile}`;
  let customer = await prisma.d2cCustomer.findUnique({ where: { mobile } });
  if (!customer) {
    customer = await prisma.d2cCustomer.findUnique({ where: { mobile: e164 } });
  }

  if (!customer) {
    const existingClient = await prisma.client.findFirst({
      where: { phones: { array_contains: [e164] } },
      select: { id: true, name: true },
    });
    customer = await prisma.d2cCustomer.create({
      data: {
        mobile,
        name: name || existingClient?.name || 'D\'furn Member',
        email,
        sessionKey: crypto.randomUUID(),
        erpClientId: existingClient?.id ?? null,
      },
    });
  } else if (name || email) {
    customer = await prisma.d2cCustomer.update({
      where: { id: customer.id },
      data: {
        ...(name ? { name } : {}),
        ...(email ? { email } : {}),
      },
    });
  }

  // Retroactively link prior orders placed on this mobile to this customer profile
  await prisma.d2cOrder.updateMany({
    where: {
      customerId: null,
      mobile: { in: [mobile, e164] },
    },
    data: { customerId: customer.id },
  });

  const token = createCustomerSessionCookieValue(customer);
  const res = NextResponse.json({
    ok: true,
    customer: {
      id: customer.id,
      mobile: customer.mobile,
      name: customer.name,
      email: customer.email,
      buyerGstin: customer.buyerGstin,
      marketingOptIn: customer.marketingOptIn,
      whatsappUpdates: customer.whatsappUpdates,
    },
  });
  res.cookies.set(D2C_CUSTOMER_SESSION_COOKIE, token, buildCustomerSessionCookieOptions());
  return res;
}
