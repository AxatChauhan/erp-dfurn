import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';
import { validateBundleSetPieces } from '@/lib/d2c/ops-rules';
import { logD2cAudit } from '@/lib/d2c/audit';
import { revalidateD2cTags } from '@/lib/d2c/storefront-service';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.sets', 'd2c.promotions']);
  if (auth.errorResponse) return auth.errorResponse;

  const sets = await prisma.d2cBundleSet.findMany({ orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ ok: true, sets });
}

export async function POST(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.sets', 'd2c.promotions']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const piecesCheck = validateBundleSetPieces(body?.pieces);
  if (!piecesCheck.ok) {
    return NextResponse.json({ error: piecesCheck.error }, { status: 400 });
  }

  const slug = String(body?.slug || body?.name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug) {
    return NextResponse.json({ error: 'Valid set name is required.' }, { status: 400 });
  }

  const existing = await prisma.d2cBundleSet.findUnique({ where: { slug }, select: { id: true } });
  if (existing) {
    return NextResponse.json({ error: `A room set with slug "${slug}" already exists.` }, { status: 409 });
  }

  const discountType = body?.discountType === 'flat' ? 'flat' : 'percent';
  const setRow = await prisma.d2cBundleSet.create({
    data: {
      slug,
      name: String(body?.name || slug).trim(),
      eyebrow: String(body?.eyebrow || 'Curated Room Set').trim(),
      tagline: String(body?.tagline || '').trim(),
      about: String(body?.about || '').trim(),
      categorySlug: String(body?.categorySlug || 'living'),
      roomFootprint: String(body?.roomFootprint || '').trim(),
      leadTime: String(body?.leadTime || '15 to 21 Business Days').trim(),
      warranty: String(body?.warranty || '5-Year Structural Warranty').trim(),
      highlights: Array.isArray(body?.highlights) ? body.highlights.map(String).filter(Boolean) : [],
      piecesJson: body.pieces,
      discountType,
      discountPct:
        discountType === 'percent'
          ? Math.max(1, Math.min(80, Math.round(Number(body?.discountPct || 5))))
          : null,
      discountOffPaise:
        discountType === 'flat' ? Math.max(100, Math.round(Number(body?.discountOffInr || 0) * 100)) : null,
      active: body?.active !== false,
      fromDay: body?.fromDay ? String(body.fromDay) : null,
      toDay: body?.toDay ? String(body.toDay) : null,
      posterUrl: body?.posterUrl ? String(body.posterUrl).trim() : null,
      createdById: auth.ctx.session.userId,
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Sets',
    action: `Created room set ${setRow.name}`,
    entity: 'set',
    entityId: setRow.slug,
  });
  revalidateD2cTags(['sets', 'catalog']);

  return NextResponse.json({ ok: true, set: setRow }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.sets', 'd2c.promotions']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const id = String(body?.id || '').trim();
  if (!id) {
    return NextResponse.json({ error: 'Set id is required.' }, { status: 400 });
  }

  if (body?.pieces !== undefined) {
    const piecesCheck = validateBundleSetPieces(body.pieces);
    if (!piecesCheck.ok) {
      return NextResponse.json({ error: piecesCheck.error }, { status: 400 });
    }
  }

  const discountType =
    body?.discountType === 'flat' ? 'flat' : body?.discountType === 'percent' ? 'percent' : undefined;

  const setRow = await prisma.d2cBundleSet.update({
    where: { id },
    data: {
      ...(typeof body?.active === 'boolean' ? { active: body.active } : {}),
      ...(body?.name !== undefined ? { name: String(body.name).trim() } : {}),
      ...(body?.tagline !== undefined ? { tagline: String(body.tagline).trim() } : {}),
      ...(body?.about !== undefined ? { about: String(body.about).trim() } : {}),
      ...(body?.categorySlug !== undefined ? { categorySlug: String(body.categorySlug) } : {}),
      ...(body?.pieces !== undefined ? { piecesJson: body.pieces } : {}),
      ...(discountType ? { discountType } : {}),
      ...(body?.discountPct !== undefined
        ? { discountPct: Math.max(1, Math.min(80, Math.round(Number(body.discountPct || 5)))) }
        : {}),
      ...(body?.discountOffInr !== undefined
        ? { discountOffPaise: Math.max(0, Math.round(Number(body.discountOffInr || 0) * 100)) }
        : {}),
      ...(body?.fromDay !== undefined ? { fromDay: body.fromDay ? String(body.fromDay) : null } : {}),
      ...(body?.toDay !== undefined ? { toDay: body.toDay ? String(body.toDay) : null } : {}),
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Sets',
    action: `Updated room set ${setRow.name}`,
    entity: 'set',
    entityId: setRow.slug,
  });
  revalidateD2cTags(['sets', 'catalog']);

  return NextResponse.json({ ok: true, set: setRow });
}
