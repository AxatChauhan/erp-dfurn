'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { BlockingSaveOverlay, D2cAdminHeader, PillToggle } from './AdminUIPrimitives';

interface SpecParam {
  name: string;
  kind: 'custom' | 'fixed';
  source?: 'values' | 'catalogue';
  cardCategory?: 'fabric' | 'powder-coat';
  catalogues?: string[];
  ownFabric?: boolean;
  value?: string;
  values?: string[];
}

interface CollectRegion {
  name: string;
  pincodes: string[];
}

interface BookOption {
  code: string;
  name: string;
  cardCategory: string;
  tier: string;
  isActive: boolean;
}

export default function CategorySpecsClient({
  category,
  books = [],
  canEdit,
}: {
  category: {
    id: string;
    slug: string;
    name: string;
    hsnCode: string;
    space: { name: string };
    masterSpecsJson: unknown;
    collectRegionsJson?: unknown;
  };
  books?: BookOption[];
  canEdit: boolean;
}) {
  const [hsnCode, setHsnCode] = useState(category.hsnCode);
  const [params, setParams] = useState<SpecParam[]>(
    Array.isArray(category.masterSpecsJson) ? (category.masterSpecsJson as SpecParam[]) : []
  );
  const [collectRegions, setCollectRegions] = useState<CollectRegion[]>(
    Array.isArray(category.collectRegionsJson) ? (category.collectRegionsJson as CollectRegion[]) : []
  );
  const [saving, setSaving] = useState(false);

  const moveParam = (from: number, to: number) => {
    if (to < 0 || to >= params.length) return;
    const copy = [...params];
    const [picked] = copy.splice(from, 1);
    copy.splice(to, 0, picked);
    setParams(copy);
  };

  const toggleCatalogueInRow = (rowIdx: number, bookCode: string) => {
    setParams((prev) =>
      prev.map((row, idx) => {
        if (idx !== rowIdx) return row;
        const current = row.catalogues || [];
        const exists = current.includes(bookCode);
        return {
          ...row,
          catalogues: exists ? current.filter((c) => c !== bookCode) : [...current, bookCode],
        };
      })
    );
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/categories', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'category',
          id: category.id,
          hsnCode: hsnCode.trim(),
          masterSpecsJson: params,
          collectRegionsJson: collectRegions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not save Master Specs.');
        return;
      }
      toast.success('Master specifications saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title={`${category.name} · Master Specifications`}
        subtitle={`${category.space.name} · Controls inherited specification rows, catalogue options, own-fabric collection, and HSN code`}
        actions={
          canEdit ? (
            <button
              type="button"
              onClick={save}
              className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold cursor-pointer"
            >
              Save Master Specs
            </button>
          ) : null
        }
      />

      <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-5">
        <div className="max-w-xs">
          <label className="block text-[12px] font-semibold text-[#333333] mb-1">Category HSN Code</label>
          <input
            type="text"
            value={hsnCode}
            onChange={(e) => setHsnCode(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
          />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#E5DFD3]">
          <h2 className="text-[14px] font-bold text-[#000000]">Specification Rows ({params.length})</h2>
          {canEdit && (
            <button
              type="button"
              onClick={() =>
                setParams((prev) => [...prev, { name: 'Frame Material', kind: 'fixed', source: 'values', value: '' }])
              }
              className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} />
              <span>Add Row</span>
            </button>
          )}
        </div>

        <div className="space-y-3">
          {params.map((row, idx) => {
            const matchingBooks = books.filter(
              (b) => !row.cardCategory || b.cardCategory === row.cardCategory
            );
            return (
              <div key={idx} className="bg-[#FAF8F5] border border-[#E5DFD3] p-3.5 rounded-xl space-y-3">
                <div className="grid grid-cols-12 gap-2.5 items-center">
                  <div className="col-span-1 flex items-center gap-1 text-[11px] font-bold text-[#6B7280]">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveParam(idx, idx - 1)}
                      className="p-0.5 hover:text-[#000000] disabled:opacity-30 cursor-pointer"
                      title="Move up"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === params.length - 1}
                      onClick={() => moveParam(idx, idx + 1)}
                      className="p-0.5 hover:text-[#000000] disabled:opacity-30 cursor-pointer"
                      title="Move down"
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>
                  <input
                    className="col-span-4 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[13px] font-semibold"
                    value={row.name}
                    placeholder="Spec Name"
                    onChange={(e) =>
                      setParams((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                    }
                  />
                  <div className="col-span-3">
                    <PillToggle
                      options={[
                        { value: 'fixed', label: 'Fixed' },
                        { value: 'custom', label: 'Custom' },
                      ]}
                      value={row.kind}
                      onChange={(k) =>
                        setParams((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, kind: k, source: k === 'custom' ? x.source || 'values' : undefined } : x
                          )
                        )
                      }
                    />
                  </div>
                  <div className="col-span-3">
                    {row.kind === 'custom' ? (
                      <PillToggle
                        options={[
                          { value: 'values', label: 'Values' },
                          { value: 'catalogue', label: 'Catalogue' },
                        ]}
                        value={row.source || 'values'}
                        onChange={(src) =>
                          setParams((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? {
                                    ...x,
                                    source: src,
                                    cardCategory: src === 'catalogue' ? x.cardCategory || 'fabric' : undefined,
                                  }
                                : x
                            )
                          )
                        }
                      />
                    ) : (
                      <span className="text-[11.5px] text-[#6B7280]">Fixed product value</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setParams((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 h-9 flex items-center justify-center text-[#E74C3C] cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                {row.kind === 'fixed' || row.source !== 'catalogue' ? (
                  <input
                    className="w-full h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[13px]"
                    value={row.value || (row.values || []).join(', ')}
                    placeholder={
                      row.kind === 'fixed' ? 'Default value (use [brackets] to require fill-in per product)' : 'Comma-separated choices (e.g. 2 seater, 3 seater, L shape)'
                    }
                    onChange={(e) =>
                      setParams((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? row.kind === 'fixed'
                              ? { ...x, value: e.target.value }
                              : {
                                  ...x,
                                  values: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                }
                            : x
                        )
                      )
                    }
                  />
                ) : (
                  <div className="bg-white border border-[#E5DFD3] rounded-lg p-3 space-y-2.5 text-[12px]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#333333]">Card Category:</span>
                        <select
                          value={row.cardCategory || 'fabric'}
                          onChange={(e) =>
                            setParams((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, cardCategory: e.target.value as 'fabric' | 'powder-coat' }
                                  : x
                              )
                            )
                          }
                          className="h-8 px-2 rounded border border-[#D8D3CB] bg-white"
                        >
                          <option value="fabric">Fabric</option>
                          <option value="powder-coat">Powder Coat</option>
                        </select>
                      </div>
                      {(row.cardCategory || 'fabric') === 'fabric' && (
                        <label className="flex items-center gap-2 font-semibold text-[#333333] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(row.ownFabric)}
                            onChange={(e) =>
                              setParams((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, ownFabric: e.target.checked } : x))
                              )
                            }
                          />
                          <span>Allow Own Fabric on products</span>
                        </label>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {matchingBooks.map((b) => {
                        const checked = (row.catalogues || []).includes(b.code);
                        return (
                          <button
                            type="button"
                            key={b.code}
                            onClick={() => toggleCatalogueInRow(idx, b.code)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                              checked
                                ? 'bg-[#000000] text-white border-[#000000]'
                                : 'bg-[#FAF8F5] text-[#333333] border-[#D8D3CB]'
                            }`}
                          >
                            {b.name} ({b.code})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Own-Fabric Collection Regions */}
        <div className="pt-4 border-t border-[#E5DFD3] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[13.5px] font-bold text-[#000000]">Own-Fabric Collection Regions</h3>
              <p className="text-[11.5px] text-[#6B7280]">
                City/suburb pincodes where D&apos;furn collects customer-supplied fabric (e.g. Ahmedabad city).
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() =>
                  setCollectRegions((prev) => [...prev, { name: 'Ahmedabad city', pincodes: [] }])
                }
                className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} />
                <span>Add Region</span>
              </button>
            )}
          </div>

          {collectRegions.map((reg, rIdx) => (
            <div key={rIdx} className="grid grid-cols-12 gap-2.5 items-center bg-[#FAF8F5] p-3 rounded-lg">
              <input
                type="text"
                value={reg.name}
                placeholder="Region Name"
                onChange={(e) =>
                  setCollectRegions((prev) =>
                    prev.map((x, i) => (i === rIdx ? { ...x, name: e.target.value } : x))
                  )
                }
                className="col-span-4 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
              />
              <input
                type="text"
                value={(reg.pincodes || []).join(', ')}
                placeholder="Comma-separated pincodes (380001, 380002...)"
                onChange={(e) =>
                  setCollectRegions((prev) =>
                    prev.map((x, i) =>
                      i === rIdx
                        ? {
                            ...x,
                            pincodes: e.target.value
                              .split(',')
                              .map((p) => p.trim())
                              .filter(Boolean),
                          }
                        : x
                    )
                  )
                }
                className="col-span-7 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px] font-mono"
              />
              <button
                type="button"
                onClick={() => setCollectRegions((prev) => prev.filter((_, i) => i !== rIdx))}
                className="col-span-1 h-9 flex items-center justify-center text-[#E74C3C] cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
