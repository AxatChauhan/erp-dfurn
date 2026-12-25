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

export default function PromotionsClient({
  initialCoupons,
  initialSets,
  products,
  canEdit,
}: {
  initialCoupons: any[];
  initialSets: any[];
  products: Array<{ slug: string; name: string }>;
  canEdit: boolean;
}) {
  const [tab, setTab] = useState<'coupons' | 'sets'>('coupons');
  const [coupons, setCoupons] = useState(initialCoupons);
  const [sets, setSets] = useState(initialSets);
  const [saving, setSaving] = useState(false);

  const [couponModal, setCouponModal] = useState(false);
  const [cCode, setCCode] = useState('');
  const [cType, setCType] = useState<'percent' | 'flat'>('percent');
  const [cVal, setCVal] = useState('10');
  const [cMin, setCMin] = useState('0');
  const [cMobile, setCMobile] = useState('');
  const [cNote, setCNote] = useState('');

  const [setModal, setSetModal] = useState(false);
  const [sName, setSName] = useState('');
  const [sPct, setSPct] = useState('5');
  const [sPiece1, setSPiece1] = useState(products[0]?.slug || '');
  const [sPiece2, setSPiece2] = useState(products[1]?.slug || products[0]?.slug || '');

  const reload = async () => {
    const res = await fetch('/api/d2c-admin/promotions');
    const data = await res.json();
    if (data.ok) {
      setCoupons(data.coupons);
      setSets(data.sets);
    }
  };

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/promotions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'coupon',
          code: cCode,
          discountType: cType,
          pct: cType === 'percent' ? Number(cVal) : undefined,
          offInr: cType === 'flat' ? Number(cVal) : undefined,
          minOrderInr: Number(cMin),
          mobile: cMobile.trim() || undefined,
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
      toast.success(`Coupon ${data.coupon.code} created.`);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const createSet = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/promotions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'set',
          name: sName,
          discountType: 'percent',
          discountPct: Number(sPct),
          pieces: [
            { slug: sPiece1, qty: 1 },
            { slug: sPiece2, qty: 1 },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not create set.');
        return;
      }
      setSetModal(false);
      setSName('');
      toast.success(`Room set ${data.set.name} created.`);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const toggleItem = async (kind: 'coupon' | 'set', key: string, active: boolean) => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/promotions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(kind === 'coupon' ? { kind, code: key, active } : { kind, id: key, active }),
      });
      if (res.ok) {
        toast.success('Updated.');
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="Coupons & Curated Room Sets"
        subtitle="Coupons and sets never stack: checkout automatically gives buyers whichever saves more."
        actions={
          canEdit ? (
            <button
              type="button"
              onClick={() => (tab === 'coupons' ? setCouponModal(true) : setSetModal(true))}
              className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} />
              <span>{tab === 'coupons' ? 'New Coupon' : 'New Room Set'}</span>
            </button>
          ) : null
        }
      />

      <PillToggle
        options={[
          { value: 'coupons', label: `Coupons (${coupons.length})` },
          { value: 'sets', label: `Room Sets (${sets.length})` },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'coupons' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl overflow-hidden">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Discount</th>
                <th className="py-3 px-4">Scope</th>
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
                    {c.note && <div className="text-[11.5px] text-[#6B7280]">{c.note}</div>}
                  </td>
                  <td className="py-3 px-4">
                    {c.discountType === 'percent' ? `${c.pct}% off` : `${formatRupeesFromPaise(c.offPaise)} off`}
                  </td>
                  <td className="py-3 px-4">{c.mobile ? `Mobile ${c.mobile}` : 'Anyone'}</td>
                  <td className="py-3 px-4">{c.uses}</td>
                  <td className="py-3 px-4">{formatRupeesFromPaise(c.salesPaise)}</td>
                  <td className="py-3 px-4">
                    <StatusBadge tone={c.active ? 'green' : 'neutral'} label={c.active ? 'Active' : 'Off'} />
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleItem('coupon', c.code, !c.active)}
                        className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold cursor-pointer"
                      >
                        {c.active ? 'Turn Off' : 'Turn On'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'sets' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl overflow-hidden">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
                <th className="py-3 px-4">Set Name</th>
                <th className="py-3 px-4">Pieces</th>
                <th className="py-3 px-4">Discount</th>
                <th className="py-3 px-4">Status</th>
                {canEdit && <th className="py-3 px-4 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE4]">
              {sets.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#000000]">{s.name}</div>
                    <div className="text-[11.5px] text-[#6B7280]">/showcase/sets/{s.slug}</div>
                  </td>
                  <td className="py-3 px-4 text-[12px] text-[#333333]">
                    {Array.isArray(s.piecesJson) ? s.piecesJson.map((p: any) => p.slug).join(' · ') : '–'}
                  </td>
                  <td className="py-3 px-4">
                    {s.discountType === 'percent' ? `${s.discountPct}% off` : formatRupeesFromPaise(s.discountOffPaise)}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge tone={s.active ? 'green' : 'neutral'} label={s.active ? 'Live' : 'Off'} />
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleItem('set', s.id, !s.active)}
                        className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold cursor-pointer"
                      >
                        {s.active ? 'Turn Off' : 'Turn On'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {couponModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={createCoupon} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-[17px] font-bold">New Coupon (Code Permanent)</h2>
            <input
              placeholder="Code (e.g. WELCOME10)"
              value={cCode}
              onChange={(e) => setCCode(e.target.value.toUpperCase())}
              className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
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
                placeholder={cType === 'percent' ? 'Percent (1-90)' : 'Amount ₹'}
                value={cVal}
                onChange={(e) => setCVal(e.target.value)}
                className="h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                required
              />
              <input
                type="number"
                placeholder="Min Order ₹"
                value={cMin}
                onChange={(e) => setCMin(e.target.value)}
                className="h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <input
              placeholder="Restrict to Mobile (optional)"
              value={cMobile}
              onChange={(e) => setCMobile(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
            />
            <input
              placeholder="Internal Note"
              value={cNote}
              onChange={(e) => setCNote(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCouponModal(false)} className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer">Create</button>
            </div>
          </form>
        </div>
      )}

      {setModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={createSet} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-[17px] font-bold">New Room Set (2 to 6 Pieces)</h2>
            <input
              placeholder="Set Name"
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              required
            />
            <input
              type="number"
              placeholder="Discount %"
              value={sPct}
              onChange={(e) => setSPct(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              required
            />
            <select value={sPiece1} onChange={(e) => setSPiece1(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]">
              {products.map((p) => (
                <option key={p.slug} value={p.slug}>{p.name}</option>
              ))}
            </select>
            <select value={sPiece2} onChange={(e) => setSPiece2(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]">
              {products.map((p) => (
                <option key={p.slug} value={p.slug}>{p.name}</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSetModal(false)} className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer">Create Set</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
