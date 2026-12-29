'use client';

import React, { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Columns2, Square } from 'lucide-react';
import {
  D2C_PRIMARY_CATEGORIES,
  type PrimaryCategorySlug,
} from './showcaseCategories';
import {
  D2C_SHOWCASE_SETS,
  getShowcaseSetGroups,
  getShowcaseSetsByCategory,
} from './showcaseSets';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { ShowcaseSetCard } from './ShowcaseSetCard';
import { CatalogGridSkeleton } from './ShowcaseSkeletons';
import { D2cFooter } from './D2cFooter';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';
import { useShowcase } from './ShowcaseContext';

type SetGridDensity = 1 | 2;

function SetsCatalogInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const catParam = searchParams.get('category');
  const initialCat: PrimaryCategorySlug | 'all' = D2C_PRIMARY_CATEGORIES.some(
    (c) => c.slug === catParam
  )
    ? (catParam as PrimaryCategorySlug)
    : 'all';

  const { navigateWithOrigin } = useShowcase();
  const [activeCat, setActiveCat] = useState<PrimaryCategorySlug | 'all'>(initialCat);
  const [density, setDensity] = useState<SetGridDensity>(2);

  const selectCategory = (slug: PrimaryCategorySlug | 'all') => {
    setActiveCat(slug);
    const href =
      slug === 'all'
        ? '/showcase/sets'
        : `/showcase/sets?category=${encodeURIComponent(slug)}`;
    router.replace(href, { scroll: false });
  };

  const groups = useMemo(() => getShowcaseSetGroups(), []);
  const filteredSets = useMemo(() => getShowcaseSetsByCategory(activeCat), [activeCat]);

  const gridClass =
    density === 1 ? 'grid-cols-1 max-w-[960px] mx-auto' : 'grid-cols-1 lg:grid-cols-2';

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />

      <main id="d2c-main-content">
        {/* Masthead */}
        <section className="pt-28 sm:pt-32 pb-10 px-5 sm:px-8 lg:px-12">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="space-y-3 max-w-xl">
              <h1
                tabIndex={-1}
                data-d2c-page-heading="true"
                className="text-[clamp(2.5rem,5vw,4rem)] font-normal tracking-[-0.04em] leading-[1.02] focus:outline-none"
              >
                <CipherText text="Curated Sets" durationMs={300} />
              </h1>
              <p className="text-[15px] leading-relaxed text-[#4b4842]">
                Two premade room ensembles per category across living, bedroom, outdoor, study, and foyer spaces. Select any set photograph to explore and configure its pieces.
              </p>
            </div>

            <p className="text-[12px] uppercase tracking-[0.1em] text-[#726d64] shrink-0">
              <CountUpNumber value={filteredSets.length} durationMs={320} /> sets ·{' '}
              {activeCat === 'all' ? `${D2C_PRIMARY_CATEGORIES.length} spaces` : '1 space'}
            </p>
          </div>
        </section>

        {/* Sticky Category Filter Bar synced with Navbar */}
        <div className="sticky top-[var(--d2c-nav-h,64px)] transition-[top] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-30 bg-white/95 backdrop-blur-md border-y border-[#e6e3dd] px-4 sm:px-8 lg:px-12">
          <div className="max-w-[1440px] mx-auto min-h-[56px] flex items-center justify-between gap-4 sm:gap-6">
            <div className="df-mask-edges-x df-rubberband-x flex items-center gap-5 sm:gap-6 overflow-x-auto df-no-scrollbar text-[12px] tracking-[0.08em] uppercase pr-2">
              <button
                type="button"
                onClick={() => selectCategory('all')}
                className={`whitespace-nowrap py-1 cursor-pointer transition-colors ${
                  activeCat === 'all'
                    ? 'text-[#FF7700] font-semibold underline underline-offset-[6px] decoration-2 decoration-[#FF7700]'
                    : 'text-[#4b4842] hover:text-[#FF7700]'
                }`}
              >
                All Sets ({D2C_SHOWCASE_SETS.length})
              </button>
              {D2C_PRIMARY_CATEGORIES.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => selectCategory(cat.slug)}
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

            <div className="hidden lg:flex items-center gap-1.5 shrink-0 text-[12px] tracking-[0.08em] uppercase">
              <span className="text-[#7c766d] mr-1">View</span>
              <button
                type="button"
                aria-label="Single column view"
                aria-pressed={density === 1}
                onClick={() => setDensity(1)}
                className={`p-1 cursor-pointer ${density === 1 ? 'text-[#141311]' : 'text-[#7c766d]'}`}
              >
                <Square className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Two column view"
                aria-pressed={density === 2}
                onClick={() => setDensity(2)}
                className={`p-1 cursor-pointer ${density === 2 ? 'text-[#141311]' : 'text-[#7c766d]'}`}
              >
                <Columns2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Grouped Category Sections or Filtered Category Grid */}
        <section className="px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
          <div className="max-w-[1440px] mx-auto space-y-16">
            {activeCat === 'all' ? (
              groups.map(({ category, sets }) => (
                <div
                  key={category.slug}
                  data-testid={`sets-group-${category.slug}`}
                  className="space-y-8"
                >
                  <div className="text-center pb-3 border-b border-[#e6e3dd]">
                    <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-medium tracking-[-0.03em] leading-tight text-[#141311]">
                      {category.title}
                    </h2>
                  </div>

                  <div className={`grid ${gridClass} gap-7`}>
                    {sets.map((set) => (
                      <ShowcaseSetCard
                        key={set.id}
                        set={set}
                        onNavigate={navigateWithOrigin}
                      />
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <div className="space-y-8">
                <div className="text-center pb-3 border-b border-[#e6e3dd]">
                  <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-medium tracking-[-0.03em] leading-tight text-[#141311]">
                    {D2C_PRIMARY_CATEGORIES.find((c) => c.slug === activeCat)?.title}
                  </h2>
                </div>
                <div className={`grid ${gridClass} gap-7`}>
                  {filteredSets.map((set) => (
                    <ShowcaseSetCard
                      key={set.id}
                      set={set}
                      onNavigate={navigateWithOrigin}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <D2cFooter />
    </div>
  );
}

export function SetsCatalogClient() {
  return (
    <Suspense fallback={<CatalogGridSkeleton count={4} />}>
      <SetsCatalogInner />
    </Suspense>
  );
}
