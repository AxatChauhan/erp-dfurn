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
import type { PrimaryCategoryMeta } from './showcaseCategories';
import {
  getShowcaseSetBySlug,
  D2C_SHOWCASE_SETS,
  type ResolvedShowcaseSet,
} from './showcaseSets';
import type {
  StorefrontCatalogPayload,
  StorefrontProduct,
} from '@/lib/d2c/storefront-service';
import type {
  ShowcaseCmsBootstrap,
  ShowcaseCmsSectionDto,
  ShowcasePolicyDto,
  ShowcaseSiteConfigDto,
} from '@/lib/d2c/showcase-hydrator';
import { D2C_PRIMARY_CATEGORIES } from './showcaseCategories';
import {
  QuoteBagDrawer,
  type QuoteBagEntry,
  type QuoteBagSetPieceSnapshot,
} from './QuoteBagDrawer';
import { CustomizeModal } from './CustomizeModal';
import { OriginBeaconLayer } from './ShowcaseMicroUI';
import { ShowcasePointer } from './ShowcasePointer';
import {
  captureTriggerOrigin,
  type TriggerOrigin,
} from './originUtils';
import { SearchOverlay } from './SearchOverlay';
import { AccountSheet } from './AccountSheet';
import { mergeCartSyncItems, type CartSyncRow } from '@/lib/d2c/cart-sync';

export const INTRO_STORAGE_KEY = 'dfurn_d2c_intro_seen';
export const BAG_STORAGE_KEY = 'dfurn_d2c_bag_v1';
export const SWATCHES_STORAGE_KEY = 'dfurn_d2c_swatches_v1';
export const RECENT_STORAGE_KEY = 'dfurn_d2c_recent_v1';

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
  mobile?: string;
  signedInAt: number;
}

interface ShowcaseContextValue {
  catalogProducts: (D2CProduct | StorefrontProduct)[];
  catalogSpaces: PrimaryCategoryMeta[];
  catalogCategories: StorefrontCatalogPayload['categories'];
  fabricBooks: StorefrontCatalogPayload['fabricBooks'];
  liveSets: ResolvedShowcaseSet[];
  siteConfig: ShowcaseSiteConfigDto | null;
  cmsSections: ShowcaseCmsSectionDto[];
  policies: ShowcasePolicyDto[];
  getProductById: (id: string) => D2CProduct | StorefrontProduct | undefined;
  getSetBySlug: (slug: string) => ResolvedShowcaseSet | undefined;
  selectedSwatches: Record<ShowcaseProductId, number>;
  selectedShadeCodes: Record<string, string | null>;
  selectSwatch: (productId: ShowcaseProductId, swatchIndex: number) => void;
  selectShadeCode: (productId: string, shadeCode: string | null) => void;
  bagItems: BagEntry[];
  bagCount: number;
  addToBag: (
    product: D2CProduct,
    swatchName: string,
    configuredPriceOverride?: number,
    meta?: {
      shadeCode?: string | null;
      sizeCode?: string;
      sizeLabel?: string;
      variantKey?: string;
      sku?: string;
    }
  ) => void;
  addSetToBag: (
    set: ResolvedShowcaseSet,
    swatchIndicesByProductId?: Record<string, number>
  ) => void;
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
  setAuthenticatedUser: (user: D2CMockUser | null) => void;
  signOut: () => void;
  navOrigin: TriggerOrigin | null;
  captureNavOrigin: (triggerEl?: HTMLElement | null, productId?: string) => void;
  navigateWithOrigin: (href: string, triggerEl?: HTMLElement | null, productId?: string) => void;
  introState: D2CIntroState;
  completeIntro: () => void;
  skipIntro: () => void;
  replayIntro: () => void;
  trackD2cEvent: (
    eventType: string,
    extra?: { productSlug?: string; searchQuery?: string; meta?: Record<string, unknown> }
  ) => void;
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

export interface ShowcaseProviderProps {
  children: React.ReactNode;
  initialCatalog?: StorefrontCatalogPayload;
  initialCms?: ShowcaseCmsBootstrap;
  initialSets?: ResolvedShowcaseSet[];
}

export function ShowcaseProvider({
  children,
  initialCatalog,
  initialCms,
  initialSets,
}: ShowcaseProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const catalogProducts = useMemo<(D2CProduct | StorefrontProduct)[]>(
    () => (initialCatalog?.products?.length ? initialCatalog.products : D2C_PRODUCTS),
    [initialCatalog]
  );
  const catalogSpaces = useMemo<PrimaryCategoryMeta[]>(
    () => (initialCatalog?.spaces?.length ? initialCatalog.spaces : D2C_PRIMARY_CATEGORIES),
    [initialCatalog]
  );
  const catalogCategories = useMemo(
    () => initialCatalog?.categories ?? [],
    [initialCatalog]
  );
  const fabricBooks = useMemo(
    () => initialCatalog?.fabricBooks ?? [],
    [initialCatalog]
  );
  const liveSets = useMemo<ResolvedShowcaseSet[]>(
    () => (initialSets?.length ? initialSets : D2C_SHOWCASE_SETS),
    [initialSets]
  );
  const siteConfig = initialCms?.config ?? null;
  const cmsSections = useMemo(() => initialCms?.sections ?? [], [initialCms]);
  const policies = useMemo(() => initialCms?.policies ?? [], [initialCms]);

  const [selectedSwatches, setSelectedSwatches] = useState<Record<string, number>>({
    'olive-sofa': 0,
    'terracotta-daybed': 0,
    'woven-chair': 0,
    'round-table': 0,
  });
  const [selectedShadeCodes, setSelectedShadeCodes] = useState<Record<string, string | null>>({});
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
  const cartSyncedForUserRef = useRef<string | null>(null);
  const bagItemsRef = useRef<BagEntry[]>([]);
  bagItemsRef.current = bagItems;

  const [navOrigin, setNavOrigin] = useState<TriggerOrigin | null>(null);
  const [activeBeacon, setActiveBeacon] = useState<TriggerOrigin | null>(null);
  const beaconTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      try {
        const storedBag = safeReadJson<BagEntry[]>(window.localStorage, BAG_STORAGE_KEY, []);
        if (storedBag.length > 0) {
          setBagItems((prev) => (prev.length > 0 ? [...storedBag, ...prev] : storedBag));
        }
        const storedSwatches = safeReadJson<SavedSwatchSample[]>(
          window.localStorage,
          SWATCHES_STORAGE_KEY,
          []
        );
        if (storedSwatches.length > 0) {
          setSavedSwatches((prev) => (prev.length > 0 ? prev : storedSwatches));
        }
        const storedRecent = safeReadJson<string[]>(window.localStorage, RECENT_STORAGE_KEY, []);
        if (storedRecent.length > 0) {
          setRecentlyViewedIds((prev) => (prev.length > 0 ? prev : storedRecent));
        }
        // Clean up any legacy client-side PII cache
        window.sessionStorage.removeItem('dfurn_d2c_user_v1');
        window.localStorage.removeItem('dfurn_d2c_user_v1');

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
    let active = true;
    fetch('/api/showcase/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { customer?: { name: string; email: string; mobile: string } | null } | null) => {
        if (!active || !json?.customer) return;
        setUser({
          name: json.customer.name || "D'furn Member",
          email: json.customer.email || '',
          mobile: json.customer.mobile,
          signedInAt: Date.now(),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const syncKey = user ? (user.mobile || user.email || 'signed-in') : null;
    if (!syncKey) {
      cartSyncedForUserRef.current = null;
      return;
    }
    if (!hydrated || cartSyncedForUserRef.current === syncKey) return;
    let active = true;
    fetch('/api/showcase/cart', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; items?: CartSyncRow[] } | null) => {
        if (!active || !json?.ok) return;
        const serverRows = Array.isArray(json.items) ? json.items : [];
        const currentBag = bagItemsRef.current;
        const setEntries = currentBag.filter((entry) => entry.kind === 'set');
        const localRows: CartSyncRow[] = currentBag
          .filter((entry): entry is Exclude<BagEntry, { kind: 'set' }> => entry.kind !== 'set')
          .map((entry) => ({
            slug: entry.product.id,
            sizeCode: entry.sizeCode || 'std',
            shadeCode: entry.shadeCode ?? null,
            swatchName: entry.swatchName,
            qty: entry.quantity,
          }));
        const merged = mergeCartSyncItems(localRows, serverRows);
        const mergedEntries: BagEntry[] = [...setEntries];
        for (const row of merged) {
          const prod = catalogProducts.find((p) => p.id === row.slug) ?? getD2CProductById(row.slug);
          if (!prod) continue;
          const dbSizes =
            'sizes' in prod && Array.isArray((prod as StorefrontProduct).sizes)
              ? (prod as StorefrontProduct).sizes
              : [];
          const sizeMeta = dbSizes.find((s) => s.code === row.sizeCode);
          mergedEntries.push({
            kind: 'product',
            product: prod,
            swatchName: row.swatchName || prod.swatches[0]?.name || 'Standard',
            quantity: row.qty,
            shadeCode: row.shadeCode ?? null,
            sizeCode: row.sizeCode,
            sizeLabel: sizeMeta?.label,
          });
        }
        cartSyncedForUserRef.current = syncKey;
        setBagItems(mergedEntries);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [catalogProducts, hydrated, user]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bagItems));
    } catch {
      // Ignore quota errors
    }
    const syncKey = user ? (user.mobile || user.email || 'signed-in') : null;
    if (!syncKey || cartSyncedForUserRef.current !== syncKey) return;
    const flat = bagItems.flatMap((entry) =>
      entry.kind === 'set'
        ? entry.items.map((p) => ({
            slug: p.productId,
            sizeCode: p.sizeCode,
            shadeCode: p.shadeCode ?? null,
            swatchName: p.swatchName,
            qty: p.quantity * entry.quantity,
          }))
        : [
            {
              slug: entry.product.id,
              sizeCode: entry.sizeCode,
              shadeCode: entry.shadeCode ?? null,
              swatchName: entry.swatchName,
              qty: entry.quantity,
            },
          ]
    );
    const timer = window.setTimeout(() => {
      fetch('/api/showcase/cart', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: flat }),
      }).catch(() => {});
    }, 600);
    return () => window.clearTimeout(timer);
  }, [bagItems, hydrated, user]);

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
    return () => {
      if (beaconTimerRef.current !== null) {
        window.clearTimeout(beaconTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/showcase/account', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.customer) return;
        setUser({
          name: data.customer.name || "D'furn Member",
          email: data.customer.email || '',
          mobile: data.customer.mobile,
          signedInAt: Date.now(),
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const getVisitorAndSession = useCallback(() => {
    if (typeof window === 'undefined') {
      return { visitorId: 'ssr', sessionId: 'ssr', source: 'Direct', campaign: '' };
    }
    let visitorId = window.localStorage.getItem('df_d2c_vid') || '';
    if (!visitorId) {
      visitorId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `vid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      window.localStorage.setItem('df_d2c_vid', visitorId);
    }
    const now = Date.now();
    let sessionId = '';
    try {
      const raw = window.sessionStorage.getItem('df_d2c_sid');
      if (raw) {
        const parsed = JSON.parse(raw) as { id: string; exp: number };
        if (parsed.id && parsed.exp > now) sessionId = parsed.id;
      }
      if (!sessionId) {
        sessionId =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `sid-${now}-${Math.random().toString(36).slice(2, 8)}`;
      }
      window.sessionStorage.setItem('df_d2c_sid', JSON.stringify({ id: sessionId, exp: now + 30 * 60_000 }));
    } catch {
      sessionId = `sid-${now}`;
    }
    const params = new URLSearchParams(window.location.search);
    const source = params.get('utm_source') || (document.referrer ? new URL(document.referrer).hostname : 'Direct');
    const campaign = params.get('utm_campaign') || '';
    return { visitorId, sessionId, source, campaign };
  }, []);

  const trackD2cEvent = useCallback(
    (
      eventType: string,
      extra?: { productSlug?: string; searchQuery?: string; meta?: Record<string, unknown> }
    ) => {
      const ids = getVisitorAndSession();
      fetch('/api/showcase/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          eventType,
          path: pathname || '/showcase',
          visitorId: ids.visitorId,
          sessionId: ids.sessionId,
          source: ids.source,
          campaign: ids.campaign,
          ...extra,
        }),
      }).catch(() => {});

      try {
        const w = window as unknown as {
          gtag?: (...args: unknown[]) => void;
          fbq?: (...args: unknown[]) => void;
        };
        const gaEventMap: Record<string, string> = {
          product_view: 'view_item',
          add_to_cart: 'add_to_cart',
          begin_checkout: 'begin_checkout',
          purchase: 'purchase',
        };
        const gaName = gaEventMap[eventType];
        if (gaName && typeof w.gtag === 'function') {
          w.gtag('event', gaName, {
            item_id: extra?.productSlug,
            transaction_id: extra?.meta?.orderId,
            value: extra?.meta?.valueInr,
            currency: 'INR',
          });
        }
        const fbEventMap: Record<string, string> = {
          product_view: 'ViewContent',
          add_to_cart: 'AddToCart',
          begin_checkout: 'InitiateCheckout',
          purchase: 'Purchase',
        };
        const fbName = fbEventMap[eventType];
        if (fbName && typeof w.fbq === 'function') {
          w.fbq('track', fbName, {
            content_ids: extra?.productSlug ? [extra.productSlug] : undefined,
            value: extra?.meta?.valueInr,
            currency: 'INR',
          });
        }
      } catch {
        // Ignore analytics pixel errors
      }
    },
    [getVisitorAndSession, pathname]
  );

  useEffect(() => {
    if (!pathname) return;
    trackD2cEvent('page_view');
  }, [pathname, trackD2cEvent]);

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
      setBagOpen(false);
      setCustomizeProductId(null);
      pendingFocusRef.current = true;
      router.push(href);
    },
    [captureNavOrigin, router]
  );

  const resolveCatalogProductById = useCallback(
    (id: string) =>
      catalogProducts.find((p) => p.id === id) ?? getD2CProductById(id),
    [catalogProducts]
  );

  const resolveCatalogSetBySlug = useCallback(
    (slug: string) =>
      liveSets.find((s) => s.slug === slug) ?? getShowcaseSetBySlug(slug),
    [liveSets]
  );

  const selectSwatch = useCallback(
    (productId: string, swatchIndex: number) => {
      setSelectedSwatches((prev) => ({ ...prev, [productId]: swatchIndex }));
      const prod = resolveCatalogProductById(productId);
      const offered =
        prod && 'offeredShadeCodes' in prod && Array.isArray((prod as StorefrontProduct).offeredShadeCodes)
          ? (prod as StorefrontProduct).offeredShadeCodes
          : null;
      if (offered && offered[swatchIndex]) {
        setSelectedShadeCodes((prev) => ({
          ...prev,
          [productId]: offered[swatchIndex],
        }));
      }
    },
    [resolveCatalogProductById]
  );

  const selectShadeCode = useCallback(
    (productId: string, shadeCode: string | null) => {
      setSelectedShadeCodes((prev) => ({ ...prev, [productId]: shadeCode }));
      if (!shadeCode) return;
      const prod = resolveCatalogProductById(productId);
      const offered =
        prod && 'offeredShadeCodes' in prod && Array.isArray((prod as StorefrontProduct).offeredShadeCodes)
          ? (prod as StorefrontProduct).offeredShadeCodes
          : null;
      if (offered) {
        const idx = offered.indexOf(shadeCode);
        if (idx >= 0) {
          setSelectedSwatches((prev) => ({ ...prev, [productId]: idx }));
        }
      }
    },
    [resolveCatalogProductById]
  );

  const addToBag = useCallback(
    (
      product: D2CProduct,
      swatchName: string,
      configuredPriceOverride?: number,
      meta?: {
        shadeCode?: string | null;
        sizeCode?: string;
        sizeLabel?: string;
        variantKey?: string;
        sku?: string;
      }
    ) => {
      const nextPrice =
        typeof configuredPriceOverride === 'number' &&
        Number.isFinite(configuredPriceOverride) &&
        configuredPriceOverride > 0
          ? Math.round(configuredPriceOverride)
          : product.numericPrice;

      const bagProduct: D2CProduct =
        nextPrice !== product.numericPrice
          ? {
              ...product,
              numericPrice: nextPrice,
              priceLabel: `₹${nextPrice.toLocaleString('en-IN')}`,
            }
          : product;

      setBagItems((prev) => {
        const idx = prev.findIndex(
          (entry) =>
            entry.kind !== 'set' &&
            entry.product.id === bagProduct.id &&
            entry.swatchName === swatchName &&
            entry.sizeCode === meta?.sizeCode &&
            entry.shadeCode === meta?.shadeCode &&
            entry.product.numericPrice === bagProduct.numericPrice
        );
        if (idx >= 0) {
          const copy = [...prev];
          const existing = copy[idx];
          if (existing.kind !== 'set') {
            copy[idx] = { ...existing, quantity: existing.quantity + 1 };
          }
          return copy;
        }
        return [
          ...prev,
          {
            kind: 'product',
            product: bagProduct,
            swatchName,
            quantity: 1,
            shadeCode: meta?.shadeCode,
            sizeCode: meta?.sizeCode,
            sizeLabel: meta?.sizeLabel,
            variantKey: meta?.variantKey,
            sku: meta?.sku,
          },
        ];
      });
      toast.success(`Added ${product.name} · ${swatchName}`);
      trackD2cEvent('add_to_cart', { productSlug: product.id });
    },
    [trackD2cEvent]
  );

  const addSetToBag = useCallback(
    (set: ResolvedShowcaseSet, swatchIndicesByProductId?: Record<string, number>) => {
      const itemsSnapshot: QuoteBagSetPieceSnapshot[] = set.resolvedPieces.map((piece) => {
        const idx = swatchIndicesByProductId?.[piece.productId] ?? piece.defaultSwatchIndex;
        const sw = piece.product.swatches[idx] ?? piece.product.swatches[0];
        const offered =
          'offeredShadeCodes' in piece.product &&
          Array.isArray((piece.product as StorefrontProduct).offeredShadeCodes)
            ? (piece.product as StorefrontProduct).offeredShadeCodes
            : [];
        const dbSizes =
          'sizes' in piece.product && Array.isArray((piece.product as StorefrontProduct).sizes)
            ? (piece.product as StorefrontProduct).sizes
            : [];
        return {
          productId: piece.productId,
          name: piece.product.name,
          image: sw.image || piece.product.image,
          swatchName: sw.name,
          shadeCode: offered[idx] ?? null,
          sizeCode: dbSizes[0]?.code ?? undefined,
          quantity: piece.quantity,
          unitPrice: piece.product.numericPrice,
        };
      });

      const signature = itemsSnapshot.map((i) => `${i.productId}:${i.swatchName}`).join('|');

      setBagItems((prev) => {
        const idx = prev.findIndex(
          (entry) =>
            entry.kind === 'set' &&
            entry.setId === set.id &&
            entry.items.map((i) => `${i.productId}:${i.swatchName}`).join('|') === signature
        );
        if (idx >= 0) {
          const copy = [...prev];
          const existing = copy[idx];
          if (existing.kind === 'set') {
            copy[idx] = { ...existing, quantity: existing.quantity + 1 };
          }
          return copy;
        }
        return [
          ...prev,
          {
            kind: 'set',
            setId: set.id,
            setSlug: set.slug,
            setName: set.name,
            categoryLabel: set.categoryTitle,
            heroImage: set.heroImage,
            individualPrice: set.pricing.individualTotal,
            setPrice: set.pricing.setPrice,
            discountPct: set.pricing.discountPct,
            quantity: 1,
            items: itemsSnapshot,
          },
        ];
      });
      toast.success(`Added ${set.name} · ${set.pricing.discountPct}% set savings`);
    },
    []
  );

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
        toast.info(`${sample.swatchName} finish already bookmarked`);
        return prev;
      }
      toast.success(`Finish shortlisted · ${sample.swatchName}`);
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

  const signOut = useCallback(() => {
    setUser(null);
    fetch('/api/showcase/auth/logout', { method: 'POST' }).catch(() => {});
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
    () => (customizeProductId ? resolveCatalogProductById(customizeProductId) ?? null : null),
    [customizeProductId, resolveCatalogProductById]
  );

  const isOverlayOpen =
    searchOpen ||
    accountOpen ||
    bagOpen ||
    Boolean(customizeProductId) ||
    (pathname === '/showcase' && introState === 'active');

  const value = useMemo<ShowcaseContextValue>(
    () => ({
      catalogProducts,
      catalogSpaces,
      catalogCategories,
      fabricBooks,
      liveSets,
      siteConfig,
      cmsSections,
      policies,
      getProductById: resolveCatalogProductById,
      getSetBySlug: resolveCatalogSetBySlug,
      selectedSwatches,
      selectedShadeCodes,
      selectSwatch,
      selectShadeCode,
      bagItems,
      bagCount,
      addToBag,
      addSetToBag,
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
      setAuthenticatedUser: setUser,
      signOut,
      navOrigin,
      captureNavOrigin,
      navigateWithOrigin,
      introState,
      completeIntro,
      skipIntro,
      replayIntro,
      trackD2cEvent,
    }),
    [
      catalogProducts,
      catalogSpaces,
      catalogCategories,
      fabricBooks,
      liveSets,
      siteConfig,
      cmsSections,
      policies,
      resolveCatalogProductById,
      resolveCatalogSetBySlug,
      selectedSwatches,
      selectedShadeCodes,
      selectSwatch,
      selectShadeCode,
      bagItems,
      bagCount,
      addToBag,
      addSetToBag,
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
      setUser,
      signOut,
      navOrigin,
      captureNavOrigin,
      navigateWithOrigin,
      introState,
      completeIntro,
      skipIntro,
      replayIntro,
      trackD2cEvent,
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
        onProceedToCheckout={(el) => navigateWithOrigin('/showcase/checkout', el)}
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
