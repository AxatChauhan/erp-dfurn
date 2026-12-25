import { D2C_MEDIA } from './d2cMediaManifest';

export type PrimaryCategorySlug =
  | 'living'
  | 'bedroom'
  | 'outdoor'
  | 'work-from-home'
  | 'foyers';

export interface CategoryRangeOption {
  slug: string;
  label: string;
  previewImage?: string;
}

export interface PrimaryCategoryMeta {
  slug: PrimaryCategorySlug;
  index: string;
  title: string;
  shortLabel: string;
  eyebrow: string;
  description: string;
  heroEmptyImage: string;
  heroFurnishedImage: string;
  stripImage: string;
  ranges: CategoryRangeOption[];
}

export interface MegaMenuRangeItem {
  slug: string;
  label: string;
  categorySlug: PrimaryCategorySlug;
  previewImage: string;
}

export const D2C_PRIMARY_CATEGORIES: PrimaryCategoryMeta[] = [
  {
    slug: 'living',
    index: '01',
    title: 'Living',
    shortLabel: 'Living',
    eyebrow: 'Indoor Architectural Living',
    description:
      'Sculpted curved sofas, deep lounge chairs, indoor swings, and natural stone side tables proportioned for calm conversation.',
    heroEmptyImage: D2C_MEDIA.hero.living.empty,
    heroFurnishedImage: D2C_MEDIA.hero.living.furnished,
    stripImage: D2C_MEDIA.categories.living,
    ranges: [
      { slug: 'sofas', label: 'Indoor Sofas', previewImage: D2C_MEDIA.lifestyle.living },
      { slug: 'lounge-chairs', label: 'Lounge Chairs', previewImage: D2C_MEDIA.categories.living },
      { slug: 'swings', label: 'Swings', previewImage: D2C_MEDIA.lifestyle.balconyLounge },
      { slug: 'side-tables', label: 'Side Tables', previewImage: D2C_MEDIA.hero.living.furnished },
    ],
  },
  {
    slug: 'bedroom',
    index: '02',
    title: 'Bedroom',
    shortLabel: 'Bedroom',
    eyebrow: 'Restorative Suites',
    description:
      'Low-profile upholstered beds, fluted teak nightstands, tailored benches, and quiet reading chairs shaped for restful routines.',
    heroEmptyImage: D2C_MEDIA.hero.bedroom.empty,
    heroFurnishedImage: D2C_MEDIA.hero.bedroom.furnished,
    stripImage: D2C_MEDIA.categories.bedroom,
    ranges: [
      { slug: 'beds', label: 'Upholstered Beds', previewImage: D2C_MEDIA.categories.bedroom },
      { slug: 'bedside-tables', label: 'Bedside Tables', previewImage: D2C_MEDIA.hero.bedroom.furnished },
      { slug: 'bedroom-benches', label: 'Bedroom Benches', previewImage: D2C_MEDIA.lifestyle.bedroom },
      { slug: 'reading-chairs', label: 'Reading Chairs', previewImage: D2C_MEDIA.hero.bedroom.furnished },
    ],
  },
  {
    slug: 'outdoor',
    index: '03',
    title: 'Outdoor',
    shortLabel: 'Outdoor',
    eyebrow: 'All-Weather Terrace & Garden',
    description:
      'Marine-grade 6063-T5 aluminum frames, star-woven weather rope, and rapid-drain acrylic cushions built for sun and monsoon.',
    heroEmptyImage: D2C_MEDIA.hero.outdoor.empty,
    heroFurnishedImage: D2C_MEDIA.hero.outdoor.furnished,
    stripImage: D2C_MEDIA.categories.outdoor,
    ranges: [
      { slug: 'outdoor-loungers', label: 'Outdoor Loungers', previewImage: D2C_MEDIA.lifestyle.pool },
      { slug: 'outdoor-sofas', label: 'Outdoor Sofas', previewImage: D2C_MEDIA.lifestyle.terrace },
      { slug: 'outdoor-chairs', label: 'Outdoor Lounge Chairs', previewImage: D2C_MEDIA.lifestyle.outdoor },
      { slug: 'outdoor-tables', label: 'Outdoor Tables', previewImage: D2C_MEDIA.lifestyle.balconyLounge },
      { slug: 'swings', label: 'Swings', previewImage: D2C_MEDIA.categories.outdoor },
    ],
  },
  {
    slug: 'work-from-home',
    index: '04',
    title: 'Work from Home',
    shortLabel: 'Work from Home',
    eyebrow: 'Quiet Architectural Studies',
    description:
      'Solid smoked-walnut desks, ergonomic residential seating, concealed storage credenzas, and compact task tables built for focus.',
    heroEmptyImage: D2C_MEDIA.hero.wfh.empty,
    heroFurnishedImage: D2C_MEDIA.hero.wfh.furnished,
    stripImage: D2C_MEDIA.categories.wfh,
    ranges: [
      { slug: 'work-desks', label: 'Work Desks', previewImage: D2C_MEDIA.categories.wfh },
      { slug: 'ergonomic-chairs', label: 'Ergonomic Chairs', previewImage: D2C_MEDIA.lifestyle.wfh },
      { slug: 'credenzas', label: 'Credenzas & Shelving', previewImage: D2C_MEDIA.hero.wfh.furnished },
      { slug: 'task-tables', label: 'Task Tables', previewImage: D2C_MEDIA.hero.wfh.furnished },
    ],
  },
  {
    slug: 'foyers',
    index: '05',
    title: 'Foyers',
    shortLabel: 'Foyers',
    eyebrow: 'Composed First Impressions',
    description:
      'Slim travertine console tables, upholstered entry benches, slatted shoe storage, and woven poufs scaled for welcoming corridors.',
    heroEmptyImage: D2C_MEDIA.hero.foyers.empty,
    heroFurnishedImage: D2C_MEDIA.hero.foyers.furnished,
    stripImage: D2C_MEDIA.categories.foyers,
    ranges: [
      { slug: 'console-tables', label: 'Console Tables', previewImage: D2C_MEDIA.categories.foyers },
      { slug: 'entry-benches', label: 'Entry Benches', previewImage: D2C_MEDIA.lifestyle.foyers },
      { slug: 'shoe-cabinets', label: 'Shoe Cabinets', previewImage: D2C_MEDIA.hero.foyers.furnished },
      { slug: 'accent-poufs', label: 'Accent Poufs', previewImage: D2C_MEDIA.hero.foyers.furnished },
    ],
  },
];

export const MEGA_MENU_RANGES: MegaMenuRangeItem[] = [
  { slug: 'outdoor-loungers', label: 'Outdoor Loungers', categorySlug: 'outdoor', previewImage: D2C_MEDIA.lifestyle.pool },
  { slug: 'outdoor-sofas', label: 'Outdoor Sofas', categorySlug: 'outdoor', previewImage: D2C_MEDIA.lifestyle.outdoor },
  { slug: 'outdoor-chairs', label: 'Outdoor Lounge Chairs', categorySlug: 'outdoor', previewImage: D2C_MEDIA.lifestyle.terrace },
  { slug: 'outdoor-tables', label: 'Outdoor Tables', categorySlug: 'outdoor', previewImage: D2C_MEDIA.lifestyle.balconyLounge },
  { slug: 'sofas', label: 'Indoor Sofas', categorySlug: 'living', previewImage: D2C_MEDIA.lifestyle.living },
  { slug: 'lounge-chairs', label: 'Lounge Chairs', categorySlug: 'living', previewImage: D2C_MEDIA.categories.living },
  { slug: 'swings', label: 'Swings', categorySlug: 'outdoor', previewImage: D2C_MEDIA.lifestyle.balconyLounge },
  { slug: 'side-tables', label: 'Side Tables', categorySlug: 'living', previewImage: D2C_MEDIA.lifestyle.living },
  { slug: 'beds', label: 'Upholstered Beds', categorySlug: 'bedroom', previewImage: D2C_MEDIA.categories.bedroom },
  { slug: 'work-desks', label: 'Work Desks', categorySlug: 'work-from-home', previewImage: D2C_MEDIA.categories.wfh },
  { slug: 'console-tables', label: 'Console Tables', categorySlug: 'foyers', previewImage: D2C_MEDIA.categories.foyers },
];

export const LEGACY_CATEGORY_REDIRECTS: Record<string, { slug: PrimaryCategorySlug; range: string }> = {
  sofas: { slug: 'living', range: 'sofas' },
  'outdoor-sofas': { slug: 'outdoor', range: 'outdoor-sofas' },
  'outdoor-chairs': { slug: 'outdoor', range: 'outdoor-chairs' },
  'outdoor-tables': { slug: 'outdoor', range: 'outdoor-tables' },
  loungers: { slug: 'outdoor', range: 'outdoor-loungers' },
  swings: { slug: 'outdoor', range: 'swings' },
};

const RANGE_LABELS: Record<string, string> = {};
for (const cat of D2C_PRIMARY_CATEGORIES) {
  for (const r of cat.ranges) {
    RANGE_LABELS[r.slug] = r.label;
  }
}

export function rangeSlugToLabel(slug: string): string | null {
  return RANGE_LABELS[slug] ?? null;
}

export function getPrimaryCategoryBySlug(slug: string): PrimaryCategoryMeta | undefined {
  return D2C_PRIMARY_CATEGORIES.find((c) => c.slug === slug);
}

export interface CategoryFilterableProduct {
  primaryCategories: PrimaryCategorySlug[];
  rangeSlug: string;
}

export function getProductsByCategoryAndRange<T extends CategoryFilterableProduct>(
  products: T[],
  categorySlug: PrimaryCategorySlug | 'all',
  rangeSlug?: string | null
): T[] {
  const byCategory =
    categorySlug === 'all'
      ? products
      : products.filter((p) => p.primaryCategories.includes(categorySlug));

  if (!rangeSlug || rangeSlug === 'all') {
    return byCategory;
  }
  return byCategory.filter((p) => p.rangeSlug === rangeSlug);
}
