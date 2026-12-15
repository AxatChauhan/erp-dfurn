'use client';

import React, { useMemo } from 'react';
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

export function ShowcaseClient() {
  const {
    selectedSwatches,
    selectSwatch,
    addToBag,
    openCustomize,
    searchQuery,
  } = useShowcase();

  const filteredProducts = useMemo(
    () => filterShowcaseProducts(SHOWCASE_PRODUCTS, searchQuery),
    [searchQuery]
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] overflow-x-clip">
      <FactoryApertureLoader />
      <HeroSection />

      <HomeProductsSection
        products={filteredProducts}
        selectedSwatches={selectedSwatches}
        onSelectSwatch={selectSwatch}
        onOpenCustomize={(product) => openCustomize(product.id)}
        onAddToBag={addToBag}
      />

      <RigidityMacroSection points={RIGIDITY_POINTS} />

      <ShopTheLookSection
        scenes={SHOP_LOOK_SCENES}
        onSelectProduct={(productId) => openCustomize(productId)}
      />

      <FloatingFooterSection />
    </div>
  );
}
