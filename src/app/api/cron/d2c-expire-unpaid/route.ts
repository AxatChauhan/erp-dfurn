import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

async function runExpiry(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json({ error: 'CRON_SECRET is not configured.' }, { status: 500 });
    }
  } else {
    const expected = `Bearer ${secret}`;
    const auth = req.headers.get('authorization') || '';
    const a = Buffer.from(auth);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const expired = await prisma.d2cOrder.updateMany({
    where: {
      status: 'awaiting_payment',
      flag: null,
      placedAt: { lt: cutoff },
    },
    data: {
      status: 'cancelled',
      cancelledAt: new Date(),
      cancelReason: 'Automatically expired unpaid after 48 hours',
    },
  });

  return NextResponse.json({ ok: true, expiredCount: expired.count });
}

export async function GET(req: Request) {
  return runExpiry(req);
}

export async function POST(req: Request) {
  return runExpiry(req);
}
