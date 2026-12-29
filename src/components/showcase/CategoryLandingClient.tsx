'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Columns2, Columns3, LayoutGrid, Rows3, SlidersHorizontal, X } from 'lucide-react';
import { D2C_PRODUCTS, type MaterialFamily } from './d2cCatalogEnrichment';
import {
  getProductsByCategoryAndRange,
  type PrimaryCategoryMeta,
} from './showcaseCategories';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { ShowcaseProductCard } from './ShowcaseProductCard';
import { CatalogGridSkeleton } from './ShowcaseSkeletons';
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

function CategoryLandingInner({ category }: { category: PrimaryCategoryMeta }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rangeParam = searchParams.get('range') ?? 'all';

  const { selectedSwatches, selectSwatch, addToBag, openCustomize, navigateWithOrigin, catalogProducts } =
    useShowcase();
  const [density, setDensity] = useState<GridDensity>(3);
  const [mobileCols, setMobileCols] = useState<1 | 2>(1);
  const [filterOpen, setFilterOpen] = useState(false);
  const [material, setMaterial] = useState<'All' | MaterialFamily>('All');

  useEffect(() => {
    if (!filterOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filterOpen]);

  const activeRange = category.ranges.some((r) => r.slug === rangeParam) ? rangeParam : 'all';

  const filtered = useMemo(() => {
    const source = catalogProducts.length > 0 ? catalogProducts : D2C_PRODUCTS;
    const base = getProductsByCategoryAndRange(source, category.slug, activeRange);
    return material === 'All' ? base : base.filter((p) => p.materialFamily === material);
  }, [catalogProducts, category.slug, activeRange, material]);

  const selectRange = (slug: string) => {
    const href =
      slug === 'all'
        ? `/showcase/categories/${category.slug}`
        : `/showcase/categories/${category.slug}?range=${encodeURIComponent(slug)}`;
    router.replace(href, { scroll: false });
  };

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
        {/* Exact Lujo Category Landing Masthead */}
        <section className="pt-28 sm:pt-32 pb-10 px-5 sm:px-8 lg:px-12">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="space-y-3 max-w-xl">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                {category.index} · {category.eyebrow}
              </p>
              <h1
                tabIndex={-1}
                data-d2c-page-heading="true"
                className="text-[clamp(2.5rem,5vw,4rem)] font-normal tracking-[-0.04em] leading-[1.02] focus:outline-none"
              >
                <CipherText text={category.title} triggerKey={category.slug} durationMs={300} />
              </h1>
              <p className="text-[15px] leading-relaxed text-[#4b4842]">{category.description}</p>
            </div>

            <p className="text-[12px] uppercase tracking-[0.1em] text-[#726d64] shrink-0">
              <CountUpNumber value={filtered.length} durationMs={300} /> pieces
            </p>
          </div>
        </section>

        {/* Sub-range horizontal uppercase tabs + FILTER + VIEW */}
        <div className="sticky top-[var(--d2c-nav-h,64px)] transition-[top] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-30 bg-white/95 backdrop-blur-md border-y border-[#e6e3dd] px-4 sm:px-8 lg:px-12">
          <div className="max-w-[1440px] mx-auto min-h-[56px] flex items-center justify-between gap-3 sm:gap-6">
            <div className="df-mask-edges-x df-rubberband-x flex items-center gap-5 sm:gap-6 overflow-x-auto df-no-scrollbar text-[12px] tracking-[0.08em] uppercase pr-2">
              <button
                type="button"
                onClick={() => selectRange('all')}
                className={`whitespace-nowrap py-1 cursor-pointer transition-colors ${
                  activeRange === 'all'
                    ? 'text-[#FF7700] font-semibold underline underline-offset-[6px] decoration-2 decoration-[#FF7700]'
                    : 'text-[#4b4842] hover:text-[#FF7700]'
                }`}
              >
                All {category.shortLabel}
              </button>
              {category.ranges.map((r) => (
                <button
                  key={r.slug}
                  type="button"
                  onClick={() => selectRange(r.slug)}
                  className={`whitespace-nowrap py-1 cursor-pointer transition-colors ${
                    activeRange === r.slug
                      ? 'text-[#FF7700] font-semibold underline underline-offset-[6px] decoration-2 decoration-[#FF7700]'
                      : 'text-[#4b4842] hover:text-[#FF7700]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 sm:gap-5 shrink-0 text-[12px] tracking-[0.08em] uppercase">
              <button
                type="button"
                onClick={() => setFilterOpen(true)}
                className="min-h-[44px] sm:min-h-0 px-2 sm:px-0 inline-flex items-center gap-1.5 cursor-pointer hover:text-[#FF7700] transition-colors"
              >
                <span>Filter</span>
                <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>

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
        <section className="px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
          <div className="max-w-[1440px] mx-auto">
            {filtered.length === 0 ? (
              <div className="py-20 text-center space-y-3">
                <p className="text-[18px] font-medium">No pieces match this filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setMaterial('All');
                    selectRange('all');
                  }}
                  className="text-[13px] underline underline-offset-4 cursor-pointer"
                >
                  Show all {category.title}
                </button>
              </div>
            ) : (
              <div className={`grid ${gridClass} gap-x-4 sm:gap-x-5 gap-y-10 sm:gap-y-12`}>
                {filtered.map((product, idx) => (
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
            )}
          </div>
        </section>
      </main>

      <D2cFooter />

      {filterOpen ? (
        <div role="dialog" aria-modal="true" aria-label="Filter category" className="fixed inset-0 z-[70] flex items-end sm:items-stretch justify-end">
          <div className="absolute inset-0 bg-[#141311]/35" onClick={() => setFilterOpen(false)} aria-hidden="true" />
          <aside className="df-origin-panel df-origin-panel-enter relative z-10 w-full sm:max-w-sm bg-white rounded-t-2xl sm:rounded-none max-h-[85dvh] sm:max-h-full sm:h-full border-t sm:border-t-0 sm:border-l border-[#e6e3dd] p-5 sm:p-8 df-safe-bottom flex flex-col justify-between overflow-y-auto">
            <div className="space-y-8">
              <div className="flex items-center justify-between border-b border-[#e6e3dd] pb-4">
                <h2 className="text-[18px] font-medium">Filter {category.title}</h2>
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setFilterOpen(false)}
                  className="w-11 h-11 sm:w-9 sm:h-9 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                </button>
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
            </div>

            <button
              type="button"
              onClick={() => setFilterOpen(false)}
              className="w-full min-h-[44px] h-11 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors df-squash-press mt-6"
            >
              Show {filtered.length} pieces
            </button>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

export function CategoryLandingClient({ category }: { category: PrimaryCategoryMeta }) {
  return (
    <Suspense fallback={<CatalogGridSkeleton count={6} />}>
      <CategoryLandingInner category={category} />
    </Suspense>
  );
}
