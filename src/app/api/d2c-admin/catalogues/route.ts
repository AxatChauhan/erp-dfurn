import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { logD2cAudit } from '@/lib/d2c/audit';
import { revalidateD2cTags } from '@/lib/d2c/storefront-service';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.catalog']);
  if (auth.errorResponse) return auth.errorResponse;

  const [books, products] = await Promise.all([
    prisma.d2cFabricBook.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { shades: { orderBy: { sortOrder: 'asc' } } },
    }),
    prisma.d2cProduct.findMany({
      select: { slug: true, name: true, offeredShadeCodes: true },
    }),
  ]);

  const usageByShade: Record<string, string[]> = {};
  for (const p of products) {
    for (const code of p.offeredShadeCodes) {
      (usageByShade[code] ??= []).push(p.name);
    }
  }

  return NextResponse.json({ ok: true, books, usageByShade });
}

export async function PATCH(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.catalog');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  if (!body || !body.kind) {
    return NextResponse.json({ error: 'kind is required.' }, { status: 400 });
  }

  if (body.kind === 'shade') {
    const shade = await prisma.d2cShade.update({
      where: { code: String(body.code) },
      data: {
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.hex !== undefined ? { hex: String(body.hex).trim() } : {}),
        ...(body.isHidden !== undefined ? { isHidden: Boolean(body.isHidden) } : {}),
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Catalogues',
      action: `${shade.isHidden ? 'Hid' : 'Shown'} shade ${shade.code}`,
      entity: 'shade',
      entityId: shade.code,
    });
    revalidateD2cTags(['catalog']);
    return NextResponse.json({ ok: true, shade });
  }

  const book = await prisma.d2cFabricBook.update({
    where: { id: String(body.id) },
    data: {
      ...(body.tier !== undefined ? { tier: String(body.tier) } : {}),
      ...(body.tierSurchargeInr !== undefined
        ? { tierSurchargePaise: Math.max(0, Math.round(Number(body.tierSurchargeInr) * 100)) }
        : {}),
      ...(body.b2bRateInr !== undefined ? { b2bRateInr: Math.max(0, Math.round(Number(body.b2bRateInr))) } : {}),
      ...(body.mrpRateInr !== undefined ? { mrpRateInr: Math.max(0, Math.round(Number(body.mrpRateInr))) } : {}),
      ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Catalogues',
    action: `Updated fabric book ${book.code}`,
    entity: 'shade',
    entityId: book.code,
  });

  revalidateD2cTags(['catalog']);
  return NextResponse.json({ ok: true, book });
}
