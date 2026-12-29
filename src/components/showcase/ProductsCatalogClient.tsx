'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LayoutGrid, SlidersHorizontal, Columns2, Columns3, Rows3, X } from 'lucide-react';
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
import { CatalogGridSkeleton } from './ShowcaseSkeletons';
import { D2cFooter } from './D2cFooter';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';
import { useShowcase } from './ShowcaseContext';
import { useDebouncedValue } from './usePhoneLayout';

type GridDensity = 2 | 3 | 4;
const CATALOG_PAGE_SIZE = 18;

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
  const [mobileCols, setMobileCols] = useState<1 | 2>(1);
  const [filterOpen, setFilterOpen] = useState(false);
  const [material, setMaterial] = useState<'All' | MaterialFamily>('All');
  const [priceBucket, setPriceBucket] = useState<string>('all');
  const [readyOnly, setReadyOnly] = useState(false);
  const [query, setQuery] = useState(initialQ);
  const debouncedQuery = useDebouncedValue(query, 280);
  const [visibleCount, setVisibleCount] = useState(CATALOG_PAGE_SIZE);
  const [apiSlugs, setApiSlugs] = useState<string[] | null>(null);
  const [apiHasMore, setApiHasMore] = useState(false);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiPage, setApiPage] = useState(1);

  useEffect(() => {
    setVisibleCount(CATALOG_PAGE_SIZE);
  }, [activeCat, material, priceBucket, readyOnly, debouncedQuery]);

  const fetchSearchPage = useCallback(
    async (qText: string, pageNum: number, append: boolean, signal?: AbortSignal) => {
      setApiLoading(true);
      try {
        const bucket = PRICE_BUCKETS.find((b) => b.id === priceBucket) ?? PRICE_BUCKETS[0];
        const params = new URLSearchParams({
          q: qText,
          limit: String(CATALOG_PAGE_SIZE),
          page: String(pageNum),
        });
        if (activeCat !== 'all') params.set('space', activeCat);
        if (material !== 'All') params.set('material', material);
        if (readyOnly) params.set('readyOnly', 'true');
        if (bucket.min > 0) params.set('minPrice', String(bucket.min));
        if (Number.isFinite(bucket.max)) params.set('maxPrice', String(bucket.max));

        const res = await fetch(`/api/showcase/search?${params.toString()}`, { signal });
        if (!res.ok) throw new Error('Search failed');
        const data = (await res.json()) as {
          items?: Array<{ id: string }>;
          hasMore?: boolean;
          page?: number;
        };
        const ids = (data.items ?? []).map((item) => item.id);
        setApiSlugs((prev) => (append && prev ? Array.from(new Set([...prev, ...ids])) : ids));
        setApiHasMore(Boolean(data.hasMore));
        setApiPage(Number(data.page ?? pageNum));
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setApiSlugs(null);
          setApiHasMore(false);
        }
      } finally {
        setApiLoading(false);
      }
    },
    [activeCat, material, priceBucket, readyOnly]
  );

  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (trimmed.length < 2) {
      setApiSlugs(null);
      setApiHasMore(false);
      setApiPage(1);
      return;
    }
    const ctrl = new AbortController();
    fetchSearchPage(trimmed, 1, false, ctrl.signal);
    return () => ctrl.abort();
  }, [debouncedQuery, fetchSearchPage]);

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
    const trimmed = debouncedQuery.trim();
    let byQuery = base;
    if (trimmed.length >= 2 && apiSlugs !== null) {
      const allowed = new Set(apiSlugs);
      byQuery = base.filter((p) => allowed.has(p.id));
    } else if (trimmed) {
      byQuery = filterProductsByQuery(base, trimmed);
    }
    const byMat = material === 'All' ? byQuery : byQuery.filter((p) => p.materialFamily === material);
    const byReady = readyOnly
      ? byMat.filter((p) => 'readyToDeliver' in p && Boolean((p as { readyToDeliver?: boolean }).readyToDeliver))
      : byMat;
    const bucket = PRICE_BUCKETS.find((b) => b.id === priceBucket) ?? PRICE_BUCKETS[0];
    return byReady.filter((p) => p.numericPrice >= bucket.min && p.numericPrice <= bucket.max);
  }, [catalogProducts, activeCat, debouncedQuery, apiSlugs, material, readyOnly, priceBucket]);

  const displayedProducts = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);
  const hasMoreClient = filtered.length > visibleCount;
  const hasMoreResults = hasMoreClient || apiHasMore;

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

  const gridClass = `${mobileCols === 2 ? 'grid-cols-2' : 'grid-cols-1'} ${
    density === 2
      ? 'sm:grid-cols-2'
      : density === 4
        ? 'sm:grid-cols-3 lg:grid-cols-4'
        : 'sm:grid-cols-2 lg:grid-cols-3'
  }`;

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
        <div className="sticky top-[var(--d2c-nav-h,64px)] transition-[top] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-30 bg-white/95 backdrop-blur-md border-y border-[#e6e3dd] px-4 sm:px-8 lg:px-12">
          <div className="max-w-[1440px] mx-auto min-h-[56px] flex items-center justify-between gap-3 sm:gap-6">
            <div className="df-mask-edges-x df-rubberband-x flex items-center gap-5 sm:gap-6 overflow-x-auto df-no-scrollbar text-[12px] tracking-[0.08em] uppercase pr-2">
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

            <div className="flex items-center gap-2 sm:gap-5 shrink-0 text-[12px] tracking-[0.08em] uppercase">
              <button
                type="button"
                data-testid="d2c-filter-toggle"
                onClick={() => setFilterOpen(true)}
                className="min-h-[44px] sm:min-h-0 px-2 sm:px-0 inline-flex items-center gap-1.5 cursor-pointer hover:text-[#FF7700] transition-colors"
              >
                <span>Filter</span>
                <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>

              {/* Mobile-only labeled 1 col / 2 col density toggles */}
              <div className="flex sm:hidden items-center gap-1" role="group" aria-label="Mobile grid columns">
                <button
                  type="button"
                  aria-label="1 column"
                  aria-pressed={mobileCols === 1}
                  onClick={() => setMobileCols(1)}
                  className={`min-h-[44px] px-2 rounded-lg inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer df-squash-press ${
                    mobileCols === 1 ? 'bg-[#141311] text-white' : 'text-[#4b4842] border border-[#e6e3dd]'
                  }`}
                >
                  <Rows3 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>1 col</span>
                </button>
                <button
                  type="button"
                  aria-label="2 columns"
                  aria-pressed={mobileCols === 2}
                  onClick={() => setMobileCols(2)}
                  className={`min-h-[44px] px-2 rounded-lg inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer df-squash-press ${
                    mobileCols === 2 ? 'bg-[#141311] text-white' : 'text-[#4b4842] border border-[#e6e3dd]'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>2 col</span>
                </button>
              </div>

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
        <section className="px-4 sm:px-8 lg:px-12 py-10 sm:py-16">
          <div className="max-w-[1440px] mx-auto space-y-10">
            {apiLoading && filtered.length === 0 ? (
              <div className={`grid ${gridClass} gap-x-4 sm:gap-x-5 gap-y-10 sm:gap-y-12`}>
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <div key={idx} className="space-y-3">
                    <div className="aspect-[4/4.35] rounded-xl df-skeleton-pulse" />
                    <div className="h-4 w-2/3 rounded df-skeleton-pulse" />
                    <div className="h-3.5 w-1/3 rounded df-skeleton-pulse" />
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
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
                  className="min-h-[44px] px-4 text-[13px] underline underline-offset-4 cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <>
                <div
                  data-testid="d2c-products-grid"
                  data-density={density}
                  className={`grid ${gridClass} gap-x-4 sm:gap-x-5 gap-y-10 sm:gap-y-12`}
                >
                  {displayedProducts.map((product, idx) => (
                    <ShowcaseProductCard
                      key={product.id}
                      product={product}
                      staggerIndex={idx % 8}
                      selectedSwatchIndex={selectedSwatches[product.id] ?? 0}
                      onSelectSwatch={selectSwatch}
                      onOpenCustomize={(p, el) => openCustomize(p.id, el)}
                      onAddToBag={addToBag}
                      onNavigate={navigateWithOrigin}
                    />
                  ))}
                </div>

                {hasMoreResults ? (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      disabled={apiLoading}
                      onClick={() => {
                        if (hasMoreClient) {
                          setVisibleCount((c) => c + CATALOG_PAGE_SIZE);
                        }
                        if (apiHasMore && debouncedQuery.trim().length >= 2) {
                          setVisibleCount((c) => c + CATALOG_PAGE_SIZE);
                          fetchSearchPage(debouncedQuery.trim(), apiPage + 1, true);
                        }
                      }}
                      className="min-h-[44px] px-6 rounded-full border border-[#cfcac0] text-[12px] font-medium uppercase tracking-[0.08em] text-[#141311] hover:border-[#FF7700] hover:text-[#FF7700] disabled:opacity-50 cursor-pointer transition-colors df-squash-press"
                    >
                      {apiLoading
                        ? 'Loading…'
                        : filtered.length > displayedProducts.length
                          ? `Load more (${filtered.length - displayedProducts.length} more)`
                          : 'Load more results'}
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </section>
      </main>

      <D2cFooter />

      {/* Responsive Filter Sheet (bottom sheet on mobile, right slide-over on sm+) */}
      {filterOpen ? (
        <div role="dialog" aria-modal="true" aria-label="Filter products" className="fixed inset-0 z-[70] flex items-end sm:items-stretch justify-end">
          <div className="absolute inset-0 bg-[#141311]/35" onClick={() => setFilterOpen(false)} aria-hidden="true" />
          <aside className="df-origin-panel df-origin-panel-enter relative z-10 w-full sm:max-w-sm bg-white rounded-t-2xl sm:rounded-none max-h-[88dvh] sm:max-h-full sm:h-full border-t sm:border-t-0 sm:border-l border-[#e6e3dd] p-5 sm:p-8 df-safe-bottom flex flex-col justify-between overflow-y-auto">
            <div className="space-y-7">
              <div className="flex items-center justify-between border-b border-[#e6e3dd] pb-4">
                <h2 className="text-[18px] font-medium tracking-[-0.02em]">Filters</h2>
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setFilterOpen(false)}
                  className="w-11 h-11 sm:w-9 sm:h-9 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-2">
                <label htmlFor="d2c-catalog-q" className="text-[11px] uppercase tracking-[0.12em] text-[#7c766d]">
                  Search keyword
                </label>
                <input
                  id="d2c-catalog-q"
                  type="search"
                  autoComplete="off"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Sofa, rope, teak..."
                  className="w-full min-h-[44px] h-11 px-3 bg-white border border-[#e6e3dd] rounded-lg focus:border-[#141311] focus:outline-none text-base sm:text-[14px]"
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
                      className={`min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded-full text-[12px] cursor-pointer transition-colors df-squash-press ${
                        material === opt
                          ? 'bg-[#141311] text-white'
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
                      className={`min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded-full text-[12px] cursor-pointer transition-colors df-squash-press ${
                        priceBucket === b.id
                          ? 'bg-[#141311] text-white'
                          : 'border border-[#cfcac0] text-[#141311] hover:border-[#FF7700]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-3 min-h-[44px] text-[13px] text-[#141311] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={readyOnly}
                  onChange={(e) => setReadyOnly(e.target.checked)}
                  className="w-4 h-4 accent-[#FF7700]"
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
                className="flex-1 min-h-[44px] h-11 rounded-full border border-[#cfc7b8] text-[12px] uppercase tracking-[0.08em] cursor-pointer hover:border-[#141311]"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="flex-1 min-h-[44px] h-11 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors df-squash-press"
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
    <Suspense fallback={<CatalogGridSkeleton count={6} />}>
      <ProductsCatalogInner />
    </Suspense>
  );
}
