'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Search, X } from 'lucide-react';

export interface ShadePickerBook {
  id: string;
  code: string;
  name: string;
  tier: string;
  materialFamily: string;
  cardCategory: string;
  b2bRateInr: number;
  mrpRateInr: number;
  shades: Array<{
    id: string;
    code: string;
    name: string;
    hex: string;
    swatchImageUrl?: string | null;
    isTwoTone?: boolean;
    isHidden: boolean;
  }>;
}

export default function ShadePickerModal({
  books,
  selectedCodes,
  onSave,
  onClose,
}: {
  books: ShadePickerBook[];
  selectedCodes: string[];
  onSave: (nextCodes: string[]) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<string[]>(selectedCodes);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [activeFamily, setActiveFamily] = useState<string>('All');

  const families = useMemo(() => {
    const set = new Set<string>();
    for (const b of books) set.add(b.materialFamily || 'Fabric');
    return ['All', ...Array.from(set)];
  }, [books]);

  const allShadeByCode = useMemo(() => {
    const m = new Map<string, ShadePickerBook['shades'][number] & { bookName: string; bookCode: string }>();
    for (const b of books) {
      for (const s of b.shades || []) {
        if (!s.isHidden) {
          m.set(s.code, { ...s, bookName: b.name, bookCode: b.code });
        }
      }
    }
    return m;
  }, [books]);

  const pickedNamesLower = useMemo(() => {
    const map = new Map<string, string>();
    for (const code of picked) {
      const s = allShadeByCode.get(code);
      if (s) map.set(s.name.trim().toLowerCase(), code);
    }
    return map;
  }, [picked, allShadeByCode]);

  const filteredBooks = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return books
      .filter((b) => activeFamily === 'All' || (b.materialFamily || 'Fabric') === activeFamily)
      .map((b) => ({
        ...b,
        visibleShades: (b.shades || []).filter((s) => {
          if (s.isHidden) return false;
          if (!q) return true;
          return `${s.code} ${s.name} ${b.name} ${b.code}`.toLowerCase().includes(q);
        }),
      }))
      .filter((b) => b.visibleShades.length > 0);
  }, [books, activeFamily, deferredSearch]);

  const toggleShade = (code: string, name: string) => {
    if (picked.includes(code)) {
      setPicked((prev) => prev.filter((c) => c !== code));
      return;
    }
    const dupCode = pickedNamesLower.get(name.trim().toLowerCase());
    if (dupCode && dupCode !== code) {
      return;
    }
    setPicked((prev) => [...prev, code]);
  };

  const moveShade = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= picked.length) return;
    setPicked((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E5DFD3] w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 bg-[#FAF8F5] border-b border-[#E5DFD3] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-bold text-[#000000]">
              Choose Offered Shades ({picked.length} selected)
            </h2>
            <p className="text-[12px] text-[#6B7280]">
              First shade is the default shown on /showcase. Duplicate shade names on one product are blocked so shoppers can tell colors apart.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg border border-[#D8D3CB] bg-white flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0">
          {/* Left: Books & Swatches */}
          <div className="lg:col-span-8 flex flex-col min-h-0 border-r border-[#E5DFD3]">
            <div className="p-4 border-b border-[#E5DFD3] flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search shade name, code, or book..."
                  className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#D8D3CB] text-[12.5px]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {families.map((fam) => (
                  <button
                    key={fam}
                    type="button"
                    onClick={() => setActiveFamily(fam)}
                    className={`h-8 px-3 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                      activeFamily === fam
                        ? 'bg-[#000000] text-white'
                        : 'bg-[#FAF8F5] border border-[#D8D3CB] text-[#333333]'
                    }`}
                  >
                    {fam}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 overflow-y-auto space-y-5 flex-1">
              {filteredBooks.map((book) => (
                <div key={book.id} className="space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-bold text-[#000000]">
                      {book.name} <span className="font-normal text-[#6B7280]">({book.code} · {book.tier})</span>
                    </span>
                    <span className="text-[#6B7280]">
                      B2B ₹{book.b2bRateInr}/m · MRP ₹{book.mrpRateInr}/m
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {book.visibleShades.map((s) => {
                      const isPicked = picked.includes(s.code);
                      const dupOwner = pickedNamesLower.get(s.name.trim().toLowerCase());
                      const blockedDup = Boolean(dupOwner && dupOwner !== s.code);
                      return (
                        <button
                          key={s.code}
                          type="button"
                          disabled={blockedDup}
                          onClick={() => toggleShade(s.code, s.name)}
                          title={blockedDup ? `Name "${s.name}" already used by ${dupOwner}` : `${s.name} (${s.code})`}
                          className={`p-2 rounded-xl border text-left transition-all flex items-center gap-2 ${
                            isPicked
                              ? 'border-[#000000] bg-[#FAF8F5] ring-1 ring-[#000000] cursor-pointer'
                              : blockedDup
                                ? 'border-[#E5DFD3] opacity-40 cursor-not-allowed'
                                : 'border-[#E5DFD3] hover:border-[#333333] cursor-pointer'
                          }`}
                        >
                          <span
                            className="w-6 h-6 rounded-md border border-black/15 shrink-0"
                            style={{ backgroundColor: s.hex || '#888' }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[12px] font-semibold text-[#000000] truncate">{s.name}</div>
                            <div className="text-[10.5px] text-[#6B7280] truncate">{s.code}</div>
                          </div>
                          {isPicked && <Check size={14} className="text-[#000000] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Selected Order */}
          <div className="lg:col-span-4 flex flex-col min-h-0 bg-[#FAF8F5]">
            <div className="px-4 py-3 border-b border-[#E5DFD3] text-[12.5px] font-bold text-[#000000]">
              Display Order (Top = Default)
            </div>
            <div className="p-3 overflow-y-auto flex-1 space-y-1.5">
              {picked.length === 0 ? (
                <p className="text-[12px] text-[#6B7280] p-4 text-center">
                  Pick shades on the left to add them to this product.
                </p>
              ) : (
                picked.map((code, idx) => {
                  const s = allShadeByCode.get(code);
                  return (
                    <div
                      key={code}
                      className="p-2 rounded-lg bg-white border border-[#E5DFD3] flex items-center gap-2"
                    >
                      <span
                        className="w-5 h-5 rounded border border-black/15 shrink-0"
                        style={{ backgroundColor: s?.hex || '#888' }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[12px] font-semibold text-[#000000] truncate">
                          {idx === 0 ? '★ ' : ''}{s?.name || code}
                        </div>
                        <div className="text-[10.5px] text-[#6B7280] truncate">
                          {code} {s ? `· ${s.bookCode}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => moveShade(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 text-[#6B7280] hover:text-[#000000] disabled:opacity-30 cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveShade(idx, 1)}
                        disabled={idx === picked.length - 1}
                        className="p-1 text-[#6B7280] hover:text-[#000000] disabled:opacity-30 cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPicked((prev) => prev.filter((c) => c !== code))}
                        className="p-1 text-[#E74C3C] cursor-pointer"
                        title="Remove"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
            <div className="p-4 border-t border-[#E5DFD3] flex justify-end gap-2 bg-white">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[12.5px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onSave(picked)}
                className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[12.5px] font-semibold cursor-pointer"
              >
                Apply {picked.length} Shades
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
