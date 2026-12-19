'use client';

import React, { useDeferredValue, useMemo } from 'react';
import {
  RIGIDITY_POINTS,
  SHOP_LOOK_SCENES,
  SHOWCASE_PRODUCTS,
  filterShowcaseProducts,
} from './showcaseData';
import { HeroSection } from './HeroSection';
import { HomeProductsSection } from './HomeProductsSection';
import { RigidityMacroSection } from './RigidityMacroSection';
import { ShopTheLookSection } from './ShopTheLookSection';
import { FloatingFooterSection } from './FloatingFooterSection';
import { FactoryApertureLoader } from './FactoryApertureLoader';
import { useShowcase } from './ShowcaseContext';
import { computeClampedOriginVars } from './ShowcaseMicroUI';

export function ShowcaseClient() {
  const {
    selectedSwatches,
    selectSwatch,
    addToBag,
    openCustomize,
    searchQuery,
    navOrigin,
    captureNavOrigin,
  } = useShowcase();

  const deferredQuery = useDeferredValue(searchQuery);

  const filteredProducts = useMemo(
    () => filterShowcaseProducts(SHOWCASE_PRODUCTS, deferredQuery),
    [deferredQuery]
  );

  const entryStyle = useMemo(() => {
    if (!navOrigin) return undefined;
    const vp =
      typeof window !== 'undefined'
        ? { width: window.innerWidth, height: window.innerHeight }
        : { width: 1280, height: 720 };
    return computeClampedOriginVars(navOrigin, vp, 'page') as React.CSSProperties;
  }, [navOrigin]);

  return (
    <div
      style={entryStyle}
      className={`min-h-screen bg-[#FAF8F5] text-[#18181B] overflow-x-clip ${
        navOrigin ? 'df-origin-page-enter' : ''
      }`}
    >
      <FactoryApertureLoader />
      <HeroSection />

      <HomeProductsSection
        products={filteredProducts}
        selectedSwatches={selectedSwatches}
        onSelectSwatch={selectSwatch}
        onOpenCustomize={(product, el) => openCustomize(product.id, el)}
        onAddToBag={addToBag}
        onNavigate={captureNavOrigin}
      />

      <RigidityMacroSection points={RIGIDITY_POINTS} />

      <ShopTheLookSection
        scenes={SHOP_LOOK_SCENES}
        onSelectProduct={(productId, el) => openCustomize(productId, el)}
      />

      <FloatingFooterSection />
    </div>
  );
}
