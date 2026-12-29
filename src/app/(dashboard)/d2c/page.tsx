import Link from 'next/link';
import { Download } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { requirePagePermission } from '@/lib/rbac/server-access';
import { D2cAdminHeader } from '@/components/d2c-admin/AdminUIPrimitives';
import { formatRupeesFromPaise } from '@/lib/d2c/format';

export default async function D2cOverviewAnalyticsPage() {
  await requirePagePermission('d2c.view');

  const [orders, unservedPins, pageViews, productCount, openTickets] = await Promise.all([
    prisma.d2cOrder.findMany({
      take: 500,
      orderBy: { placedAt: 'desc' },
      include: { lines: true },
    }),
    prisma.d2cUnservedPin.findMany({ take: 20, orderBy: { checks: 'desc' } }),
    prisma.d2cPageView.findMany({ take: 100, orderBy: { day: 'desc' } }),
    prisma.d2cProduct.count({ where: { isPaused: false } }),
    prisma.d2cSupportTicket.count({ where: { status: { not: 'Resolved' } } }),
  ]);

  const paidOrders = orders.filter((o) => o.paidPaise > 0 && o.status !== 'cancelled');
  const netRevenuePaise = paidOrders.reduce((s, o) => s + Math.max(0, o.paidPaise - o.refundedPaise), 0);
  const aovPaise = paidOrders.length ? Math.round(netRevenuePaise / paidOrders.length) : 0;
  const totalViews = pageViews.reduce((s, v) => s + v.views, 0);

  const byProduct = new Map<string, { title: string; orders: number; revenuePaise: number }>();
  for (const o of paidOrders) {
    for (const l of o.lines) {
      const cur = byProduct.get(l.slug) ?? { title: l.title, orders: 0, revenuePaise: 0 };
      cur.orders += l.qty;
      cur.revenuePaise += l.linePaise;
      byProduct.set(l.slug, cur);
    }
  }
  const topProducts = Array.from(byProduct.values())
    .sort((a, b) => b.revenuePaise - a.revenuePaise)
    .slice(0, 8);

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <D2cAdminHeader
        title="D2C Storefront Overview & Analytics"
        subtitle="Live e-commerce revenue, orders, product performance, unserved pincode demand, and traffic."
        actions={
          <a
            href="/api/d2c-admin/analytics?format=csv"
            className="h-9 px-4 rounded-lg bg-[#000000] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"
          >
            <Download size={14} />
            <span>Export Orders CSV</span>
          </a>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Net Paid Revenue</div>
          <div className="text-[22px] font-bold text-[#000000] mt-1">
            {paidOrders.length ? formatRupeesFromPaise(netRevenuePaise) : '–'}
          </div>
          <div className="text-[11.5px] text-[#6B7280] mt-1">{paidOrders.length} paid orders</div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Average Order Value</div>
          <div className="text-[22px] font-bold text-[#000000] mt-1">
            {paidOrders.length ? formatRupeesFromPaise(aovPaise) : '–'}
          </div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Active D2C Catalog</div>
          <div className="text-[22px] font-bold text-[#000000] mt-1">{productCount} products</div>
          <Link href="/d2c/products" prefetch={true} className="text-[12px] font-semibold text-[#FF7700]">
            Manage catalog →
          </Link>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Visits &amp; Open Support</div>
          <div className="text-[22px] font-bold text-[#000000] mt-1">{totalViews} views</div>
          <div className="text-[11.5px] text-[#6B7280] mt-1">{openTickets} open tickets</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
          <h2 className="text-[15px] font-bold text-[#000000]">Top Selling Products</h2>
          {topProducts.length === 0 ? (
            <p className="text-[13px] text-[#6B7280] py-6">No paid D2C orders yet.</p>
          ) : (
            <div className="divide-y divide-[#F0ECE4] text-[13px]">
              {topProducts.map((p) => (
                <div key={p.title} className="py-2.5 flex items-center justify-between">
                  <span className="font-semibold text-[#000000]">{p.title}</span>
                  <span>
                    {p.orders} units · <strong>{formatRupeesFromPaise(p.revenuePaise)}</strong>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
          <h2 className="text-[15px] font-bold text-[#000000]">Unserved Pincode Demand</h2>
          <p className="text-[12px] text-[#6B7280]">
            Pincodes shoppers checked on /showcase outside active delivery tiers.
          </p>
          {unservedPins.length === 0 ? (
            <p className="text-[13px] text-[#6B7280] py-6">No unserved pincode checks recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#F0ECE4] text-[13px]">
              {unservedPins.map((u) => (
                <div key={u.pin} className="py-2 flex items-center justify-between">
                  <span className="font-bold">{u.pin}</span>
                  <span className="text-[#6B7280]">{u.checks} checks</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
