'use client';

import React, { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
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
  const [editingCode, setEditingCode] = useState<string | null>(null);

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
  const [cCatSlugs, setCCatSlugs] = useState('');
  const [cProdSlugs, setCProdSlugs] = useState('');
  const [cNote, setCNote] = useState('');

  const reload = async () => {
    const res = await fetch('/api/d2c-admin/coupons');
    const data = await res.json();
    if (data.ok) {
      setCoupons(data.coupons);
    }
  };

  const openCreateModal = () => {
    setEditingCode(null);
    setCCode('');
    setCType('percent');
    setCVal('10');
    setCCap('');
    setCMin('0');
    setCMaxUses('');
    setCPerMobile('1');
    setCMobile('');
    setCFromDay('');
    setCToDay('');
    setCCatSlugs('');
    setCProdSlugs('');
    setCNote('');
    setCouponModal(true);
  };

  const openEditModal = (c: any) => {
    setEditingCode(c.code);
    setCCode(c.code);
    setCType(c.discountType === 'flat' ? 'flat' : 'percent');
    setCVal(
      c.discountType === 'flat'
        ? String(Math.round((c.offPaise || 0) / 100))
        : String(c.pct || 10)
    );
    setCCap(c.capPaise ? String(Math.round(c.capPaise / 100)) : '');
    setCMin(String(Math.round((c.minOrderPaise || 0) / 100)));
    setCMaxUses(c.maxUses ? String(c.maxUses) : '');
    setCPerMobile(String(c.perMobile || 1));
    setCMobile(c.mobile || '');
    setCFromDay(c.fromDay || '');
    setCToDay(c.toDay || '');
    setCCatSlugs((c.applicableCategorySlugs || []).join(', '));
    setCProdSlugs((c.applicableProductSlugs || []).join(', '));
    setCNote(c.note || '');
    setCouponModal(true);
  };

  const saveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const cats = cCatSlugs.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    const prods = cProdSlugs.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    try {
      const res = await fetch('/api/d2c-admin/coupons', {
        method: editingCode ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingCode
            ? {
                code: editingCode,
                capInr: cType === 'percent' && cCap ? Number(cCap) : null,
                minOrderInr: Number(cMin || 0),
                maxUses: cMaxUses ? Number(cMaxUses) : null,
                perMobile: Number(cPerMobile || 1),
                fromDay: cFromDay || null,
                toDay: cToDay || null,
                applicableCategorySlugs: cats,
                applicableProductSlugs: prods,
                note: cNote,
              }
            : {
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
                applicableCategorySlugs: cats,
                applicableProductSlugs: prods,
                note: cNote,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not save coupon.');
        return;
      }
      setCouponModal(false);
      toast.success(`Coupon ${data.coupon.code} ${editingCode ? 'updated' : 'created'}.`);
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
        subtitle="Manage online promo codes, category/product scoping, and usage limits. Room sets and coupons never stack (bigger saving wins)."
        actions={
          canEdit ? (
            <button
              type="button"
              onClick={openCreateModal}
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
        <table className="w-full min-w-[760px] text-left text-[13px]">
          <thead>
            <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
              <th className="py-3 px-4">Code</th>
              <th className="py-3 px-4">Discount &amp; Scope</th>
              <th className="py-3 px-4">Who Can Use</th>
              <th className="py-3 px-4">Dates</th>
              <th className="py-3 px-4">Uses</th>
              <th className="py-3 px-4">Sales</th>
              <th className="py-3 px-4">Status</th>
              {canEdit && <th className="py-3 px-4 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0ECE4]">
            {coupons.map((c) => {
              const scopeCount =
                (c.applicableCategorySlugs?.length || 0) + (c.applicableProductSlugs?.length || 0);
              const pctUsed =
                c.maxUses && c.maxUses > 0 ? Math.min(100, Math.round((c.uses / c.maxUses) * 100)) : null;
              return (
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
                    <div className="text-[11px] text-[#6B7280]">
                      {c.minOrderPaise > 0 ? `Min ${formatRupeesFromPaise(c.minOrderPaise)} · ` : ''}
                      {scopeCount > 0
                        ? `Scoped (${[...(c.applicableCategorySlugs || []), ...(c.applicableProductSlugs || [])].join(', ')})`
                        : 'Site-wide'}
                    </div>
                  </td>
                  <td className="py-3 px-4">{c.mobile ? `Mobile ${c.mobile}` : 'Any customer'}</td>
                  <td className="py-3 px-4 text-[12px] text-[#4B5563]">
                    {c.fromDay || c.toDay ? `${c.fromDay || 'Now'} to ${c.toDay || 'Always'}` : 'Always on'}
                  </td>
                  <td className="py-3 px-4 tabular-nums">
                    <div>
                      {c.uses}
                      {c.maxUses ? ` / ${c.maxUses}` : ''}
                    </div>
                    {pctUsed !== null && (
                      <div className="w-20 h-1.5 bg-[#F0ECE4] rounded-full mt-1 overflow-hidden">
                        <div className="h-full bg-[#000000]" style={{ width: `${pctUsed}%` }} />
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 tabular-nums">{formatRupeesFromPaise(c.salesPaise)}</td>
                  <td className="py-3 px-4">
                    <StatusBadge tone={c.active ? 'green' : 'neutral'} label={c.active ? 'Active' : 'Off'} />
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="min-h-[34px] px-2.5 rounded-lg border border-[#D8D3CB] hover:border-[#000000] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil size={12} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCoupon(c.code, !c.active)}
                        className="min-h-[34px] px-3 rounded-lg border border-[#D8D3CB] hover:border-[#000000] text-[12px] font-semibold cursor-pointer"
                      >
                        {c.active ? 'Turn Off' : 'Turn On'}
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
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
            onSubmit={saveCoupon}
            className="bg-white rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-6 space-y-4"
          >
            <h2 className="text-[17px] font-bold text-[#000000]">
              {editingCode ? `Edit Coupon ${editingCode}` : 'New Coupon (Code Cannot Be Reused)'}
            </h2>
            {!editingCode && (
              <>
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
              </>
            )}
            <div className="grid grid-cols-2 gap-3">
              {!editingCode && (
                <input
                  type="number"
                  placeholder={cType === 'percent' ? 'Percent (1 to 90)' : 'Amount ₹'}
                  value={cVal}
                  onChange={(e) => setCVal(e.target.value)}
                  className="h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                  required
                />
              )}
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
              {!editingCode && (
                <input
                  placeholder="Only for Mobile (optional)"
                  value={cMobile}
                  onChange={(e) => setCMobile(e.target.value)}
                  className="h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              )}
              <input
                type="number"
                placeholder="Uses Per Customer"
                value={cPerMobile}
                onChange={(e) => setCPerMobile(e.target.value)}
                className="h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <input
              placeholder="Category slugs (comma-separated, e.g. sofas, beds)"
              value={cCatSlugs}
              onChange={(e) => setCCatSlugs(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
            />
            <input
              placeholder="Product slugs (comma-separated, optional)"
              value={cProdSlugs}
              onChange={(e) => setCProdSlugs(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
            />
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
                {editingCode ? 'Save Changes' : 'Create Coupon'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
