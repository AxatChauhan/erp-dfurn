export interface WeaveRopeStyleOption {
  id: string;
  label: string;
  spec: string;
  priceDelta: number;
  leadTimeDeltaDays: number;
  indoorSafe: boolean;
  outdoorSafe: boolean;
}

export interface ColorOption {
  id: string;
  name: string;
  hex: string;
  priceDelta?: number;
  finishKind?: 'wood' | 'powder-coat';
  indoorSafe?: boolean;
  outdoorSafe?: boolean;
}

export interface CushionProfileOption {
  id: string;
  name: string;
  detail: string;
  priceDelta: number;
  leadTimeDeltaDays: number;
  comfortFirmness: number; // 1 (Plush) to 5 (Firm)
  drainageSpeed: string;
  indoorSafe: boolean;
  outdoorSafe: boolean;
}

export const WEAVE_ROPE_STYLES: WeaveRopeStyleOption[] = [
  {
    id: 'star-rope',
    label: 'Star Rope (7mm)',
    spec: 'Hand-braided UV2000+ polyolefin core rope',
    priceDelta: 0,
    leadTimeDeltaDays: 0,
    indoorSafe: true,
    outdoorSafe: true,
  },
  {
    id: 'flat-wicker',
    label: 'Flat Wicker (12mm)',
    spec: 'All-weather extruded synthetic rattan strip',
    priceDelta: 1800,
    leadTimeDeltaDays: 2,
    indoorSafe: true,
    outdoorSafe: true,
  },
  {
    id: 'round-cord',
    label: 'Round Cord (5mm)',
    spec: 'Tensioned marine-grade polypropylene cord',
    priceDelta: 1200,
    leadTimeDeltaDays: 1,
    indoorSafe: true,
    outdoorSafe: true,
  },
  {
    id: 'open-cane',
    label: 'Open Lattice Weave',
    spec: 'Hand-knotted breathable architectural cane',
    priceDelta: 2400,
    leadTimeDeltaDays: 3,
    indoorSafe: true,
    outdoorSafe: false,
  },
];

export const ROPE_WEAVE_COLORS: ColorOption[] = [
  { id: 'warm-taupe', name: 'Warm Taupe', hex: '#a49582', priceDelta: 0, indoorSafe: true, outdoorSafe: true },
  { id: 'charcoal', name: 'Deep Charcoal', hex: '#2e2d2b', priceDelta: 0, indoorSafe: true, outdoorSafe: true },
  { id: 'forest-moss', name: 'Forest Moss', hex: '#445243', priceDelta: 0, indoorSafe: true, outdoorSafe: true },
  { id: 'terracotta', name: 'Terracotta Clay', hex: '#9e5c44', priceDelta: 600, indoorSafe: true, outdoorSafe: true },
  { id: 'ivory-cord', name: 'Ivory Cord', hex: '#e5ddd0', priceDelta: 0, indoorSafe: true, outdoorSafe: true },
  { id: 'espresso-bark', name: 'Espresso Bark', hex: '#46372d', priceDelta: 0, indoorSafe: true, outdoorSafe: true },
];

export const FRAME_FINISH_OPTIONS: ColorOption[] = [
  { id: 'natural-teak', name: 'Natural Teak', hex: '#9c744c', priceDelta: 0, finishKind: 'wood', indoorSafe: true, outdoorSafe: true },
  { id: 'smoked-walnut', name: 'Smoked Walnut', hex: '#4b382a', priceDelta: 1500, finishKind: 'wood', indoorSafe: true, outdoorSafe: false },
  { id: 'charcoal-plinth', name: 'Charcoal Ash Plinth', hex: '#262422', priceDelta: 900, finishKind: 'wood', indoorSafe: true, outdoorSafe: false },
  { id: 'matte-black', name: 'AkzoNobel Matte Black', hex: '#1c1b19', priceDelta: 0, finishKind: 'powder-coat', indoorSafe: true, outdoorSafe: true },
  { id: 'desert-sand', name: 'Desert Sand Coat', hex: '#c8b9a3', priceDelta: 800, finishKind: 'powder-coat', indoorSafe: true, outdoorSafe: true },
  { id: 'sage-coat', name: 'Sage Powder Coat', hex: '#5b6355', priceDelta: 800, finishKind: 'powder-coat', indoorSafe: true, outdoorSafe: true },
];

export const CUSHION_PROFILE_OPTIONS: CushionProfileOption[] = [
  {
    id: 'cloud-soft',
    name: 'Cloud Soft',
    detail: 'Pocketed fiber-wrap plush lounge comfort',
    priceDelta: 0,
    leadTimeDeltaDays: 0,
    comfortFirmness: 2,
    drainageSpeed: 'Indoor breathable',
    indoorSafe: true,
    outdoorSafe: false,
  },
  {
    id: 'quick-dry',
    name: 'Quick-Dry Monsoon',
    detail: 'Reticulated open-cell foam drains rapidly',
    priceDelta: 2200,
    leadTimeDeltaDays: 2,
    comfortFirmness: 3,
    drainageSpeed: '45 min rapid drain',
    indoorSafe: true,
    outdoorSafe: true,
  },
  {
    id: 'architectural',
    name: 'Architectural Firm',
    detail: 'Triple-density high-resilience core',
    priceDelta: 1500,
    leadTimeDeltaDays: 0,
    comfortFirmness: 5,
    drainageSpeed: 'High-resilience HR',
    indoorSafe: true,
    outdoorSafe: true,
  },
];

export interface CustomConfigInput {
  swatchName: string;
  weaveStyle?: string;
  weaveColor?: string;
  frameFinish?: string;
  cushionFeel?: string;
}

/**
 * Formats selected fabric, weave/rope, frame, and cushion specs cleanly (never uses em dashes).
 */
export function formatCustomConfigLabel(input: CustomConfigInput): string {
  const parts: string[] = [input.swatchName.trim()];
  if (input.weaveStyle) {
    const weave = input.weaveColor
      ? `${input.weaveStyle.trim()} (${input.weaveColor.trim()})`
      : input.weaveStyle.trim();
    parts.push(weave);
  }
  if (input.frameFinish) parts.push(input.frameFinish.trim());
  if (input.cushionFeel) parts.push(input.cushionFeel.trim());
  return parts.filter(Boolean).join(' · ').replaceAll('\u2014', '·');
}

export interface RelatedCandidate {
  id: string;
  primaryCategories: readonly string[];
  rangeSlug: string;
  pairsWithIds?: readonly string[];
}

/**
 * Picks up to `limit` related products for either the Recommended or Recently Viewed strip.
 */
export function selectRelatedProducts<T extends RelatedCandidate>(
  current: T,
  allProducts: readonly T[],
  recentIds: readonly string[],
  mode: 'recommended' | 'recently-viewed',
  limit = 4
): T[] {
  if (mode === 'recently-viewed') {
    const picked: T[] = [];
    const seen = new Set<string>([current.id]);
    for (const id of recentIds) {
      if (seen.has(id)) continue;
      const found = allProducts.find((p) => p.id === id);
      if (found) {
        seen.add(found.id);
        picked.push(found);
      }
      if (picked.length >= limit) break;
    }
    return picked;
  }

  const picked: T[] = [];
  const seen = new Set<string>([current.id]);
  const pushUnique = (item: T | undefined) => {
    if (!item || seen.has(item.id) || picked.length >= limit) return;
    seen.add(item.id);
    picked.push(item);
  };

  for (const id of current.pairsWithIds ?? []) {
    pushUnique(allProducts.find((p) => p.id === id));
  }

  const primaryCat = current.primaryCategories[0];
  if (primaryCat) {
    for (const item of allProducts) {
      if (item.primaryCategories.includes(primaryCat) && item.rangeSlug !== current.rangeSlug) {
        pushUnique(item);
      }
    }
    for (const item of allProducts) {
      if (item.primaryCategories.includes(primaryCat)) {
        pushUnique(item);
      }
    }
  }

  for (const item of allProducts) {
    pushUnique(item);
  }

  return picked;
}

export interface PerformanceBadge {
  metric: string;
  label: string;
}

export interface BespokeSizePreset {
  id: string;
  label: string;
  dims: [number, number, number];
  note: string;
}

export interface CustomizationDimensionSpec {
  id: 'weaves' | 'fabrics' | 'frames' | 'cushions' | 'sizing';
  tabLabel: string;
  title: string;
  summary: string;
  previewImage: string;
  demoProductId: string;
  variantLabel: string;
  gradeHeadline: string;
  gradeSubtext: string;
  proofBadges: PerformanceBadge[];
  subOptions: string[];
  swatches: Array<{ name: string; hex: string }>;
}

export const BESPOKE_SIZE_PRESETS: BespokeSizePreset[] = [
  { id: 'compact-2', label: 'Compact 2-Seater', dims: [1650, 860, 750], note: 'Ideal for balconies & studies' },
  { id: 'studio-3', label: 'Studio 3-Seater', dims: [2250, 960, 760], note: 'Balanced living centerpiece' },
  { id: 'l-sectional', label: 'Modular L-Sectional', dims: [2950, 1450, 760], note: 'Steel alligator-clip lock' },
  { id: 'terrace-daybed', label: 'Terrace Daybed', dims: [1950, 1400, 740], note: 'Full lounge island deck' },
];

export const CUSTOMIZATION_DIMENSIONS: CustomizationDimensionSpec[] = [
  {
    id: 'weaves',
    tabLabel: 'Weaves & Ropes',
    title: 'Braided Star Rope, Flat Wicker & Lattice Cord',
    summary:
      'Choose cord thickness (5mm, 7mm, or 12mm flat), weave pattern, and sun-safe outdoor colors made never to sag or fray outdoors.',
    previewImage: '/showcase/d2c/custom/weave-detail.jpg',
    demoProductId: 'woven-chair',
    variantLabel: '14+ weave & rope patterns',
    gradeHeadline: 'Sun-Safe Outdoor Cord (2,000+ Hours)',
    gradeSubtext: 'Tested up to 150 kg seat tension with weather and mildew resistance.',
    proofBadges: [
      { metric: '2,000+ hr', label: 'Sun-safe color' },
      { metric: '150 kg', label: 'Zero-sag cord load' },
      { metric: '4 Profiles', label: '5mm to 12mm weaves' },
    ],
    subOptions: ['Star Rope (7mm)', 'Flat Wicker (12mm)', 'Round Cord (5mm)', 'Open Lattice Weave'],
    swatches: [
      { name: 'Warm Taupe', hex: '#a49582' },
      { name: 'Deep Charcoal', hex: '#2e2d2b' },
      { name: 'Forest Moss', hex: '#445243' },
      { name: 'Terracotta Clay', hex: '#9e5c44' },
      { name: 'Sandstone', hex: '#c8b9a3' },
      { name: 'Ivory Cord', hex: '#e5ddd0' },
      { name: 'Espresso Bark', hex: '#46372d' },
      { name: 'Slate Mist', hex: '#6f7478' },
    ],
  },
  {
    id: 'fabrics',
    tabLabel: 'Easy-Clean Fabrics',
    title: 'Boucle, Outdoor Acrylic & Spill-Resistant Linen',
    summary:
      'Heavy-duty indoor and outdoor fabrics made to resist coffee, wine, and monsoon splashes, with zip-off washable cushion covers.',
    previewImage: '/showcase/d2c/custom/swatches-flatlay.jpg',
    demoProductId: 'olive-sofa',
    variantLabel: '28+ fabric weaves & shades',
    gradeHeadline: '55,000+ Wear-Test Rub Rating',
    gradeSubtext: 'Spill-resistant finish · Safe indoor textiles · Zip-off tailored covers.',
    proofBadges: [
      { metric: '55,000+', label: 'Wear-test cycles' },
      { metric: 'Spill-Safe', label: 'Water-beading finish' },
      { metric: 'Washable', label: 'Zip-off covers' },
    ],
    subOptions: ['Heavyweight Boucle', 'Outdoor Acrylic', 'Easy-Clean Linen', 'Textured Weave'],
    swatches: [
      { name: 'Moss Olive', hex: '#737D61' },
      { name: 'Oatmeal Linen', hex: '#DDD6C9' },
      { name: 'Warm Terracotta', hex: '#B96449' },
      { name: 'Charcoal Boucle', hex: '#383838' },
      { name: 'Sage Mist', hex: '#8b9482' },
      { name: 'Crimson Clay', hex: '#6c2924' },
      { name: 'Chalk Stone', hex: '#ded7ca' },
      { name: 'Espresso', hex: '#3d3028' },
    ],
  },
  {
    id: 'frames',
    tabLabel: 'Wood & Powder Coats',
    title: 'Rust-Proof Aluminum Coats & Dried Solid Wood',
    summary:
      'Sturdy frames finished in smooth matte outdoor powder coats or crafted from dried solid wood and natural teak.',
    previewImage: '/showcase/d2c/rigidity/aluminum-weld.jpg',
    demoProductId: 'round-table',
    variantLabel: '18 powder coats · 12 wood stains',
    gradeHeadline: '2.0mm Welded Frame + Matte Coat',
    gradeSubtext: 'Weather-resistant aluminum alongside dried solid acacia & teak.',
    proofBadges: [
      { metric: '2.0mm Tube', label: 'Rust-proof aluminum' },
      { metric: 'Full Weld', label: 'Strong joint welds' },
      { metric: '12 Stains', label: 'Hand-oiled wood' },
    ],
    subOptions: ['Matte Powder Coat', 'Natural Teak Finish', 'Smoked Walnut Stain', 'Matte Hardware Accent'],
    swatches: [
      { name: 'Natural Teak', hex: '#9c744c' },
      { name: 'Smoked Walnut', hex: '#4b382a' },
      { name: 'Pale Ash', hex: '#c8b89f' },
      { name: 'Obsidian Matte', hex: '#1c1b19' },
      { name: 'Desert Sand', hex: '#b8aa95' },
      { name: 'Sage Powder Coat', hex: '#5b6355' },
      { name: 'Terracotta Coat', hex: '#9e5c44' },
      { name: 'Bone White Coat', hex: '#ece7de' },
    ],
  },
  {
    id: 'cushions',
    tabLabel: 'Cushion Cores',
    title: 'Quick-Dry Monsoon Foam & Triple-Density Interiors',
    summary:
      'Pick indoor plush fiber-wrap, architectural high-resilience support, or open-cell reticulated cores that drain heavy monsoon downpours in minutes.',
    previewImage: '/showcase/d2c/rigidity/water-beading.jpg',
    demoProductId: 'terracotta-daybed',
    variantLabel: '3 engineered cushion builds',
    gradeHeadline: 'Open-Cell Quick-Dry & 40-Density HR',
    gradeSubtext: 'Anti-microbial ventilated base mesh keeps every bolster dry and buoyant.',
    proofBadges: [
      { metric: '45 min', label: 'Monsoon drain & dry' },
      { metric: '3 Densities', label: 'Plush · Dry · Firm' },
      { metric: 'YKK Marine', label: 'Concealed zip seals' },
    ],
    subOptions: ['Quick-Dry Monsoon Core', 'Cloud Fiber-Wrap', 'Architectural Triple-HR'],
    swatches: [
      { name: 'Sienna Quick-Dry', hex: '#B45D43' },
      { name: 'Sandstone Mesh', hex: '#D4C8B8' },
      { name: 'Sage Breathable', hex: '#78866B' },
      { name: 'Slate Outdoor', hex: '#63686E' },
      { name: 'Oat Plush', hex: '#e2dacb' },
      { name: 'Graphite Core', hex: '#383633' },
    ],
  },
  {
    id: 'sizing',
    tabLabel: 'Bespoke Sizing',
    title: 'Tailored L × B × H Proportions & Modular Clips',
    summary:
      'Adjust width, seating depth, arm width, or sectional orientation in ±10 mm steps so pieces fit stairwells, elevators, and apartment floorplans.',
    previewImage: '/showcase/d2c/lifestyle/living-in-use.jpg',
    demoProductId: 'olive-sofa',
    variantLabel: 'Made-to-plan in ±10 mm increments',
    gradeHeadline: 'Floorplan-Exact Studio Engineering',
    gradeSubtext: 'Includes modular steel alligator-clip locks and white-glove placement.',
    proofBadges: [
      { metric: '±10 mm', label: 'Custom proportioning' },
      { metric: 'Alligator Lock', label: 'Zero module drift' },
      { metric: '100% India', label: 'Workshop direct' },
    ],
    subOptions: ['Compact 2-Seater', 'Studio 3-Seater', 'Modular L-Sectional', 'Terrace Daybed'],
    swatches: [
      { name: 'Moss Olive', hex: '#737D61' },
      { name: 'Natural Cane', hex: '#C6A378' },
      { name: 'Warm Terracotta', hex: '#B96449' },
      { name: 'Charcoal Weave', hex: '#383838' },
      { name: 'Oatmeal Linen', hex: '#DDD6C9' },
      { name: 'Smoked Walnut', hex: '#4b382a' },
    ],
  },
];

export function computeTotalCombinationCount(): number {
  const textileOptions = 14 + 28;
  const frameFinishes = 18 + 12;
  return textileOptions * frameFinishes;
}
