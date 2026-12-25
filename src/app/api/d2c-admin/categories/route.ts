import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { logD2cAudit } from '@/lib/d2c/audit';
import { revalidateD2cTags } from '@/lib/d2c/storefront-service';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.catalog']);
  if (auth.errorResponse) return auth.errorResponse;

  const spaces = await prisma.d2cSpace.findMany({
    orderBy: { sortOrder: 'asc' },
    include: {
      categories: {
        orderBy: { sortOrder: 'asc' },
        include: { _count: { select: { products: true } } },
      },
    },
  });

  return NextResponse.json({ ok: true, spaces });
}

export async function PATCH(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.catalog');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  if (!body || !body.kind || !body.id) {
    return NextResponse.json({ error: 'kind and id are required.' }, { status: 400 });
  }

  if (body.kind === 'space') {
    const space = await prisma.d2cSpace.update({
      where: { id: String(body.id) },
      data: {
        ...(body.name !== undefined ? { name: String(body.name) } : {}),
        ...(body.eyebrow !== undefined ? { eyebrow: String(body.eyebrow) } : {}),
        ...(body.description !== undefined ? { description: String(body.description) } : {}),
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        ...(body.sortOrder !== undefined ? { sortOrder: Number(body.sortOrder) } : {}),
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Products',
      action: `Updated space ${space.name}`,
      entity: 'space',
      entityId: space.slug,
    });
    revalidateD2cTags(['catalog']);
    return NextResponse.json({ ok: true, space });
  }

  const category = await prisma.d2cCategory.update({
    where: { id: String(body.id) },
    data: {
      ...(body.name !== undefined ? { name: String(body.name) } : {}),
      ...(body.tagline !== undefined ? { tagline: String(body.tagline) } : {}),
      ...(body.description !== undefined ? { description: String(body.description) } : {}),
      ...(body.hsnCode !== undefined ? { hsnCode: String(body.hsnCode) } : {}),
      ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      ...(body.showComingSoon !== undefined ? { showComingSoon: Boolean(body.showComingSoon) } : {}),
      ...(body.sortOrder !== undefined ? { sortOrder: Number(body.sortOrder) } : {}),
      ...(body.masterSpecsJson !== undefined ? { masterSpecsJson: body.masterSpecsJson } : {}),
      ...(body.collectRegionsJson !== undefined ? { collectRegionsJson: body.collectRegionsJson } : {}),
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Products',
    action: `Updated category ${category.name}`,
    entity: 'category',
    entityId: category.slug,
  });

  revalidateD2cTags(['catalog']);
  return NextResponse.json({ ok: true, category });
}
