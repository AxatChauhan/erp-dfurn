'use client';

import React, { useDeferredValue, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Search, X } from 'lucide-react';
import { useShowcase } from './ShowcaseContext';
import { D2C_PRODUCTS } from './d2cCatalogEnrichment';
import { filterProductsByQuery } from './searchUtils';
import { computeClampedOriginVars } from './originUtils';
import { CipherText } from './CipherText';
import { CountUpNumber, CountUpPrice } from './CountUpValue';

export function SearchOverlay() {
  const {
    searchOpen,
    closeSearch,
    searchQuery,
    setSearchQuery,
    navOrigin,
    navigateWithOrigin,
    catalogProducts,
  } = useShowcase();

  const inputRef = useRef<HTMLInputElement | null>(null);
  const deferredQuery = useDeferredValue(searchQuery);

  const results = useMemo(
    () =>
      filterProductsByQuery(
        catalogProducts.length > 0 ? catalogProducts : D2C_PRODUCTS,
        deferredQuery
      ).slice(0, 8),
    [catalogProducts, deferredQuery]
  );

  useEffect(() => {
    if (!searchOpen) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSearch();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [searchOpen, closeSearch]);

  if (!searchOpen) return null;

  const vp =
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 720 };
  const originVars = computeClampedOriginVars(navOrigin, vp, 'dialog') as React.CSSProperties;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search D'furn products"
      data-testid="d2c-search-overlay"
      className="fixed inset-0 z-[70] flex flex-col"
    >
      <div
        className="absolute inset-0 bg-[#141311]/35 backdrop-blur-[2px]"
        onClick={closeSearch}
        aria-hidden="true"
      />
      <div
        style={originVars}
        className="df-origin-panel df-origin-panel-enter relative z-10 w-full bg-white text-[#141311] border-b border-[#e6e3dd] shadow-[0_24px_70px_-30px_rgba(20,19,17,0.25)] max-h-[88svh] overflow-y-auto"
      >
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-12 py-6 sm:py-8 space-y-6">
          <div className="flex items-center gap-4 border-b border-[#141311] focus-within:border-[#FF7700] pb-3 transition-colors">
            <Search className="w-5 h-5 text-[#5a564f] shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sofas, loungers, desks, boucle, outdoor..."
              className="w-full bg-transparent text-[18px] sm:text-[22px] tracking-[-0.02em] placeholder:text-[#7c766d] focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[12px] uppercase tracking-[0.08em] text-[#5a564f] hover:text-[#141311] cursor-pointer shrink-0"
              >
                Clear
              </button>
            ) : null}
            <button
              type="button"
              onClick={closeSearch}
              aria-label="Close search"
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between text-[12px] uppercase tracking-[0.08em] text-[#5a564f]">
            <CipherText
              text={deferredQuery.trim() ? `Matches for "${deferredQuery.trim()}"` : 'Featured pieces'}
              triggerKey={deferredQuery.trim()}
              durationMs={260}
            />
            <span>
              <CountUpNumber value={results.length} durationMs={260} /> shown
            </span>
          </div>

          {results.length === 0 ? (
            <p className="py-10 text-center text-[15px] text-[#5a564f]">
              No pieces matched &ldquo;{deferredQuery}&rdquo;. Try sofa, lounger, desk, or foyer.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5">
              {results.map((product) => (
                <Link
                  key={product.id}
                  href={`/showcase/products/${product.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    closeSearch();
                    navigateWithOrigin(`/showcase/products/${product.id}`, e.currentTarget, product.id);
                  }}
                  className="group block"
                >
                  <div className="relative aspect-[4/4.3] w-full bg-[#f7f6f4] overflow-hidden">
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      sizes="(min-width: 640px) 22vw, 45vw"
                      className="object-contain p-4 df-ph-multiply transition-opacity duration-300 group-hover:opacity-0"
                    />
                    <Image
                      src={product.lifestyleImage}
                      alt={`${product.name} in room`}
                      fill
                      sizes="(min-width: 640px) 22vw, 45vw"
                      className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    />
                  </div>
                  <div className="pt-2.5 flex items-baseline justify-between gap-2">
                    <span className="text-[13px] font-medium truncate">{product.name}</span>
                    <CountUpPrice value={product.numericPrice} className="text-[13px] shrink-0" />
                  </div>
                  <p className="text-[12px] text-[#5a564f]">{product.rangeLabel}</p>
                </Link>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-[#e6e3dd] flex items-center justify-end">
            <Link
              href={`/showcase/products${deferredQuery.trim() ? `?q=${encodeURIComponent(deferredQuery.trim())}` : ''}`}
              onClick={(e) => {
                e.preventDefault();
                closeSearch();
                navigateWithOrigin(
                  `/showcase/products${deferredQuery.trim() ? `?q=${encodeURIComponent(deferredQuery.trim())}` : ''}`,
                  e.currentTarget
                );
              }}
              className="text-[13px] font-medium underline underline-offset-4 hover:opacity-70"
            >
              View full catalogue
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
