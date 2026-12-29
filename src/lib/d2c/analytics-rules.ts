export interface SessionTelemetryRow {
  id: string;
  visitorId: string;
  pageCount: number;
  convertedOrderId: string | null;
}

export interface EventTelemetryRow {
  sessionId: string;
  eventType: string;
  searchQuery?: string | null;
}

export interface PaidOrderTelemetryRow {
  id: string;
  customerKey: string;
  netPaise: number;
  placedAt: Date;
}

export interface RetentionAndFunnelSummary {
  totalSessions: number;
  uniqueVisitors: number;
  returningVisitors: number;
  returningVisitorPct: number;
  bounceRatePct: number;
  avgPagesPerSession: number;
  funnel: {
    totalSessions: number;
    productViewSessions: number;
    addToCartSessions: number;
    checkoutSessions: number;
    purchaseSessions: number;
    overallConversionPct: number;
  };
  uniqueBuyers: number;
  repeatBuyers: number;
  repeatBuyerPct: number;
  avgCustomerLtvPaise: number;
  zeroResultSearches: Array<{ query: string; count: number }>;
}

export function computeRetentionAndFunnelMetrics(input: {
  sessions: SessionTelemetryRow[];
  events: EventTelemetryRow[];
  paidOrders: PaidOrderTelemetryRow[];
}): RetentionAndFunnelSummary {
  const totalSessions = input.sessions.length;
  const sessionsByVisitor = new Map<string, number>();
  let bounced = 0;
  let totalPages = 0;

  for (const s of input.sessions) {
    sessionsByVisitor.set(s.visitorId, (sessionsByVisitor.get(s.visitorId) ?? 0) + 1);
    if ((s.pageCount || 1) <= 1 && !s.convertedOrderId) bounced++;
    totalPages += Math.max(1, s.pageCount || 1);
  }

  const uniqueVisitors = sessionsByVisitor.size;
  const returningVisitors = Array.from(sessionsByVisitor.values()).filter((n) => n > 1).length;
  const returningVisitorPct = uniqueVisitors ? Math.round((returningVisitors / uniqueVisitors) * 100) : 0;
  const bounceRatePct = totalSessions ? Math.round((bounced / totalSessions) * 100) : 0;
  const avgPagesPerSession = totalSessions ? Math.round((totalPages / totalSessions) * 10) / 10 : 0;

  const viewSessions = new Set<string>();
  const cartSessions = new Set<string>();
  const checkoutSessions = new Set<string>();
  const purchaseSessions = new Set<string>();
  const zeroMap = new Map<string, number>();

  for (const s of input.sessions) {
    if (s.convertedOrderId) purchaseSessions.add(s.id);
  }

  for (const ev of input.events) {
    if (ev.eventType === 'product_view') viewSessions.add(ev.sessionId);
    else if (ev.eventType === 'add_to_cart') cartSessions.add(ev.sessionId);
    else if (ev.eventType === 'begin_checkout') checkoutSessions.add(ev.sessionId);
    else if (ev.eventType === 'purchase') purchaseSessions.add(ev.sessionId);
    else if (ev.eventType === 'search_zero_result' && ev.searchQuery) {
      const q = ev.searchQuery.trim().toLowerCase();
      if (q) zeroMap.set(q, (zeroMap.get(q) ?? 0) + 1);
    }
  }

  const ordersByBuyer = new Map<string, { count: number; revenuePaise: number }>();
  for (const o of input.paidOrders) {
    const cur = ordersByBuyer.get(o.customerKey) ?? { count: 0, revenuePaise: 0 };
    cur.count += 1;
    cur.revenuePaise += Math.max(0, o.netPaise);
    ordersByBuyer.set(o.customerKey, cur);
  }

  const uniqueBuyers = ordersByBuyer.size;
  const repeatBuyers = Array.from(ordersByBuyer.values()).filter((b) => b.count > 1).length;
  const repeatBuyerPct = uniqueBuyers ? Math.round((repeatBuyers / uniqueBuyers) * 100) : 0;
  const totalNet = Array.from(ordersByBuyer.values()).reduce((s, b) => s + b.revenuePaise, 0);
  const avgCustomerLtvPaise = uniqueBuyers ? Math.round(totalNet / uniqueBuyers) : 0;

  const zeroResultSearches = Array.from(zeroMap.entries())
    .map(([query, count]) => ({ query, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  const overallConversionPct = totalSessions
    ? Math.round((purchaseSessions.size / totalSessions) * 1000) / 10
    : 0;

  return {
    totalSessions,
    uniqueVisitors,
    returningVisitors,
    returningVisitorPct,
    bounceRatePct,
    avgPagesPerSession,
    funnel: {
      totalSessions,
      productViewSessions: viewSessions.size,
      addToCartSessions: cartSessions.size,
      checkoutSessions: checkoutSessions.size,
      purchaseSessions: purchaseSessions.size,
      overallConversionPct,
    },
    uniqueBuyers,
    repeatBuyers,
    repeatBuyerPct,
    avgCustomerLtvPaise,
    zeroResultSearches,
  };
}

export const HEATMAP_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const HEATMAP_BANDS = ['00–06', '06–12', '12–18', '18–24'] as const;

export function buildHourlyOrderHeatmap(placedAtDates: Date[]): {
  rows: number[][];
  max: number;
} {
  const rows = HEATMAP_DAYS.map(() => HEATMAP_BANDS.map(() => 0));
  let max = 0;
  for (const d of placedAtDates) {
    const ist = new Date(d.getTime() + 330 * 60_000);
    const jsDay = ist.getUTCDay(); // 0=Sun..6=Sat
    const dayIdx = jsDay === 0 ? 6 : jsDay - 1;
    const hour = ist.getUTCHours();
    const bandIdx = Math.min(3, Math.floor(hour / 6));
    rows[dayIdx][bandIdx] += 1;
    if (rows[dayIdx][bandIdx] > max) max = rows[dayIdx][bandIdx];
  }
  return { rows, max };
}

export type AnalyticsPeriod = '7d' | '30d' | '90d' | 'fy';

export function resolveAnalyticsPeriodRange(
  period: AnalyticsPeriod,
  now: Date = new Date()
): { from: Date; to: Date; prevFrom: Date; prevTo: Date; fromYmd: string; toYmd: string } {
  const to = new Date(now);
  const istNow = new Date(now.getTime() + 330 * 60_000);
  let days = 30;
  if (period === '7d') days = 7;
  else if (period === '90d') days = 90;
  else if (period === 'fy') {
    const yr = istNow.getUTCMonth() + 1 < 4 ? istNow.getUTCFullYear() - 1 : istNow.getUTCFullYear();
    const fyStartUtc = new Date(Date.UTC(yr, 3, 1) - 330 * 60_000);
    days = Math.max(1, Math.ceil((to.getTime() - fyStartUtc.getTime()) / 86_400_000));
  }
  const from = new Date(to.getTime() - days * 86_400_000);
  const prevTo = new Date(from);
  const prevFrom = new Date(prevTo.getTime() - days * 86_400_000);
  const toYmd = istNow.toISOString().slice(0, 10);
  const fromYmd = new Date(from.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  return { from, to, prevFrom, prevTo, fromYmd, toYmd };
}
