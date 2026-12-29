import React from 'react';

export function HeroSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading storefront"
      className="min-h-[100svh] bg-white text-[#141311] px-5 sm:px-8 lg:px-12 pt-24 pb-12 space-y-10"
    >
      <div className="max-w-[1440px] mx-auto space-y-6">
        <div className="h-[64dvh] min-h-[340px] w-full rounded-2xl df-skeleton-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-[4/4.2] rounded-xl df-skeleton-pulse" />
              <div className="h-4 w-2/3 rounded df-skeleton-pulse" />
              <div className="h-3 w-1/3 rounded df-skeleton-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CatalogGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading catalog"
      className="min-h-screen bg-white px-5 sm:px-8 lg:px-12 pt-28 pb-16"
    >
      <div className="max-w-[1440px] mx-auto space-y-8">
        <div className="space-y-3 max-w-md">
          <div className="h-10 w-56 rounded-lg df-skeleton-pulse" />
          <div className="h-4 w-full rounded df-skeleton-pulse" />
        </div>
        <div className="h-12 w-full rounded-xl df-skeleton-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-[4/4.2] rounded-xl df-skeleton-pulse" />
              <div className="h-4 w-3/4 rounded df-skeleton-pulse" />
              <div className="h-3.5 w-1/2 rounded df-skeleton-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PdpSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading product details"
      className="min-h-screen bg-white px-5 sm:px-8 lg:px-12 pt-20 pb-24"
    >
      <div className="max-w-[1360px] mx-auto space-y-6">
        <div className="h-[44dvh] min-h-[240px] w-full rounded-2xl df-skeleton-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3 space-y-3">
            <div className="h-5 w-32 rounded df-skeleton-pulse" />
            <div className="h-8 w-44 rounded df-skeleton-pulse" />
            <div className="h-4 w-full rounded df-skeleton-pulse" />
          </div>
          <div className="lg:col-span-5">
            <div className="aspect-[4/3.4] w-full rounded-2xl df-skeleton-pulse" />
          </div>
          <div className="lg:col-span-4 space-y-4">
            <div className="h-48 w-full rounded-2xl df-skeleton-pulse" />
            <div className="h-40 w-full rounded-2xl df-skeleton-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function DetailListSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading account details"
      className="min-h-screen bg-white px-5 sm:px-8 lg:px-12 pt-28 pb-16"
    >
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="h-8 w-64 rounded-lg df-skeleton-pulse" />
        <div className="h-28 w-full rounded-2xl df-skeleton-pulse" />
        <div className="h-36 w-full rounded-2xl df-skeleton-pulse" />
        <div className="h-36 w-full rounded-2xl df-skeleton-pulse" />
      </div>
    </div>
  );
}
