'use client';

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Search, X } from 'lucide-react';
import type { D2CProduct } from './d2cCatalogEnrichment';
import {
  MASTER_FABRIC_CATALOGUES,
  type FabricSelectionMode,
  type FabricTier,
  type FabricTypeId,
  type MasterFabricCatalogue,
} from './d2cHybridEngine';
import { LiveProductPreview } from './LiveProductPreview';
import { DrapedMaterialSample } from './DrapedMaterialSample';
import { formatInr } from './quotePricing';

export interface FabricLibraryDrawerProps {
  open: boolean;
  product: D2CProduct;
  previewImageSrc: string;
  previewTintHex?: string;
  previewNeedsTint?: boolean;
  previewMirrorImage?: boolean;
  previewLabel: string;
  previewHex: string;
  previewFamily: string;
  previewBookName?: string;
  previewRubs?: string;
  previewCare?: string;
  previewDeltaInr?: number;
  previewPriceInr: number;
  fabricMode: FabricSelectionMode;
  selectedCatalogueId: string;
  selectedShadeCode: string;
  onSelectCatalogueShade: (catalogueId: string, shadeCode: string) => void;
  onClose: () => void;
}

type TypeFilter = 'all' | FabricTypeId;
type TierFilter = 'all' | FabricTier;

/**
 * Split-pane Material Studio Modal for all 17 fabric books:
 * Left pane: crisp live-dyed furniture preview + simultaneous cloth close-up + price/Apply CTA.
 * Right pane: clean category tabs + tactile square swatch grids (no cluttered text pills).
 */
export function FabricLibraryDrawer({
  open,
  product,
  previewImageSrc,
  previewTintHex = '#d9d2c3',
  previewNeedsTint = false,
  previewMirrorImage = false,
  previewLabel,
  previewHex,
  previewFamily,
  previewBookName = 'Studio Finish',
  previewRubs = '45,000+ rubs',
  previewCare = 'Vacuum softly weekly; blot spills promptly with a damp cloth.',
  previewDeltaInr = 0,
  previewPriceInr,
  fabricMode,
  selectedCatalogueId,
  selectedShadeCode,
  onSelectCatalogueShade,
  onClose,
}: FabricLibraryDrawerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const isOutdoorProduct =
    product.category === 'Outdoor' || (product.kind ?? '').toLowerCase().startsWith('out');

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      closeRef.current?.focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const filteredCatalogues = useMemo<MasterFabricCatalogue[]>(() => {
    const q = deferredSearch.trim().toLowerCase();
    const list = MASTER_FABRIC_CATALOGUES.filter((cat) => {
      if (typeFilter !== 'all' && cat.type !== typeFilter) return false;
      if (tierFilter !== 'all' && cat.tier !== tierFilter) return false;
      if (!isOutdoorProduct && cat.type === 'outdoor-rope') return false;
      if (!q) return true;
      return (
        cat.label.toLowerCase().includes(q) ||
        cat.typeLabel.toLowerCase().includes(q) ||
        cat.shades.some((s) => s.name.toLowerCase().includes(q))
      );
    });
    return [...list].sort((a, b) => {
      const aFit = isOutdoorProduct ? Number(a.outdoorSafe) : 1;
      const bFit = isOutdoorProduct ? Number(b.outdoorSafe) : 1;
      return bFit - aFit;
    });
  }, [deferredSearch, tierFilter, typeFilter, isOutdoorProduct]);

  if (!open) return null;

  const categoryTabs = [
    ['all', 'All Books'],
    ['upholstery', 'Upholstery'],
    ['velvet', 'Velvet'],
    ['leatherette', 'Leatherette'],
    ...(isOutdoorProduct ? ([['outdoor', 'Outdoor']] as const) : []),
  ] as const;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="More Fabric Options"
      data-testid="d2c-fabric-drawer"
      className="fixed inset-0 z-[80] flex items-end md:items-center justify-center p-0 md:p-5 bg-black/35"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="df-origin-panel df-origin-panel-enter bg-white text-[#141311] w-full max-w-5xl h-[94dvh] md:h-[min(92svh,700px)] rounded-t-2xl md:rounded-2xl overflow-hidden flex flex-col md:flex-row shadow-2xl border border-[#e6e3dd]">
        {/* Left Pane: Desktop 2-Pane Split Preview + Compact Mobile Top Strip */}
        <div className="md:w-[42%] bg-[#FAF8F5] border-b md:border-b-0 md:border-r border-[#e6e3dd] flex flex-col shrink-0">
          <div className="px-4 sm:px-5 py-3 border-b border-[#e6e3dd] flex items-center justify-between gap-3 bg-white md:bg-[#FAF8F5]">
            <div className="min-w-0">
              <p className="text-[10.5px] uppercase tracking-[0.12em] text-[#FF7700] font-semibold">
                Live Upholstery Studio
              </p>
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] truncate">
                {product.name}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close fabric studio"
              className="md:hidden min-w-[44px] min-h-[44px] px-2.5 rounded-full bg-white border border-[#c7c0b5] hover:border-[#141311] flex items-center justify-center gap-1 cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.65} aria-hidden="true" />
              <span className="text-[11px] font-medium">Close</span>
            </button>
          </div>

          {/* Mobile Compact Horizontal Preview Bar (< md: keeps >= 65% vertical space for fabric books) */}
          <div className="md:hidden px-4 py-2.5 flex items-center gap-3 bg-[#FAF8F5]">
            <div className="relative w-20 h-16 rounded-lg bg-white border border-[#e6e3dd] overflow-hidden shrink-0">
              <LiveProductPreview
                src={previewImageSrc}
                alt={`${product.name} preview in ${previewLabel}`}
                tintHex={previewTintHex}
                applyLiveTint={previewNeedsTint}
                isCalico={fabricMode === 'own'}
                mirrorImage={previewMirrorImage}
                sizes="120px"
                className="object-contain p-1"
              />
            </div>
            <div className="relative w-11 h-11 rounded-lg overflow-hidden border border-[#c7c0b5] shrink-0">
              <DrapedMaterialSample hex={previewHex} family={previewFamily} name={previewLabel} variant="thumb" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold text-[#141311] truncate">{previewLabel}</p>
              <p className="text-[11px] text-[#5c564d] truncate">{previewBookName}</p>
              <p className="text-[13px] font-semibold text-[#141311] tabular-nums">{formatInr(previewPriceInr)}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-full bg-[#FF7700] text-white text-[11.5px] font-semibold uppercase tracking-[0.08em] shrink-0 df-squash-press"
            >
              Done
            </button>
          </div>

          {/* Desktop Crisp Unblurred Piece + Cloth Pair */}
          <div className="hidden md:flex p-5 space-y-3 flex-1 min-h-0 flex-col justify-between">
            <div className="space-y-3">
              <div className="relative h-40 sm:h-52 w-full rounded-xl bg-white border border-[#e6e3dd] overflow-hidden">
                <LiveProductPreview
                  src={previewImageSrc}
                  alt={`${product.name} preview in ${previewLabel}`}
                  tintHex={previewTintHex}
                  applyLiveTint={previewNeedsTint}
                  isCalico={fabricMode === 'own'}
                  mirrorImage={previewMirrorImage}
                  sizes="420px"
                  className="object-contain p-3"
                />
                <span className="absolute left-3 top-2.5 px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#e6e3dd] text-[10px] font-medium text-[#4b4842]">
                  On Your Piece
                </span>
              </div>

              {/* Real Cloth Texture Card side-by-side */}
              <div className="rounded-xl bg-white border border-[#e6e3dd] p-2.5 flex items-center gap-3">
                <div className="relative w-20 h-16 rounded-lg overflow-hidden border border-[#c7c0b5] shrink-0">
                  <DrapedMaterialSample
                    hex={previewHex}
                    family={previewFamily}
                    name={previewLabel}
                    variant="thumb"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: previewHex }}
                    />
                    <p className="text-[13px] font-semibold text-[#141311] truncate">
                      {previewLabel}
                    </p>
                  </div>
                  <p className="text-[11px] text-[#5c564d] truncate">
                    {previewBookName} · {previewRubs}
                  </p>
                  <p className="text-[10.5px] text-[#726d64] line-clamp-1">{previewCare}</p>
                </div>
              </div>
            </div>

            {/* Bottom Summary + Done Button */}
            <div className="pt-3 border-t border-[#e6e3dd] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] text-[#726d64] block">
                  {previewDeltaInr > 0
                    ? `Fabric +${formatInr(previewDeltaInr)} · Total`
                    : 'Included fabric · Total'}
                </span>
                <strong className="text-[17px] font-semibold text-[#141311] tabular-nums">
                  {formatInr(previewPriceInr)}
                </strong>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-7 py-2.5 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] font-semibold uppercase tracking-[0.08em] cursor-pointer transition-colors shrink-0"
              >
                Done
              </button>
            </div>
          </div>
        </div>

        {/* Right Pane: Clean Search + Segmented Category Tabs + Tactile Swatch Grids */}
        <div className="md:w-[58%] flex flex-col min-h-0 flex-1 bg-white">
          {/* Top Controls */}
          <div className="px-4 sm:px-5 py-3 border-b border-[#e6e3dd] space-y-2.5 shrink-0">
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
              <div className="relative flex-1 min-w-[180px]">
                <Search
                  className="w-4 h-4 text-[#726d64] absolute left-3.5 top-1/2 -translate-y-1/2"
                  strokeWidth={1.65}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  autoComplete="off"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search color, velvet, linen, pet-friendly..."
                  className="w-full h-10 md:h-9 pl-10 pr-4 rounded-full bg-[#FAF8F5] border border-[#c7c0b5] text-base md:text-[12.5px] focus:outline-none focus:border-[#141311] focus:bg-white"
                />
              </div>

              <label className="sr-only" htmlFor="d2c-fabric-tier-select">
                Filter by tier
              </label>
              <select
                id="d2c-fabric-tier-select"
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value as TierFilter)}
                className="h-10 md:h-9 px-3 rounded-full bg-[#FAF8F5] border border-[#c7c0b5] text-base md:text-[11.5px] font-medium text-[#141311] cursor-pointer focus:outline-none focus:border-[#141311]"
              >
                <option value="all">All Tiers</option>
                <option value="Standard">Included (Standard)</option>
                <option value="Premium">Premium (+₹3,500)</option>
                <option value="Ultra Premium">Atelier (+₹6,500)</option>
              </select>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close fabric studio"
                className="hidden md:flex w-8 h-8 rounded-full bg-[#FAF8F5] border border-[#c7c0b5] hover:border-[#141311] items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Single Clean Underline Tab Strip (masked scroll edges) */}
            <div className="flex items-center gap-5 border-t border-[#f0ede7] pt-2 overflow-x-auto df-no-scrollbar df-mask-edges-x">
              {categoryTabs.map(([id, label]) => {
                const active = typeFilter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTypeFilter(id)}
                    className={`pb-1 text-[12px] whitespace-nowrap border-b-2 cursor-pointer transition-colors ${
                      active
                        ? 'border-[#141311] text-[#141311] font-semibold'
                        : 'border-transparent text-[#726d64] hover:text-[#141311]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tactile Swatch Grids per Book */}
          <div className="flex-1 min-h-0 overscroll-contain overflow-y-auto px-4 sm:px-5 py-4 pb-8 df-safe-bottom space-y-5">
            {filteredCatalogues.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-[13px] text-[#5c564d]">
                  No shades matched &ldquo;{searchQuery}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setTypeFilter('all');
                    setTierFilter('all');
                  }}
                  className="text-[12px] font-semibold text-[#FF7700] hover:underline cursor-pointer"
                >
                  Show all 17 fabric books
                </button>
              </div>
            ) : null}

            {filteredCatalogues.map((cat) => {
              const outdoorMismatch = isOutdoorProduct && !cat.outdoorSafe;
              return (
                <section
                  key={cat.id}
                  data-testid={`d2c-catalogue-card-${cat.id}`}
                  aria-label={cat.label}
                  className={`space-y-2.5 pb-4 border-b border-[#f0ede7] last:border-b-0 ${
                    outdoorMismatch ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h3 className="text-[13.5px] font-semibold text-[#141311]">{cat.label}</h3>
                      <span className="text-[11px] text-[#726d64]">
                        {cat.typeLabel} · {cat.martindale}
                      </span>
                    </div>
                    <span
                      className={`text-[11.5px] font-semibold shrink-0 ${
                        cat.priceDelta === 0 ? 'text-[#27AE60]' : 'text-[#141311]'
                      }`}
                    >
                      {cat.priceDelta > 0 ? `+${formatInr(cat.priceDelta)}` : 'Included'}
                    </span>
                  </div>

                  {outdoorMismatch ? (
                    <div className="flex items-center gap-2 text-[11px] text-[#E74C3C] bg-[#E74C3C]/8 px-2.5 py-1.5 rounded-lg">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Indoor fabric only. Pick Garden or Petals for open rain.</span>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {cat.shades.map((sh) => {
                      const isSelected =
                        fabricMode === 'catalogue' &&
                        selectedCatalogueId === cat.id &&
                        selectedShadeCode === sh.code;
                      return (
                        <button
                          key={sh.code}
                          type="button"
                          disabled={outdoorMismatch}
                          aria-pressed={isSelected}
                          onClick={() => onSelectCatalogueShade(cat.id, sh.code)}
                          className={`group text-left rounded-xl p-1.5 border transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            isSelected
                              ? 'border-[#141311] bg-[#FAF8F5] ring-1 ring-[#141311]'
                              : 'border-[#e6e3dd] bg-white hover:border-[#141311]'
                          }`}
                        >
                          <span className="relative block h-14 w-full rounded-lg overflow-hidden border border-black/10">
                            <DrapedMaterialSample
                              hex={sh.hex}
                              family={cat.typeLabel}
                              variant="tile"
                            />
                            {isSelected ? (
                              <span
                                aria-hidden="true"
                                className="absolute right-1.5 top-1.5 w-5 h-5 rounded-full bg-[#141311] text-white flex items-center justify-center shadow-sm"
                              >
                                <Check className="w-3 h-3" />
                              </span>
                            ) : null}
                          </span>
                          <span className="block px-0.5 pt-1.5 text-[11px] font-medium text-[#141311] truncate">
                            {sh.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
