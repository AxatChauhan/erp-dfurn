'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ChevronDown, ChevronRight, ShieldCheck, Upload } from 'lucide-react';
import { StatusBadge, formatRupeesFromPaise } from './AdminUIPrimitives';
import { isVariantPriceVerified } from '@/lib/d2c/pricing-engine';
import { detectVariantOutlierWarnings } from '@/lib/d2c/variant-warnings';
import type { ProductSizeRow } from './ProductSpecsTab';

type VariantFilter = 'all' | 'photo' | 'price' | 'ready';

export default function ProductVariantsTab({
  variants,
  sizes,
  books,
  shades,
  erpVariants,
  linkedMasterSummary,
  mainVariantKey,
  setMainVariantKey,
  currentUserId,
  canEdit,
  canApprove,
  priceEdits,
  setPriceEdits,
  onSaveVariant,
  onBulkPrice,
  onVerifyVariants,
  onUploadCutout,
  onBulkUploadCutouts,
}: {
  variants: any[];
  sizes: ProductSizeRow[];
  books: any[];
  shades: any[];
  erpVariants: Array<{ id: string; code: string; name: string; masterProductId: string }>;
  linkedMasterSummary?: {
    code: string;
    name: string;
    processCount: number;
    bomPartCount: number;
    mappedMaterialCount: number;
  } | null;
  mainVariantKey: string;
  setMainVariantKey: (v: string) => void;
  currentUserId: string;
  canEdit: boolean;
  canApprove: boolean;
  priceEdits: Record<string, { mrpInr: string; discountPct: string; erpVariantId?: string }>;
  setPriceEdits: React.Dispatch<
    React.SetStateAction<Record<string, { mrpInr: string; discountPct: string; erpVariantId?: string }>>
  >;
  onSaveVariant: (v: any) => void;
  onBulkPrice?: (sizeCode: string, mrpInr: number, discountPct: number) => void;
  onVerifyVariants: (keys: string[]) => void;
  onUploadCutout: (variantKey: string, file: File) => void;
  onBulkUploadCutouts: (files: FileList) => void;
}) {
  const [sizeFilter, setSizeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<VariantFilter>('all');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [bulkSize, setBulkSize] = useState<string>('all');
  const [bulkMrp, setBulkMrp] = useState<string>('');
  const [bulkDisc, setBulkDisc] = useState<string>('15');

  const activeVariants = useMemo(() => variants.filter((v) => v.isActive !== false), [variants]);
  const shadeByCode = useMemo(() => new Map(shades.map((s) => [s.code, s])), [shades]);
  const bookById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  const counts = useMemo(() => {
    let photos = 0;
    let verified = 0;
    let toCheck = 0;
    let noPrice = 0;
    for (const v of activeVariants) {
      if (v.cutoutImageUrl) photos++;
      if (isVariantPriceVerified(v)) verified++;
      else if (v.mrpPaise && v.mrpPaise > 0) toCheck++;
      else noPrice++;
    }
    return { total: activeVariants.length, photos, verified, toCheck, noPrice };
  }, [activeVariants]);

  const startingPaise = useMemo(() => {
    const prices = activeVariants
      .filter((v) => isVariantPriceVerified(v) && v.sellingPaise > 0)
      .map((v) => v.sellingPaise as number);
    return prices.length ? Math.min(...prices) : null;
  }, [activeVariants]);

  const pendingVerifyKeys = useMemo(
    () =>
      activeVariants
        .filter((v) => v.mrpPaise > 0 && !isVariantPriceVerified(v) && v.typedById !== currentUserId)
        .map((v) => v.variantKey),
    [activeVariants, currentUserId]
  );

  const outlierWarnings = useMemo(
    () => detectVariantOutlierWarnings(activeVariants),
    [activeVariants]
  );

  const groupedBySize = useMemo(() => {
    const sizeOrder = sizes.map((s) => s.code);
    const groups = new Map<string, any[]>();
    for (const code of sizeOrder) groups.set(code, []);
    for (const v of activeVariants) {
      const list = groups.get(v.sizeCode) ?? [];
      list.push(v);
      groups.set(v.sizeCode, list);
    }
    return Array.from(groups.entries()).filter(
      ([code, list]) => list.length > 0 && (sizeFilter === 'all' || sizeFilter === code)
    );
  }, [activeVariants, sizes, sizeFilter]);

  const matchesStatus = (v: any) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'photo') return !v.cutoutImageUrl;
    if (statusFilter === 'price') return !isVariantPriceVerified(v);
    return Boolean(v.cutoutImageUrl && isVariantPriceVerified(v));
  };

  return (
    <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-4">
      {/* Top Stats Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F0ECE4]">
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#E5DFD3] font-semibold">
            {counts.photos} of {counts.total} cutouts
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#EAF9F0] text-[#1E8449] font-semibold">
            {counts.verified} verified
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#FFF5EB] text-[#B95000] font-semibold">
            {counts.toCheck} to check
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#FAF8F5] text-[#6B7280] font-semibold">
            {counts.noPrice} unpriced
          </span>
          {startingPaise != null && (
            <span className="px-2.5 py-1 rounded-full bg-[#000000] text-white font-semibold">
              Starting from {formatRupeesFromPaise(startingPaise)} incl. GST
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <label className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Upload size={14} />
              <span>Bulk Upload Photos</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onBulkUploadCutouts(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
            </label>
          )}
          {canApprove && pendingVerifyKeys.length > 0 && (
            <button
              type="button"
              onClick={() => onVerifyVariants(pendingVerifyKeys)}
              className="h-9 px-4 rounded-lg bg-[#27AE60] hover:bg-[#219150] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck size={15} />
              <span>Verify {pendingVerifyKeys.length} to Check</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters & Main Photo Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setSizeFilter('all')}
              className={`h-8 px-3 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                sizeFilter === 'all'
                  ? 'bg-[#000000] text-white'
                  : 'bg-[#FAF8F5] border border-[#D8D3CB] text-[#333333]'
              }`}
            >
              All Sizes
            </button>
            {sizes.map((s) => (
              <button
                key={s.code}
                type="button"
                onClick={() => setSizeFilter(s.code)}
                className={`h-8 px-3 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                  sizeFilter === s.code
                    ? 'bg-[#000000] text-white'
                    : 'bg-[#FAF8F5] border border-[#D8D3CB] text-[#333333]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1">
            {(
              [
                ['all', 'All'],
                ['photo', 'Needs Photo'],
                ['price', 'Needs Price/Check'],
                ['ready', 'Ready'],
              ] as Array<[VariantFilter, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStatusFilter(k)}
                className={`h-8 px-3 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                  statusFilter === k
                    ? 'bg-[#000000] text-white'
                    : 'bg-white border border-[#D8D3CB] text-[#333333]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-[12px] font-semibold text-[#333333]">Main Hero Variant:</label>
          <select
            value={mainVariantKey}
            onChange={(e) => setMainVariantKey(e.target.value)}
            className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[12px] bg-white"
          >
            <option value="">Select main variant...</option>
            {activeVariants.map((v) => (
              <option key={v.variantKey} value={v.variantKey}>
                {v.sizeLabel} · {v.shadeName} ({v.variantKey})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick Bulk Price Bar + ERP BOM Strip */}
      {canEdit && onBulkPrice && activeVariants.length > 0 && (
        <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5 text-[12px]">
          <span className="font-bold text-[#000000]">1-Click Bulk Price:</span>
          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
            <select
              value={bulkSize}
              onChange={(e) => setBulkSize(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-[#D8D3CB] bg-white text-[12px]"
            >
              <option value="all">All Sizes ({activeVariants.length})</option>
              {sizes.map((s) => (
                <option key={s.code} value={s.code}>{s.label}</option>
              ))}
            </select>
            <div className="relative">
              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#6B7280]">₹</span>
              <input
                type="number"
                min={100}
                value={bulkMrp}
                onChange={(e) => setBulkMrp(e.target.value)}
                placeholder="MRP (₹)"
                aria-label="Bulk MRP in Rupees"
                className="w-28 h-8 pl-5 pr-2.5 rounded-lg border border-[#D8D3CB] bg-white text-[12px]"
              />
            </div>
            <div className="relative">
              <input
                type="number"
                min={0}
                max={90}
                value={bulkDisc}
                onChange={(e) => setBulkDisc(e.target.value)}
                placeholder="0"
                aria-label="Bulk Discount percent"
                className="w-24 h-8 pl-2.5 pr-9 rounded-lg border border-[#D8D3CB] bg-white text-[12px]"
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#6B7280]">% off</span>
            </div>
            <button
              type="button"
              disabled={!(Number(bulkMrp) > 0)}
              onClick={() => {
                onBulkPrice(bulkSize, Number(bulkMrp), Number(bulkDisc || 0));
                setBulkMrp('');
              }}
              className="h-8 px-3.5 rounded-lg bg-[#FF7700] disabled:opacity-40 text-white text-[12px] font-semibold cursor-pointer"
            >
              Apply to Shades
            </button>
          </div>
        </div>
      )}

      <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div>
          <span className="font-bold text-[#000000]">ERP Factory BOM &amp; Processes: </span>
          {linkedMasterSummary ? (
            <span className="text-[#333333]">
              {linkedMasterSummary.code} ({linkedMasterSummary.name}) · {linkedMasterSummary.processCount} processes · {linkedMasterSummary.mappedMaterialCount}/{linkedMasterSummary.bomPartCount} mapped raw materials
            </span>
          ) : (
            <span className="text-[#E74C3C] font-semibold">
              No Master ERP Product linked yet (select one in Tab 1 for automatic order BOM explosion).
            </span>
          )}
        </div>
        <Link href="/products" target="_blank" className="font-semibold text-[#FF7700] underline">
          Open ERP Product Config ↗
        </Link>
      </div>

      {/* Collapsible Size Groups Table */}
      <div className="overflow-x-auto border border-[#E5DFD3] rounded-xl">
        <table className="w-full text-left text-[12.5px]">
          <thead>
            <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[#6B7280] text-[11px] uppercase tracking-wider">
              <th className="py-2.5 px-3">Photo</th>
              <th className="py-2.5 px-3">Variant / SKU</th>
              <th className="py-2.5 px-3">Fabric Rate &amp; ERP Variant</th>
              <th className="py-2.5 px-3">MRP (₹)</th>
              <th className="py-2.5 px-3">Disc %</th>
              <th className="py-2.5 px-3">Selling</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>

          {groupedBySize.map(([sizeCode, list]) => {
            const sizeMeta = sizes.find((s) => s.code === sizeCode);
            const isClosed = Boolean(collapsed[sizeCode]);
            const visibleRows = list.filter(matchesStatus);
            const sizeVerifiedCount = list.filter((v) => isVariantPriceVerified(v)).length;

            return (
              <tbody key={sizeCode} className="divide-y divide-[#F0ECE4]">
                <tr className="bg-[#F4F3ED] border-y border-[#D8D3CB]">
                  <td colSpan={8} className="py-2.5 px-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setCollapsed((p) => ({ ...p, [sizeCode]: !p[sizeCode] }))}
                        className="inline-flex items-center gap-1.5 font-bold text-[#000000] text-[13px] cursor-pointer"
                      >
                        {isClosed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                        <span>{sizeMeta?.label || sizeCode}</span>
                        <span className="font-normal text-[#6B7280] text-[12px]">
                          · {list.length} variants · {sizeVerifiedCount} verified
                        </span>
                      </button>
                      {sizeMeta && (
                        <span className="text-[12px] text-[#333333]">
                          L {sizeMeta.lMm} × B {sizeMeta.bMm} × H {sizeMeta.hMm} mm
                          {sizeMeta.fabricMeters ? ` · Fabric ${sizeMeta.fabricMeters} m` : ''}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>

                {!isClosed &&
                  visibleRows.map((v) => {
                    const verified = isVariantPriceVerified(v);
                    const shade = v.shadeCode ? shadeByCode.get(v.shadeCode) : null;
                    const book = shade ? bookById.get(shade.fabricBookId) : null;
                    const edit = priceEdits[v.variantKey] ?? {
                      mrpInr: v.mrpPaise ? String(Math.round(v.mrpPaise / 100)) : '',
                      discountPct: String(v.discountPct ?? 0),
                      erpVariantId: v.erpVariantId || '',
                    };
                    const mineTyped = v.typedById === currentUserId;

                    return (
                      <tr key={v.id} className={verified ? 'bg-[#EAF9F0]/35' : ''}>
                        <td className="py-2.5 px-3">
                          <label className="w-11 h-11 rounded border border-[#D8D3CB] bg-[#FAF8F5] flex items-center justify-center overflow-hidden cursor-pointer">
                            {v.cutoutImageUrl ? (
                              <img
                                src={v.cutoutImageUrl}
                                alt={v.variantKey}
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <Upload size={14} className="text-[#6B7280]" />
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) onUploadCutout(v.variantKey, f);
                              }}
                            />
                          </label>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5 font-bold text-[#000000]">
                            {shade && (
                              <span
                                className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: shade.hex || '#888' }}
                              />
                            )}
                            <span>{v.shadeName}</span>
                          </div>
                          <div className="text-[11px] text-[#6B7280]">{v.sku}</div>
                        </td>
                        <td className="py-2.5 px-3 space-y-1">
                          {book ? (
                            <div className="text-[11px] text-[#6B7280]">
                              {book.name} · B2B ₹{book.b2bRateInr}/m
                            </div>
                          ) : (
                            <div className="text-[11px] text-[#6B7280]">Customer fabric</div>
                          )}
                          <select
                            value={edit.erpVariantId ?? v.erpVariantId ?? ''}
                            onChange={(e) =>
                              setPriceEdits((prev) => ({
                                ...prev,
                                [v.variantKey]: { ...edit, erpVariantId: e.target.value },
                              }))
                            }
                            className="h-7 px-2 rounded border border-[#D8D3CB] bg-white text-[11px] max-w-[170px]"
                          >
                            <option value="">Link ERP BOM Variant...</option>
                            {erpVariants.map((ev) => (
                              <option key={ev.id} value={ev.id}>
                                {ev.code} · {ev.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            value={edit.mrpInr}
                            onChange={(e) =>
                              setPriceEdits((prev) => ({
                                ...prev,
                                [v.variantKey]: { ...edit, mrpInr: e.target.value },
                              }))
                            }
                            className="w-24 h-8 px-2 rounded border border-[#D8D3CB] text-[12.5px]"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={0}
                            max={90}
                            value={edit.discountPct}
                            onChange={(e) =>
                              setPriceEdits((prev) => ({
                                ...prev,
                                [v.variantKey]: { ...edit, discountPct: e.target.value },
                              }))
                            }
                            className="w-16 h-8 px-2 rounded border border-[#D8D3CB] text-[12.5px]"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#000000]">
                          {v.sellingPaise ? formatRupeesFromPaise(v.sellingPaise) : '–'}
                        </td>
                        <td className="py-2.5 px-3">
                          {verified ? (
                            <StatusBadge tone="green" label={`Verified · ${v.checkedByName || 'Staff'}`} />
                          ) : (
                            <StatusBadge tone="orange" label="Needs Check" />
                          )}
                          {outlierWarnings[v.variantKey] && (
                            <div
                              title={outlierWarnings[v.variantKey]}
                              className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#E74C3C]"
                            >
                              <AlertTriangle size={11} />
                              <span>Looks off</span>
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1.5">
                          {priceEdits[v.variantKey] && canEdit && (
                            <button
                              type="button"
                              onClick={() => onSaveVariant(v)}
                              className="h-7 px-2.5 rounded bg-[#000000] text-white text-[11.5px] font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                          )}
                          {!verified && canApprove && v.mrpPaise > 0 && (
                            <button
                              type="button"
                              disabled={mineTyped}
                              title={mineTyped ? 'Another staff member must verify prices you typed.' : undefined}
                              onClick={() => onVerifyVariants([v.variantKey])}
                              className="h-7 px-2.5 rounded bg-[#27AE60] disabled:opacity-40 text-white text-[11.5px] font-semibold cursor-pointer"
                            >
                              Verify
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            );
          })}
        </table>
      </div>
    </div>
  );
}
