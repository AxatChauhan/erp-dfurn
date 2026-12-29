import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';
import { logD2cAudit } from '@/lib/d2c/audit';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.coupons', 'd2c.promotions']);
  if (auth.errorResponse) return auth.errorResponse;

  const [coupons, couponUsage] = await Promise.all([
    prisma.d2cCoupon.findMany({ orderBy: { createdAt: 'desc' } }),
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

  return NextResponse.json({ ok: true, coupons: enrichedCoupons });
}

export async function POST(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.coupons', 'd2c.promotions']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const code = String(body?.code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .trim();
  if (code.length < 3) {
    return NextResponse.json({ error: 'Coupon code must be at least 3 characters.' }, { status: 400 });
  }

  const existing = await prisma.d2cCoupon.findUnique({ where: { code } });
  if (existing) {
    return NextResponse.json(
      { error: `Coupon code "${code}" already exists and codes cannot be reused.` },
      { status: 409 }
    );
  }

  const discountType = body?.discountType === 'flat' ? 'flat' : 'percent';
  const coupon = await prisma.d2cCoupon.create({
    data: {
      code,
      mobile: body?.mobile ? String(body.mobile).replace(/\D/g, '').slice(-10) || null : null,
      discountType,
      pct: discountType === 'percent' ? Math.max(1, Math.min(90, Math.round(Number(body?.pct || 10)))) : null,
      offPaise: discountType === 'flat' ? Math.max(100, Math.round(Number(body?.offInr || 0) * 100)) : null,
      capPaise: body?.capInr ? Math.round(Number(body.capInr) * 100) : null,
      minOrderPaise: Math.max(0, Math.round(Number(body?.minOrderInr || 0) * 100)),
      fromDay: body?.fromDay ? String(body.fromDay) : null,
      toDay: body?.toDay ? String(body.toDay) : null,
      maxUses: body?.maxUses ? Math.max(1, Math.round(Number(body.maxUses))) : null,
      perMobile: Math.max(1, Math.round(Number(body?.perMobile || 1))),
      applicableCategorySlugs: Array.isArray(body?.applicableCategorySlugs)
        ? body.applicableCategorySlugs.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
      applicableProductSlugs: Array.isArray(body?.applicableProductSlugs)
        ? body.applicableProductSlugs.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
      active: true,
      note: String(body?.note || '').trim(),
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

export async function PATCH(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.coupons', 'd2c.promotions']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const code = String(body?.code || '').trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ error: 'Coupon code is required.' }, { status: 400 });
  }

  const coupon = await prisma.d2cCoupon.update({
    where: { code },
    data: {
      ...(typeof body?.active === 'boolean' ? { active: body.active } : {}),
      ...(body?.fromDay !== undefined ? { fromDay: body.fromDay ? String(body.fromDay) : null } : {}),
      ...(body?.toDay !== undefined ? { toDay: body.toDay ? String(body.toDay) : null } : {}),
      ...(body?.note !== undefined ? { note: String(body.note).trim() } : {}),
      ...(body?.minOrderInr !== undefined ? { minOrderPaise: Math.max(0, Math.round(Number(body.minOrderInr) * 100)) } : {}),
      ...(body?.capInr !== undefined ? { capPaise: body.capInr ? Math.round(Number(body.capInr) * 100) : null } : {}),
      ...(body?.maxUses !== undefined ? { maxUses: body.maxUses ? Math.max(1, Math.round(Number(body.maxUses))) : null } : {}),
      ...(body?.perMobile !== undefined ? { perMobile: Math.max(1, Math.round(Number(body.perMobile || 1))) } : {}),
      ...(Array.isArray(body?.applicableCategorySlugs)
        ? { applicableCategorySlugs: body.applicableCategorySlugs.map((s: unknown) => String(s).trim()).filter(Boolean) }
        : {}),
      ...(Array.isArray(body?.applicableProductSlugs)
        ? { applicableProductSlugs: body.applicableProductSlugs.map((s: unknown) => String(s).trim()).filter(Boolean) }
        : {}),
    },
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
