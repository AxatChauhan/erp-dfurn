import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  requireMobileAppPageAccess,
  hasAnyPermission,
  hasPermission,
} from '@/lib/rbac/server-access';
import { getFullD2cAnalytics } from '@/lib/d2c/analytics-service';
import MobileD2cAdminClient from './MobileD2cAdminClient';

export const instant = false;

export default async function MobileD2cAdminPage() {
  await connection();
  const { session, permissions, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }

  const isSuperAdmin = session.role === 'SUPER_ADMIN';
  const canReadOverview = hasPermission(permissions, 'd2c.view') || isSuperAdmin;
  const canAnalytics = hasPermission(permissions, 'd2c.analytics') || isSuperAdmin;
  const canCms = hasPermission(permissions, 'd2c.cms') || isSuperAdmin;
  const canCoupons = hasAnyPermission(permissions, ['d2c.coupons', 'd2c.promotions']) || isSuperAdmin;
  const canSets = hasAnyPermission(permissions, ['d2c.sets', 'd2c.promotions']) || isSuperAdmin;
  const canSupport = hasPermission(permissions, 'd2c.support') || isSuperAdmin;
  const canAccess =
    canReadOverview || canAnalytics || canCms || canCoupons || canSets || canSupport;

  if (!canAccess) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-gray-200 text-center space-y-2">
        <div className="text-sm font-bold text-black">D2C Storefront Access Required</div>
        <p className="text-xs text-gray-500">Ask Super Admin to enable D2C permissions.</p>
      </div>
    );
  }

  const [coupons, sets, tickets, reviews, dealers, siteConfig, analytics] = await Promise.all([
    canReadOverview || canCoupons
      ? prisma.d2cCoupon.findMany({ orderBy: { createdAt: 'desc' }, take: 50 })
      : Promise.resolve([]),
    canReadOverview || canSets
      ? prisma.d2cBundleSet.findMany({ orderBy: { createdAt: 'desc' }, take: 50 })
      : Promise.resolve([]),
    canReadOverview || canSupport
      ? prisma.d2cSupportTicket.findMany({ orderBy: { createdAt: 'desc' }, take: 50 })
      : Promise.resolve([]),
    canReadOverview || canSupport
      ? prisma.d2cProductReview.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { product: { select: { name: true, slug: true } } },
        })
      : Promise.resolve([]),
    canReadOverview || canSupport
      ? prisma.d2cDealerEnquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 50 })
      : Promise.resolve([]),
    canReadOverview || canCms
      ? prisma.d2cSiteConfig.findUnique({ where: { id: 'default' } })
      : Promise.resolve(null),
    canReadOverview || canAnalytics
      ? getFullD2cAnalytics('30d').catch(() => null)
      : Promise.resolve(null),
  ]);

  return (
    <MobileD2cAdminClient
      initialCoupons={JSON.parse(JSON.stringify(coupons))}
      initialSets={JSON.parse(JSON.stringify(sets))}
      initialTickets={JSON.parse(JSON.stringify(tickets))}
      initialReviews={JSON.parse(JSON.stringify(reviews))}
      initialDealers={JSON.parse(JSON.stringify(dealers))}
      initialConfig={JSON.parse(JSON.stringify(siteConfig))}
      analytics={JSON.parse(JSON.stringify(analytics))}
      canReadOverview={canReadOverview}
      canAnalytics={canAnalytics}
      canCms={canCms}
      canCoupons={canCoupons}
      canSets={canSets}
      canSupport={canSupport}
    />
  );
}
