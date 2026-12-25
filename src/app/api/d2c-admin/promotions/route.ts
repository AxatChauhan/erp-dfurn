import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { validateBundleSetPieces } from '@/lib/d2c/ops-rules';
import { logD2cAudit } from '@/lib/d2c/audit';
import { revalidateD2cTags } from '@/lib/d2c/storefront-service';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.promotions']);
  if (auth.errorResponse) return auth.errorResponse;

  const [coupons, sets, couponUsage] = await Promise.all([
    prisma.d2cCoupon.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.d2cBundleSet.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.d2cOrder.groupBy({
      by: ['couponCode'],
      where: { couponCode: { not: null }, status: { not: 'cancelled' } },
      _count: { _all: true },
      _sum: { couponDiscountPaise: true, paidPaise: true },
    }),
  ]);

  const usageMap = new Map(couponUsage.map((u) => [u.couponCode, u]));
  const enrichedCoupons = coupons.map((c) => {
    const u = usageMap.get(c.code);
    return {
      ...c,
      uses: u?._count._all ?? 0,
      givenPaise: u?._sum.couponDiscountPaise ?? 0,
      salesPaise: u?._sum.paidPaise ?? 0,
    };
  });

  return NextResponse.json({ ok: true, coupons: enrichedCoupons, sets });
}

export async function POST(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.promotions');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  if (!body || !body.kind) {
    return NextResponse.json({ error: 'kind is required.' }, { status: 400 });
  }

  if (body.kind === 'coupon') {
    const code = String(body.code || '')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .trim();
    if (code.length < 3) {
      return NextResponse.json({ error: 'Coupon code must be at least 3 characters.' }, { status: 400 });
    }
    const existing = await prisma.d2cCoupon.findUnique({ where: { code } });
    if (existing) {
      return NextResponse.json(
        { error: `Coupon code "${code}" already exists and codes are never reused.` },
        { status: 409 }
      );
    }

    const discountType = body.discountType === 'flat' ? 'flat' : 'percent';
    const coupon = await prisma.d2cCoupon.create({
      data: {
        code,
        mobile: body.mobile ? String(body.mobile).replace(/\D/g, '').slice(-10) : null,
        discountType,
        pct: discountType === 'percent' ? Math.max(1, Math.min(90, Math.round(Number(body.pct || 10)))) : null,
        offPaise: discountType === 'flat' ? Math.max(100, Math.round(Number(body.offInr || 0) * 100)) : null,
        capPaise: body.capInr ? Math.round(Number(body.capInr) * 100) : null,
        minOrderPaise: Math.max(0, Math.round(Number(body.minOrderInr || 0) * 100)),
        fromDay: body.fromDay ? String(body.fromDay) : null,
        toDay: body.toDay ? String(body.toDay) : null,
        maxUses: body.maxUses ? Number(body.maxUses) : null,
        perMobile: Math.max(1, Math.round(Number(body.perMobile || 1))),
        active: true,
        note: String(body.note || '').trim(),
        createdById: auth.ctx.session.userId,
        createdByName: auth.ctx.session.name,
      },
    });

    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Coupons',
      action: `Created coupon ${coupon.code}`,
      entity: 'coupon',
      entityId: coupon.code,
    });
    return NextResponse.json({ ok: true, coupon }, { status: 201 });
  }

  if (body.kind === 'set') {
    const piecesCheck = validateBundleSetPieces(body.pieces);
    if (!piecesCheck.ok) {
      return NextResponse.json({ error: piecesCheck.error }, { status: 400 });
    }
    const slug = String(body.slug || body.name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!slug) {
      return NextResponse.json({ error: 'Valid set name/slug required.' }, { status: 400 });
    }
    const discountType = body.discountType === 'flat' ? 'flat' : 'percent';
    const setRow = await prisma.d2cBundleSet.create({
      data: {
        slug,
        name: String(body.name || slug).trim(),
        tagline: String(body.tagline || '').trim(),
        categorySlug: String(body.categorySlug || 'living'),
        piecesJson: body.pieces,
        discountType,
        discountPct: discountType === 'percent' ? Math.max(1, Math.min(80, Math.round(Number(body.discountPct || 5)))) : null,
        discountOffPaise: discountType === 'flat' ? Math.round(Number(body.discountOffInr || 0) * 100) : null,
        active: body.active !== false,
        fromDay: body.fromDay ? String(body.fromDay) : null,
        toDay: body.toDay ? String(body.toDay) : null,
        posterUrl: body.posterUrl ? String(body.posterUrl) : null,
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
    revalidateD2cTags(['sets']);
    return NextResponse.json({ ok: true, set: setRow }, { status: 201 });
  }

  return NextResponse.json({ error: 'Unknown promotion kind.' }, { status: 400 });
}

export async function PATCH(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.promotions');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  if (body?.kind === 'coupon' && body.code) {
    const coupon = await prisma.d2cCoupon.update({
      where: { code: String(body.code) },
      data: { active: Boolean(body.active) },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Coupons',
      action: `${coupon.active ? 'Enabled' : 'Disabled'} coupon ${coupon.code}`,
      entity: 'coupon',
      entityId: coupon.code,
    });
    return NextResponse.json({ ok: true, coupon });
  }

  if (body?.kind === 'set' && body.id) {
    const setRow = await prisma.d2cBundleSet.update({
      where: { id: String(body.id) },
      data: { active: Boolean(body.active) },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Sets',
      action: `${setRow.active ? 'Activated' : 'Deactivated'} set ${setRow.name}`,
      entity: 'set',
      entityId: setRow.slug,
    });
    revalidateD2cTags(['sets']);
    return NextResponse.json({ ok: true, set: setRow });
  }

  return NextResponse.json({ error: 'Invalid promotion patch.' }, { status: 400 });
}
