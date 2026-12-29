'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LayoutGrid, SlidersHorizontal, Columns2, Columns3, X } from 'lucide-react';
import {
  D2C_PRODUCTS,
  type MaterialFamily,
} from './d2cCatalogEnrichment';
import {
  D2C_PRIMARY_CATEGORIES,
  getProductsByCategoryAndRange,
  type PrimaryCategorySlug,
} from './showcaseCategories';
import { filterProductsByQuery } from './searchUtils';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { ShowcaseProductCard } from './ShowcaseProductCard';
import { D2cFooter } from './D2cFooter';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';
import { useShowcase } from './ShowcaseContext';

type GridDensity = 2 | 3 | 4;

const MATERIAL_OPTIONS: ('All' | MaterialFamily)[] = [
  'All',
  'Boucle',
  'Outdoor Acrylic',
  'Star Rope',
  'Flat Wicker',
  'Solid Timber',
];

const PRICE_BUCKETS = [
  { id: 'all', label: 'All prices', min: 0, max: Infinity },
  { id: 'under-25k', label: 'Under ₹25,000', min: 0, max: 25000 },
  { id: '25k-50k', label: '₹25,000 to ₹50,000', min: 25000, max: 50000 },
  { id: 'above-50k', label: 'Above ₹50,000', min: 50000, max: Infinity },
] as const;

function ProductsCatalogInner() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';

  const {
    selectedSwatches,
    selectSwatch,
    addToBag,
    openCustomize,
    navigateWithOrigin,
    catalogProducts,
    catalogSpaces,
  } = useShowcase();
  const [activeCat, setActiveCat] = useState<PrimaryCategorySlug | 'all'>('all');
  const [density, setDensity] = useState<GridDensity>(3);
  const [filterOpen, setFilterOpen] = useState(false);
  const [material, setMaterial] = useState<'All' | MaterialFamily>('All');
  const [priceBucket, setPriceBucket] = useState<string>('all');
  const [readyOnly, setReadyOnly] = useState(false);
  const [query, setQuery] = useState(initialQ);

  useEffect(() => {
    if (!filterOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filterOpen]);

  const filtered = useMemo(() => {
    const source = catalogProducts.length > 0 ? catalogProducts : D2C_PRODUCTS;
    const base = getProductsByCategoryAndRange(source, activeCat);
    const byQuery = query.trim() ? filterProductsByQuery(base, query) : base;
    const byMat = material === 'All' ? byQuery : byQuery.filter((p) => p.materialFamily === material);
    const byReady = readyOnly
      ? byMat.filter((p) => 'readyToDeliver' in p && Boolean((p as { readyToDeliver?: boolean }).readyToDeliver))
      : byMat;
    const bucket = PRICE_BUCKETS.find((b) => b.id === priceBucket) ?? PRICE_BUCKETS[0];
    return byReady.filter((p) => p.numericPrice >= bucket.min && p.numericPrice <= bucket.max);
  }, [catalogProducts, activeCat, query, material, readyOnly, priceBucket]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || filtered.length > 0) return;
    const timer = window.setTimeout(() => {
      fetch('/api/showcase/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: 'search_zero_result',
          path: '/showcase/products',
          searchQuery: q,
        }),
      }).catch(() => {});
    }, 800);
    return () => window.clearTimeout(timer);
  }, [query, filtered.length]);

  const gridClass =
    density === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : density === 4
        ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />

      <main id="d2c-main-content">
        {/* Lujo masthead */}
        <section className="pt-28 sm:pt-32 pb-10 px-5 sm:px-8 lg:px-12">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="space-y-3 max-w-xl">
              <h1
                tabIndex={-1}
                data-d2c-page-heading="true"
                className="text-[clamp(2.5rem,5vw,4rem)] font-normal tracking-[-0.04em] leading-[1.02] focus:outline-none"
              >
                <CipherText text="All Products" durationMs={300} />
              </h1>
              <p className="text-[15px] leading-relaxed text-[#4b4842]">
                Modular living, bedroom, outdoor, workspace, and foyer furniture crafted to order in India.
              </p>
            </div>

            <p className="text-[12px] uppercase tracking-[0.1em] text-[#726d64] shrink-0">
              <CountUpNumber value={filtered.length} durationMs={320} /> pieces
            </p>
          </div>
        </section>

        {/* Horizontal uppercase category tabs + FILTER + VIEW (tracks navbar hide/show cleanly) */}
        <div className="sticky top-[var(--d2c-nav-h,64px)] transition-[top] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-30 bg-white/95 backdrop-blur-md border-y border-[#e6e3dd] px-5 sm:px-8 lg:px-12">
          <div className="max-w-[1440px] mx-auto h-14 flex items-center justify-between gap-6">
            <div className="flex items-center gap-6 overflow-x-auto df-no-scrollbar text-[12px] tracking-[0.08em] uppercase">
              <button
                type="button"
                onClick={() => setActiveCat('all')}
                className={`whitespace-nowrap py-1 cursor-pointer transition-colors ${
                  activeCat === 'all'
                    ? 'text-[#FF7700] font-semibold underline underline-offset-[6px] decoration-2 decoration-[#FF7700]'
                    : 'text-[#4b4842] hover:text-[#FF7700]'
                }`}
              >
                All
              </button>
              {(catalogSpaces.length > 0 ? catalogSpaces : D2C_PRIMARY_CATEGORIES).map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => setActiveCat(cat.slug)}
                  className={`whitespace-nowrap py-1 cursor-pointer transition-colors ${
                    activeCat === cat.slug
                      ? 'text-[#FF7700] font-semibold underline underline-offset-[6px] decoration-2 decoration-[#FF7700]'
                      : 'text-[#4b4842] hover:text-[#FF7700]'
                  }`}
                >
                  {cat.title}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-5 shrink-0 text-[12px] tracking-[0.08em] uppercase">
              <button
                type="button"
                data-testid="d2c-filter-toggle"
                onClick={() => setFilterOpen(true)}
                className="inline-flex items-center gap-2 cursor-pointer hover:opacity-70"
              >
                <span>Filter</span>
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <div className="hidden sm:flex items-center gap-1.5" role="group" aria-label="Grid density">
                <span className="text-[#7c766d] mr-1">View</span>
                <button
                  type="button"
                  aria-label="2 columns"
                  aria-pressed={density === 2}
                  onClick={() => setDensity(2)}
                  className={`p-1 cursor-pointer ${density === 2 ? 'text-[#141311]' : 'text-[#7c766d]'}`}
                >
                  <Columns2 className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="3 columns"
                  aria-pressed={density === 3}
                  onClick={() => setDensity(3)}
                  className={`p-1 cursor-pointer ${density === 3 ? 'text-[#141311]' : 'text-[#7c766d]'}`}
                >
                  <Columns3 className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="4 columns"
                  aria-pressed={density === 4}
                  onClick={() => setDensity(4)}
                  className={`p-1 cursor-pointer ${density === 4 ? 'text-[#141311]' : 'text-[#7c766d]'}`}
                >
                  <LayoutGrid className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        <section className="px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
          <div className="max-w-[1440px] mx-auto">
            {filtered.length === 0 ? (
              <div className="py-20 text-center space-y-3">
                <p className="text-[18px] font-medium">No pieces match these filters.</p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCat('all');
                    setMaterial('All');
                    setPriceBucket('all');
                    setQuery('');
                  }}
                  className="text-[13px] underline underline-offset-4 cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div
                data-testid="d2c-products-grid"
                data-density={density}
                className={`grid ${gridClass} gap-x-5 gap-y-12`}
              >
                {filtered.map((product) => (
                  <ShowcaseProductCard
                    key={product.id}
                    product={product}
                    selectedSwatchIndex={selectedSwatches[product.id] ?? 0}
                    onSelectSwatch={selectSwatch}
                    onOpenCustomize={(p, el) => openCustomize(p.id, el)}
                    onAddToBag={addToBag}
                    onNavigate={navigateWithOrigin}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <D2cFooter />

      {/* Slide-over Filter Drawer */}
      {filterOpen ? (
        <div role="dialog" aria-modal="true" aria-label="Filter products" className="fixed inset-0 z-[70] flex justify-end">
          <div className="absolute inset-0 bg-[#141311]/35" onClick={() => setFilterOpen(false)} aria-hidden="true" />
          <aside className="df-origin-panel df-origin-panel-enter relative z-10 w-full max-w-sm bg-white h-full border-l border-[#e6e3dd] p-6 sm:p-8 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-8">
              <div className="flex items-center justify-between border-b border-[#e6e3dd] pb-4">
                <h2 className="text-[18px] font-medium tracking-[-0.02em]">Filters</h2>
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setFilterOpen(false)}
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-2">
                <label htmlFor="d2c-catalog-q" className="text-[11px] uppercase tracking-[0.12em] text-[#7c766d]">
                  Search keyword
                </label>
                <input
                  id="d2c-catalog-q"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Sofa, rope, teak..."
                  className="w-full h-10 px-3 bg-white border border-[#e6e3dd] focus:border-[#141311] focus:outline-none text-[14px]"
                />
              </div>

              <div className="space-y-3">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#7c766d]">Material family</p>
                <div className="flex flex-wrap gap-2">
                  {MATERIAL_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setMaterial(opt)}
                      className={`h-8 px-3.5 rounded-full text-[12px] cursor-pointer transition-colors ${
                        material === opt
                          ? 'bg-[#FF7700] text-white'
                          : 'border border-[#cfcac0] text-[#141311] hover:border-[#FF7700]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#7c766d]">Price range</p>
                <div className="flex flex-wrap gap-2">
                  {PRICE_BUCKETS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setPriceBucket(b.id)}
                      className={`h-8 px-3.5 rounded-full text-[12px] cursor-pointer transition-colors ${
                        priceBucket === b.id
                          ? 'bg-[#FF7700] text-white'
                          : 'border border-[#cfcac0] text-[#141311] hover:border-[#FF7700]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-[13px] text-[#141311] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={readyOnly}
                  onChange={(e) => setReadyOnly(e.target.checked)}
                />
                <span>Ready to Deliver Only (in FG stock)</span>
              </label>
            </div>

            <div className="pt-6 border-t border-[#e6e3dd] flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setMaterial('All');
                  setPriceBucket('all');
                  setReadyOnly(false);
                  setQuery('');
                }}
                className="flex-1 h-11 rounded-full border border-[#cfc7b8] text-[12px] uppercase tracking-[0.08em] cursor-pointer hover:border-[#141311]"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="flex-1 h-11 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors"
              >
                Show {filtered.length}
              </button>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

export function ProductsCatalogClient() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#ffffff]" />}>
      <ProductsCatalogInner />
    </Suspense>
  );
}
