import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';
import { logD2cAudit } from '@/lib/d2c/audit';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.support']);
  if (auth.errorResponse) return auth.errorResponse;

  const reviews = await prisma.d2cProductReview.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { product: { select: { name: true, slug: true } } },
  });
  return NextResponse.json({ ok: true, reviews });
}

export async function PATCH(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.support', 'd2c.catalog']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const id = String(body?.id || '').trim();
  const status = ['APPROVED', 'REJECTED', 'PENDING'].includes(String(body?.status))
    ? String(body.status)
    : null;

  if (!id || !status) {
    return NextResponse.json({ error: 'Review id and valid status are required.' }, { status: 400 });
  }

  const updated = await prisma.d2cProductReview.update({
    where: { id },
    data: { status },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Support',
    action: `Marked review ${id} as ${status}`,
    entity: 'review',
    entityId: id,
  });

  return NextResponse.json({ ok: true, review: updated });
}
