'use client';

import React, { useState } from 'react';
import { Download } from 'lucide-react';
import {
  BlockingSaveOverlay,
  D2cAdminHeader,
  formatRupeesFromPaise,
} from './AdminUIPrimitives';
import { HEATMAP_BANDS, HEATMAP_DAYS, type AnalyticsPeriod } from '@/lib/d2c/analytics-rules';

type AnalyticsTab = 'overview' | 'retention' | 'products' | 'regions' | 'traffic';

const PERIODS: Array<{ id: AnalyticsPeriod; label: string }> = [
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '90d', label: 'Last 90 Days' },
  { id: 'fy', label: 'This Financial Year' },
];

function DeltaBadge({ now, prev }: { now: number; prev: number }) {
  if (!prev) return <span className="text-[11.5px] text-[#6B7280]">– vs prior period</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  return (
    <span
      className={`text-[11.5px] font-semibold ${
        pct > 0 ? 'text-[#27AE60]' : pct < 0 ? 'text-[#E74C3C]' : 'text-[#6B7280]'
      }`}
    >
      {pct > 0 ? `▲ +${pct}%` : pct < 0 ? `▼ ${pct}%` : '0%'} vs prior period
    </span>
  );
}

export default function AnalyticsClient({ initialData }: { initialData: any }) {
  const [data, setData] = useState(initialData);
  const [tab, setTab] = useState<AnalyticsTab>('overview');
  const [period, setPeriod] = useState<AnalyticsPeriod>(initialData.period || '30d');
  const [loading, setLoading] = useState(false);

  const switchPeriod = async (next: AnalyticsPeriod) => {
    setPeriod(next);
    setLoading(true);
    try {
      const res = await fetch(`/api/d2c-admin/analytics?period=${next}`, { cache: 'no-store' });
      const json = await res.json();
      if (json.ok && json.analytics) setData(json.analytics);
    } finally {
      setLoading(false);
    }
  };

  const { kpis, retentionAndFunnel: rf, heatmap } = data;
  const funnelSteps = [
    { label: 'Site Sessions', count: rf.funnel.totalSessions },
    { label: 'Product Views', count: rf.funnel.productViewSessions },
    { label: 'Added to Bag', count: rf.funnel.addToCartSessions },
    { label: 'Started Checkout', count: rf.funnel.checkoutSessions },
    { label: 'Paid Orders', count: rf.funnel.purchaseSessions },
  ];
  const funnelMax = Math.max(1, funnelSteps[0].count);

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={loading} label="Loading analytics..." />
      <D2cAdminHeader
        title="D2C Site Analytics, Funnel & Retention"
        subtitle={`Window: ${data.fromYmd} to ${data.toYmd} · Live storefront visits, conversion drop-offs, repeat buyers, and regional demand.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/d2c-admin/analytics?period=${period}&format=csv&tab=traffic`}
              className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[12.5px] font-semibold inline-flex items-center gap-1.5"
            >
              <Download size={14} />
              <span>Export Traffic CSV</span>
            </a>
            <a
              href={`/api/d2c-admin/analytics?period=${period}&format=csv&tab=orders`}
              className="h-9 px-4 rounded-lg bg-[#000000] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"
            >
              <Download size={14} />
              <span>Export Orders CSV</span>
            </a>
          </div>
        }
      />

      {/* Period Switcher + Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['overview', 'Overview'],
              ['retention', 'Users & Retention'],
              ['products', 'Products & Search'],
              ['regions', 'Regions & Unserved Pins'],
              ['traffic', 'Traffic & Devices'],
            ] as Array<[AnalyticsTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`h-9 px-4 rounded-full text-[12.5px] font-semibold cursor-pointer ${
                tab === id
                  ? 'bg-[#000000] text-white'
                  : 'bg-white border border-[#D8D3CB] text-[#333333] hover:border-[#000000]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => switchPeriod(p.id)}
              className={`h-8 px-3 rounded-lg text-[12px] font-semibold cursor-pointer ${
                period === p.id
                  ? 'bg-[#000000] text-white'
                  : 'bg-[#FAF8F5] border border-[#D8D3CB] text-[#333333]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5DFD3] rounded-xl p-4 space-y-1">
              <div className="text-[11px] font-bold uppercase text-[#6B7280]">Net Paid Revenue</div>
              <div className="text-[22px] font-bold text-[#000000]">
                {kpis.paidOrderCount ? formatRupeesFromPaise(kpis.netRevenuePaise) : '–'}
              </div>
              <DeltaBadge now={kpis.netRevenuePaise} prev={kpis.prevRevenuePaise} />
            </div>
            <div className="bg-white border border-[#E5DFD3] rounded-xl p-4 space-y-1">
              <div className="text-[11px] font-bold uppercase text-[#6B7280]">Paid Orders</div>
              <div className="text-[22px] font-bold text-[#000000]">{kpis.paidOrderCount}</div>
              <DeltaBadge now={kpis.paidOrderCount} prev={kpis.prevPaidOrderCount} />
            </div>
            <div className="bg-white border border-[#E5DFD3] rounded-xl p-4 space-y-1">
              <div className="text-[11px] font-bold uppercase text-[#6B7280]">Average Order Value</div>
              <div className="text-[22px] font-bold text-[#000000]">
                {kpis.paidOrderCount ? formatRupeesFromPaise(kpis.aovPaise) : '–'}
              </div>
              <DeltaBadge now={kpis.aovPaise} prev={kpis.prevAovPaise} />
            </div>
            <div className="bg-white border border-[#E5DFD3] rounded-xl p-4 space-y-1">
              <div className="text-[11px] font-bold uppercase text-[#6B7280]">Visits &amp; Conversion</div>
              <div className="text-[22px] font-bold text-[#000000]">
                {kpis.totalPageViews.toLocaleString('en-IN')} views
              </div>
              <div className="text-[11.5px] text-[#6B7280]">
                {rf.funnel.overallConversionPct}% session conversion · {kpis.unpaidCount} unpaid
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Conversion Funnel */}
            <section className="lg:col-span-6 bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
              <h2 className="text-[15px] font-bold text-[#000000]">Storefront Conversion Funnel</h2>
              <div className="space-y-3 pt-1">
                {funnelSteps.map((st, idx) => {
                  const pct = Math.round((st.count / funnelMax) * 100);
                  return (
                    <div key={st.label} className="space-y-1">
                      <div className="flex justify-between text-[12.5px]">
                        <span className="font-semibold text-[#333333]">
                          {idx + 1}. {st.label}
                        </span>
                        <span className="font-bold text-[#000000]">
                          {st.count.toLocaleString('en-IN')} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 bg-[#FAF8F5] rounded-full overflow-hidden border border-[#E5DFD3]">
                        <div
                          className="h-full bg-[#000000] transition-all"
                          style={{ width: `${Math.max(st.count > 0 ? 3 : 0, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Hourly Order Heatmap */}
            <section className="lg:col-span-6 bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
              <h2 className="text-[15px] font-bold text-[#000000]">When Shoppers Order (IST)</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-[12px] text-center">
                  <thead>
                    <tr className="text-[#6B7280]">
                      <th className="py-1.5 text-left">Day</th>
                      {HEATMAP_BANDS.map((b) => (
                        <th key={b} className="py-1.5">
                          {b}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {HEATMAP_DAYS.map((day, dIdx) => (
                      <tr key={day}>
                        <td className="py-1.5 text-left font-semibold text-[#333333]">{day}</td>
                        {heatmap.rows[dIdx].map((cnt: number, bIdx: number) => {
                          const intensity = heatmap.max > 0 ? cnt / heatmap.max : 0;
                          const bg =
                            cnt === 0
                              ? 'bg-[#FAF8F5] text-[#9CA3AF]'
                              : intensity > 0.66
                                ? 'bg-[#000000] text-white font-bold'
                                : intensity > 0.33
                                  ? 'bg-[#FF7700]/25 text-[#000000] font-semibold'
                                  : 'bg-[#FF7700]/10 text-[#333333]';
                          return (
                            <td key={bIdx} className="p-1">
                              <div className={`py-1.5 rounded ${bg}`}>{cnt}</div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* RETENTION TAB */}
      {tab === 'retention' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
              <div className="text-[11px] font-bold uppercase text-[#6B7280]">Unique Visitors</div>
              <div className="text-[22px] font-bold text-[#000000] mt-1">{rf.uniqueVisitors}</div>
              <div className="text-[11.5px] text-[#6B7280]">{rf.totalSessions} total sessions</div>
            </div>
            <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
              <div className="text-[11px] font-bold uppercase text-[#6B7280]">Returning Visitors</div>
              <div className="text-[22px] font-bold text-[#000000] mt-1">{rf.returningVisitorPct}%</div>
              <div className="text-[11.5px] text-[#6B7280]">{rf.returningVisitors} multi-session visitors</div>
            </div>
            <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
              <div className="text-[11px] font-bold uppercase text-[#6B7280]">Bounce Rate &amp; Depth</div>
              <div className="text-[22px] font-bold text-[#000000] mt-1">{rf.bounceRatePct}%</div>
              <div className="text-[11.5px] text-[#6B7280]">{rf.avgPagesPerSession} pages / session</div>
            </div>
            <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
              <div className="text-[11px] font-bold uppercase text-[#6B7280]">Repeat Buyers &amp; CLV</div>
              <div className="text-[22px] font-bold text-[#27AE60] mt-1">{rf.repeatBuyerPct}% repeat</div>
              <div className="text-[11.5px] text-[#6B7280]">
                Avg LTV: {rf.uniqueBuyers ? formatRupeesFromPaise(rf.avgCustomerLtvPaise) : '–'}
              </div>
            </div>
          </div>

          <section className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
            <h2 className="text-[15px] font-bold text-[#000000]">Daily Visits &amp; Revenue Trend</h2>
            {data.dailySeries.length === 0 ? (
              <p className="text-[13px] text-[#6B7280] py-6">No traffic recorded in this window yet.</p>
            ) : (
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-left text-[12.5px]">
                  <thead>
                    <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[#6B7280] text-[11px] uppercase">
                      <th className="py-2.5 px-3">Date (IST)</th>
                      <th className="py-2.5 px-3">Page Views</th>
                      <th className="py-2.5 px-3">Paid Orders</th>
                      <th className="py-2.5 px-3 text-right">Net Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0ECE4]">
                    {data.dailySeries.map((d: any) => (
                      <tr key={d.day}>
                        <td className="py-2 px-3 font-semibold">{d.day}</td>
                        <td className="py-2 px-3">{d.views}</td>
                        <td className="py-2 px-3">{d.orders}</td>
                        <td className="py-2 px-3 text-right font-semibold">
                          {d.revenuePaise > 0 ? formatRupeesFromPaise(d.revenuePaise) : '–'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* PRODUCTS & SEARCH TAB */}
      {tab === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-8 bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
            <h2 className="text-[15px] font-bold text-[#000000]">Product Views &amp; Revenue</h2>
            <table className="w-full text-left text-[12.5px]">
              <thead>
                <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[#6B7280] text-[11px] uppercase">
                  <th className="py-2 px-3">Product</th>
                  <th className="py-2 px-3">Views</th>
                  <th className="py-2 px-3">Units Sold</th>
                  <th className="py-2 px-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE4]">
                {data.topProducts.map((p: any) => (
                  <tr key={p.slug}>
                    <td className="py-2.5 px-3 font-semibold text-[#000000]">{p.title}</td>
                    <td className="py-2.5 px-3">{p.views}</td>
                    <td className="py-2.5 px-3">{p.units}</td>
                    <td className="py-2.5 px-3 text-right font-semibold">
                      {p.revenuePaise > 0 ? formatRupeesFromPaise(p.revenuePaise) : '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="lg:col-span-4 bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
            <h2 className="text-[15px] font-bold text-[#000000]">Zero-Result Searches</h2>
            <p className="text-[12px] text-[#6B7280]">
              Queries shoppers searched on /showcase that returned no matches.
            </p>
            {rf.zeroResultSearches.length === 0 ? (
              <p className="text-[12.5px] text-[#6B7280] py-4">No zero-result searches recorded.</p>
            ) : (
              <div className="divide-y divide-[#F0ECE4] text-[12.5px]">
                {rf.zeroResultSearches.map((s: any) => (
                  <div key={s.query} className="py-2 flex justify-between">
                    <span className="font-semibold text-[#000000]">{s.query}</span>
                    <span className="text-[#6B7280]">{s.count}x</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* REGIONS TAB */}
      {tab === 'regions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
            <h2 className="text-[15px] font-bold text-[#000000]">Orders by State</h2>
            {data.regions.length === 0 ? (
              <p className="text-[13px] text-[#6B7280] py-4">No paid orders in this window.</p>
            ) : (
              <div className="divide-y divide-[#F0ECE4] text-[13px]">
                {data.regions.map((r: any) => (
                  <div key={r.state} className="py-2.5 flex justify-between">
                    <span className="font-semibold text-[#000000]">{r.state}</span>
                    <span>
                      {r.orders} orders · <strong>{formatRupeesFromPaise(r.revenuePaise)}</strong>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
            <h2 className="text-[15px] font-bold text-[#000000]">Unserved Pincode Demand</h2>
            <div className="divide-y divide-[#F0ECE4] text-[12.5px]">
              {data.unservedPins.map((u: any) => (
                <div key={u.pin} className="py-2 flex justify-between">
                  <span className="font-bold">{u.pin}</span>
                  <span className="text-[#6B7280]">{u.checks} checks</span>
                </div>
              ))}
              {data.unservedPins.length === 0 && (
                <p className="text-[12.5px] text-[#6B7280] py-4">No unserved pincode checks yet.</p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TRAFFIC TAB */}
      {tab === 'traffic' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-8 bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
            <h2 className="text-[15px] font-bold text-[#000000]">Acquisition Sources</h2>
            <table className="w-full text-left text-[12.5px]">
              <thead>
                <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[#6B7280] text-[11px] uppercase">
                  <th className="py-2 px-3">Source</th>
                  <th className="py-2 px-3">Page Views</th>
                  <th className="py-2 px-3">Paid Orders</th>
                  <th className="py-2 px-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE4]">
                {data.trafficSources.map((src: any) => (
                  <tr key={src.source}>
                    <td className="py-2.5 px-3 font-semibold text-[#000000]">{src.source}</td>
                    <td className="py-2.5 px-3">{src.views}</td>
                    <td className="py-2.5 px-3">{src.orders}</td>
                    <td className="py-2.5 px-3 text-right font-semibold">
                      {src.revenuePaise > 0 ? formatRupeesFromPaise(src.revenuePaise) : '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="lg:col-span-4 bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
            <h2 className="text-[15px] font-bold text-[#000000]">Device Split</h2>
            <div className="space-y-2 text-[13px]">
              <div className="flex justify-between py-2 border-b border-[#F0ECE4]">
                <span>Mobile</span>
                <strong>{data.deviceBreakdown.mobile.toLocaleString('en-IN')} views</strong>
              </div>
              <div className="flex justify-between py-2">
                <span>Desktop</span>
                <strong>{data.deviceBreakdown.desktop.toLocaleString('en-IN')} views</strong>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
