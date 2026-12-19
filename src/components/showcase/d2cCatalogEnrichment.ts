import { CATALOG_INVENTORY_PRODUCTS } from './catalogInventory.generated';
import { D2C_MEDIA, getLifestyleFallbackForCategory } from './d2cMediaManifest';
import { formatDimensionsMm } from './d2cMotionUtils';
import { D2C_PREVIEW_PRODUCTS } from './d2cPreviewProducts';
import { getSwatchMacroUrl } from './d2cSwatchMacros.generated';
import type { PrimaryCategorySlug } from './showcaseCategories';
import type { ProductSpecRow, ProductSwatch } from './showcaseData';

export type MaterialFamily =
  | 'Boucle'
  | 'Outdoor Acrylic'
  | 'Star Rope'
  | 'Flat Wicker'
  | 'Solid Timber';

export interface FabricGalleryItem {
  name: string;
  family: MaterialFamily;
  hex: string;
  image: string;
  macroImage: string;
}

export interface D2CProduct {
  id: string;
  name: string;
  tagline: string;
  category: 'Living' | 'Outdoor';
  collectionCategory?: string;
  kind?: string;
  priceLabel: string;
  numericPrice: number;
  image: string;
  imageAspect?: number;
  photoScale?: number;
  sketchSrc?: string | null;
  dimensions: string;
  materials: string;
  leadTime: string;
  warranty: string;
  weatherRating: string;
  highlights: string[];
  specs: ProductSpecRow[];
  swatches: ProductSwatch[];
  callouts: never[];
  primaryCategories: PrimaryCategorySlug[];
  rangeSlug: string;
  rangeLabel: string;
  materialFamily: MaterialFamily;
  swatchMacroImage: string;
  lifestyleImage: string;
  fabricGallery: FabricGalleryItem[];
  isPreviewPricing: boolean;
  isBestseller?: boolean;
  pairsWithIds?: string[];
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function sanitizeCopy(value: string): string {
  return value.replaceAll('—', '·').replace(/\s+·\s+/g, ' · ').trim();
}

function resolveTaxonomy(collectionCategory?: string, kind?: string): {
  primaryCategories: PrimaryCategorySlug[];
  rangeSlug: string;
  rangeLabel: string;
  basePriceRange: [number, number];
  defaultDims: [number, number, number];
  materialFamily: MaterialFamily;
} {
  const cc = (collectionCategory || '').toLowerCase();
  const kd = (kind || '').toLowerCase();

  if (cc === 'sofas' || kd === 'sofa') {
    return {
      primaryCategories: ['living'],
      rangeSlug: 'sofas',
      rangeLabel: 'Indoor Sofas',
      basePriceRange: [44900, 88900],
      defaultDims: [2150, 940, 760],
      materialFamily: 'Boucle',
    };
  }
  if (cc === 'swings' || kd === 'swing') {
    return {
      primaryCategories: ['living', 'outdoor'],
      rangeSlug: 'swings',
      rangeLabel: 'Swings',
      basePriceRange: [28900, 54900],
      defaultDims: [1080, 980, 1860],
      materialFamily: 'Star Rope',
    };
  }
  if (cc === 'loungers' || kd === 'lounger') {
    return {
      primaryCategories: ['outdoor'],
      rangeSlug: 'outdoor-loungers',
      rangeLabel: 'Outdoor Loungers',
      basePriceRange: [29900, 48900],
      defaultDims: [2040, 760, 420],
      materialFamily: 'Flat Wicker',
    };
  }
  if (cc === 'outdoor sofas') {
    return {
      primaryCategories: ['outdoor'],
      rangeSlug: 'outdoor-sofas',
      rangeLabel: 'Outdoor Sofas',
      basePriceRange: [38900, 76900],
      defaultDims: [1980, 880, 740],
      materialFamily: 'Outdoor Acrylic',
    };
  }
  if (cc === 'outdoor tables') {
    return {
      primaryCategories: ['outdoor'],
      rangeSlug: 'outdoor-tables',
      rangeLabel: 'Outdoor Tables',
      basePriceRange: [12900, 34900],
      defaultDims: [1100, 700, 440],
      materialFamily: 'Solid Timber',
    };
  }
  return {
    primaryCategories: ['outdoor'],
    rangeSlug: 'outdoor-chairs',
    rangeLabel: 'Outdoor Lounge Chairs',
    basePriceRange: [14900, 26900],
    defaultDims: [740, 780, 790],
    materialFamily: 'Star Rope',
  };
}

const COMPLEMENT_SHADES: Record<MaterialFamily, Array<{ name: string; hex: string }>> = {
  Boucle: [
    { name: 'Oat Linen', hex: '#e2dacb' },
    { name: 'Sage Mist', hex: '#8b9482' },
    { name: 'Obsidian', hex: '#262523' },
  ],
  'Outdoor Acrylic': [
    { name: 'Chalk Stone', hex: '#ded7ca' },
    { name: 'Terracotta Clay', hex: '#9e5c44' },
    { name: 'Graphite Weave', hex: '#383633' },
  ],
  'Star Rope': [
    { name: 'Warm Taupe', hex: '#a49582' },
    { name: 'Deep Charcoal', hex: '#2e2d2b' },
    { name: 'Forest Moss', hex: '#445243' },
  ],
  'Flat Wicker': [
    { name: 'Driftwood Grey', hex: '#858077' },
    { name: 'Espresso Bark', hex: '#46372d' },
    { name: 'Sandstone', hex: '#c8b9a3' },
  ],
  'Solid Timber': [
    { name: 'Natural Teak', hex: '#9e754c' },
    { name: 'Smoked Walnut', hex: '#4b382b' },
    { name: 'Pale Ash', hex: '#cabaa2' },
  ],
};

const FEATURED_BESTSELLER_IDS = new Set([
  'kumo-sofa',
  'lehar-sofa',
  'urvi-2-seater-sofa',
  'tara-star-weave-lounge-chair',
  'shanaya-lounger',
]);

const BESPOKE_LIFESTYLE_MAP: Record<string, string> = {
  'kumo-sofa': D2C_MEDIA.lifestyle.living,
  'lehar-sofa': D2C_MEDIA.lifestyle.living,
  'urvi-2-seater-sofa': D2C_MEDIA.lifestyle.terrace,
  'tara-star-weave-lounge-chair': D2C_MEDIA.lifestyle.outdoor,
  'shanaya-lounger': D2C_MEDIA.lifestyle.pool,
  'round-single-swing': D2C_MEDIA.lifestyle.balconyLounge,
};

function enrichInventoryItem(raw: (typeof CATALOG_INVENTORY_PRODUCTS)[number]): D2CProduct {
  const tax = resolveTaxonomy(raw.collectionCategory, raw.kind);
  const seed = hashSeed(raw.id);

  const hasRealPrice = typeof raw.numericPrice === 'number' && raw.numericPrice > 0;
  const [minP, maxP] = tax.basePriceRange;
  const step = Math.round((seed % Math.max(1, Math.floor((maxP - minP) / 500))) * 500);
  const numericPrice = hasRealPrice ? raw.numericPrice : minP + step;
  const priceLabel = `₹${numericPrice.toLocaleString('en-IN')}`;

  const [baseL, baseB, baseH] = tax.defaultDims;
  const dimL = baseL + ((seed % 5) - 2) * 40;
  const dimB = baseB + (((seed >> 3) % 5) - 2) * 20;
  const dimH = baseH + (((seed >> 6) % 3) - 1) * 20;
  const dimensions = formatDimensionsMm(dimL, dimB, dimH);

  const primaryMacro =
    getSwatchMacroUrl(raw.id, raw.swatches?.[0]?.name) ?? D2C_MEDIA.custom.weaveDetail;

  const baseSwatches: ProductSwatch[] =
    raw.swatches && raw.swatches.length > 0
      ? raw.swatches.map((sw) => ({
          name: sanitizeCopy(sw.name),
          hex: sw.hex,
          image: sw.image,
        }))
      : [{ name: 'Signature Finish', hex: '#5a564f', image: raw.image }];

  const fabricGallery: FabricGalleryItem[] = baseSwatches.map((sw) => ({
    name: sw.name,
    family: tax.materialFamily,
    hex: sw.hex,
    image: sw.image,
    macroImage: getSwatchMacroUrl(raw.id, sw.name) ?? primaryMacro,
  }));

  if (fabricGallery.length < 3) {
    for (const extra of COMPLEMENT_SHADES[tax.materialFamily]) {
      if (fabricGallery.length >= 4) break;
      if (fabricGallery.some((g) => g.name.toLowerCase() === extra.name.toLowerCase())) continue;
      fabricGallery.push({
        name: extra.name,
        family: tax.materialFamily,
        hex: extra.hex,
        image: raw.image,
        macroImage: D2C_MEDIA.custom.swatchesFlatlay,
      });
    }
  }

  const enrichedSwatches: ProductSwatch[] = fabricGallery.map((g) => ({
    name: g.name,
    hex: g.hex,
    image: g.image,
  }));

  const lifestyleImage =
    BESPOKE_LIFESTYLE_MAP[raw.id] ?? getLifestyleFallbackForCategory(tax.primaryCategories[0]);

  const specs: ProductSpecRow[] = [
    { label: 'Dimensions', value: dimensions },
    { label: 'Material Family', value: tax.materialFamily },
    ...raw.specs.map((s) => ({
      label: sanitizeCopy(s.label),
      value: sanitizeCopy(s.value),
    })),
  ];

  return {
    id: raw.id,
    name: sanitizeCopy(raw.name),
    tagline: sanitizeCopy(raw.tagline),
    category: raw.category,
    collectionCategory: raw.collectionCategory ? sanitizeCopy(raw.collectionCategory) : undefined,
    kind: raw.kind,
    priceLabel,
    numericPrice,
    image: raw.image,
    imageAspect: raw.imageAspect,
    photoScale: raw.photoScale,
    sketchSrc: raw.sketchSrc,
    dimensions,
    materials: sanitizeCopy(raw.materials),
    leadTime: sanitizeCopy(raw.leadTime),
    warranty: sanitizeCopy(raw.warranty),
    weatherRating: sanitizeCopy(raw.weatherRating),
    highlights: raw.highlights.map(sanitizeCopy),
    specs,
    swatches: enrichedSwatches,
    callouts: [],
    primaryCategories: tax.primaryCategories,
    rangeSlug: tax.rangeSlug,
    rangeLabel: tax.rangeLabel,
    materialFamily: tax.materialFamily,
    swatchMacroImage: primaryMacro,
    lifestyleImage,
    fabricGallery,
    isPreviewPricing: !hasRealPrice,
    isBestseller: FEATURED_BESTSELLER_IDS.has(raw.id),
    pairsWithIds:
      tax.primaryCategories[0] === 'living'
        ? ['mira-living-side-table', 'saira-living-lounge-chair']
        : ['tala-marble-side-table', 'saira-living-lounge-chair'],
  };
}

export const D2C_PRODUCTS: D2CProduct[] = [
  ...CATALOG_INVENTORY_PRODUCTS.map(enrichInventoryItem),
  ...D2C_PREVIEW_PRODUCTS,
];

export function getD2CProductById(id: string): D2CProduct | undefined {
  return D2C_PRODUCTS.find((p) => p.id === id);
}

export function getBestsellerProducts(limit = 8): D2CProduct[] {
  const flagged = D2C_PRODUCTS.filter((p) => p.isBestseller);
  if (flagged.length >= limit) return flagged.slice(0, limit);
  const rest = D2C_PRODUCTS.filter((p) => !p.isBestseller);
  return [...flagged, ...rest].slice(0, limit);
}
