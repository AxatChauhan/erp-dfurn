'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  RIGIDITY_POINTS,
  SHOP_LOOK_SCENES,
  SHOWCASE_PRODUCTS,
  type ShowcaseProduct,
  type ShowcaseProductId,
} from './showcaseData';
import { HeroSection } from './HeroSection';
import { HomeProductsSection } from './HomeProductsSection';
import { RigidityMacroSection } from './RigidityMacroSection';
import { ShopTheLookSection } from './ShopTheLookSection';
import { FloatingFooterSection } from './FloatingFooterSection';
import { CustomizeModal } from './CustomizeModal';
import { CustomCursor } from './CustomCursor';

interface BagEntry {
  product: ShowcaseProduct;
  swatchName: string;
}

export function ShowcaseClient() {
  const [selectedSwatches, setSelectedSwatches] = useState<Record<ShowcaseProductId, number>>({
    'olive-sofa': 0,
    'terracotta-daybed': 0,
    'woven-chair': 0,
    'round-table': 0,
  });
  const [bagItems, setBagItems] = useState<BagEntry[]>([]);
  const [customizeProductId, setCustomizeProductId] = useState<ShowcaseProductId | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [bagDrawerOpen, setBagDrawerOpen] = useState(false);
  const bagCloseRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!bagDrawerOpen) return;
    bagCloseRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBagDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bagDrawerOpen]);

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

  const customizeProduct = useMemo(
    () => SHOWCASE_PRODUCTS.find((p) => p.id === customizeProductId) ?? null,
    [customizeProductId]
  );

  const handleSelectSwatch = (productId: ShowcaseProductId, swatchIndex: number) => {
    setSelectedSwatches((prev) => ({ ...prev, [productId]: swatchIndex }));
  };

  const handleAddToBag = (product: ShowcaseProduct, swatchName: string) => {
    setBagItems((prev) => [...prev, { product, swatchName }]);
    setCustomizeProductId(null);
    toast.success(`Added ${product.name} (${swatchName}) to Quote Bag`);
  };

  const handleRemoveFromBag = (index: number) => {
    setBagItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleOpenConsult = () => {
    toast.info('Free Design Consultation & Trade Swatch Kit — scroll to footer or reach us at +91 98200 00000.');
    document.getElementById('sec-footer')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] overflow-x-hidden">
      <CustomCursor />
      <HeroSection
        bagCount={bagItems.length}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenConsult={handleOpenConsult}
        onOpenBag={() => setBagDrawerOpen(true)}
      />

      <HomeProductsSection
        products={filteredProducts}
        selectedSwatches={selectedSwatches}
        onSelectSwatch={handleSelectSwatch}
        onOpenCustomize={(product) => setCustomizeProductId(product.id)}
        onAddToBag={handleAddToBag}
      />

      <RigidityMacroSection points={RIGIDITY_POINTS} />

      <ShopTheLookSection
        scenes={SHOP_LOOK_SCENES}
        onSelectProduct={(productId) => setCustomizeProductId(productId)}
      />

      <FloatingFooterSection />

      <CustomizeModal
        product={customizeProduct}
        selectedSwatchIndex={customizeProduct ? selectedSwatches[customizeProduct.id] ?? 0 : 0}
        onSelectSwatch={handleSelectSwatch}
        onAddToBag={handleAddToBag}
        onClose={() => setCustomizeProductId(null)}
      />

      {bagDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quote Bag"
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBagDrawerOpen(false);
          }}
        >
          <div className="w-full max-w-md bg-white text-[#18181B] h-full p-6 flex flex-col justify-between shadow-2xl">
            <div className="space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-black/10 pb-3">
                <h2 className="text-base font-semibold">Quote Bag ({bagItems.length})</h2>
                <button
                  ref={bagCloseRef}
                  type="button"
                  onClick={() => setBagDrawerOpen(false)}
                  aria-label="Close quote bag"
                  className="w-8 h-8 rounded-full bg-[#F4F3ED] hover:bg-black hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {bagItems.length === 0 ? (
                <p className="text-xs text-[#666666] py-8 text-center">
                  Your quote bag is empty. Pick a finish swatch or click any Shop the Look piece to add items.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {bagItems.map((entry, idx) => (
                    <li
                      key={`${entry.product.id}-${idx}`}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-black/5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#111111] truncate">{entry.product.name}</div>
                        <div className="text-[#666666] truncate">{entry.swatchName}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-semibold">{entry.product.priceLabel}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveFromBag(idx)}
                          aria-label={`Remove ${entry.product.name} from bag`}
                          className="p-1.5 rounded-full text-[#666666] hover:bg-black/10 hover:text-black transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setBagDrawerOpen(false);
                handleOpenConsult();
              }}
              className="w-full py-3 rounded-full bg-[#FF7700] hover:bg-[#e86c00] text-white text-xs font-semibold transition cursor-pointer"
            >
              Request Custom Quote &amp; Swatches
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
