'use client';

import React, { useMemo } from 'react';
import { RIGIDITY_POINTS, SHOP_LOOK_SCENES, SHOWCASE_PRODUCTS } from './showcaseData';
import { HeroSection } from './HeroSection';
import { HomeProductsSection } from './HomeProductsSection';
import { RigidityMacroSection } from './RigidityMacroSection';
import { ShopTheLookSection } from './ShopTheLookSection';
import { FloatingFooterSection } from './FloatingFooterSection';
import { useShowcase } from './ShowcaseContext';

export function ShowcaseClient() {
  const {
    selectedSwatches,
    selectSwatch,
    addToBag,
    openCustomize,
    searchQuery,
    handleOpenConsult,
  } = useShowcase();

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SHOWCASE_PRODUCTS;
    return SHOWCASE_PRODUCTS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.materials.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] overflow-x-hidden">
      <HeroSection onOpenConsult={handleOpenConsult} />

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
