import { CATALOG_INVENTORY_PRODUCTS } from './catalogInventory.generated';
import { D2C_MEDIA, getLifestyleFallbackForCategory } from './d2cMediaManifest';
import { formatDimensionsMm } from './d2cMotionUtils';
import { D2C_PREVIEW_PRODUCTS } from './d2cPreviewProducts';
import { getSwatchMacroUrl } from './d2cSwatchMacros.generated';
import type { PrimaryCategorySlug } from './showcaseCategories';
import type { ProductSpecRow, ProductSwatch } from './showcaseData';
import type { JoineryCallout } from './StageCraftOverlay';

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
  callouts: JoineryCallout[];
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

const SOFA_CALLOUTS: JoineryCallout[] = [
  { id: 'back', part: 'Backrest pitch', detail: 'Curved ergonomics · sinuous spring & webbing core', x: 0.36, y: 0.43 },
  { id: 'seat', part: 'Cushion core', detail: 'Triple-density foam · 45,000+ rub-count boucle', x: 0.37, y: 0.62 },
  { id: 'arm', part: 'Seam tailoring', detail: 'Sculpted piping · 3-module steel lock clips', x: 0.84, y: 0.56 },
  { id: 'base', part: 'Recessed plinth', detail: 'Kiln-dried hardwood chassis · non-marking glides', x: 0.22, y: 0.77 },
];

const DAYBED_CALLOUTS: JoineryCallout[] = [
  { id: 'back', part: 'Angled bolsters', detail: 'Weighted weatherproof cushions · solution-dyed acrylic', x: 0.31, y: 0.28 },
  { id: 'seat', part: 'Hexa island deck', detail: 'Open-cell quick-dry reticulated foam · rapid drainage', x: 0.55, y: 0.48 },
  { id: 'base', part: 'TIG-welded chassis', detail: '2.0mm marine aluminum · AkzoNobel matte powder coat', x: 0.31, y: 0.71 },
];

const CHAIR_CALLOUTS: JoineryCallout[] = [
  { id: 'back', part: 'Braided wicker shell', detail: 'Hand-tensioned UV2000+ outdoor cord · zero sag', x: 0.34, y: 0.35 },
  { id: 'seat', part: 'Weather pillow pad', detail: 'Quick-dry cushion insert · removable zip cover', x: 0.42, y: 0.54 },
  { id: 'base', part: 'Tapered steel legs', detail: 'Zinc-primed powder coat · floor-safe nylon glides', x: 0.25, y: 0.7 },
];

const TABLE_CALLOUTS: JoineryCallout[] = [
  { id: 'back', part: 'Table top', detail: '28mm kiln-seasoned timber · matte PU water seal', x: 0.48, y: 0.3 },
  { id: 'arm', part: 'Edge profile', detail: 'Softly bullnosed timber rim · hand-oiled grain', x: 0.76, y: 0.34 },
  { id: 'base', part: 'Flared wire drum', detail: '24-rod solid steel cage · matte obsidian powder coat', x: 0.5, y: 0.68 },
];

/**
 * Restored flagship products from the previous D2C release with real multi-color
 * PNG cutouts so clicking any color swatch visibly transforms the furniture finish.
 */
const SIGNATURE_D2C_PRODUCTS: D2CProduct[] = [
  {
    id: 'olive-sofa',
    name: 'Serene Curve Modular Sofa',
    tagline: 'Sculpted 3-module architectural curve engineered for deep living-room lounging.',
    category: 'Living',
    collectionCategory: 'Sofas',
    kind: 'sofa',
    priceLabel: '₹68,500',
    numericPrice: 68500,
    image: '/showcase/prod-olive-sofa.png',
    imageAspect: 960 / 540,
    photoScale: 1,
    sketchSrc: null,
    dimensions: formatDimensionsMm(2950, 1450, 760),
    materials: 'Kiln-Dried Hardwood Frame · Performance Boucle',
    leadTime: '14-18 Business Days',
    warranty: '5-Year Structural Warranty',
    weatherRating: 'Indoor Architectural · Stain-Shield Fabric',
    highlights: [
      'Modular 3-piece steel alligator-clip lock system for zero drift on stone or wood floors.',
      'Triple-density high-resilience PU core topped with plush pocketed fiber wrap.',
      '45,000+ Martindale rub-count upholstery with spill-repellent finish.',
    ],
    specs: [
      { label: 'Dimensions', value: formatDimensionsMm(2950, 1450, 760) },
      { label: 'Material Family', value: 'Boucle' },
      { label: 'Chassis', value: 'Kiln-Dried Beech & Pine + Sinuous Spring Suspension' },
      { label: 'Dispatch Lead Time', value: '14-18 Business Days' },
    ],
    swatches: [
      { name: 'Moss Olive Boucle', hex: '#737D61', image: '/showcase/prod-olive-sofa.png', aspect: 960 / 540 },
      { name: 'Oatmeal Linen', hex: '#DDD6C9', image: '/showcase/variants/olive-sofa-linen.png', aspect: 960 / 540 },
      { name: 'Warm Terracotta', hex: '#B96449', image: '/showcase/variants/olive-sofa-terracotta.png', aspect: 960 / 540 },
      { name: 'Charcoal Weave', hex: '#383838', image: '/showcase/variants/olive-sofa-charcoal.png', aspect: 960 / 540 },
    ],
    callouts: SOFA_CALLOUTS,
    primaryCategories: ['living'],
    rangeSlug: 'sofas',
    rangeLabel: 'Indoor Sofas',
    materialFamily: 'Boucle',
    swatchMacroImage: D2C_MEDIA.custom.weaveDetail,
    lifestyleImage: D2C_MEDIA.lifestyle.living,
    fabricGallery: [
      { name: 'Moss Olive Boucle', family: 'Boucle', hex: '#737D61', image: '/showcase/prod-olive-sofa.png', macroImage: D2C_MEDIA.custom.weaveDetail },
      { name: 'Oatmeal Linen', family: 'Boucle', hex: '#DDD6C9', image: '/showcase/variants/olive-sofa-linen.png', macroImage: D2C_MEDIA.custom.swatchesFlatlay },
      { name: 'Warm Terracotta', family: 'Boucle', hex: '#B96449', image: '/showcase/variants/olive-sofa-terracotta.png', macroImage: D2C_MEDIA.custom.weaveDetail },
      { name: 'Charcoal Weave', family: 'Boucle', hex: '#383838', image: '/showcase/variants/olive-sofa-charcoal.png', macroImage: D2C_MEDIA.custom.swatchesFlatlay },
    ],
    isPreviewPricing: false,
    isBestseller: true,
    pairsWithIds: ['round-table', 'woven-chair'],
  },
  {
    id: 'terracotta-daybed',
    name: 'Shaan Hexa Outdoor Daybed',
    tagline: 'All-weather architectural daybed built on a 2.0mm TIG-welded marine aluminum chassis.',
    category: 'Outdoor',
    collectionCategory: 'Outdoor Sofas',
    kind: 'outsofa',
    priceLabel: '₹24,900',
    numericPrice: 24900,
    image: '/showcase/prod-terracotta-daybed.png',
    imageAspect: 960 / 540,
    photoScale: 1,
    sketchSrc: null,
    dimensions: formatDimensionsMm(1950, 1400, 740),
    materials: 'TIG-Welded Powder-Coated Aluminum · Quick-Dry Cushion',
    leadTime: '10-14 Business Days',
    warranty: '5-Year Anti-Corrosion Frame Warranty',
    weatherRating: 'All-Weather Terrace & Coastal UV2000+',
    highlights: [
      '2.0mm structural aluminum tube with full 360 TIG welds and AkzoNobel matte powder coat.',
      'Reticulated open-cell foam drains monsoon rainwater straight through the base.',
      'Solution-dyed acrylic covers resist UV fading across Indian summers.',
    ],
    specs: [
      { label: 'Dimensions', value: formatDimensionsMm(1950, 1400, 740) },
      { label: 'Material Family', value: 'Outdoor Acrylic' },
      { label: 'Frame Metallurgy', value: '2.0mm 6063-T5 Architectural Aluminum' },
      { label: 'Weather Rating', value: 'Coastal Rust-Free · UV 2,000+ Hours' },
    ],
    swatches: [
      { name: 'Sienna Rust + Matte Black', hex: '#B45D43', image: '/showcase/prod-terracotta-daybed.png', aspect: 960 / 540 },
      { name: 'Sandstone + Graphite', hex: '#D4C8B8', image: '/showcase/variants/daybed-sandstone.png', aspect: 960 / 540 },
      { name: 'Sage Outdoor Weave', hex: '#78866B', image: '/showcase/variants/daybed-sage.png', aspect: 960 / 540 },
      { name: 'Slate Grey', hex: '#63686E', image: '/showcase/variants/daybed-slate.png', aspect: 960 / 540 },
    ],
    callouts: DAYBED_CALLOUTS,
    primaryCategories: ['outdoor'],
    rangeSlug: 'outdoor-sofas',
    rangeLabel: 'Outdoor Sofas',
    materialFamily: 'Outdoor Acrylic',
    swatchMacroImage: D2C_MEDIA.rigidity.waterBeading,
    lifestyleImage: D2C_MEDIA.lifestyle.terrace,
    fabricGallery: [
      { name: 'Sienna Rust + Matte Black', family: 'Outdoor Acrylic', hex: '#B45D43', image: '/showcase/prod-terracotta-daybed.png', macroImage: D2C_MEDIA.rigidity.waterBeading },
      { name: 'Sandstone + Graphite', family: 'Outdoor Acrylic', hex: '#D4C8B8', image: '/showcase/variants/daybed-sandstone.png', macroImage: D2C_MEDIA.custom.swatchesFlatlay },
      { name: 'Sage Outdoor Weave', family: 'Outdoor Acrylic', hex: '#78866B', image: '/showcase/variants/daybed-sage.png', macroImage: D2C_MEDIA.custom.weaveDetail },
      { name: 'Slate Grey', family: 'Outdoor Acrylic', hex: '#63686E', image: '/showcase/variants/daybed-slate.png', macroImage: D2C_MEDIA.rigidity.aluminumWeld },
    ],
    isPreviewPricing: false,
    isBestseller: true,
    pairsWithIds: ['round-table', 'woven-chair'],
  },
  {
    id: 'woven-chair',
    name: 'Kiya Woven Lounge Chair',
    tagline: 'Hand-tensioned UV-stabilized wicker silhouette paired with crisp powder-coated steel.',
    category: 'Outdoor',
    collectionCategory: 'Outdoor Chairs',
    kind: 'outchair',
    priceLabel: '₹9,500',
    numericPrice: 9500,
    image: '/showcase/prod-woven-chair.png',
    imageAspect: 1,
    photoScale: 1,
    sketchSrc: null,
    dimensions: formatDimensionsMm(640, 620, 780),
    materials: 'UV-Stabilized Braided Outdoor Wicker · Powder-Coated Legs',
    leadTime: '7-10 Business Days',
    warranty: '3-Year Frame & Weave Warranty',
    weatherRating: 'Covered Patio & Open Balcony Rated',
    highlights: [
      'Hand-woven polyolefin cord over a welded mild-steel & aluminum sub-frame.',
      'Removable weather-repellent seat & backrest pillows with contrast piping.',
      'Featherlight 7.8 kg footprint with nylon floor glides for deck tiles or marble.',
    ],
    specs: [
      { label: 'Dimensions', value: formatDimensionsMm(640, 620, 780) },
      { label: 'Material Family', value: 'Star Rope' },
      { label: 'Weight Capacity', value: 'Tested to 150 kg Static Load' },
      { label: 'Dispatch Lead Time', value: '7-10 Business Days' },
    ],
    swatches: [
      { name: 'Natural Cane + Ice Blue', hex: '#C6A378', image: '/showcase/prod-woven-chair.png', aspect: 1 },
      { name: 'Forest Rope + Cream', hex: '#445848', image: '/showcase/variants/chair-forest.png', aspect: 1 },
      { name: 'Espresso Wicker', hex: '#5A4332', image: '/showcase/variants/chair-espresso.png', aspect: 1 },
    ],
    callouts: CHAIR_CALLOUTS,
    primaryCategories: ['outdoor'],
    rangeSlug: 'outdoor-chairs',
    rangeLabel: 'Outdoor Lounge Chairs',
    materialFamily: 'Star Rope',
    swatchMacroImage: D2C_MEDIA.custom.weaveDetail,
    lifestyleImage: D2C_MEDIA.lifestyle.outdoor,
    fabricGallery: [
      { name: 'Natural Cane + Ice Blue', family: 'Star Rope', hex: '#C6A378', image: '/showcase/prod-woven-chair.png', macroImage: D2C_MEDIA.custom.weaveDetail },
      { name: 'Forest Rope + Cream', family: 'Star Rope', hex: '#445848', image: '/showcase/variants/chair-forest.png', macroImage: D2C_MEDIA.custom.swatchesFlatlay },
      { name: 'Espresso Wicker', family: 'Star Rope', hex: '#5A4332', image: '/showcase/variants/chair-espresso.png', macroImage: D2C_MEDIA.rigidity.waterBeading },
    ],
    isPreviewPricing: false,
    isBestseller: true,
    pairsWithIds: ['round-table', 'terracotta-daybed'],
  },
  {
    id: 'round-table',
    name: 'Kiya Wood & Wire Table',
    tagline: 'Solid kiln-seasoned hardwood grain anchored on a sculptural flared steel-rod drum.',
    category: 'Outdoor',
    collectionCategory: 'Outdoor Tables',
    kind: 'outtable',
    priceLabel: '₹16,000',
    numericPrice: 16000,
    image: '/showcase/prod-round-table.png',
    imageAspect: 960 / 720,
    photoScale: 1,
    sketchSrc: null,
    dimensions: formatDimensionsMm(800, 800, 460),
    materials: 'Treated Solid Acacia Top · Flared Steel Wire Base',
    leadTime: '7-10 Business Days',
    warranty: '3-Year Structural Warranty',
    weatherRating: 'Indoor & Covered Verandah Sealed Top',
    highlights: [
      '28mm thick solid acacia or smoked walnut round top sealed with matte polyurethane.',
      '24-rod tensioned steel wire drum base with full-circle floor ring stability.',
      'Pairs cleanly beside the Serene Curve Sofa or between Kiya Lounge Chairs.',
    ],
    specs: [
      { label: 'Dimensions', value: formatDimensionsMm(800, 800, 460) },
      { label: 'Material Family', value: 'Solid Timber' },
      { label: 'Tabletop', value: '28mm Solid Seasoned Acacia · Smoked Walnut' },
      { label: 'Dispatch Lead Time', value: '7-10 Business Days' },
    ],
    swatches: [
      { name: 'Acacia Wood + Obsidian Wire', hex: '#9C6234', image: '/showcase/prod-round-table.png', aspect: 960 / 720 },
      { name: 'Smoked Walnut + Matte Black', hex: '#593A22', image: '/showcase/variants/table-walnut.png', aspect: 960 / 720 },
    ],
    callouts: TABLE_CALLOUTS,
    primaryCategories: ['outdoor'],
    rangeSlug: 'outdoor-tables',
    rangeLabel: 'Outdoor Tables',
    materialFamily: 'Solid Timber',
    swatchMacroImage: D2C_MEDIA.custom.swatchesFlatlay,
    lifestyleImage: D2C_MEDIA.lifestyle.balconyLounge,
    fabricGallery: [
      { name: 'Acacia Wood + Obsidian Wire', family: 'Solid Timber', hex: '#9C6234', image: '/showcase/prod-round-table.png', macroImage: D2C_MEDIA.custom.swatchesFlatlay },
      { name: 'Smoked Walnut + Matte Black', family: 'Solid Timber', hex: '#593A22', image: '/showcase/variants/table-walnut.png', macroImage: D2C_MEDIA.custom.weaveDetail },
    ],
    isPreviewPricing: false,
    pairsWithIds: ['olive-sofa', 'woven-chair'],
  },
];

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

const BESPOKE_LIFESTYLE_MAP: Record<string, string> = {
  'kumo-sofa': D2C_MEDIA.lifestyle.living,
  'lehar-sofa': D2C_MEDIA.lifestyle.living,
  'tara-star-weave-sofa': D2C_MEDIA.lifestyle.terrace,
  'tara-woven-armchair': D2C_MEDIA.lifestyle.outdoor,
  'pool-lounger': D2C_MEDIA.lifestyle.pool,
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
    callouts: (raw.callouts ?? []) as JoineryCallout[],
    primaryCategories: tax.primaryCategories,
    rangeSlug: tax.rangeSlug,
    rangeLabel: tax.rangeLabel,
    materialFamily: tax.materialFamily,
    swatchMacroImage: primaryMacro,
    lifestyleImage,
    fabricGallery,
    isPreviewPricing: !hasRealPrice,
    isBestseller: false,
    pairsWithIds: ['round-table', 'woven-chair'],
  };
}

export const D2C_PRODUCTS: D2CProduct[] = [
  ...SIGNATURE_D2C_PRODUCTS,
  ...CATALOG_INVENTORY_PRODUCTS.map(enrichInventoryItem),
  ...D2C_PREVIEW_PRODUCTS,
];

export function getD2CProductById(id: string): D2CProduct | undefined {
  return D2C_PRODUCTS.find((p) => p.id === id);
}

/**
 * Returns the top bestsellers (defaults to 3 flagship multi-color pieces:
 * Serene Curve Modular Sofa, Shaan Hexa Outdoor Daybed, Kiya Woven Lounge Chair).
 */
export function getBestsellerProducts(limit = 3): D2CProduct[] {
  const flagged = D2C_PRODUCTS.filter((p) => p.isBestseller);
  if (flagged.length >= limit) return flagged.slice(0, limit);
  const rest = D2C_PRODUCTS.filter((p) => !p.isBestseller);
  return [...flagged, ...rest].slice(0, limit);
}
