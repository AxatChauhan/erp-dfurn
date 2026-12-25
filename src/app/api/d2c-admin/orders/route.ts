import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.orders']);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || undefined;
  const search = (searchParams.get('q') || '').trim();
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const limit = 30;

  const where = {
    ...(status === 'flagged' ? { flag: { not: null } } : status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { id: { contains: search, mode: 'insensitive' as const } },
            { mobile: { contains: search } },
            { customerName: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.d2cOrder.count({ where }),
    prisma.d2cOrder.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { placedAt: 'desc' },
      include: {
        lines: { take: 1, select: { title: true } },
        _count: { select: { lines: true } },
      },
    }),
  ]);

  return NextResponse.json({ ok: true, total, page, limit, rows });
}
