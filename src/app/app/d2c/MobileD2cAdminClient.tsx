'use client';

import React, { useState } from 'react';
import { Check, Loader2, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatRupeesFromPaise } from '@/lib/d2c/format';

type D2cTab = 'analytics' | 'cms' | 'coupons' | 'tickets' | 'reviews' | 'sets' | 'dealers';

export default function MobileD2cAdminClient({
  initialCoupons,
  initialSets,
  initialTickets,
  initialReviews,
  initialDealers,
  initialConfig,
  analytics,
  canReadOverview,
  canAnalytics,
  canCms,
  canCoupons,
  canSets,
  canSupport,
}: {
  initialCoupons: any[];
  initialSets: any[];
  initialTickets: any[];
  initialReviews: any[];
  initialDealers: any[];
  initialConfig: any;
  analytics: any;
  canReadOverview: boolean;
  canAnalytics: boolean;
  canCms: boolean;
  canCoupons: boolean;
  canSets: boolean;
  canSupport: boolean;
}) {
  const [coupons, setCoupons] = useState(initialCoupons);
  const [sets, setSets] = useState(initialSets);
  const [tickets, setTickets] = useState(initialTickets);
  const [reviews, setReviews] = useState(initialReviews);
  const [dealers, setDealers] = useState(initialDealers);

  const visibleTabs: Array<[D2cTab, string]> = [];
  if (canReadOverview || canAnalytics) visibleTabs.push(['analytics', 'Analytics']);
  if (canReadOverview || canCms) visibleTabs.push(['cms', 'Store Config']);
  if (canReadOverview || canCoupons) visibleTabs.push(['coupons', `Coupons (${coupons.length})`]);
  if (canReadOverview || canSupport) visibleTabs.push(['tickets', `Tickets (${tickets.length})`]);
  if (canReadOverview || canSupport) visibleTabs.push(['reviews', `Reviews (${reviews.length})`]);
  if (canReadOverview || canSets) visibleTabs.push(['sets', `Sets (${sets.length})`]);
  if (canReadOverview || canSupport) visibleTabs.push(['dealers', `Dealers (${dealers.length})`]);

  const [tab, setTab] = useState<D2cTab>(visibleTabs[0]?.[0] ?? 'analytics');
  const [announcementActive, setAnnouncementActive] = useState(Boolean(initialConfig?.announcementActive));
  const [announcementText, setAnnouncementText] = useState<string>(initialConfig?.announcementText || '');
  const [freeShippingInr, setFreeShippingInr] = useState<string>(
    String(Math.round(Number(initialConfig?.freeShippingThresholdPaise ?? 5000000) / 100))
  );
  const [installLeadDays, setInstallLeadDays] = useState<string>(
    String(initialConfig?.installLeadDays ?? 14)
  );
  const [perSlotCapacity, setPerSlotCapacity] = useState<string>(
    String(initialConfig?.perSlotCapacity ?? 2)
  );
  const [ga4Id, setGa4Id] = useState<string>(initialConfig?.ga4Id || '');
  const [metaPixelId, setMetaPixelId] = useState<string>(initialConfig?.metaPixelId || '');
  const [busy, setBusy] = useState(false);

  const [couponOpen, setCouponOpen] = useState(false);
  const [cCode, setCCode] = useState('');
  const [cPct, setCPct] = useState('10');
  const [cMin, setCMin] = useState('0');

  const toggleCoupon = async (c: any) => {
    if (!canCoupons) return;
    setBusy(true);
    try {
      const res = await fetch('/api/d2c-admin/coupons', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: c.code, active: !c.active }),
      });
      if (res.ok) {
        setCoupons((prev) => prev.map((x) => (x.code === c.code ? { ...x, active: !c.active } : x)));
        toast.success(`Coupon ${c.code} ${!c.active ? 'activated' : 'paused'}.`);
      } else {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || 'Could not update coupon.');
      }
    } finally {
      setBusy(false);
    }
  };

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCoupons) return;
    setBusy(true);
    try {
      const res = await fetch('/api/d2c-admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cCode,
          discountType: 'percent',
          pct: Number(cPct),
          minOrderInr: Number(cMin),
        }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Could not create coupon.');
      else {
        setCoupons((prev) => [d.coupon, ...prev]);
        setCouponOpen(false);
        setCCode('');
        toast.success(`Created coupon ${d.coupon.code}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const updateTicket = async (id: string, status: string) => {
    if (!canSupport) return;
    setBusy(true);
    try {
      const res = await fetch('/api/d2c-admin/support', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'ticket', id, status }),
      });
      if (res.ok) {
        setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
        toast.success(`Ticket ${status}.`);
      } else {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || 'Could not update ticket.');
      }
    } finally {
      setBusy(false);
    }
  };

  const moderateReview = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    if (!canSupport) return;
    setBusy(true);
    try {
      const res = await fetch('/api/d2c-admin/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
        toast.success(`Review ${status}.`);
      } else {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || 'Could not update review.');
      }
    } finally {
      setBusy(false);
    }
  };

  const convertDealer = async (id: string) => {
    if (!canSupport) return;
    setBusy(true);
    try {
      const res = await fetch('/api/d2c-admin/support', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'convert_dealer', id }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setDealers((prev) => prev.map((x) => (x.id === id ? { ...x, status: 'Converted' } : x)));
        toast.success(`Converted to Enquiry ${d.enquiryNumber || ''}`);
      } else {
        toast.error(d.error || 'Could not convert dealer enquiry.');
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleSet = async (s: any) => {
    if (!canSets) return;
    setBusy(true);
    try {
      const res = await fetch('/api/d2c-admin/sets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: s.id, active: !s.active }),
      });
      if (res.ok) {
        setSets((prev) => prev.map((x) => (x.id === s.id ? { ...x, active: !s.active } : x)));
        toast.success(`Set ${s.name} ${!s.active ? 'activated' : 'paused'}.`);
      } else {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || 'Could not update room set.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {busy && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center text-white">
          <Loader2 className="w-7 h-7 animate-spin text-[#FF7700]" />
        </div>
      )}

      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {visibleTabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
              tab === id ? 'bg-black text-white' : 'bg-white text-gray-700 border border-gray-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'analytics' && (canReadOverview || canAnalytics) && (
        <div className="space-y-3">
          {analytics ? (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-white rounded-2xl p-3.5 border border-gray-200">
                  <div className="text-[10px] font-bold uppercase text-gray-500">30d Net Revenue</div>
                  <div className="text-lg font-black text-black mt-0.5">
                    {analytics.kpis?.paidOrdersCount ? formatRupeesFromPaise(analytics.kpis.netRevenuePaise) : '–'}
                  </div>
                </div>
                <div className="bg-white rounded-2xl p-3.5 border border-gray-200">
                  <div className="text-[10px] font-bold uppercase text-gray-500">30d Sessions</div>
                  <div className="text-lg font-black text-black mt-0.5">
                    {analytics.retentionAndFunnel?.funnel?.totalSessions ?? 0}
                  </div>
                </div>
                <div className="bg-white rounded-2xl p-3.5 border border-gray-200">
                  <div className="text-[10px] font-bold uppercase text-gray-500">Repeat Buyers</div>
                  <div className="text-lg font-black text-[#27AE60] mt-0.5">
                    {analytics.retentionAndFunnel?.repeatBuyerPct ?? 0}%
                  </div>
                </div>
                <div className="bg-white rounded-2xl p-3.5 border border-gray-200">
                  <div className="text-[10px] font-bold uppercase text-gray-500">Paid Orders</div>
                  <div className="text-lg font-black text-[#FF7700] mt-0.5">
                    {analytics.kpis?.paidOrdersCount ?? 0}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl p-6 text-center text-xs text-gray-500 border border-gray-200">
              Analytics summary unavailable.
            </div>
          )}
        </div>
      )}

      {tab === 'cms' && (canReadOverview || canCms) && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!canCms) return;
            setBusy(true);
            try {
              const res = await fetch('/api/d2c-admin/cms', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  kind: 'config',
                  announcementActive,
                  announcementText,
                  freeShippingThresholdInr: Number(freeShippingInr) || 0,
                  installLeadDays: Number(installLeadDays) || 14,
                  perSlotCapacity: Number(perSlotCapacity) || 2,
                  ga4Id,
                  metaPixelId,
                }),
              });
              const d = await res.json();
              if (!res.ok) toast.error(d.error || 'Could not update storefront config.');
              else toast.success('Storefront settings saved.');
            } finally {
              setBusy(false);
            }
          }}
          className="bg-white rounded-2xl p-4 border border-gray-200 space-y-3"
        >
          {!canCms && (
            <div className="text-[11px] font-medium text-gray-500 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
              Read-only view. Storefront CMS edit permission is required to save changes.
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-black">Top Announcement Banner</span>
            <button
              type="button"
              disabled={!canCms}
              onClick={() => canCms && setAnnouncementActive((v) => !v)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                canCms ? 'cursor-pointer' : 'opacity-70 cursor-not-allowed'
              } ${
                announcementActive ? 'bg-[#27AE60] text-white' : 'bg-gray-100 text-gray-600'
              }`}
            >
              {announcementActive ? 'Live' : 'Hidden'}
            </button>
          </div>
          <input
            value={announcementText}
            onChange={(e) => setAnnouncementText(e.target.value)}
            disabled={!canCms}
            placeholder="Announcement bar text"
            className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs disabled:bg-gray-50 disabled:text-gray-500"
          />
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Free Ship ₹</label>
              <input
                type="number"
                value={freeShippingInr}
                onChange={(e) => setFreeShippingInr(e.target.value)}
                disabled={!canCms}
                className="w-full h-10 px-2.5 rounded-xl border border-gray-200 text-xs disabled:bg-gray-50 disabled:text-gray-500"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Lead Days</label>
              <input
                type="number"
                value={installLeadDays}
                onChange={(e) => setInstallLeadDays(e.target.value)}
                disabled={!canCms}
                className="w-full h-10 px-2.5 rounded-xl border border-gray-200 text-xs disabled:bg-gray-50 disabled:text-gray-500"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Slot Cap</label>
              <input
                type="number"
                value={perSlotCapacity}
                onChange={(e) => setPerSlotCapacity(e.target.value)}
                disabled={!canCms}
                className="w-full h-10 px-2.5 rounded-xl border border-gray-200 text-xs disabled:bg-gray-50 disabled:text-gray-500"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">GA4 ID</label>
              <input
                value={ga4Id}
                onChange={(e) => setGa4Id(e.target.value)}
                disabled={!canCms}
                placeholder="G-XXXXXXXXXX"
                className="w-full h-10 px-2.5 rounded-xl border border-gray-200 text-xs font-mono disabled:bg-gray-50 disabled:text-gray-500"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Meta Pixel ID</label>
              <input
                value={metaPixelId}
                onChange={(e) => setMetaPixelId(e.target.value)}
                disabled={!canCms}
                placeholder="1234567890"
                className="w-full h-10 px-2.5 rounded-xl border border-gray-200 text-xs font-mono disabled:bg-gray-50 disabled:text-gray-500"
              />
            </div>
          </div>
          {canCms && (
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer"
            >
              Save Storefront Settings
            </button>
          )}
        </form>
      )}

      {tab === 'coupons' && (canReadOverview || canCoupons) && (
        <div className="space-y-2.5">
          {canCoupons && (
            <button
              type="button"
              onClick={() => setCouponOpen(true)}
              className="w-full py-2.5 rounded-2xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Create Coupon
            </button>
          )}
          {coupons.map((c) => (
            <div key={c.code} className="bg-white rounded-2xl p-3.5 border border-gray-200 flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-black">{c.code}</div>
                <div className="text-[11px] text-gray-500">
                  {c.discountType === 'flat' ? `₹${Math.round((c.offPaise || 0) / 100)} off` : `${c.pct}% off`}
                </div>
              </div>
              {canCoupons ? (
                <button
                  type="button"
                  onClick={() => toggleCoupon(c)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                    c.active ? 'bg-emerald-50 text-[#27AE60]' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {c.active ? 'Active' : 'Paused'}
                </button>
              ) : (
                <span
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold ${
                    c.active ? 'bg-emerald-50 text-[#27AE60]' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {c.active ? 'Active' : 'Paused'}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'tickets' && (canReadOverview || canSupport) && (
        <div className="space-y-2">
          {tickets.map((t) => (
            <div key={t.id} className="bg-white rounded-2xl p-3.5 border border-gray-200 space-y-2">
              <div className="flex justify-between text-xs font-bold text-black">
                <span>{t.ticketCode} · {t.topic}</span>
                <span>{t.status}</span>
              </div>
              <p className="text-xs text-gray-600">{t.message}</p>
              {canSupport && (
                <div className="flex gap-1.5">
                  {['Open', 'Replied', 'Resolved'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateTicket(t.id, st)}
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                        t.status === st ? 'bg-black text-white' : 'border border-gray-200'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'reviews' && (canReadOverview || canSupport) && (
        <div className="space-y-2">
          {reviews.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl p-3.5 border border-gray-200 space-y-2">
              <div className="flex justify-between text-xs font-bold text-black">
                <span>{r.product?.name || 'Product'} · {r.rating}/5</span>
                <span>{r.status}</span>
              </div>
              <p className="text-xs text-gray-600">{r.comment}</p>
              {canSupport && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => moderateReview(r.id, 'APPROVED')} className="flex-1 py-1.5 rounded-xl bg-[#27AE60] text-white text-[11px] font-bold cursor-pointer">Approve</button>
                  <button type="button" onClick={() => moderateReview(r.id, 'REJECTED')} className="flex-1 py-1.5 rounded-xl border border-red-200 text-[#EB5757] text-[11px] font-bold cursor-pointer">Reject</button>
                </div>
              )}
            </div>
          ))}
          {reviews.length === 0 && (
            <div className="bg-white rounded-2xl p-6 text-center text-xs text-gray-500 border border-gray-200">No reviews yet.</div>
          )}
        </div>
      )}

      {tab === 'sets' && (canReadOverview || canSets) && (
        <div className="space-y-2">
          {sets.map((s) => (
            <div key={s.id} className="bg-white rounded-2xl p-3.5 border border-gray-200 flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-black">{s.name}</div>
                <div className="text-[11px] text-gray-500">{s.discountPct}% set discount</div>
              </div>
              {canSets ? (
                <button
                  type="button"
                  onClick={() => toggleSet(s)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                    s.active ? 'bg-emerald-50 text-[#27AE60]' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {s.active ? 'Active' : 'Hidden'}
                </button>
              ) : (
                <span
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold ${
                    s.active ? 'bg-emerald-50 text-[#27AE60]' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {s.active ? 'Active' : 'Hidden'}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'dealers' && (canReadOverview || canSupport) && (
        <div className="space-y-2">
          {dealers.map((d) => (
            <div key={d.id} className="bg-white rounded-2xl p-3.5 border border-gray-200 flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-black">{d.firmName || d.contactName}</div>
                <div className="text-[11px] text-gray-500">{d.city} · {d.mobile}</div>
              </div>
              {d.status !== 'Converted' ? (
                canSupport ? (
                  <button type="button" onClick={() => convertDealer(d.id)} className="px-3 py-1.5 rounded-xl bg-black text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                    <Check className="w-3 h-3" /> Convert
                  </button>
                ) : (
                  <span className="text-[11px] font-bold text-gray-500">{d.status || 'Open'}</span>
                )
              ) : (
                <span className="text-[11px] font-bold text-[#27AE60]">Converted</span>
              )}
            </div>
          ))}
          {dealers.length === 0 && (
            <div className="bg-white rounded-2xl p-6 text-center text-xs text-gray-500 border border-gray-200">No dealer enquiries yet.</div>
          )}
        </div>
      )}

      {canCoupons && couponOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setCouponOpen(false)}>
          <form onSubmit={createCoupon} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">Create Promo Coupon</h3>
              <button type="button" onClick={() => setCouponOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <input value={cCode} onChange={(e) => setCCode(e.target.value.toUpperCase())} placeholder="Code (WELCOME10) *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" value={cPct} onChange={(e) => setCPct(e.target.value)} placeholder="Discount %" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
              <input type="number" value={cMin} onChange={(e) => setCMin(e.target.value)} placeholder="Min Order ₹" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" />
            </div>
            <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">Save Coupon</button>
          </form>
        </div>
      )}
    </div>
  );
}
