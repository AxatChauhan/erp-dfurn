import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  checkShowcaseRateLimit,
  extractClientIp,
} from '@/lib/d2c/customer-session-server';

export async function POST(req: Request) {
  const ip = extractClientIp(req);
  if (!(await checkShowcaseRateLimit('newsletter', ip, 10))) {
    return NextResponse.json(
      { error: 'Too many signup attempts. Please try again later.' },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const email = String(body?.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }

  await prisma.d2cNewsletterSub.upsert({
    where: { email },
    create: { email, source: String(body?.source || 'footer'), isActive: true },
    update: { isActive: true },
  });

  return NextResponse.json({ ok: true });
}
