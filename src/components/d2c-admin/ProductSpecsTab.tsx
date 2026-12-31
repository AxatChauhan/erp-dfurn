'use client';

import React, { useMemo, useState } from 'react';
import { Check, Eye, EyeOff, Palette, Plus, Search, Trash2 } from 'lucide-react';
import { PillToggle } from './AdminUIPrimitives';
import ShadePickerModal, { type ShadePickerBook } from './ShadePickerModal';
import { normalizeMasterSpecParam, type NormalizedExtraSpec } from '@/lib/d2c/spec-helpers';

export interface ProductSizeRow {
  code: string;
  label: string;
  lMm: number;
  bMm: number;
  hMm: number;
  fabricMeters?: number;
  fabricMinWidthCm?: number;
  note?: string;
}

type SpecsSubTab = 'identity' | 'shades' | 'sizes' | 'specs';

export default function ProductSpecsTab({
  name,
  setName,
  tagline,
  setTagline,
  hsnCode,
  setHsnCode,
  leadTimeText,
  setLeadTimeText,
  warrantyText,
  setWarrantyText,
  masterProductId,
  setMasterProductId,
  masterProducts,
  isBestseller,
  setIsBestseller,
  allowExtendedBooks,
  setAllowExtendedBooks,
  ownFabricSend,
  setOwnFabricSend,
  ownFabricCollect,
  setOwnFabricCollect,
  sizes,
  setSizes,
  offeredShadeCodes,
  setOfferedShadeCodes,
  books,
  shades,
  categoryMasterSpecs,
  specsValues,
  setSpecsValues,
  hiddenSpecs,
  setHiddenSpecs,
  extraSpecs,
  setExtraSpecs,
}: {
  name: string;
  setName: (v: string) => void;
  tagline: string;
  setTagline: (v: string) => void;
  hsnCode: string;
  setHsnCode: (v: string) => void;
  leadTimeText: string;
  setLeadTimeText: (v: string) => void;
  warrantyText: string;
  setWarrantyText: (v: string) => void;
  masterProductId: string;
  setMasterProductId: (v: string) => void;
  masterProducts: Array<{ id: string; code: string; name: string }>;
  isBestseller: 'yes' | 'no';
  setIsBestseller: (v: 'yes' | 'no') => void;
  allowExtendedBooks: 'yes' | 'no';
  setAllowExtendedBooks: (v: 'yes' | 'no') => void;
  ownFabricSend: 'yes' | 'no';
  setOwnFabricSend: (v: 'yes' | 'no') => void;
  ownFabricCollect: 'yes' | 'no';
  setOwnFabricCollect: (v: 'yes' | 'no') => void;
  sizes: ProductSizeRow[];
  setSizes: React.Dispatch<React.SetStateAction<ProductSizeRow[]>>;
  offeredShadeCodes: string[];
  setOfferedShadeCodes: (v: string[]) => void;
  books: ShadePickerBook[];
  shades: any[];
  categoryMasterSpecs: unknown[];
  specsValues: Record<string, string>;
  setSpecsValues: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  hiddenSpecs: string[];
  setHiddenSpecs: React.Dispatch<React.SetStateAction<string[]>>;
  extraSpecs: NormalizedExtraSpec[];
  setExtraSpecs: React.Dispatch<React.SetStateAction<NormalizedExtraSpec[]>>;
}) {
  const [sub, setSub] = useState<SpecsSubTab>('identity');
  const [shadeModalOpen, setShadeModalOpen] = useState(false);
  const [inlineBook, setInlineBook] = useState<string>(books[0]?.code || 'ALL');
  const [shadeSearch, setShadeSearch] = useState('');
  const [activeSizeIdx, setActiveSizeIdx] = useState(0);

  const normalizedMasterSpecs = useMemo(
    () =>
      (categoryMasterSpecs || [])
        .map(normalizeMasterSpecParam)
        .filter((m): m is NonNullable<ReturnType<typeof normalizeMasterSpecParam>> => Boolean(m)),
    [categoryMasterSpecs]
  );

  const shadeMap = useMemo(() => new Map(shades.map((s) => [s.code, s])), [shades]);

  const inlineFilteredShades = useMemo(() => {
    const q = shadeSearch.trim().toLowerCase();
    const list =
      inlineBook === 'ALL'
        ? books.flatMap((b) => (b.shades || []).map((s) => ({ ...s, bookName: b.name })))
        : (books.find((b) => b.code === inlineBook)?.shades || []).map((s) => ({
            ...s,
            bookName: books.find((b) => b.code === inlineBook)?.name || '',
          }));
    return list
      .filter((s) => !s.isHidden && (!q || `${s.name} ${s.code} ${s.bookName}`.toLowerCase().includes(q)))
      .slice(0, 18);
  }, [books, inlineBook, shadeSearch]);

  const pickedNamesLower = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of offeredShadeCodes) {
      const sh = shadeMap.get(c);
      if (sh) m.set(sh.name.trim().toLowerCase(), c);
    }
    return m;
  }, [offeredShadeCodes, shadeMap]);

  const toggleShade = (code: string, shadeName: string) => {
    if (offeredShadeCodes.includes(code)) {
      setOfferedShadeCodes(offeredShadeCodes.filter((c) => c !== code));
      return;
    }
    const existingOwner = pickedNamesLower.get(shadeName.trim().toLowerCase());
    if (existingOwner && existingOwner !== code) return;
    setOfferedShadeCodes([...offeredShadeCodes, code]);
  };

  const activeSize = sizes[activeSizeIdx] ?? sizes[0];

  return (
    <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-4">
      {shadeModalOpen && (
        <ShadePickerModal
          books={books}
          selectedCodes={offeredShadeCodes}
          onSave={(next) => {
            setOfferedShadeCodes(next);
            setShadeModalOpen(false);
          }}
          onClose={() => setShadeModalOpen(false)}
        />
      )}

      {/* Zero-scroll horizontal sub-step pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F0ECE4]">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['identity', 'Identity & ERP Link'],
              ['shades', `Fabric Books & Shades (${offeredShadeCodes.length})`],
              ['sizes', `Sizes L×B×H (${sizes.length})`],
              ['specs', `Specifications (${normalizedMasterSpecs.length + extraSpecs.length})`],
            ] as Array<[SpecsSubTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSub(id)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer transition-colors ${
                sub === id
                  ? 'bg-[#000000] text-white border-[#000000]'
                  : 'bg-[#FAF8F5] text-[#333333] border-[#D8D3CB] hover:border-[#000000]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {sub === 'identity' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
            <div className="md:col-span-2">
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">Display Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">HSN Code</label>
              <input
                type="text"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">Lead Time</label>
              <input
                type="text"
                value={leadTimeText}
                onChange={(e) => setLeadTimeText(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">Warranty</label>
              <input
                type="text"
                value={warrantyText}
                onChange={(e) => setWarrantyText(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            {masterProducts.length > 0 && (
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                  ERP Master Product
                </label>
                <select
                  value={masterProductId}
                  onChange={(e) => setMasterProductId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px] bg-white"
                >
                  <option value="">Not linked</option>
                  {masterProducts.map((mp) => (
                    <option key={mp.id} value={mp.id}>
                      {mp.code} · {mp.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#F0ECE4]">
            <div>
              <span className="block text-[11.5px] font-semibold text-[#333333] mb-1">Bestseller</span>
              <PillToggle
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
                value={isBestseller}
                onChange={setIsBestseller}
              />
            </div>
            <div>
              <span className="block text-[11.5px] font-semibold text-[#333333] mb-1">17 Fabric Books</span>
              <PillToggle
                options={[
                  { value: 'yes', label: 'Enabled' },
                  { value: 'no', label: 'Curated' },
                ]}
                value={allowExtendedBooks}
                onChange={setAllowExtendedBooks}
              />
            </div>
            <div>
              <span className="block text-[11.5px] font-semibold text-[#333333] mb-1">Own Fabric (Send)</span>
              <PillToggle
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
                value={ownFabricSend}
                onChange={setOwnFabricSend}
              />
            </div>
            <div>
              <span className="block text-[11.5px] font-semibold text-[#333333] mb-1">Own Fabric Pickup</span>
              <PillToggle
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
                value={ownFabricCollect}
                onChange={setOwnFabricCollect}
              />
            </div>
          </div>
        </div>
      )}

      {sub === 'shades' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
                <input
                  type="text"
                  value={shadeSearch}
                  onChange={(e) => setShadeSearch(e.target.value)}
                  placeholder="Search shades by name, code, or book..."
                  className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#D8D3CB] text-[12.5px]"
                />
              </div>
              <button
                type="button"
                onClick={() => setShadeModalOpen(true)}
                className="h-9 px-3 rounded-lg border border-[#D8D3CB] bg-[#FAF8F5] hover:border-[#000000] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Palette size={13} />
                <span>Full Book Explorer</span>
              </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                type="button"
                onClick={() => setInlineBook('ALL')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                  inlineBook === 'ALL'
                    ? 'bg-[#000000] text-white'
                    : 'bg-[#FAF8F5] border border-[#D8D3CB] text-[#333333]'
                }`}
              >
                All Books
              </button>
              {books.slice(0, 10).map((b) => (
                <button
                  key={b.code}
                  type="button"
                  onClick={() => setInlineBook(b.code)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    inlineBook === b.code
                      ? 'bg-[#000000] text-white'
                      : 'bg-[#FAF8F5] border border-[#D8D3CB] text-[#333333]'
                  }`}
                >
                  {b.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {inlineFilteredShades.map((sh) => {
                const isPicked = offeredShadeCodes.includes(sh.code);
                const dupOwner = pickedNamesLower.get(sh.name.trim().toLowerCase());
                const blocked = Boolean(dupOwner && dupOwner !== sh.code);
                return (
                  <button
                    key={sh.code}
                    type="button"
                    disabled={blocked}
                    onClick={() => toggleShade(sh.code, sh.name)}
                    className={`p-2 rounded-lg border text-left flex items-center gap-2 transition-colors ${
                      isPicked
                        ? 'bg-[#FAF8F5] border-[#000000] ring-1 ring-[#000000] cursor-pointer'
                        : blocked
                          ? 'opacity-40 border-[#E5DFD3] cursor-not-allowed'
                          : 'bg-white border-[#E5DFD3] hover:border-[#000000] cursor-pointer'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: sh.hex || '#888' }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11.5px] font-semibold text-[#000000] truncate">{sh.name}</span>
                      <span className="block text-[10px] text-[#6B7280] truncate">{sh.code}</span>
                    </span>
                    {isPicked && <Check size={12} className="text-[#000000] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-3.5 space-y-2.5">
            <div className="text-[12.5px] font-bold text-[#000000]">
              Active Product Shades ({offeredShadeCodes.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {offeredShadeCodes.map((code, idx) => {
                const sh = shadeMap.get(code);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setOfferedShadeCodes(offeredShadeCodes.filter((c) => c !== code))}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#D8D3CB] text-[11.5px] hover:border-[#E74C3C] cursor-pointer"
                    title="Click to remove"
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/15"
                      style={{ backgroundColor: sh?.hex || '#888' }}
                    />
                    <span className="font-semibold text-[#000000]">
                      {idx === 0 ? '★ ' : ''}
                      {sh?.name || code}
                    </span>
                  </button>
                );
              })}
              {offeredShadeCodes.length === 0 && (
                <p className="text-[12px] text-[#6B7280]">Pick shades on the left to populate variants.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {sub === 'sizes' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {sizes.map((sz, idx) => (
                <button
                  key={`${sz.code}-${idx}`}
                  type="button"
                  onClick={() => setActiveSizeIdx(idx)}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer ${
                    idx === activeSizeIdx
                      ? 'bg-[#000000] text-white border-[#000000]'
                      : 'bg-[#FAF8F5] text-[#333333] border-[#D8D3CB]'
                  }`}
                >
                  {sz.label} · L {sz.lMm} × B {sz.bMm} × H {sz.hMm} mm
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                setSizes((prev) => {
                  const next = [
                    ...prev,
                    {
                      code: `sz-${prev.length + 1}`,
                      label: `Size ${prev.length + 1}`,
                      lMm: 1800,
                      bMm: 900,
                      hMm: 750,
                      fabricMeters: 6,
                      fabricMinWidthCm: 140,
                    },
                  ];
                  setActiveSizeIdx(next.length - 1);
                  return next;
                })
              }
              className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} />
              <span>Add Size</span>
            </button>
          </div>

          {activeSize && (
            <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-4 grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">Code</label>
                <input
                  className="w-full h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                  value={activeSize.code}
                  onChange={(e) =>
                    setSizes((prev) =>
                      prev.map((x, i) => (i === activeSizeIdx ? { ...x, code: e.target.value } : x))
                    )
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">
                  Size Name (e.g. 4-Seater)
                </label>
                <input
                  className="w-full h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                  placeholder="e.g. 4-Seater, L-Corner"
                  value={activeSize.label}
                  onChange={(e) => {
                    const nextLabel = e.target.value;
                    setSizes((prev) =>
                      prev.map((x, i) => {
                        if (i !== activeSizeIdx) return x;
                        const autoSlug = nextLabel
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/(^-|-$)/g, '')
                          .slice(0, 24);
                        const shouldAutoCode = /^sz-\d+$/.test(x.code) || /^c\d+$/.test(x.code);
                        return {
                          ...x,
                          label: nextLabel,
                          code: shouldAutoCode && autoSlug ? autoSlug : x.code,
                        };
                      })
                    );
                  }}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">L (mm)</label>
                <input
                  type="number"
                  className="w-full h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                  value={activeSize.lMm}
                  onChange={(e) =>
                    setSizes((prev) =>
                      prev.map((x, i) => (i === activeSizeIdx ? { ...x, lMm: Number(e.target.value) } : x))
                    )
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">B (mm)</label>
                <input
                  type="number"
                  className="w-full h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                  value={activeSize.bMm}
                  onChange={(e) =>
                    setSizes((prev) =>
                      prev.map((x, i) => (i === activeSizeIdx ? { ...x, bMm: Number(e.target.value) } : x))
                    )
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">H (mm)</label>
                <input
                  type="number"
                  className="w-full h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                  value={activeSize.hMm}
                  onChange={(e) =>
                    setSizes((prev) =>
                      prev.map((x, i) => (i === activeSizeIdx ? { ...x, hMm: Number(e.target.value) } : x))
                    )
                  }
                />
              </div>
              <div className="flex gap-1.5 items-end">
                <div className="flex-1">
                  <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">Fabric (m)</label>
                  <input
                    type="number"
                    step="0.5"
                    className="w-full h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                    value={activeSize.fabricMeters ?? ''}
                    onChange={(e) =>
                      setSizes((prev) =>
                        prev.map((x, i) =>
                          i === activeSizeIdx
                            ? { ...x, fabricMeters: e.target.value ? Number(e.target.value) : undefined }
                            : x
                        )
                      )
                    }
                  />
                </div>
                {sizes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSizes((prev) => prev.filter((_, i) => i !== activeSizeIdx));
                      setActiveSizeIdx(0);
                    }}
                    className="h-9 px-2 rounded border border-[#F5B7B1] text-[#E74C3C] cursor-pointer"
                    title="Delete size"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {sub === 'specs' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12.5px] font-bold text-[#000000]">
              Category &amp; Custom Specifications
            </span>
            <button
              type="button"
              onClick={() => setExtraSpecs((prev) => [...prev, { name: '', kind: 'fixed', value: '' }])}
              className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} /> Add Extra Spec
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {normalizedMasterSpecs.map((ms) => {
              const isHidden = hiddenSpecs.includes(ms.name);
              return (
                <div
                  key={ms.name}
                  className={`flex items-center gap-2 p-2.5 rounded-lg border ${
                    isHidden ? 'bg-[#FAF8F5] border-dashed border-[#D8D3CB] opacity-60' : 'bg-[#FAF8F5] border-[#E5DFD3]'
                  }`}
                >
                  <div className="w-1/3 min-w-0">
                    <div className="text-[12px] font-semibold text-[#000000] truncate">{ms.name}</div>
                  </div>
                  <input
                    type="text"
                    disabled={isHidden}
                    value={specsValues[ms.name] ?? ms.value ?? ''}
                    onChange={(e) => setSpecsValues((prev) => ({ ...prev, [ms.name]: e.target.value }))}
                    className="flex-1 h-8 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setHiddenSpecs((prev) =>
                        isHidden ? prev.filter((k) => k !== ms.name) : [...prev, ms.name]
                      )
                    }
                    className="h-8 px-1.5 text-[#6B7280] hover:text-[#000000] cursor-pointer"
                    title={isHidden ? 'Restore spec' : 'Hide for this product'}
                  >
                    {isHidden ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              );
            })}

            {extraSpecs.map((es, idx) => (
              <div key={idx} className="flex items-center gap-2 p-2.5 rounded-lg bg-white border border-[#E5DFD3]">
                <input
                  type="text"
                  value={es.name}
                  placeholder="Label"
                  onChange={(e) =>
                    setExtraSpecs((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                  }
                  className="w-1/3 h-8 px-2 rounded border border-[#D8D3CB] text-[12px]"
                />
                <input
                  type="text"
                  value={es.value}
                  placeholder="Value"
                  onChange={(e) =>
                    setExtraSpecs((prev) => prev.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)))
                  }
                  className="flex-1 h-8 px-2 rounded border border-[#D8D3CB] text-[12px]"
                />
                <button
                  type="button"
                  onClick={() => setExtraSpecs((prev) => prev.filter((_, i) => i !== idx))}
                  className="h-8 px-1.5 text-[#E74C3C] cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
