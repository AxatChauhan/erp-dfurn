'use client';

import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Palette, Plus, Trash2 } from 'lucide-react';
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
  const [shadeModalOpen, setShadeModalOpen] = useState(false);

  const normalizedMasterSpecs = useMemo(
    () =>
      (categoryMasterSpecs || [])
        .map(normalizeMasterSpecParam)
        .filter((m): m is NonNullable<ReturnType<typeof normalizeMasterSpecParam>> => Boolean(m)),
    [categoryMasterSpecs]
  );

  const shadeMap = useMemo(() => new Map(shades.map((s) => [s.code, s])), [shades]);

  const groupedOfferedShades = useMemo(() => {
    const groups = new Map<string, Array<{ code: string; name: string; hex: string }>>();
    const bookById = new Map(books.map((b) => [b.id, b]));
    for (const code of offeredShadeCodes) {
      const sh = shadeMap.get(code);
      if (!sh || sh.isHidden) continue;
      const book = bookById.get(sh.fabricBookId);
      const label = book ? `${book.materialFamily} › ${book.name} (${book.tier})` : 'Master Catalogue';
      const arr = groups.get(label) ?? [];
      arr.push({ code: sh.code, name: sh.name, hex: sh.hex });
      groups.set(label, arr);
    }
    return Array.from(groups.entries());
  }, [offeredShadeCodes, shadeMap, books]);

  return (
    <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-6">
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

      {/* Identity & ERP Master Link */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
              Linked ERP Master Product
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

      {/* 3-Step Fabric Chain & Flags */}
      <div className="space-y-4 pt-4 border-t border-[#E5DFD3]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-[#000000]">
              Fabric Chain &amp; Offered Shades ({offeredShadeCodes.length})
            </h2>
            <p className="text-[12px] text-[#6B7280]">
              Fabric Types → Approved Shade Cards → Own Fabric. Saving automatically syncs your Variant Matrix.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShadeModalOpen(true)}
            className="h-9 px-4 rounded-lg bg-[#000000] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Palette size={14} />
            <span>Change Shades ({offeredShadeCodes.length})</span>
          </button>
        </div>

        {groupedOfferedShades.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#FAF8F5] border border-dashed border-[#D8D3CB] text-[12.5px] text-[#6B7280]">
            No studio shades selected yet. Click &quot;Change Shades&quot; to pick from approved Fabric Books.
          </div>
        ) : (
          <div className="space-y-3">
            {groupedOfferedShades.map(([groupLabel, list]) => (
              <div key={groupLabel} className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] space-y-2">
                <div className="text-[11.5px] font-bold uppercase tracking-wider text-[#333333]">
                  {groupLabel}
                </div>
                <div className="flex flex-wrap gap-2">
                  {list.map((sh) => (
                    <span
                      key={sh.code}
                      className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#D8D3CB] text-[12px]"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: sh.hex || '#888' }}
                      />
                      <span className="font-semibold text-[#000000]">{sh.name}</span>
                      <span className="text-[#6B7280]">{sh.code}</span>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          <div>
            <span className="block text-[12px] font-semibold text-[#333333] mb-1.5">Featured Bestseller</span>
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
            <span className="block text-[12px] font-semibold text-[#333333] mb-1.5">Extended Fabric Books</span>
            <PillToggle
              options={[
                { value: 'yes', label: 'Enabled' },
                { value: 'no', label: 'Curated Only' },
              ]}
              value={allowExtendedBooks}
              onChange={setAllowExtendedBooks}
            />
          </div>
          <div>
            <span className="block text-[12px] font-semibold text-[#333333] mb-1.5">Own Fabric (Send)</span>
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
            <span className="block text-[12px] font-semibold text-[#333333] mb-1.5">Own Fabric (Collect)</span>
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

      {/* Sizes Matrix (L x B x H mm + Fabric Meters) */}
      <div className="space-y-3 pt-4 border-t border-[#E5DFD3]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-bold text-[#000000]">
              Sizes &amp; Dimensions (L × B × H mm)
            </h2>
            <p className="text-[12px] text-[#6B7280]">
              Fabric meters per unit drives raw-material BOM checks and own-fabric customer guidance.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setSizes((prev) => [
                ...prev,
                {
                  code: `sz-${prev.length + 1}`,
                  label: 'New Size',
                  lMm: 1800,
                  bMm: 900,
                  hMm: 750,
                  fabricMeters: 6,
                  fabricMinWidthCm: 140,
                },
              ])
            }
            className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus size={13} />
            <span>Add Size</span>
          </button>
        </div>

        <div className="space-y-2">
          <div className="grid grid-cols-12 gap-2 px-2.5 text-[10.5px] font-bold uppercase tracking-wider text-[#6B7280]">
            <div className="col-span-2">Code</div>
            <div className="col-span-2">Label</div>
            <div className="col-span-2">L (mm)</div>
            <div className="col-span-2">B (mm)</div>
            <div className="col-span-1">H (mm)</div>
            <div className="col-span-2">Fabric (m)</div>
            <div className="col-span-1 text-right">Del</div>
          </div>
          {sizes.map((sz, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#FAF8F5] p-2.5 rounded-lg">
              <input
                className="col-span-2 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                value={sz.code}
                placeholder="3s"
                onChange={(e) =>
                  setSizes((prev) => prev.map((x, i) => (i === idx ? { ...x, code: e.target.value } : x)))
                }
              />
              <input
                className="col-span-2 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                value={sz.label}
                placeholder="3-Seater"
                onChange={(e) =>
                  setSizes((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                }
              />
              <input
                type="number"
                className="col-span-2 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                value={sz.lMm}
                onChange={(e) =>
                  setSizes((prev) => prev.map((x, i) => (i === idx ? { ...x, lMm: Number(e.target.value) } : x)))
                }
              />
              <input
                type="number"
                className="col-span-2 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                value={sz.bMm}
                onChange={(e) =>
                  setSizes((prev) => prev.map((x, i) => (i === idx ? { ...x, bMm: Number(e.target.value) } : x)))
                }
              />
              <input
                type="number"
                className="col-span-1 h-9 px-2 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                value={sz.hMm}
                onChange={(e) =>
                  setSizes((prev) => prev.map((x, i) => (i === idx ? { ...x, hMm: Number(e.target.value) } : x)))
                }
              />
              <input
                type="number"
                step="0.1"
                className="col-span-2 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                value={sz.fabricMeters ?? ''}
                placeholder="e.g. 8"
                onChange={(e) =>
                  setSizes((prev) =>
                    prev.map((x, i) =>
                      i === idx
                        ? { ...x, fabricMeters: e.target.value ? Number(e.target.value) : undefined }
                        : x
                    )
                  )
                }
              />
              <button
                type="button"
                onClick={() => setSizes((prev) => prev.filter((_, i) => i !== idx))}
                className="col-span-1 h-9 flex items-center justify-center text-[#E74C3C] cursor-pointer"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Category Master Specs + Extra Product Specs */}
      <div className="space-y-3 pt-4 border-t border-[#E5DFD3]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-bold text-[#000000]">Architectural Specifications</h2>
            <p className="text-[12px] text-[#6B7280]">
              Inherited from category master specifications. Hide irrelevant rows or add custom rows for this piece.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExtraSpecs((prev) => [...prev, { name: '', kind: 'fixed', value: '' }])}
            className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus size={13} />
            <span>Add Extra Spec</span>
          </button>
        </div>

        {normalizedMasterSpecs.length > 0 && (
          <div className="space-y-2">
            {normalizedMasterSpecs.map((ms) => {
              const isHidden = hiddenSpecs.includes(ms.name);
              return (
                <div
                  key={ms.name}
                  className={`grid grid-cols-12 gap-3 items-center p-2.5 rounded-lg border ${
                    isHidden ? 'bg-[#FAF8F5] border-dashed border-[#D8D3CB] opacity-60' : 'bg-[#FAF8F5] border-[#E5DFD3]'
                  }`}
                >
                  <div className="col-span-4">
                    <div className="text-[12.5px] font-semibold text-[#000000]">{ms.name}</div>
                    <div className="text-[10.5px] text-[#6B7280]">Master Spec</div>
                  </div>
                  <input
                    type="text"
                    disabled={isHidden}
                    value={specsValues[ms.name] ?? ms.value ?? ''}
                    onChange={(e) =>
                      setSpecsValues((prev) => ({ ...prev, [ms.name]: e.target.value }))
                    }
                    className="col-span-7 h-9 px-3 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setHiddenSpecs((prev) =>
                        isHidden ? prev.filter((k) => k !== ms.name) : [...prev, ms.name]
                      )
                    }
                    className="col-span-1 h-9 flex items-center justify-center text-[#6B7280] hover:text-[#000000] cursor-pointer"
                    title={isHidden ? 'Restore spec' : 'Hide for this product'}
                  >
                    {isHidden ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {extraSpecs.map((es, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-3 items-center p-2.5 rounded-lg bg-white border border-[#E5DFD3]">
            <input
              type="text"
              value={es.name}
              placeholder="Specification Label"
              onChange={(e) =>
                setExtraSpecs((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
              }
              className="col-span-4 h-9 px-3 rounded border border-[#D8D3CB] text-[12.5px]"
            />
            <input
              type="text"
              value={es.value}
              placeholder="Value"
              onChange={(e) =>
                setExtraSpecs((prev) => prev.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)))
              }
              className="col-span-7 h-9 px-3 rounded border border-[#D8D3CB] text-[12.5px]"
            />
            <button
              type="button"
              onClick={() => setExtraSpecs((prev) => prev.filter((_, i) => i !== idx))}
              className="col-span-1 h-9 flex items-center justify-center text-[#E74C3C] cursor-pointer"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
