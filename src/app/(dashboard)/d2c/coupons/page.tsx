import { prisma } from '@/lib/prisma';
import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import CouponsClient from '@/components/d2c-admin/CouponsClient';

export default async function D2cCouponsAdminPage() {
  const { permissions } = await requireAnyPagePermission([
    'd2c.view',
    'd2c.coupons',
    'd2c.promotions',
  ]);
  const canEdit =
    hasPermission(permissions, 'd2c.coupons') ||
    hasPermission(permissions, 'd2c.promotions');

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

  return <CouponsClient initialCoupons={enrichedCoupons} canEdit={canEdit} />;
}
