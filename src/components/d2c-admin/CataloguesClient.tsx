'use client';

import React, { useMemo, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import {
  BlockingSaveOverlay,
  D2cAdminHeader,
  PillToggle,
  StatusBadge,
} from './AdminUIPrimitives';

export default function CataloguesClient({
  initialBooks,
  usageByShade,
  canEdit,
}: {
  initialBooks: any[];
  usageByShade: Record<string, string[]>;
  canEdit: boolean;
}) {
  const [books, setBooks] = useState(initialBooks);
  const [selectedBookId, setSelectedBookId] = useState<string>(initialBooks[0]?.id || '');
  const [tierEdit, setTierEdit] = useState('');
  const [surchargeEdit, setSurchargeEdit] = useState('');
  const [saving, setSaving] = useState(false);

  const activeBook = useMemo(
    () => books.find((b) => b.id === selectedBookId) ?? books[0],
    [books, selectedBookId]
  );

  const selectBook = (b: any) => {
    setSelectedBookId(b.id);
    setTierEdit(b.tier);
    setSurchargeEdit(String(Math.round((b.tierSurchargePaise || 0) / 100)));
  };

  const toggleShade = async (code: string, nextHidden: boolean) => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/catalogues', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'shade', code, isHidden: nextHidden }),
      });
      if (!res.ok) {
        toast.error('Could not update shade.');
        return;
      }
      setBooks((prev) =>
        prev.map((b) => ({
          ...b,
          shades: b.shades.map((s: any) => (s.code === code ? { ...s, isHidden: nextHidden } : s)),
        }))
      );
      toast.success(nextHidden ? `Hidden ${code}` : `Shown ${code}`);
    } finally {
      setSaving(false);
    }
  };

  const saveBookRates = async () => {
    if (!activeBook) return;
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/catalogues', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'book',
          id: activeBook.id,
          tier: tierEdit || activeBook.tier,
          tierSurchargeInr: surchargeEdit !== '' ? Number(surchargeEdit) : Math.round(activeBook.tierSurchargePaise / 100),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not update fabric book.');
        return;
      }
      setBooks((prev) => prev.map((b) => (b.id === activeBook.id ? { ...b, ...data.book } : b)));
      toast.success(`Updated ${activeBook.code} tier surcharge.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="Master Fabric & Finish Books"
        subtitle="Immutable shade codes shared across D2C & ERP. Hide shades without deleting historical orders."
        infoText="Shade codes (e.g. NOVEL-07) are permanent. Hiding a shade removes it from new buyers while preserving old orders."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <aside className="lg:col-span-3 bg-white border border-[#E5DFD3] rounded-xl p-3 space-y-1 h-fit">
          {books.map((b) => {
            const active = activeBook?.id === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => selectBook(b)}
                className={`w-full px-3 py-2.5 rounded-lg text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active ? 'bg-[#000000] text-white' : 'hover:bg-[#FAF8F5] text-[#333333]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold truncate">{b.name}</div>
                  <div className={`text-[11px] ${active ? 'text-white/75' : 'text-[#6B7280]'}`}>
                    {b.code} · {b.tier}
                  </div>
                </div>
                <span className="text-[11.5px] font-semibold shrink-0">{b.shades.length}</span>
              </button>
            );
          })}
        </aside>

        {activeBook && (
          <section className="lg:col-span-9 space-y-4">
            <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-4 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-[18px] font-bold text-[#000000]">
                  {activeBook.name} ({activeBook.code})
                </h2>
                <p className="text-[12px] text-[#6B7280]">
                  {activeBook.materialFamily} · Supplier: {activeBook.supplierName || 'Internal'} · B2B ₹{activeBook.b2bRateInr}/m · MRP ₹{activeBook.mrpRateInr}/m
                </p>
              </div>
              {canEdit && (
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <span className="block text-[11px] font-semibold text-[#333333] mb-1">Book Tier</span>
                    <PillToggle
                      options={[
                        { value: 'Standard', label: 'Standard' },
                        { value: 'Premium', label: 'Premium' },
                        { value: 'Ultra Premium', label: 'Ultra Premium' },
                      ]}
                      value={tierEdit || activeBook.tier}
                      onChange={setTierEdit}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#333333] mb-1">
                      Tier Surcharge (₹)
                    </label>
                    <input
                      type="number"
                      value={surchargeEdit !== '' ? surchargeEdit : String(Math.round((activeBook.tierSurchargePaise || 0) / 100))}
                      onChange={(e) => setSurchargeEdit(e.target.value)}
                      className="w-28 h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={saveBookRates}
                    className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12.5px] font-semibold cursor-pointer"
                  >
                    Save Book
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {activeBook.shades.map((sh: any) => {
                const usedIn = usageByShade[sh.code] || [];
                return (
                  <div
                    key={sh.code}
                    className={`bg-white border border-[#E5DFD3] rounded-xl p-3 space-y-2 ${
                      sh.isHidden ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-9 h-9 rounded-lg border border-black/15 shrink-0 bg-cover bg-center"
                        style={{
                          backgroundColor: sh.hex,
                          ...(sh.swatchImageUrl ? { backgroundImage: `url(${sh.swatchImageUrl})` } : {}),
                        }}
                      />
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[#000000] truncate">{sh.name}</div>
                        <div className="text-[11px] text-[#6B7280]">{sh.code}</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <StatusBadge
                        tone={sh.isHidden ? 'red' : 'green'}
                        label={usedIn.length ? `Used in ${usedIn.length}` : sh.isHidden ? 'Hidden' : 'Visible'}
                      />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => toggleShade(sh.code, !sh.isHidden)}
                          className="h-7 px-2.5 rounded-lg border border-[#D8D3CB] hover:border-[#000000] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {sh.isHidden ? <Eye size={12} /> : <EyeOff size={12} />}
                          <span>{sh.isHidden ? 'Show' : 'Hide'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
