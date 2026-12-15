'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  SHOWCASE_PRODUCTS,
  STONE_BACKDROP_STYLE,
  filterShowcaseProducts,
} from './showcaseData';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { ShowcaseProductCard } from './ShowcaseProductCard';
import { FloatingFooterSection } from './FloatingFooterSection';
import { useShowcase } from './ShowcaseContext';

type CategoryFilter = 'All' | 'Living' | 'Outdoor';
type SortOrder = 'featured' | 'price-asc' | 'price-desc';

const COLLECTION_TYPES = [
  'All Collections',
  'Sofas',
  'Outdoor Sofas',
  'Outdoor Chairs',
  'Outdoor Tables',
  'Swings',
  'Loungers',
] as const;

const PAGE_BATCH_SIZE = 24;

/**
 * Full Architectural Collection Catalog Page (/showcase/products) surfacing all
 * real D'furn studio cutouts + finishes with Split-Plane Floor Shadow Parallax.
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
  const [collectionType, setCollectionType] = useState<string>('All Collections');
  const [sortOrder, setSortOrder] = useState<SortOrder>('featured');
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_BATCH_SIZE);

  const counts = useMemo(
    () => ({
      All: SHOWCASE_PRODUCTS.length,
      Living: SHOWCASE_PRODUCTS.filter((p) => p.category === 'Living').length,
      Outdoor: SHOWCASE_PRODUCTS.filter((p) => p.category === 'Outdoor').length,
    }),
    []
  );

  const visibleProducts = useMemo(() => {
    const queryFiltered = filterShowcaseProducts(SHOWCASE_PRODUCTS, searchQuery);
    const filtered = queryFiltered.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (collectionType !== 'All Collections' && p.collectionCategory !== collectionType) {
        return false;
      }
      return true;
    });

    if (sortOrder === 'price-asc') {
      return [...filtered].sort((a, b) => (a.numericPrice || 999999) - (b.numericPrice || 999999));
    }
    if (sortOrder === 'price-desc') {
      return [...filtered].sort((a, b) => b.numericPrice - a.numericPrice);
    }
    return filtered;
  }, [category, collectionType, searchQuery, sortOrder]);

  const displayedProducts = visibleProducts.slice(0, visibleLimit);
  const hasMore = displayedProducts.length < visibleProducts.length;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1c1b19] overflow-x-clip flex flex-col justify-between">
      <div className="pb-16" style={STONE_BACKDROP_STYLE}>
        <ShowcaseNavbar variant="solid" />

        <div className="max-w-7xl mx-auto px-5 sm:px-10 pt-8 sm:pt-12 space-y-7">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-black/10 pb-8">
            <div className="space-y-3 max-w-xl">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/showcase"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#46443f] hover:text-[#FF7700] transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Showcase Home
                </Link>
                <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-white/80 border border-black/10 text-[11px] font-medium uppercase tracking-wider text-[#FF7700]">
                  Living &amp; Outdoor Collection
                </div>
              </div>
              <h1 className="text-3xl sm:text-5xl font-medium tracking-tight text-[#1c1b19] leading-[1.06]">
                Architectural Forms.
                <br />
                Built for Real Spaces.
              </h1>
              <p className="text-xs sm:text-sm text-[#46443f] leading-relaxed">
                Explore {SHOWCASE_PRODUCTS.length} custom-made sofas, outdoor lounges, tables, and
                swings with real studio colour switches, floor-shadow parallax, and joinery callouts.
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
                      onClick={() => {
                        setCategory(cat);
                        setCollectionType('All Collections');
                        setVisibleLimit(PAGE_BATCH_SIZE);
                      }}
                      className={`px-3.5 py-1.5 rounded-full font-medium transition cursor-pointer ${
                        active ? 'bg-[#1c1b19] text-white' : 'text-[#46443f] hover:text-black'
                      }`}
                    >
                      {cat} ({counts[cat]})
                    </button>
                  );
                })}
              </div>

              <label className="inline-flex items-center gap-2 bg-white/90 border border-black/10 rounded-full px-3.5 py-1.5 text-xs text-[#46443f]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#67645d]" />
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

          <div className="flex flex-wrap items-center gap-2">
            {COLLECTION_TYPES.map((typeName) => {
              const active = collectionType === typeName;
              return (
                <button
                  key={typeName}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setCollectionType(typeName);
                    setCategory('All');
                    setVisibleLimit(PAGE_BATCH_SIZE);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                    active
                      ? 'bg-[#1c1b19] border-[#1c1b19] text-white'
                      : 'bg-white/85 border-black/10 text-[#46443f] hover:border-black/30'
                  }`}
                >
                  {typeName}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 bg-white/90 border border-black/10 rounded-full px-3.5 py-2 text-xs text-[#46443f] w-full sm:w-80 focus-within:ring-1 focus-within:ring-black/30">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by piece, aluminum, boucle..."
                aria-label="Filter catalog pieces"
                className="flex-1 bg-transparent text-xs text-[#1c1b19] placeholder:text-[#67645d] outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="text-[#67645d] hover:text-black cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </label>

            <span className="text-xs text-[#46443f] tabular-nums">
              Showing {displayedProducts.length} of {visibleProducts.length} matching pieces
            </span>
          </div>

          {displayedProducts.length === 0 ? (
            <div className="bg-white/90 border border-black/10 rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm font-medium text-[#1c1b19]">
                No collection pieces match &ldquo;{searchQuery}&rdquo; in {collectionType}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('All');
                  setCollectionType('All Collections');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-full bg-[#1c1b19] hover:bg-[#FF7700] text-white text-xs font-semibold transition cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div
                data-testid="catalog-product-grid"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5"
              >
                {displayedProducts.map((product) => (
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

              {hasMore && (
                <div className="flex justify-center gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + PAGE_BATCH_SIZE)}
                    className="px-5 py-2.5 rounded-full bg-white border border-black/15 hover:border-[#1c1b19] text-xs font-semibold text-[#1c1b19] transition cursor-pointer shadow-xs"
                  >
                    Load More (+{Math.min(PAGE_BATCH_SIZE, visibleProducts.length - displayedProducts.length)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(visibleProducts.length)}
                    className="px-5 py-2.5 rounded-full bg-[#1c1b19] hover:bg-[#FF7700] text-white text-xs font-semibold transition cursor-pointer"
                  >
                    Show All {visibleProducts.length} Pieces
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <FloatingFooterSection />
    </div>
  );
}
