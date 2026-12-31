import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { hasAnyPermission, resolveUserPermissionsFromDb } from '@/lib/rbac/server-access';

export async function GET(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const resolved = await resolveUserPermissionsFromDb(session.userId, session.role);
  const canSeeInventoryAlerts = hasAnyPermission(resolved.permissions, [
    'inventory.view',
    'd2c.view',
    'd2c.orders',
  ]);

  const where = canSeeInventoryAlerts
    ? { OR: [{ userId: session.userId }, { userId: null }] }
    : { userId: session.userId };

  const [items, unreadCount] = await Promise.all([
    prisma.erpInAppNotification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
    prisma.erpInAppNotification.count({
      where: {
        isRead: false,
        ...where,
      },
    }),
  ]);

  return NextResponse.json({ ok: true, items, unreadCount });
}

export async function PATCH(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (body?.markAllRead) {
    await prisma.erpInAppNotification.updateMany({
      where: {
        isRead: false,
        userId: session.userId,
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
      userId: session.userId,
    },
    data: { isRead: true },
  });

  return NextResponse.json({ ok: true });
}
