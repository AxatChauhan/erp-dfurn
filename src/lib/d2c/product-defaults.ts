import { computeSellingPaise } from './pricing-engine';
import { normalizeMasterSpecParam } from './spec-helpers';

export interface SizeTemplatePreset {
  code: string;
  label: string;
  lMm: number;
  bMm: number;
  hMm: number;
  fabricMeters: number;
}

export interface CategoryMetaDefaults {
  kind: string;
  materialFamily: string;
  hsnCode: string;
  leadTimeText: string;
  warrantyText: string;
  ownFabricDefault: boolean;
  allowExtendedFabricBooks: boolean;
  sizeTemplates: SizeTemplatePreset[];
  /** Fixed category-level spec constants defined directly on D2cCategory (never fabricated). */
  inheritedFixedSpecs: Record<string, string>;
}

export interface FabricBookLight {
  id: string;
  code: string;
  name: string;
  tier: string;
  materialFamily: string;
  cardCategory: string;
  indoorSafe: boolean;
  outdoorSafe: boolean;
  b2bRateInr: number;
  mrpRateInr: number;
  shades: Array<{
    id: string;
    code: string;
    name: string;
    hex: string;
    isHidden: boolean;
  }>;
}

export function slugifyProductName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

/**
 * Resolves only structural category metadata (HSN code, furniture piece kind,
 * material family, optional dimension templates, and non-placeholder fixed specs
 * explicitly defined on D2cCategory). Never fabricates product marketing copy,
 * taglines, shades, or specifications.
 */
export function resolveCategoryMetaDefaults(input: {
  categorySlug: string;
  categoryName: string;
  hsnCode?: string | null;
  masterSpecsJson?: unknown;
}): CategoryMetaDefaults {
  const hay = `${input.categorySlug} ${input.categoryName}`.toLowerCase();

  const inheritedFixedSpecs: Record<string, string> = {};
  if (Array.isArray(input.masterSpecsJson)) {
    for (const raw of input.masterSpecsJson) {
      const ms = normalizeMasterSpecParam(raw);
      if (!ms || ms.kind !== 'fixed') continue;
      const val = (ms.value || '').trim();
      if (val && !/\[[^\]]+\]/.test(val)) {
        inheritedFixedSpecs[ms.name] = val;
      }
    }
  }

  if (hay.includes('swing')) {
    return {
      kind: 'swing',
      materialFamily: 'Star Rope',
      hsnCode: input.hsnCode?.trim() || '9401',
      leadTimeText: '14 to 18 Business Days',
      warrantyText: '5-Year Structural Warranty',
      ownFabricDefault: false,
      allowExtendedFabricBooks: true,
      inheritedFixedSpecs,
      sizeTemplates: [
        { code: '1s', label: 'Single Seat', lMm: 1050, bMm: 850, hMm: 1200, fabricMeters: 3.5 },
        { code: '2s', label: '2-Seater Swing', lMm: 1550, bMm: 880, hMm: 1200, fabricMeters: 5.5 },
      ],
    };
  }

  if (hay.includes('outdoor') || hay.includes('patio') || hay.includes('daybed') || hay.includes('loung')) {
    return {
      kind: hay.includes('chair') ? 'outchair' : hay.includes('table') ? 'outtable' : 'outsofa',
      materialFamily: hay.includes('rope') ? 'Star Rope' : 'Outdoor Acrylic',
      hsnCode: input.hsnCode?.trim() || (hay.includes('table') ? '9403' : '9401'),
      leadTimeText: '14 to 18 Business Days',
      warrantyText: '5-Year Structural Warranty',
      ownFabricDefault: false,
      allowExtendedFabricBooks: true,
      inheritedFixedSpecs,
      sizeTemplates: [
        { code: '3s', label: '3-Seater', lMm: 2050, bMm: 900, hMm: 760, fabricMeters: 10 },
        { code: '2s', label: '2-Seater', lMm: 1550, bMm: 900, hMm: 760, fabricMeters: 7.5 },
        { code: '1s', label: 'Single', lMm: 880, bMm: 900, hMm: 760, fabricMeters: 4.5 },
        { code: 'db', label: 'Double Daybed', lMm: 2050, bMm: 1450, hMm: 760, fabricMeters: 12 },
      ],
    };
  }

  if (hay.includes('bed')) {
    return {
      kind: 'bed',
      materialFamily: 'Boucle',
      hsnCode: input.hsnCode?.trim() || '9403',
      leadTimeText: '14 to 18 Business Days',
      warrantyText: '5-Year Structural Warranty',
      ownFabricDefault: true,
      allowExtendedFabricBooks: true,
      inheritedFixedSpecs,
      sizeTemplates: [
        { code: 'king', label: 'King Bed', lMm: 2150, bMm: 1920, hMm: 1050, fabricMeters: 9 },
        { code: 'queen', label: 'Queen Bed', lMm: 2150, bMm: 1620, hMm: 1050, fabricMeters: 8 },
      ],
    };
  }

  if (hay.includes('desk') || hay.includes('study') || hay.includes('work') || hay.includes('office')) {
    return {
      kind: 'desk',
      materialFamily: 'Solid Timber',
      hsnCode: input.hsnCode?.trim() || '9403',
      leadTimeText: '14 to 18 Business Days',
      warrantyText: '5-Year Structural Warranty',
      ownFabricDefault: false,
      allowExtendedFabricBooks: false,
      inheritedFixedSpecs,
      sizeTemplates: [
        { code: 'std', label: 'Standard 1400', lMm: 1400, bMm: 700, hMm: 750, fabricMeters: 0 },
        { code: 'exec', label: 'Executive 1650', lMm: 1650, bMm: 800, hMm: 750, fabricMeters: 0 },
      ],
    };
  }

  if (hay.includes('table') || hay.includes('console') || hay.includes('dining') || hay.includes('coffee')) {
    return {
      kind: 'coffee',
      materialFamily: 'Solid Timber',
      hsnCode: input.hsnCode?.trim() || '9403',
      leadTimeText: '14 to 18 Business Days',
      warrantyText: '5-Year Structural Warranty',
      ownFabricDefault: false,
      allowExtendedFabricBooks: false,
      inheritedFixedSpecs,
      sizeTemplates: [
        { code: 'std', label: 'Standard', lMm: 1200, bMm: 650, hMm: 420, fabricMeters: 0 },
        { code: 'lg', label: 'Large', lMm: 1600, bMm: 850, hMm: 420, fabricMeters: 0 },
      ],
    };
  }

  if (hay.includes('chair') || hay.includes('armchair') || hay.includes('pouf') || hay.includes('accent')) {
    return {
      kind: 'lounge',
      materialFamily: 'Boucle',
      hsnCode: input.hsnCode?.trim() || '9401',
      leadTimeText: '14 to 18 Business Days',
      warrantyText: '5-Year Structural Warranty',
      ownFabricDefault: true,
      allowExtendedFabricBooks: true,
      inheritedFixedSpecs,
      sizeTemplates: [
        { code: '1s', label: 'Lounge Chair', lMm: 850, bMm: 880, hMm: 780, fabricMeters: 4.5 },
        { code: 'wide', label: 'Wide Lounge', lMm: 980, bMm: 920, hMm: 780, fabricMeters: 5.5 },
      ],
    };
  }

  return {
    kind: 'sofa',
    materialFamily: 'Boucle',
    hsnCode: input.hsnCode?.trim() || '9401',
    leadTimeText: '14 to 18 Business Days',
    warrantyText: '5-Year Structural Warranty',
    ownFabricDefault: true,
    allowExtendedFabricBooks: true,
    inheritedFixedSpecs,
    sizeTemplates: [
      { code: '3s', label: '3-Seater', lMm: 2100, bMm: 950, hMm: 780, fabricMeters: 11 },
      { code: '2s', label: '2-Seater', lMm: 1600, bMm: 950, hMm: 780, fabricMeters: 8.5 },
      { code: '1s', label: 'Single Seat', lMm: 920, bMm: 950, hMm: 780, fabricMeters: 5 },
      { code: 'lshape', label: 'L-Shape', lMm: 2850, bMm: 1750, hMm: 780, fabricMeters: 15 },
    ],
  };
}

export function computeSellingInr(mrpInr: number, discountPct: number): number {
  const paise = computeSellingPaise(Math.round(Number(mrpInr || 0) * 100), Number(discountPct || 0));
  return Math.round(paise / 100);
}
