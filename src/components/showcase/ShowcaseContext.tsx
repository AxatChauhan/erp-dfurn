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
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  D2C_PRODUCTS,
  getD2CProductById,
  type D2CProduct,
} from './d2cCatalogEnrichment';
import type { ShowcaseProductId } from './showcaseData';
import { QuoteBagDrawer, type QuoteBagEntry } from './QuoteBagDrawer';
import { CustomizeModal } from './CustomizeModal';
import { OriginBeaconLayer } from './ShowcaseMicroUI';
import { ShowcasePointer } from './ShowcasePointer';
import {
  captureTriggerOrigin,
  type TriggerOrigin,
} from './originUtils';
import { SearchOverlay } from './SearchOverlay';
import { AccountSheet } from './AccountSheet';

export const INTRO_STORAGE_KEY = 'dfurn_d2c_intro_seen';
export const BAG_STORAGE_KEY = 'dfurn_d2c_bag_v1';
export const SWATCHES_STORAGE_KEY = 'dfurn_d2c_swatches_v1';
export const RECENT_STORAGE_KEY = 'dfurn_d2c_recent_v1';
export const USER_STORAGE_KEY = 'dfurn_d2c_user_v1';

export type D2CIntroState = 'active' | 'done';

export type BagEntry = QuoteBagEntry;

export interface SavedSwatchSample {
  productId: string;
  productName: string;
  swatchName: string;
  hex: string;
  macroImage: string;
  savedAt: number;
}

export interface D2CMockUser {
  name: string;
  email: string;
  signedInAt: number;
}

interface ShowcaseContextValue {
  selectedSwatches: Record<ShowcaseProductId, number>;
  selectSwatch: (productId: ShowcaseProductId, swatchIndex: number) => void;
  bagItems: BagEntry[];
  bagCount: number;
  addToBag: (product: D2CProduct, swatchName: string) => void;
  updateBagQuantity: (index: number, delta: number) => void;
  removeFromBag: (index: number) => void;
  clearBag: () => void;
  savedSwatches: SavedSwatchSample[];
  saveSwatchSample: (sample: Omit<SavedSwatchSample, 'savedAt'>) => void;
  removeSavedSwatch: (productId: string, swatchName: string) => void;
  recentlyViewedIds: string[];
  recordRecentlyViewed: (productId: string) => void;
  customizeProductId: ShowcaseProductId | null;
  openCustomize: (productId: ShowcaseProductId, triggerEl?: HTMLElement | null) => void;
  closeCustomize: () => void;
  searchOpen: boolean;
  openSearch: (triggerEl?: HTMLElement | null) => void;
  closeSearch: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  accountOpen: boolean;
  openAccount: (triggerEl?: HTMLElement | null) => void;
  closeAccount: () => void;
  bagOpen: boolean;
  openBag: (triggerEl?: HTMLElement | null) => void;
  closeBag: () => void;
  isOverlayOpen: boolean;
  user: D2CMockUser | null;
  signIn: (email: string, name?: string) => void;
  signUp: (name: string, email: string) => void;
  signOut: () => void;
  navOrigin: TriggerOrigin | null;
  captureNavOrigin: (triggerEl?: HTMLElement | null, productId?: string) => void;
  navigateWithOrigin: (href: string, triggerEl?: HTMLElement | null, productId?: string) => void;
  introState: D2CIntroState;
  completeIntro: () => void;
  skipIntro: () => void;
  replayIntro: () => void;
}

const ShowcaseContext = createContext<ShowcaseContextValue | null>(null);

function safeReadJson<T>(storage: Storage, key: string, fallback: T): T {
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function ShowcaseProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [selectedSwatches, setSelectedSwatches] = useState<Record<string, number>>({
    'olive-sofa': 0,
    'terracotta-daybed': 0,
    'woven-chair': 0,
    'round-table': 0,
  });
  const [bagItems, setBagItems] = useState<BagEntry[]>([]);
  const [savedSwatches, setSavedSwatches] = useState<SavedSwatchSample[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([]);
  const [user, setUser] = useState<D2CMockUser | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [customizeProductId, setCustomizeProductId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [introState, setIntroState] = useState<D2CIntroState>('active');
  const pendingFocusRef = useRef<boolean>(false);

  const [navOrigin, setNavOrigin] = useState<TriggerOrigin | null>(null);
  const [activeBeacon, setActiveBeacon] = useState<TriggerOrigin | null>(null);
  const beaconTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      try {
        setBagItems(safeReadJson<BagEntry[]>(window.localStorage, BAG_STORAGE_KEY, []));
        setSavedSwatches(
          safeReadJson<SavedSwatchSample[]>(window.localStorage, SWATCHES_STORAGE_KEY, [])
        );
        setRecentlyViewedIds(
          safeReadJson<string[]>(window.localStorage, RECENT_STORAGE_KEY, [])
        );
        setUser(safeReadJson<D2CMockUser | null>(window.sessionStorage, USER_STORAGE_KEY, null));

        const seen = window.sessionStorage.getItem(INTRO_STORAGE_KEY) === '1';
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        const markedSkip = document.documentElement.dataset.d2cIntro === 'skip';
        if (seen || reduced || markedSkip) {
          document.documentElement.dataset.d2cIntro = 'skip';
          setIntroState('done');
        }
      } catch {
        setIntroState('done');
      } finally {
        setHydrated(true);
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bagItems));
    } catch {
      // Ignore quota errors
    }
  }, [bagItems, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(SWATCHES_STORAGE_KEY, JSON.stringify(savedSwatches));
    } catch {
      // Ignore quota errors
    }
  }, [savedSwatches, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(recentlyViewedIds));
    } catch {
      // Ignore quota errors
    }
  }, [recentlyViewedIds, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (user) {
        window.sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      } else {
        window.sessionStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // Ignore quota errors
    }
  }, [user, hydrated]);

  useEffect(() => {
    return () => {
      if (beaconTimerRef.current !== null) {
        window.clearTimeout(beaconTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!pendingFocusRef.current) return;
    pendingFocusRef.current = false;
    const raf = window.requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>('[data-d2c-page-heading]');
      heading?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [pathname]);

  const emitBeacon = useCallback((origin: TriggerOrigin | null) => {
    if (!origin) return;
    setActiveBeacon(origin);
    if (beaconTimerRef.current !== null) {
      window.clearTimeout(beaconTimerRef.current);
    }
    beaconTimerRef.current = window.setTimeout(() => {
      setActiveBeacon(null);
    }, 320);
  }, []);

  const captureNavOrigin = useCallback(
    (triggerEl?: HTMLElement | null, productId?: string) => {
      const origin = captureTriggerOrigin(triggerEl, productId);
      setNavOrigin(origin);
      emitBeacon(origin);
    },
    [emitBeacon]
  );

  const navigateWithOrigin = useCallback(
    (href: string, triggerEl?: HTMLElement | null, productId?: string) => {
      captureNavOrigin(triggerEl, productId);
      setSearchOpen(false);
      setAccountOpen(false);
      setCustomizeProductId(null);
      pendingFocusRef.current = true;
      router.push(href);
    },
    [captureNavOrigin, router]
  );

  const selectSwatch = useCallback((productId: string, swatchIndex: number) => {
    setSelectedSwatches((prev) => ({ ...prev, [productId]: swatchIndex }));
  }, []);

  const addToBag = useCallback((product: D2CProduct, swatchName: string) => {
    setBagItems((prev) => {
      const idx = prev.findIndex(
        (entry) => entry.product.id === product.id && entry.swatchName === swatchName
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [...prev, { product, swatchName, quantity: 1 }];
    });
    toast.success(`Added ${product.name} · ${swatchName}`);
  }, []);

  const updateBagQuantity = useCallback((index: number, delta: number) => {
    setBagItems((prev) => {
      const target = prev[index];
      if (!target) return prev;
      const nextQty = target.quantity + delta;
      if (nextQty <= 0) return prev.filter((_, i) => i !== index);
      const copy = [...prev];
      copy[index] = { ...target, quantity: nextQty };
      return copy;
    });
  }, []);

  const removeFromBag = useCallback((index: number) => {
    setBagItems((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const clearBag = useCallback(() => {
    setBagItems([]);
  }, []);

  const saveSwatchSample = useCallback((sample: Omit<SavedSwatchSample, 'savedAt'>) => {
    setSavedSwatches((prev) => {
      const exists = prev.some(
        (item) => item.productId === sample.productId && item.swatchName === sample.swatchName
      );
      if (exists) {
        toast.info(`${sample.swatchName} sample already saved`);
        return prev;
      }
      toast.success(`Sample saved · ${sample.swatchName}`);
      return [{ ...sample, savedAt: Date.now() }, ...prev];
    });
  }, []);

  const removeSavedSwatch = useCallback((productId: string, swatchName: string) => {
    setSavedSwatches((prev) =>
      prev.filter((item) => !(item.productId === productId && item.swatchName === swatchName))
    );
  }, []);

  const recordRecentlyViewed = useCallback((productId: string) => {
    setRecentlyViewedIds((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 12);
      if (next.length === prev.length && next.every((v, i) => v === prev[i])) return prev;
      return next;
    });
  }, []);

  const openCustomize = useCallback(
    (productId: string, triggerEl?: HTMLElement | null) => {
      captureNavOrigin(triggerEl, productId);
      setSearchOpen(false);
      setAccountOpen(false);
      setBagOpen(false);
      setCustomizeProductId(productId);
    },
    [captureNavOrigin]
  );

  const closeCustomize = useCallback(() => setCustomizeProductId(null), []);

  const openSearch = useCallback(
    (triggerEl?: HTMLElement | null) => {
      captureNavOrigin(triggerEl);
      setAccountOpen(false);
      setBagOpen(false);
      setCustomizeProductId(null);
      setSearchOpen(true);
    },
    [captureNavOrigin]
  );

  const closeSearch = useCallback(() => setSearchOpen(false), []);

  const openAccount = useCallback(
    (triggerEl?: HTMLElement | null) => {
      captureNavOrigin(triggerEl);
      setSearchOpen(false);
      setBagOpen(false);
      setCustomizeProductId(null);
      setAccountOpen(true);
    },
    [captureNavOrigin]
  );

  const closeAccount = useCallback(() => setAccountOpen(false), []);

  const openBag = useCallback(
    (triggerEl?: HTMLElement | null) => {
      captureNavOrigin(triggerEl);
      setSearchOpen(false);
      setAccountOpen(false);
      setCustomizeProductId(null);
      setBagOpen(true);
    },
    [captureNavOrigin]
  );

  const closeBag = useCallback(() => setBagOpen(false), []);

  const signIn = useCallback((email: string, name?: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const displayName = name?.trim() || cleanEmail.split('@')[0] || 'Member';
    setUser({
      name: displayName.charAt(0).toUpperCase() + displayName.slice(1),
      email: cleanEmail,
      signedInAt: Date.now(),
    });
    toast.success(`Signed in as ${displayName}`);
  }, []);

  const signUp = useCallback((name: string, email: string) => {
    const cleanName = name.trim() || 'Member';
    setUser({
      name: cleanName,
      email: email.trim().toLowerCase(),
      signedInAt: Date.now(),
    });
    toast.success(`Account created · Welcome, ${cleanName}`);
  }, []);

  const signOut = useCallback(() => {
    setUser(null);
    toast.success('Signed out');
  }, []);

  const completeIntro = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
      document.documentElement.dataset.d2cIntro = 'skip';
    } catch {
      // Ignore
    }
    setIntroState('done');
  }, []);

  const skipIntro = completeIntro;

  const replayIntro = useCallback(() => {
    try {
      window.sessionStorage.removeItem(INTRO_STORAGE_KEY);
      delete document.documentElement.dataset.d2cIntro;
    } catch {
      // Ignore
    }
    setIntroState('active');
    if (pathname !== '/showcase') {
      router.push('/showcase');
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [pathname, router]);

  const bagCount = useMemo(
    () => bagItems.reduce((sum, entry) => sum + entry.quantity, 0),
    [bagItems]
  );

  const customizeProduct = useMemo(
    () => (customizeProductId ? getD2CProductById(customizeProductId) ?? null : null),
    [customizeProductId]
  );

  const isOverlayOpen =
    searchOpen ||
    accountOpen ||
    bagOpen ||
    Boolean(customizeProductId) ||
    (pathname === '/showcase' && introState === 'active');

  const value = useMemo<ShowcaseContextValue>(
    () => ({
      selectedSwatches,
      selectSwatch,
      bagItems,
      bagCount,
      addToBag,
      updateBagQuantity,
      removeFromBag,
      clearBag,
      savedSwatches,
      saveSwatchSample,
      removeSavedSwatch,
      recentlyViewedIds,
      recordRecentlyViewed,
      customizeProductId,
      openCustomize,
      closeCustomize,
      searchOpen,
      openSearch,
      closeSearch,
      searchQuery,
      setSearchQuery,
      accountOpen,
      openAccount,
      closeAccount,
      bagOpen,
      openBag,
      closeBag,
      isOverlayOpen,
      user,
      signIn,
      signUp,
      signOut,
      navOrigin,
      captureNavOrigin,
      navigateWithOrigin,
      introState,
      completeIntro,
      skipIntro,
      replayIntro,
    }),
    [
      selectedSwatches,
      selectSwatch,
      bagItems,
      bagCount,
      addToBag,
      updateBagQuantity,
      removeFromBag,
      clearBag,
      savedSwatches,
      saveSwatchSample,
      removeSavedSwatch,
      recentlyViewedIds,
      recordRecentlyViewed,
      customizeProductId,
      openCustomize,
      closeCustomize,
      searchOpen,
      openSearch,
      closeSearch,
      searchQuery,
      accountOpen,
      openAccount,
      closeAccount,
      bagOpen,
      openBag,
      closeBag,
      isOverlayOpen,
      user,
      signIn,
      signUp,
      signOut,
      navOrigin,
      captureNavOrigin,
      navigateWithOrigin,
      introState,
      completeIntro,
      skipIntro,
      replayIntro,
    ]
  );

  void D2C_PRODUCTS;

  return (
    <ShowcaseContext.Provider value={value}>
      {children}
      <ShowcasePointer />
      <OriginBeaconLayer beacon={activeBeacon} />
      <SearchOverlay />
      <AccountSheet />
      <CustomizeModal
        product={customizeProduct}
        selectedSwatchIndex={
          customizeProduct ? selectedSwatches[customizeProduct.id] ?? 0 : 0
        }
        origin={navOrigin}
        onSelectSwatch={selectSwatch}
        onAddToBag={addToBag}
        onClose={closeCustomize}
      />
      <QuoteBagDrawer
        open={bagOpen}
        origin={navOrigin}
        items={bagItems}
        savedSwatches={savedSwatches}
        onClose={closeBag}
        onUpdateQuantity={updateBagQuantity}
        onRemove={removeFromBag}
        onRemoveSwatch={removeSavedSwatch}
        onClearBag={clearBag}
      />
    </ShowcaseContext.Provider>
  );
}

export function useShowcase() {
  const ctx = useContext(ShowcaseContext);
  if (!ctx) {
    throw new Error('useShowcase must be used inside <ShowcaseProvider>');
  }
  return ctx;
}
