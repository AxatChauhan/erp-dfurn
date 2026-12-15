'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search, SlidersHorizontal, X } from 'lucide-react';
import { SHOWCASE_PRODUCTS } from './showcaseData';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { ShowcaseProductCard } from './ShowcaseProductCard';
import { FloatingFooterSection } from './FloatingFooterSection';
import { useShowcase } from './ShowcaseContext';

type CategoryFilter = 'All' | 'Living' | 'Outdoor';
type SortOrder = 'featured' | 'price-asc' | 'price-desc';

/**
 * Full Architectural Collection Catalog Page (`/showcase/products`)
 * reusing the diagonal sunlit cream stone backdrop, live color swatch image swapping,
 * 3D hover parallax, and floating Info Pop-Up product cards.
 */
export function ProductsCatalogClient() {
  const {
    selectedSwatches,
    selectSwatch,
    openCustomize,
    addToBag,
    searchQuery,
    setSearchQuery,
  } = useShowcase();

  const [category, setCategory] = useState<CategoryFilter>('All');
  const [sortOrder, setSortOrder] = useState<SortOrder>('featured');

  const counts = useMemo(
    () => ({
      All: SHOWCASE_PRODUCTS.length,
      Living: SHOWCASE_PRODUCTS.filter((p) => p.category === 'Living').length,
      Outdoor: SHOWCASE_PRODUCTS.filter((p) => p.category === 'Outdoor').length,
    }),
    []
  );

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = SHOWCASE_PRODUCTS.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.materials.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q)
      );
    });

    if (sortOrder === 'price-asc') {
      return [...filtered].sort((a, b) => a.numericPrice - b.numericPrice);
    }
    if (sortOrder === 'price-desc') {
      return [...filtered].sort((a, b) => b.numericPrice - a.numericPrice);
    }
    return filtered;
  }, [category, searchQuery, sortOrder]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] overflow-x-hidden flex flex-col justify-between">
      <div
        className="pb-16"
        style={{
          background:
            'radial-gradient(ellipse at 72% 10%, rgba(255,255,255,0.9) 0%, rgba(244,243,237,0.78) 52%, rgba(229,226,219,0.85) 100%), repeating-linear-gradient(128deg, rgba(255,255,255,0.5) 0px, rgba(255,255,255,0.5) 75px, rgba(0,0,0,0.035) 75px, rgba(0,0,0,0.035) 140px)',
        }}
      >
        <ShowcaseNavbar variant="solid" />

        <div className="max-w-7xl mx-auto px-5 sm:px-10 pt-8 sm:pt-12 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-black/10 pb-8">
            <div className="space-y-3 max-w-xl">
              <Link
                href="/showcase"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#555555] hover:text-[#FF7700] transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Showcase Home
              </Link>
              <div className="inline-flex items-center gap-2 ml-3 px-2.5 py-0.5 rounded-full bg-white/80 border border-black/10 text-[11px] font-medium uppercase tracking-wider text-[#FF7700]">
                Living &amp; Outdoor Collection
              </div>
              <h1 className="text-3xl sm:text-5xl font-medium tracking-tight text-[#111111] leading-[1.06]">
                Architectural Forms.
                <br />
                Built for Real Spaces.
              </h1>
              <p className="text-xs sm:text-sm text-[#555555] leading-relaxed">
                Hover or tap inspect on any piece for technical dimensions, dispatch lead time, and
                real-time material finish previews.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                role="group"
                aria-label="Filter collection by category"
                className="inline-flex rounded-full bg-white/90 border border-black/10 p-1 text-xs"
              >
                {(['All', 'Living', 'Outdoor'] as const).map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-full font-medium transition cursor-pointer ${
                        active ? 'bg-black text-white' : 'text-[#333333] hover:text-black'
                      }`}
                    >
                      {cat} ({counts[cat]})
                    </button>
                  );
                })}
              </div>

              <label className="inline-flex items-center gap-2 bg-white/90 border border-black/10 rounded-full px-3.5 py-1.5 text-xs text-[#333333]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#666666]" />
                <select
                  aria-label="Sort collection"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                  className="bg-transparent font-medium outline-none cursor-pointer"
                >
                  <option value="featured">Featured Order</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 bg-white/90 border border-black/10 rounded-full px-3.5 py-2 text-xs text-[#555555] w-full sm:w-80 focus-within:ring-1 focus-within:ring-black/30">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by piece, aluminum, bouclé..."
                aria-label="Filter catalog pieces"
                className="flex-1 bg-transparent text-xs text-[#111111] placeholder:text-[#777777] outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="text-[#777777] hover:text-black cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </label>

            <span className="text-xs text-[#555555] tabular-nums">
              Showing {visibleProducts.length} of {SHOWCASE_PRODUCTS.length} pieces
            </span>
          </div>

          {visibleProducts.length === 0 ? (
            <div className="bg-white/90 border border-black/10 rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm font-medium text-[#111111]">
                No collection pieces match &ldquo;{searchQuery}&rdquo; in {category}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('All');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-full bg-black hover:bg-[#FF7700] text-white text-xs font-semibold transition cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div
              data-testid="catalog-product-grid"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5"
            >
              {visibleProducts.map((product) => (
                <ShowcaseProductCard
                  key={product.id}
                  product={product}
                  selectedSwatchIndex={selectedSwatches[product.id] ?? 0}
                  onSelectSwatch={selectSwatch}
                  onOpenCustomize={(prod) => openCustomize(prod.id)}
                  onAddToBag={addToBag}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <FloatingFooterSection />
    </div>
  );
}
