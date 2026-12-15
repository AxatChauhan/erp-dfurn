'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  SHOWCASE_PRODUCTS,
  type ShowcaseProduct,
  type ShowcaseProductId,
} from './showcaseData';
import { CustomizeModal } from './CustomizeModal';
import { CustomCursor } from './CustomCursor';

export const INTRO_STORAGE_KEY = 'dfurn_showcase_intro_seen';

export type ShowcaseIntroState = 'active' | 'revealing' | 'done';

export interface BagEntry {
  product: ShowcaseProduct;
  swatchName: string;
}

interface ShowcaseContextValue {
  selectedSwatches: Record<ShowcaseProductId, number>;
  selectSwatch: (productId: ShowcaseProductId, swatchIndex: number) => void;
  bagItems: BagEntry[];
  addToBag: (product: ShowcaseProduct, swatchName: string) => void;
  removeFromBag: (index: number) => void;
  customizeProductId: ShowcaseProductId | null;
  openCustomize: (productId: ShowcaseProductId) => void;
  closeCustomize: () => void;
  openBag: () => void;
  language: 'EN' | 'HI';
  setLanguage: (lang: 'EN' | 'HI') => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  handleOpenConsult: () => void;
  introState: ShowcaseIntroState;
  startIntroReveal: () => void;
  completeIntro: () => void;
  skipIntro: () => void;
  replayIntro: () => void;
}

const ShowcaseContext = createContext<ShowcaseContextValue | null>(null);

export function ShowcaseProvider({ children }: { children: React.ReactNode }) {
  const [selectedSwatches, setSelectedSwatches] = useState<Record<ShowcaseProductId, number>>({
    'olive-sofa': 0,
    'terracotta-daybed': 0,
    'woven-chair': 0,
    'round-table': 0,
  });
  const [bagItems, setBagItems] = useState<BagEntry[]>([]);
  const [customizeProductId, setCustomizeProductId] = useState<ShowcaseProductId | null>(null);
  const [bagDrawerOpen, setBagDrawerOpen] = useState(false);
  const [language, setLanguage] = useState<'EN' | 'HI'>('EN');
  const [searchQuery, setSearchQuery] = useState('');
  const [introState, setIntroState] = useState<ShowcaseIntroState>('active');
  const bagCloseRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    try {
      const seen = sessionStorage.getItem(INTRO_STORAGE_KEY) === '1';
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const markedSkip = document.documentElement.dataset.dfurnIntro === 'skip';
      if (seen || reduced || markedSkip) {
        document.documentElement.dataset.dfurnIntro = 'skip';
        const rafId = window.requestAnimationFrame(() => setIntroState('done'));
        return () => window.cancelAnimationFrame(rafId);
      }
    } catch {
      // Ignore storage access errors in restricted browsing modes
    }
  }, []);

  const persistIntroSeen = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // Ignore storage write errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.dfurnIntro = 'skip';
    }
  }, []);

  const startIntroReveal = useCallback(() => {
    setIntroState((prev) => (prev === 'active' ? 'revealing' : prev));
  }, []);

  const completeIntro = useCallback(() => {
    persistIntroSeen();
    setIntroState('done');
  }, [persistIntroSeen]);

  const skipIntro = useCallback(() => {
    persistIntroSeen();
    setIntroState('done');
  }, [persistIntroSeen]);

  const replayIntro = useCallback(() => {
    if (typeof document !== 'undefined') {
      delete document.documentElement.dataset.dfurnIntro;
    }
    setIntroState('active');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    if (!bagDrawerOpen) return;
    bagCloseRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBagDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bagDrawerOpen]);

  const selectSwatch = useCallback((productId: ShowcaseProductId, swatchIndex: number) => {
    setSelectedSwatches((prev) => ({ ...prev, [productId]: swatchIndex }));
  }, []);

  const addToBag = useCallback((product: ShowcaseProduct, swatchName: string) => {
    setBagItems((prev) => [...prev, { product, swatchName }]);
    setCustomizeProductId(null);
    toast.success(`Added ${product.name} (${swatchName}) to Quote Bag`);
  }, []);

  const removeFromBag = useCallback((index: number) => {
    setBagItems((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const openCustomize = useCallback((productId: ShowcaseProductId) => {
    setCustomizeProductId(productId);
  }, []);

  const closeCustomize = useCallback(() => {
    setCustomizeProductId(null);
  }, []);

  const openBag = useCallback(() => {
    setBagDrawerOpen(true);
  }, []);

  const handleOpenConsult = useCallback(() => {
    toast.info(
      'Free Design Consultation & Trade Swatch Kit — scroll to footer or reach us at +91 98200 00000.'
    );
    const footers = Array.from(document.querySelectorAll<HTMLElement>('[data-showcase-footer="true"]'));
    const visibleFooter =
      footers.find((el) => el.getClientRects().length > 0) ?? footers[0] ?? null;
    visibleFooter?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const customizeProduct = useMemo(
    () => SHOWCASE_PRODUCTS.find((p) => p.id === customizeProductId) ?? null,
    [customizeProductId]
  );

  const value = useMemo<ShowcaseContextValue>(
    () => ({
      selectedSwatches,
      selectSwatch,
      bagItems,
      addToBag,
      removeFromBag,
      customizeProductId,
      openCustomize,
      closeCustomize,
      openBag,
      language,
      setLanguage,
      searchQuery,
      setSearchQuery,
      handleOpenConsult,
      introState,
      startIntroReveal,
      completeIntro,
      skipIntro,
      replayIntro,
    }),
    [
      selectedSwatches,
      selectSwatch,
      bagItems,
      addToBag,
      removeFromBag,
      customizeProductId,
      openCustomize,
      closeCustomize,
      openBag,
      language,
      searchQuery,
      handleOpenConsult,
      introState,
      startIntroReveal,
      completeIntro,
      skipIntro,
      replayIntro,
    ]
  );

  return (
    <ShowcaseContext.Provider value={value}>
      <CustomCursor />
      {children}

      <CustomizeModal
        product={customizeProduct}
        selectedSwatchIndex={customizeProduct ? selectedSwatches[customizeProduct.id] ?? 0 : 0}
        onSelectSwatch={selectSwatch}
        onAddToBag={addToBag}
        onClose={closeCustomize}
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
                  Your quote bag is empty. Pick a finish swatch or click any Shop the Look piece to
                  add items.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {bagItems.map((entry, idx) => (
                    <li
                      key={`${entry.product.id}-${idx}`}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-black/5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#111111] truncate">
                          {entry.product.name}
                        </div>
                        <div className="text-[#666666] truncate">{entry.swatchName}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-semibold">{entry.product.priceLabel}</span>
                        <button
                          type="button"
                          onClick={() => removeFromBag(idx)}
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
    </ShowcaseContext.Provider>
  );
}

export function useShowcase(): ShowcaseContextValue {
  const ctx = useContext(ShowcaseContext);
  if (!ctx) {
    throw new Error('useShowcase must be used inside <ShowcaseProvider>.');
  }
  return ctx;
}
