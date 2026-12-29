import { NextResponse } from 'next/server';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';
import { getFullD2cAnalytics } from '@/lib/d2c/analytics-service';
import type { AnalyticsPeriod } from '@/lib/d2c/analytics-rules';
import { prisma } from '@/lib/prisma';

const VALID_PERIODS: AnalyticsPeriod[] = ['7d', '30d', '90d', 'fy'];

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.analytics']);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const rawPeriod = searchParams.get('period') as AnalyticsPeriod | null;
  const period: AnalyticsPeriod =
    rawPeriod && VALID_PERIODS.includes(rawPeriod) ? rawPeriod : '30d';
  const format = searchParams.get('format');

  if (format === 'csv') {
    const tab = searchParams.get('tab') || 'orders';
    const data = await getFullD2cAnalytics(period);

    if (tab === 'traffic') {
      const header = 'Day,Views,Paid Orders,Revenue INR\n';
      const body = data.dailySeries
        .map((d) => `${d.day},${d.views},${d.orders},${Math.round(d.revenuePaise / 100)}`)
        .join('\n');
      return new NextResponse('\uFEFF' + header + body, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="dfurn-d2c-traffic-${period}.csv"`,
        },
      });
    }

    const orders = await prisma.d2cOrder.findMany({
      take: 1000,
      orderBy: { placedAt: 'desc' },
    });
    const header = 'Order ID,Placed At,Customer,Status,Total INR,Paid INR,Refunded INR,Source\n';
    const body = orders
      .map((o) =>
        [
          o.id,
          o.placedAt.toISOString(),
          `"${o.customerName.replace(/"/g, '""')}"`,
          o.status,
          Math.round(o.totalPaise / 100),
          Math.round(o.paidPaise / 100),
          Math.round(o.refundedPaise / 100),
          o.trafficSource || 'Direct',
        ].join(',')
      )
      .join('\n');
    return new NextResponse('\uFEFF' + header + body, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="dfurn-d2c-orders.csv"',
      },
    });
  }

  const analytics = await getFullD2cAnalytics(period);
  return NextResponse.json({ ok: true, analytics });
}
