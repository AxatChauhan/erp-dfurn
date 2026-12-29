import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [items, unreadCount] = await Promise.all([
    prisma.erpInAppNotification.findMany({
      where: {
        OR: [{ userId: session.userId }, { userId: null }],
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
    prisma.erpInAppNotification.count({
      where: {
        isRead: false,
        OR: [{ userId: session.userId }, { userId: null }],
      },
    }),
  ]);

  return NextResponse.json({ ok: true, items, unreadCount });
}

export async function PATCH(req: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (body?.markAllRead) {
    await prisma.erpInAppNotification.updateMany({
      where: {
        isRead: false,
        OR: [{ userId: session.userId }, { userId: null }],
      },
      data: { isRead: true },
    });
    return NextResponse.json({ ok: true });
  }

  const id = String(body?.id || '').trim();
  if (!id) {
    return NextResponse.json({ error: 'Notification id or markAllRead is required.' }, { status: 400 });
  }

  await prisma.erpInAppNotification.updateMany({
    where: {
      id,
      OR: [{ userId: session.userId }, { userId: null }],
    },
    data: { isRead: true },
  });

  return NextResponse.json({ ok: true });
}
