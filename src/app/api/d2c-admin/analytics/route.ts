import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view']);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const format = searchParams.get('format');

  const [orders, unservedPins, pageViews] = await Promise.all([
    prisma.d2cOrder.findMany({
      take: 500,
      orderBy: { placedAt: 'desc' },
      include: { lines: true },
    }),
    prisma.d2cUnservedPin.findMany({ take: 50, orderBy: { checks: 'desc' } }),
    prisma.d2cPageView.findMany({ take: 200, orderBy: { day: 'desc' } }),
  ]);

  if (format === 'csv') {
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
    return new NextResponse(header + body, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="dfurn-d2c-orders.csv"',
      },
    });
  }

  const paidOrders = orders.filter((o) => o.paidPaise > 0 && o.status !== 'cancelled');
  const netRevenuePaise = paidOrders.reduce((s, o) => s + Math.max(0, o.paidPaise - o.refundedPaise), 0);
  const unpaidCount = orders.filter((o) => o.status === 'awaiting_payment').length;

  return NextResponse.json({
    ok: true,
    kpis: {
      netRevenuePaise,
      paidOrderCount: paidOrders.length,
      averageOrderPaise: paidOrders.length ? Math.round(netRevenuePaise / paidOrders.length) : 0,
      unpaidCount,
      totalOrders: orders.length,
    },
    unservedPins,
    pageViews,
  });
}
