export interface WeaveRopeStyleOption {
  id: string;
  label: string;
  spec: string;
}

export interface ColorOption {
  id: string;
  name: string;
  hex: string;
}

export interface CushionProfileOption {
  id: string;
  name: string;
  detail: string;
}

export const WEAVE_ROPE_STYLES: WeaveRopeStyleOption[] = [
  { id: 'star-rope', label: 'Star Rope (7mm)', spec: 'Hand-braided UV2000+ polyolefin core rope' },
  { id: 'flat-wicker', label: 'Flat Wicker (12mm)', spec: 'All-weather extruded synthetic rattan strip' },
  { id: 'round-cord', label: 'Round Cord (5mm)', spec: 'Tensioned marine-grade polypropylene cord' },
  { id: 'open-cane', label: 'Open Lattice Weave', spec: 'Hand-knotted breathable architectural cane' },
];

export const ROPE_WEAVE_COLORS: ColorOption[] = [
  { id: 'warm-taupe', name: 'Warm Taupe', hex: '#a49582' },
  { id: 'charcoal', name: 'Deep Charcoal', hex: '#2e2d2b' },
  { id: 'forest-moss', name: 'Forest Moss', hex: '#445243' },
  { id: 'terracotta', name: 'Terracotta Clay', hex: '#9e5c44' },
  { id: 'ivory-cord', name: 'Ivory Cord', hex: '#e5ddd0' },
  { id: 'espresso-bark', name: 'Espresso Bark', hex: '#46372d' },
];

export const FRAME_FINISH_OPTIONS: ColorOption[] = [
  { id: 'natural-teak', name: 'Natural Teak', hex: '#9c744c' },
  { id: 'smoked-walnut', name: 'Smoked Walnut', hex: '#4b382a' },
  { id: 'matte-black', name: 'AkzoNobel Matte Black', hex: '#1c1b19' },
  { id: 'desert-sand', name: 'Desert Sand Coat', hex: '#c8b9a3' },
  { id: 'sage-coat', name: 'Sage Powder Coat', hex: '#5b6355' },
];

export const CUSHION_PROFILE_OPTIONS: CushionProfileOption[] = [
  { id: 'cloud-soft', name: 'Cloud Soft', detail: 'Pocketed fiber-wrap plush lounge comfort' },
  { id: 'quick-dry', name: 'Quick-Dry Monsoon', detail: 'Reticulated open-cell foam drains rapidly' },
  { id: 'architectural', name: 'Architectural Firm', detail: 'Triple-density high-resilience core' },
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
