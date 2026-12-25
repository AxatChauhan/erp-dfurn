'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import {
  BlockingSaveOverlay,
  D2cAdminHeader,
  PillToggle,
  StatusBadge,
  formatRupeesFromPaise,
} from './AdminUIPrimitives';

export default function CouponsClient({
  initialCoupons,
  canEdit,
}: {
  initialCoupons: any[];
  canEdit: boolean;
}) {
  const [coupons, setCoupons] = useState(initialCoupons);
  const [saving, setSaving] = useState(false);
  const [couponModal, setCouponModal] = useState(false);

  const [cCode, setCCode] = useState('');
  const [cType, setCType] = useState<'percent' | 'flat'>('percent');
  const [cVal, setCVal] = useState('10');
  const [cCap, setCCap] = useState('');
  const [cMin, setCMin] = useState('0');
  const [cMaxUses, setCMaxUses] = useState('');
  const [cPerMobile, setCPerMobile] = useState('1');
  const [cMobile, setCMobile] = useState('');
  const [cFromDay, setCFromDay] = useState('');
  const [cToDay, setCToDay] = useState('');
  const [cNote, setCNote] = useState('');

  const reload = async () => {
    const res = await fetch('/api/d2c-admin/coupons');
    const data = await res.json();
    if (data.ok) {
      setCoupons(data.coupons);
    }
  };

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cCode,
          discountType: cType,
          pct: cType === 'percent' ? Number(cVal) : undefined,
          offInr: cType === 'flat' ? Number(cVal) : undefined,
          capInr: cType === 'percent' && cCap ? Number(cCap) : undefined,
          minOrderInr: Number(cMin || 0),
          maxUses: cMaxUses ? Number(cMaxUses) : undefined,
          perMobile: Number(cPerMobile || 1),
          mobile: cMobile.trim() || undefined,
          fromDay: cFromDay || undefined,
          toDay: cToDay || undefined,
          note: cNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not create coupon.');
        return;
      }
      setCouponModal(false);
      setCCode('');
      setCCap('');
      setCMobile('');
      setCNote('');
      toast.success(`Coupon ${data.coupon.code} created.`);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const toggleCoupon = async (code: string, active: boolean) => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/coupons', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, active }),
      });
      if (res.ok) {
        toast.success(`Coupon ${code} ${active ? 'turned on' : 'turned off'}.`);
        await reload();
      } else {
        toast.error('Could not update coupon.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="D2C Coupons"
        subtitle="Manage online promo codes. If a cart has a room set discount, checkout automatically gives the buyer whichever saves more."
        actions={
          canEdit ? (
            <button
              type="button"
              onClick={() => setCouponModal(true)}
              className="min-h-[40px] px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} />
              <span>New Coupon</span>
            </button>
          ) : null
        }
      />

      <div
        role="region"
        aria-label="Coupons list"
        tabIndex={0}
        className="bg-white border border-[#E5DFD3] rounded-xl overflow-x-auto"
      >
        <table className="w-full min-w-[680px] text-left text-[13px]">
          <thead>
            <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
              <th className="py-3 px-4">Code</th>
              <th className="py-3 px-4">Discount</th>
              <th className="py-3 px-4">Who Can Use</th>
              <th className="py-3 px-4">Dates</th>
              <th className="py-3 px-4">Uses</th>
              <th className="py-3 px-4">Sales</th>
              <th className="py-3 px-4">Status</th>
              {canEdit && <th className="py-3 px-4 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0ECE4]">
            {coupons.map((c) => (
              <tr key={c.code}>
                <td className="py-3 px-4">
                  <div className="font-bold text-[#000000]">{c.code}</div>
                  {c.note ? <div className="text-[11.5px] text-[#6B7280]">{c.note}</div> : null}
                </td>
                <td className="py-3 px-4">
                  <div>
                    {c.discountType === 'percent'
                      ? `${c.pct}% off`
                      : `${formatRupeesFromPaise(c.offPaise)} off`}
                  </div>
                  {c.minOrderPaise > 0 ? (
                    <div className="text-[11px] text-[#6B7280]">
                      Min {formatRupeesFromPaise(c.minOrderPaise)}
                    </div>
                  ) : null}
                </td>
                <td className="py-3 px-4">{c.mobile ? `Mobile ${c.mobile}` : 'Any customer'}</td>
                <td className="py-3 px-4 text-[12px] text-[#4B5563]">
                  {c.fromDay || c.toDay ? `${c.fromDay || 'Now'} to ${c.toDay || 'Always'}` : 'Always on'}
                </td>
                <td className="py-3 px-4 tabular-nums">
                  {c.uses}
                  {c.maxUses ? ` / ${c.maxUses}` : ''}
                </td>
                <td className="py-3 px-4 tabular-nums">{formatRupeesFromPaise(c.salesPaise)}</td>
                <td className="py-3 px-4">
                  <StatusBadge tone={c.active ? 'green' : 'neutral'} label={c.active ? 'Active' : 'Off'} />
                </td>
                {canEdit && (
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleCoupon(c.code, !c.active)}
                      className="min-h-[36px] px-3 rounded-lg border border-[#D8D3CB] hover:border-[#000000] text-[12px] font-semibold cursor-pointer"
                    >
                      {c.active ? 'Turn Off' : 'Turn On'}
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {coupons.length === 0 && (
              <tr>
                <td colSpan={canEdit ? 8 : 7} className="py-8 px-4 text-center text-[#6B7280]">
                  No coupons created yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {couponModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={createCoupon}
            className="bg-white rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-6 space-y-4"
          >
            <h2 className="text-[17px] font-bold text-[#000000]">New Coupon (Code Cannot Be Reused)</h2>
            <input
              placeholder="Code (e.g. WELCOME10)"
              value={cCode}
              onChange={(e) => setCCode(e.target.value.toUpperCase())}
              className="w-full h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              required
            />
            <PillToggle
              options={[
                { value: 'percent', label: '% Off' },
                { value: 'flat', label: 'Flat ₹ Off' },
              ]}
              value={cType}
              onChange={setCType}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                placeholder={cType === 'percent' ? 'Percent (1 to 90)' : 'Amount ₹'}
                value={cVal}
                onChange={(e) => setCVal(e.target.value)}
                className="h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                required
              />
              <input
                type="number"
                placeholder="Min Order ₹"
                value={cMin}
                onChange={(e) => setCMin(e.target.value)}
                className="h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
              {cType === 'percent' && (
                <input
                  type="number"
                  placeholder="Max Discount Cap ₹"
                  value={cCap}
                  onChange={(e) => setCCap(e.target.value)}
                  className="h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              )}
              <input
                type="number"
                placeholder="Total Uses Limit"
                value={cMaxUses}
                onChange={(e) => setCMaxUses(e.target.value)}
                className="h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">Start Date</label>
                <input
                  type="date"
                  value={cFromDay}
                  onChange={(e) => setCFromDay(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">End Date</label>
                <input
                  type="date"
                  value={cToDay}
                  onChange={(e) => setCToDay(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="Only for Mobile (optional)"
                value={cMobile}
                onChange={(e) => setCMobile(e.target.value)}
                className="h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
              <input
                type="number"
                placeholder="Uses Per Customer"
                value={cPerMobile}
                onChange={(e) => setCPerMobile(e.target.value)}
                className="h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <input
              placeholder="Note for team (optional)"
              value={cNote}
              onChange={(e) => setCNote(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCouponModal(false)}
                className="min-h-[40px] px-4 rounded-lg border border-[#D8D3CB] text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer"
              >
                Create Coupon
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
