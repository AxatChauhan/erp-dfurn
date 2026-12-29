'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Search, X } from 'lucide-react';
import { useShowcase } from './ShowcaseContext';
import { D2C_PRODUCTS, type D2CProduct } from './d2cCatalogEnrichment';
import { filterProductsByQuery } from './searchUtils';
import { computeClampedOriginVars } from './originUtils';
import { CipherText } from './CipherText';
import { CountUpNumber, CountUpPrice } from './CountUpValue';
import { useDebouncedValue } from './usePhoneLayout';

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
  const debouncedQuery = useDebouncedValue(searchQuery, 280);
  const [apiResults, setApiResults] = useState<D2CProduct[] | null>(null);
  const [totalMatches, setTotalMatches] = useState<number>(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);

  const localFallback = useMemo(
    () =>
      filterProductsByQuery(
        catalogProducts.length > 0 ? catalogProducts : D2C_PRODUCTS,
        debouncedQuery
      ).slice(0, 8),
    [catalogProducts, debouncedQuery]
  );

  useEffect(() => {
    if (!searchOpen) return;
    const controller = new AbortController();
    const q = debouncedQuery.trim();
    const raf = window.requestAnimationFrame(() => setLoading(true));

    fetch(
      `/api/showcase/search?q=${encodeURIComponent(q)}&page=1&limit=8`,
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; items?: D2CProduct[]; total?: number; hasMore?: boolean } | null) => {
        if (!json?.ok || !Array.isArray(json.items)) return;
        setApiResults(json.items);
        setTotalMatches(Number(json.total ?? json.items.length));
        setPage(1);
        setHasMore(Boolean(json.hasMore));
      })
      .catch(() => {
        // Offline/error falls back seamlessly to local fuzzy match
      })
      .finally(() => setLoading(false));

    return () => {
      window.cancelAnimationFrame(raf);
      controller.abort();
    };
  }, [searchOpen, debouncedQuery]);

  const loadMore = async () => {
    const nextPage = page + 1;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/showcase/search?q=${encodeURIComponent(debouncedQuery.trim())}&page=${nextPage}&limit=8`
      );
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        items?: D2CProduct[];
        hasMore?: boolean;
      } | null;
      if (json?.ok && Array.isArray(json.items)) {
        setApiResults((prev) => [...(prev ?? []), ...json.items!]);
        setPage(nextPage);
        setHasMore(Boolean(json.hasMore));
      }
    } finally {
      setLoading(false);
    }
  };

  const results = apiResults ?? localFallback;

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
        className="df-origin-panel df-origin-panel-enter relative z-10 w-full bg-white text-[#141311] border-b border-[#e6e3dd] shadow-[0_24px_70px_-30px_rgba(20,19,17,0.25)] max-h-[92dvh] overscroll-contain overflow-y-auto df-safe-bottom"
      >
        <div className="max-w-[1320px] mx-auto px-4 sm:px-8 lg:px-12 py-5 sm:py-8 space-y-5 sm:space-y-6">
          <div className="flex items-center gap-3 border-b border-[#141311] focus-within:border-[#FF7700] pb-3 transition-colors">
            <Search className="w-5 h-5 text-[#5a564f] shrink-0" strokeWidth={1.65} aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sofas, loungers, desks, boucle, outdoor..."
              className="w-full min-w-0 bg-transparent text-base sm:text-[22px] tracking-[-0.02em] placeholder:text-[#7c766d] focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="min-h-[44px] px-2 text-[12px] uppercase tracking-[0.08em] text-[#5a564f] hover:text-[#141311] cursor-pointer shrink-0"
              >
                Clear
              </button>
            ) : null}
            <button
              type="button"
              onClick={closeSearch}
              aria-label="Close search"
              className="min-h-[44px] px-3 rounded-full flex items-center justify-center gap-1.5 hover:bg-black/5 cursor-pointer shrink-0 df-squash-press"
            >
              <X className="w-5 h-5" strokeWidth={1.65} aria-hidden="true" />
              <span className="hidden sm:inline text-[12px] font-medium">Close</span>
            </button>
          </div>

          <div className="flex items-center justify-between text-[12px] uppercase tracking-[0.08em] text-[#5a564f]">
            <CipherText
              text={debouncedQuery.trim() ? `Matches for "${debouncedQuery.trim()}"` : 'Featured pieces'}
              triggerKey={debouncedQuery.trim()}
              durationMs={220}
            />
            <span>
              <CountUpNumber value={apiResults ? totalMatches : results.length} durationMs={240} />{' '}
              {apiResults ? 'found' : 'shown'}
            </span>
          </div>

          {loading && results.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="space-y-2.5">
                  <div className="aspect-[4/4.3] w-full df-skeleton-pulse" />
                  <div className="h-4 w-3/4 rounded df-skeleton-pulse" />
                  <div className="h-3 w-1/2 rounded df-skeleton-pulse" />
                </div>
              ))}
            </div>
          ) : results.length === 0 ? (
            <p className="py-10 text-center text-[15px] text-[#5a564f]">
              No pieces matched &ldquo;{debouncedQuery}&rdquo;. Try sofa, lounger, desk, or foyer.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5">
              {results.map((product, idx) => (
                <Link
                  key={product.id}
                  href={`/showcase/products/${product.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    closeSearch();
                    navigateWithOrigin(`/showcase/products/${product.id}`, e.currentTarget, product.id);
                  }}
                  style={{ '--stagger-idx': idx } as React.CSSProperties}
                  className="group block df-stagger-item"
                >
                  <div className="relative aspect-[4/4.3] w-full bg-[#f7f6f4] overflow-hidden">
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      loading="lazy"
                      sizes="(min-width: 640px) 22vw, 45vw"
                      className="object-contain p-4 df-ph-multiply transition-opacity duration-300 group-hover:opacity-0"
                    />
                    <Image
                      src={product.lifestyleImage}
                      alt={`${product.name} in room`}
                      fill
                      loading="lazy"
                      sizes="(min-width: 640px) 22vw, 45vw"
                      className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    />
                  </div>
                  <div className="pt-2.5 flex items-baseline justify-between gap-2 df-follow-detail">
                    <span className="text-[13px] font-medium truncate">{product.name}</span>
                    <CountUpPrice value={product.numericPrice} className="text-[13px] shrink-0" />
                  </div>
                  <p className="text-[12px] text-[#5a564f]">{product.rangeLabel}</p>
                </Link>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-[#e6e3dd] flex flex-wrap items-center justify-between gap-3">
            {hasMore ? (
              <button
                type="button"
                disabled={loading}
                onClick={loadMore}
                className="min-h-[44px] px-5 rounded-full border border-[#141311] text-[12px] font-semibold uppercase tracking-[0.08em] hover:bg-[#f7f6f4] cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Loading...' : 'Load more results'}
              </button>
            ) : (
              <span />
            )}
            <Link
              href={`/showcase/products${debouncedQuery.trim() ? `?q=${encodeURIComponent(debouncedQuery.trim())}` : ''}`}
              onClick={(e) => {
                e.preventDefault();
                closeSearch();
                navigateWithOrigin(
                  `/showcase/products${debouncedQuery.trim() ? `?q=${encodeURIComponent(debouncedQuery.trim())}` : ''}`,
                  e.currentTarget
                );
              }}
              className="min-h-[44px] px-5 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] font-semibold uppercase tracking-[0.08em] inline-flex items-center justify-center transition-colors df-squash-press"
            >
              View full catalogue
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
