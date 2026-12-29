import { prisma } from '@/lib/prisma';
import {
  buildHourlyOrderHeatmap,
  computeRetentionAndFunnelMetrics,
  resolveAnalyticsPeriodRange,
  type AnalyticsPeriod,
} from './analytics-rules';

export async function recordStorefrontEvent(input: {
  sessionId: string;
  visitorId: string;
  customerId?: string | null;
  eventType: string;
  path: string;
  productSlug?: string | null;
  searchQuery?: string | null;
  source?: string;
  campaign?: string;
  device?: string;
  metaJson?: Record<string, unknown>;
}) {
  const day = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  const cleanPath = input.path.slice(0, 120) || '/showcase';
  const source = (input.source || 'Direct').slice(0, 40);
  const campaign = (input.campaign || '').slice(0, 60);
  const device = input.device === 'mobile' ? 'mobile' : 'desktop';

  if (input.eventType === 'page_view') {
    await prisma.d2cPageView
      .upsert({
        where: {
          day_path_country_region_city_source_campaign_device: {
            day,
            path: cleanPath,
            country: 'IN',
            region: '',
            city: '',
            source,
            campaign,
            device,
          },
        },
        create: {
          day,
          path: cleanPath,
          country: 'IN',
          region: '',
          city: '',
          source,
          campaign,
          device,
          views: 1,
        },
        update: { views: { increment: 1 } },
      })
      .catch(() => null);
  }

  await prisma.d2cAnalyticsSession
    .upsert({
      where: { id: input.sessionId },
      create: {
        id: input.sessionId,
        visitorId: input.visitorId,
        customerId: input.customerId ?? null,
        landingPath: cleanPath,
        source,
        campaign,
        device,
        pageCount: 1,
      },
      update: {
        lastSeenAt: new Date(),
        ...(input.customerId ? { customerId: input.customerId } : {}),
        ...(input.eventType === 'page_view' ? { pageCount: { increment: 1 } } : {}),
        ...(input.eventType === 'purchase' && input.metaJson?.orderId
          ? { convertedOrderId: String(input.metaJson.orderId) }
          : {}),
      },
    })
    .catch(() => null);

  await prisma.d2cAnalyticsEvent
    .create({
      data: {
        sessionId: input.sessionId,
        visitorId: input.visitorId,
        customerId: input.customerId ?? null,
        eventType: input.eventType,
        path: cleanPath,
        productSlug: input.productSlug ?? null,
        searchQuery: input.searchQuery ?? null,
        metaJson: (input.metaJson ?? {}) as object,
      },
    })
    .catch(() => null);
}

export async function getFullD2cAnalytics(period: AnalyticsPeriod = '30d') {
  const range = resolveAnalyticsPeriodRange(period);

  const [orders, prevOrders, allPaidOrders, sessions, events, pageViews, unservedPins] =
    await Promise.all([
      prisma.d2cOrder.findMany({
        where: { placedAt: { gte: range.from, lte: range.to } },
        orderBy: { placedAt: 'desc' },
        include: { lines: true },
      }),
      prisma.d2cOrder.findMany({
        where: { placedAt: { gte: range.prevFrom, lt: range.prevTo } },
        select: { id: true, status: true, paidPaise: true, refundedPaise: true },
      }),
      prisma.d2cOrder.findMany({
        where: { paidPaise: { gt: 0 }, status: { not: 'cancelled' } },
        select: { id: true, mobile: true, paidPaise: true, refundedPaise: true, placedAt: true },
      }),
      prisma.d2cAnalyticsSession.findMany({
        where: { startedAt: { gte: range.from, lte: range.to } },
        select: {
          id: true,
          visitorId: true,
          pageCount: true,
          source: true,
          campaign: true,
          device: true,
          landingPath: true,
          startedAt: true,
          convertedOrderId: true,
        },
      }),
      prisma.d2cAnalyticsEvent.findMany({
        where: { createdAt: { gte: range.from, lte: range.to } },
        select: { sessionId: true, eventType: true, productSlug: true, searchQuery: true, path: true },
        take: 10000,
      }),
      prisma.d2cPageView.findMany({
        where: { day: { gte: range.fromYmd, lte: range.toYmd } },
        orderBy: { day: 'asc' },
      }),
      prisma.d2cUnservedPin.findMany({
        orderBy: { checks: 'desc' },
        take: 40,
      }),
    ]);

  const paidOrders = orders.filter((o) => o.paidPaise > 0 && o.status !== 'cancelled');
  const prevPaid = prevOrders.filter((o) => o.paidPaise > 0 && o.status !== 'cancelled');

  const netRevenuePaise = paidOrders.reduce(
    (s, o) => s + Math.max(0, o.paidPaise - o.refundedPaise),
    0
  );
  const prevRevenuePaise = prevPaid.reduce(
    (s, o) => s + Math.max(0, o.paidPaise - o.refundedPaise),
    0
  );
  const aovPaise = paidOrders.length ? Math.round(netRevenuePaise / paidOrders.length) : 0;
  const prevAovPaise = prevPaid.length ? Math.round(prevRevenuePaise / prevPaid.length) : 0;

  const retentionAndFunnel = computeRetentionAndFunnelMetrics({
    sessions,
    events,
    paidOrders: allPaidOrders.map((o) => ({
      id: o.id,
      customerKey: o.mobile.replace(/\D/g, '').slice(-10) || o.mobile,
      netPaise: Math.max(0, o.paidPaise - o.refundedPaise),
      placedAt: o.placedAt,
    })),
  });

  const heatmap = buildHourlyOrderHeatmap(paidOrders.map((o) => o.placedAt));

  // Product breakdown
  const byProduct = new Map<
    string,
    { slug: string; title: string; units: number; revenuePaise: number; views: number }
  >();
  for (const o of paidOrders) {
    for (const l of o.lines) {
      const cur = byProduct.get(l.slug) ?? {
        slug: l.slug,
        title: l.title,
        units: 0,
        revenuePaise: 0,
        views: 0,
      };
      cur.units += l.qty;
      cur.revenuePaise += l.linePaise;
      byProduct.set(l.slug, cur);
    }
  }
  for (const ev of events) {
    if (ev.eventType === 'product_view' && ev.productSlug) {
      const cur = byProduct.get(ev.productSlug) ?? {
        slug: ev.productSlug,
        title: ev.productSlug,
        units: 0,
        revenuePaise: 0,
        views: 0,
      };
      cur.views += 1;
      byProduct.set(ev.productSlug, cur);
    }
  }
  const topProducts = Array.from(byProduct.values())
    .sort((a, b) => b.revenuePaise - a.revenuePaise || b.views - a.views)
    .slice(0, 15);

  // Daily trend (visits & revenue)
  const dayMap = new Map<string, { day: string; views: number; revenuePaise: number; orders: number }>();
  for (const pv of pageViews) {
    const cur = dayMap.get(pv.day) ?? { day: pv.day, views: 0, revenuePaise: 0, orders: 0 };
    cur.views += pv.views;
    dayMap.set(pv.day, cur);
  }
  for (const o of paidOrders) {
    const ymd = new Date(o.placedAt.getTime() + 330 * 60_000).toISOString().slice(0, 10);
    const cur = dayMap.get(ymd) ?? { day: ymd, views: 0, revenuePaise: 0, orders: 0 };
    cur.orders += 1;
    cur.revenuePaise += Math.max(0, o.paidPaise - o.refundedPaise);
    dayMap.set(ymd, cur);
  }
  const dailySeries = Array.from(dayMap.values()).sort((a, b) => a.day.localeCompare(b.day));

  // Traffic sources & devices
  const sourceMap = new Map<string, { source: string; views: number; orders: number; revenuePaise: number }>();
  for (const pv of pageViews) {
    const src = pv.source || 'Direct';
    const cur = sourceMap.get(src) ?? { source: src, views: 0, orders: 0, revenuePaise: 0 };
    cur.views += pv.views;
    sourceMap.set(src, cur);
  }
  for (const o of paidOrders) {
    const src = o.trafficSource || 'Direct';
    const cur = sourceMap.get(src) ?? { source: src, views: 0, orders: 0, revenuePaise: 0 };
    cur.orders += 1;
    cur.revenuePaise += Math.max(0, o.paidPaise - o.refundedPaise);
    sourceMap.set(src, cur);
  }
  const trafficSources = Array.from(sourceMap.values()).sort((a, b) => b.views - a.views);

  const deviceBreakdown = {
    desktop: pageViews.filter((p) => p.device === 'desktop').reduce((s, p) => s + p.views, 0),
    mobile: pageViews.filter((p) => p.device !== 'desktop').reduce((s, p) => s + p.views, 0),
  };

  // Regional revenue
  const regionMap = new Map<string, { state: string; orders: number; revenuePaise: number }>();
  for (const o of paidOrders) {
    const addr = (o.addressSnapshotJson || {}) as Record<string, string>;
    const state = addr.state || `State ${o.stateCode}`;
    const cur = regionMap.get(state) ?? { state, orders: 0, revenuePaise: 0 };
    cur.orders += 1;
    cur.revenuePaise += Math.max(0, o.paidPaise - o.refundedPaise);
    regionMap.set(state, cur);
  }
  const regions = Array.from(regionMap.values()).sort((a, b) => b.revenuePaise - a.revenuePaise);

  const totalPageViews = pageViews.reduce((s, v) => s + v.views, 0);

  return {
    period,
    fromYmd: range.fromYmd,
    toYmd: range.toYmd,
    kpis: {
      netRevenuePaise,
      prevRevenuePaise,
      paidOrderCount: paidOrders.length,
      prevPaidOrderCount: prevPaid.length,
      unpaidCount: orders.filter((o) => o.status === 'awaiting_payment').length,
      aovPaise,
      prevAovPaise,
      totalPageViews,
    },
    retentionAndFunnel,
    heatmap,
    topProducts,
    dailySeries,
    trafficSources,
    deviceBreakdown,
    regions,
    unservedPins,
  };
}
