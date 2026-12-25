import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  evaluateOtpSendEligibility,
  generateSixDigitOtp,
  hashOtp,
  normalizeIndianMobile,
} from '@/lib/d2c/customer-session';
import {
  checkShowcaseRateLimit,
  extractClientIp,
} from '@/lib/d2c/customer-session-server';
import { sendD2cSms } from '@/lib/d2c/notify-service';

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const mobile = normalizeIndianMobile(String(body?.mobile || ''));
  const purpose = ['sign_in', 'checkout', 'change_mobile'].includes(String(body?.purpose))
    ? String(body.purpose)
    : 'sign_in';

  if (!mobile) {
    return NextResponse.json(
      { error: 'Enter a valid 10-digit Indian mobile number.' },
      { status: 400 }
    );
  }

  const ip = extractClientIp(req);
  const ipAllowed = await checkShowcaseRateLimit('send_otp', ip, 12);
  if (!ipAllowed) {
    return NextResponse.json(
      { error: 'Too many OTP requests from this network. Please try again later.' },
      { status: 429 }
    );
  }

  const oneHourAgo = new Date(Date.now() - 3_600_000);
  const recent = await prisma.d2cOtpChallenge.findMany({
    where: { mobile, createdAt: { gte: oneHourAgo } },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });

  const lastSentMs = recent[0]?.createdAt ? recent[0].createdAt.getTime() : null;
  const eligibility = evaluateOtpSendEligibility({
    recentHourCount: recent.length,
    lastSentMs,
  });
  if (!eligibility.allowed) {
    return NextResponse.json(
      { error: eligibility.reason, retryAfterSec: eligibility.retryAfterSec },
      { status: 429 }
    );
  }

  const otp = generateSixDigitOtp();
  const codeHash = hashOtp(mobile, otp);
  const expiresAt = new Date(Date.now() + 10 * 60_000);

  await prisma.d2cOtpChallenge.create({
    data: {
      mobile,
      purpose,
      codeHash,
      expiresAt,
      ip,
    },
  });

  await sendD2cSms(mobile, 'otp', { otp });

  const isDevSandbox =
    process.env.NODE_ENV !== 'production' && !process.env.MSG91_AUTH_KEY?.trim();

  return NextResponse.json({
    ok: true,
    mobile,
    expiresInSeconds: 600,
    ...(isDevSandbox ? { devOtpHint: otp } : {}),
  });
}
