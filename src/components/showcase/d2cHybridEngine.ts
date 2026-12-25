import type { D2CProduct } from './d2cCatalogEnrichment';
import {
  CUSHION_PROFILE_OPTIONS,
  FRAME_FINISH_OPTIONS,
  ROPE_WEAVE_COLORS,
  WEAVE_ROPE_STYLES,
  formatCustomConfigLabel,
} from './d2cCustomizationOptions';
import { formatDimensionsMm } from './d2cMotionUtils';
import { INDIA_CITY_SUGGESTIONS } from './quotePricing';

/** Ported from dfurn-d2c-main/lib/pricing.ts (OWN_FABRIC_OFF = 4000). */
export const OWN_FABRIC_CREDIT_INR = 4000;

export type FabricTier = 'Standard' | 'Premium' | 'Ultra Premium';
export type FabricTypeId = 'upholstery' | 'velvet' | 'leatherette' | 'outdoor' | 'outdoor-rope';
export type ChaiseSide = 'left' | 'right';
export type OwnFabricWay = 'collect' | 'send';
export type FabricSelectionMode = 'studio' | 'catalogue' | 'own';

export interface MasterCatalogueShade {
  code: string;
  name: string;
  hex: string;
}

export interface MasterFabricCatalogue {
  id: string;
  label: string;
  type: FabricTypeId;
  typeLabel: string;
  tier: FabricTier;
  priceDelta: number;
  shadeCount: number;
  martindale: string;
  composition: string;
  weatherSpec: string;
  careNote: string;
  indoorSafe: boolean;
  outdoorSafe: boolean;
  shades: MasterCatalogueShade[];
}

export const TIER_SURCHARGE_INR: Record<FabricTier, number> = {
  Standard: 0,
  Premium: 3500,
  'Ultra Premium': 6500,
};

/**
 * All 17 master fabric catalogues matching dfurn-d2c-main/fabric-catalogue/catalogue.json
 * with representative shades, tier pricing, and mill performance specs (Martindale / UV / care).
 */
export const MASTER_FABRIC_CATALOGUES: MasterFabricCatalogue[] = [
  {
    id: 'TOKYO',
    label: 'Tokyo Textured',
    type: 'upholstery',
    typeLabel: 'Upholstery',
    tier: 'Standard',
    priceDelta: 0,
    shadeCount: 16,
    martindale: '42,000+ rubs',
    composition: '100% heavy-spun polyester chenille',
    weatherSpec: 'Indoor residential & hospitality · Breathable weave',
    careNote: 'Vacuum softly weekly; spot clean with mild soap water.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'TOKYO-01', name: 'Oatmeal Sand', hex: '#d8cfbe' },
      { code: 'TOKYO-04', name: 'Slate Mist', hex: '#6c7275' },
      { code: 'TOKYO-09', name: 'Sage Meadow', hex: '#717b63' },
      { code: 'TOKYO-14', name: 'Espresso Weave', hex: '#44362d' },
    ],
  },
  {
    id: 'HILTON',
    label: 'Hilton Slub',
    type: 'upholstery',
    typeLabel: 'Upholstery',
    tier: 'Premium',
    priceDelta: 3500,
    shadeCount: 13,
    martindale: '50,000+ rubs',
    composition: '65% cotton-touch poly · 35% linen slub',
    weatherSpec: 'Indoor architectural · Stain-shield finish',
    careNote: 'PFA-free spill barrier; blot liquids within 5 minutes.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'HILTON-02', name: 'Warm Ecru', hex: '#dfd7c8' },
      { code: 'HILTON-06', name: 'Rust Terracotta', hex: '#9e533e' },
      { code: 'HILTON-11', name: 'Deep Navy', hex: '#253145' },
    ],
  },
  {
    id: 'WAFFLE',
    label: 'Waffle Boucle',
    type: 'upholstery',
    typeLabel: 'Upholstery',
    tier: 'Premium',
    priceDelta: 3500,
    shadeCount: 28,
    martindale: '55,000+ rubs',
    composition: 'Loop-yarn architectural boucle',
    weatherSpec: 'Indoor residential · OEKO-TEX® certified',
    careNote: 'Use soft upholstery brush; dry clean removable covers.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'WAFFLE-03', name: 'Chalk Boucle', hex: '#e5dfd2' },
      { code: 'WAFFLE-08', name: 'Moss Olive', hex: '#6c7559' },
      { code: 'WAFFLE-17', name: 'Pebble Taupe', hex: '#9d9282' },
      { code: 'WAFFLE-24', name: 'Charcoal Loop', hex: '#343330' },
    ],
  },
  {
    id: 'ALTRA',
    label: 'Altra Atelier',
    type: 'upholstery',
    typeLabel: 'Upholstery',
    tier: 'Ultra Premium',
    priceDelta: 6500,
    shadeCount: 12,
    martindale: '70,000+ rubs',
    composition: 'Belgian-grade structural basketweave',
    weatherSpec: 'Indoor luxury · High abrasion contract grade',
    careNote: 'Professional dry clean recommended for zip-off covers.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'ALTRA-01', name: 'Alabaster Bone', hex: '#ebe6dc' },
      { code: 'ALTRA-05', name: 'Brushed Umber', hex: '#6d5746' },
      { code: 'ALTRA-10', name: 'Basalt Black', hex: '#232220' },
    ],
  },
  {
    id: 'DELTA',
    label: 'Delta Structured',
    type: 'upholstery',
    typeLabel: 'Upholstery',
    tier: 'Ultra Premium',
    priceDelta: 6500,
    shadeCount: 14,
    martindale: '65,000+ rubs',
    composition: 'Two-tone dimensional weave',
    weatherSpec: 'Indoor · Anti-pill & pet-snag resistant',
    careNote: 'Damp microfiber wipe or gentle cold cycle.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'DELTA-02', name: 'Dune Melange', hex: '#c8bea9' },
      { code: 'DELTA-07', name: 'Forest Mineral', hex: '#435344' },
      { code: 'DELTA-12', name: 'Graphite Slate', hex: '#494b4d' },
    ],
  },
  {
    id: 'NOVEL',
    label: 'Novel Signature',
    type: 'upholstery',
    typeLabel: 'Upholstery',
    tier: 'Ultra Premium',
    priceDelta: 6500,
    shadeCount: 18,
    martindale: '75,000+ rubs',
    composition: 'Heavy-gauge soft-hand performance textile',
    weatherSpec: 'Indoor flagship · Easy-clean spill barrier',
    careNote: 'Blot spills gently with lukewarm water and mild soap.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'NOVEL-01', name: 'Raw Birch', hex: '#dfd7c6' },
      { code: 'NOVEL-07', name: 'Saddle Clay', hex: '#a56046' },
      { code: 'NOVEL-12', name: 'Moss Pine', hex: '#4c5b48' },
      { code: 'NOVEL-16', name: 'Obsidian Ash', hex: '#2f2e2c' },
    ],
  },
  {
    id: 'DIAMOND',
    label: 'Diamond Velvet',
    type: 'velvet',
    typeLabel: 'Velvet',
    tier: 'Standard',
    priceDelta: 0,
    shadeCount: 17,
    martindale: '45,000+ rubs',
    composition: 'Dense matte cut-pile velvet',
    weatherSpec: 'Indoor only · Keep away from direct rain',
    careNote: 'Brush along pile direction; avoid steam pressing.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'DIAMOND-03', name: 'Blush Rose', hex: '#be8a7f' },
      { code: 'DIAMOND-09', name: 'Emerald Jewels', hex: '#264738' },
      { code: 'DIAMOND-14', name: 'Royal Ink', hex: '#1e283b' },
    ],
  },
  {
    id: 'GREEN',
    label: 'Green Matte Velvet',
    type: 'velvet',
    typeLabel: 'Velvet',
    tier: 'Premium',
    priceDelta: 3500,
    shadeCount: 16,
    martindale: '55,000+ rubs',
    composition: 'Low-sheen architectural mohair-touch velvet',
    weatherSpec: 'Indoor only · Stain-guarded short pile',
    careNote: 'Blot spills without rubbing; vacuum with soft bristle.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'GREEN-02', name: 'Champagne Velvet', hex: '#d3c5ad' },
      { code: 'GREEN-06', name: 'Brick Velvet', hex: '#7a2b20' },
      { code: 'GREEN-11', name: 'Forest Moss Velvet', hex: '#3e4d3a' },
    ],
  },
  {
    id: 'LOGAN',
    label: 'Logan Plush Velvet',
    type: 'velvet',
    typeLabel: 'Velvet',
    tier: 'Standard',
    priceDelta: 0,
    shadeCount: 16,
    martindale: '42,000+ rubs',
    composition: 'Soft-sheen micro-denier velvet',
    weatherSpec: 'Indoor living & bedroom accent',
    careNote: 'Keep shaded from harsh afternoon glass glare.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'LOGAN-04', name: 'Honey Ochre', hex: '#9f6b29' },
      { code: 'LOGAN-10', name: 'Teal Velvet', hex: '#2a4d50' },
    ],
  },
  {
    id: 'RUSK',
    label: 'Rusk Chenille Velvet',
    type: 'velvet',
    typeLabel: 'Velvet',
    tier: 'Standard',
    priceDelta: 0,
    shadeCount: 12,
    martindale: '40,000+ rubs',
    composition: 'Tactile ribbed velvet blend',
    weatherSpec: 'Indoor residential seating',
    careNote: 'Dry clean or light foam shampoo only.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'RUSK-02', name: 'Caramel Rust', hex: '#9b5839' },
      { code: 'RUSK-08', name: 'Storm Petrol', hex: '#36444b' },
    ],
  },
  {
    id: 'TORANTO',
    label: 'Toranto Couture Velvet',
    type: 'velvet',
    typeLabel: 'Velvet',
    tier: 'Ultra Premium',
    priceDelta: 6500,
    shadeCount: 22,
    martindale: '80,000+ rubs',
    composition: 'High-density Italian-inspired contract velvet',
    weatherSpec: 'Indoor heavy commercial & luxury residential',
    careNote: 'Water-cleanable technology; brush gently when dry.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'TORANTO-05', name: 'Warm Camel', hex: '#ae8965' },
      { code: 'TORANTO-12', name: 'Deep Olive', hex: '#4a4a2e' },
      { code: 'TORANTO-19', name: 'Midnight Noir', hex: '#1e1d1c' },
    ],
  },
  {
    id: 'GRACE',
    label: 'Grace Leatherette',
    type: 'leatherette',
    typeLabel: 'Leatherette',
    tier: 'Standard',
    priceDelta: 0,
    shadeCount: 34,
    martindale: '60,000+ rubs',
    composition: 'Fine-grain matte PU leatherette',
    weatherSpec: 'Indoor easy-wipe · Kids & cafe friendly',
    careNote: 'Wipe with damp soft cloth; avoid alcohol solvents.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'GRACE-03', name: 'Saddle Tan', hex: '#8b5739' },
      { code: 'GRACE-11', name: 'Cognac Hide', hex: '#6f3e26' },
      { code: 'GRACE-27', name: 'Cinder Black', hex: '#242322' },
    ],
  },
  {
    id: 'KIARA',
    label: 'Kiara Pebble Leatherette',
    type: 'leatherette',
    typeLabel: 'Leatherette',
    tier: 'Premium',
    priceDelta: 3500,
    shadeCount: 19,
    martindale: '75,000+ rubs',
    composition: 'Supple full-grain pebble texture PU',
    weatherSpec: 'Indoor & semi-covered lounge',
    careNote: 'Mild soap wipe; zero cracking under flexural testing.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'KIARA-04', name: 'Sandstone Pebble', hex: '#cbbba3' },
      { code: 'KIARA-09', name: 'Espresso Hide', hex: '#412f25' },
    ],
  },
  {
    id: 'HAZEL',
    label: 'Hazel Aniline Leatherette',
    type: 'leatherette',
    typeLabel: 'Leatherette',
    tier: 'Ultra Premium',
    priceDelta: 6500,
    shadeCount: 16,
    martindale: '90,000+ rubs',
    composition: 'Silicone-hybrid breathable performance hide',
    weatherSpec: 'Indoor flagship · Stain & ink wipeable',
    careNote: 'Wipe ink or coffee cleanly with water.',
    indoorSafe: true,
    outdoorSafe: false,
    shades: [
      { code: 'HAZEL-02', name: 'Raw Whiskey', hex: '#945f39' },
      { code: 'HAZEL-14', name: 'Dark Truffle', hex: '#382a23' },
    ],
  },
  {
    id: 'GARDEN',
    label: 'Garden Solution Acrylic',
    type: 'outdoor',
    typeLabel: 'Outdoor Fabric',
    tier: 'Standard',
    priceDelta: 0,
    shadeCount: 73,
    martindale: '50,000+ rubs · UV 2,000+ hr',
    composition: 'Solution-dyed marine olefin / acrylic',
    weatherSpec: 'All-weather rain, pool splash & harsh coastal sun',
    careNote: 'Hose rinse or cold machine wash removable zip covers.',
    indoorSafe: true,
    outdoorSafe: true,
    shades: [
      { code: 'GARDEN-05', name: 'Chalk Stone', hex: '#ddd6c7' },
      { code: 'GARDEN-18', name: 'Terracotta Sun', hex: '#aa5b41' },
      { code: 'GARDEN-41', name: 'Sage Canopy', hex: '#6e7b63' },
      { code: 'GARDEN-62', name: 'Graphite Marine', hex: '#3b3c3a' },
    ],
  },
  {
    id: 'PETALS',
    label: 'Petals Hydro-Guard',
    type: 'outdoor',
    typeLabel: 'Outdoor Fabric',
    tier: 'Standard',
    priceDelta: 1500,
    shadeCount: 31,
    martindale: '55,000+ rubs · UV 2,000+ hr',
    composition: 'Water-beading textured exterior linen',
    weatherSpec: 'Terrace, balcony & poolside · Mold & mildew proof',
    careNote: 'Water beads off surface; brush dry after monsoon.',
    indoorSafe: true,
    outdoorSafe: true,
    shades: [
      { code: 'PETALS-04', name: 'Linen Pebble', hex: '#cbc1b0' },
      { code: 'PETALS-15', name: 'Rust Coral', hex: '#a45742' },
      { code: 'PETALS-26', name: 'Charcoal Harbour', hex: '#363739' },
    ],
  },
  {
    id: 'BHF',
    label: 'BHF Outdoor Rope',
    type: 'outdoor-rope',
    typeLabel: 'Outdoor Rope',
    tier: 'Standard',
    priceDelta: 0,
    shadeCount: 41,
    martindale: 'UV 2,500+ hr · 150 kg load',
    composition: 'Braided high-tenacity polyolefin outdoor cord',
    weatherSpec: 'Zero sag in rain, chlorine & coastal humidity',
    careNote: 'Rinse with freshwater; brush dust from crevices.',
    indoorSafe: true,
    outdoorSafe: true,
    shades: [
      { code: 'BHF-03', name: 'Warm Taupe Cord', hex: '#a49582' },
      { code: 'BHF-14', name: 'Deep Charcoal Cord', hex: '#2e2d2b' },
      { code: 'BHF-28', name: 'Forest Moss Cord', hex: '#445243' },
      { code: 'BHF-35', name: 'Terracotta Cord', hex: '#9e5c44' },
    ],
  },
];

export type SizeFootprintShape = '2s' | '3s' | '4s' | 'l' | 'daybed' | 'chair' | 'table';

export interface ProductSizeOption {
  id: string;
  label: string;
  shortLabel: string;
  dims: [number, number, number];
  chaiseMm?: number;
  fabricMeters: number;
  fabricMinWidthCm: number;
  priceDelta: number;
  supportsChaiseSide: boolean;
  shape: SizeFootprintShape;
  pieceCount: number;
  pieceSummary: string;
}

function parseDimsFromProduct(dimensionsText: string): [number, number, number] {
  const nums = Array.from(dimensionsText.matchAll(/(\d+(?:\.\d+)?)/g)).map((m) =>
    Math.round(Number(m[1]))
  );
  return [
    nums[0] && nums[0] > 0 ? nums[0] : 2200,
    nums[1] && nums[1] > 0 ? nums[1] : 960,
    nums[2] && nums[2] > 0 ? nums[2] : 760,
  ];
}

/**
 * Resolves per-product size footprints, L B H dimensions, Own-Fabric meterage, and price deltas
 * modeled directly after dfurn-d2c-main's seaters + master specs.
 */
export function resolveProductSizes(product: D2CProduct): ProductSizeOption[] {
  const dbSizes =
    'sizes' in product && Array.isArray((product as { sizes?: unknown[] }).sizes)
      ? (
          product as {
            sizes: Array<{
              code: string;
              label: string;
              lMm: number;
              bMm: number;
              hMm: number;
              fabricMeters?: number;
              note?: string;
              startingSellingInr: number;
            }>;
          }
        ).sizes
      : null;

  if (dbSizes && dbSizes.length > 0) {
    return dbSizes.map((s) => {
      const lc = `${s.code} ${s.label}`.toLowerCase();
      const shape: SizeFootprintShape =
        s.code === '2s' || s.code === '3s' || s.code === '4s' || s.code === 'l'
          ? (s.code as SizeFootprintShape)
          : lc.includes('bed') || lc.includes('king') || lc.includes('queen')
            ? 'daybed'
            : lc.includes('table') || lc.includes('desk') || lc.includes('std')
              ? 'table'
              : 'chair';
      return {
        id: s.code,
        label: s.label,
        shortLabel: s.label,
        dims: [s.lMm || 2200, s.bMm || 960, s.hMm || 760],
        fabricMeters: typeof s.fabricMeters === 'number' ? s.fabricMeters : 10,
        fabricMinWidthCm: 137,
        priceDelta: s.startingSellingInr - product.numericPrice,
        supportsChaiseSide: s.code === 'l' || lc.includes('l-shape') || lc.includes('chaise'),
        shape,
        pieceCount: s.code === 'l' ? 3 : 1,
        pieceSummary: s.note || s.label,
      };
    });
  }

  const [baseL, baseB, baseH] = parseDimsFromProduct(product.dimensions);
  const raw = `${product.kind ?? ''} ${product.rangeSlug} ${product.collectionCategory ?? ''} ${product.name}`.toLowerCase();

  if (/daybed|lounger/.test(raw)) {
    return [
      {
        id: 'single-deck',
        label: 'Single Lounge Deck',
        shortLabel: 'Single Deck',
        dims: [Math.min(baseL, 1950), Math.min(baseB, 1100), baseH],
        fabricMeters: 6.5,
        fabricMinWidthCm: 137,
        priceDelta: 0,
        supportsChaiseSide: false,
        shape: 'daybed',
        pieceCount: 1,
        pieceSummary: '1 welded deck + fitted mattress pad',
      },
      {
        id: 'island-deck',
        label: 'Double Island Deck',
        shortLabel: 'Double Island',
        dims: [Math.max(baseL, 2100), Math.max(baseB, 1450), baseH],
        fabricMeters: 9.5,
        fabricMinWidthCm: 137,
        priceDelta: 11500,
        supportsChaiseSide: false,
        shape: 'daybed',
        pieceCount: 2,
        pieceSummary: '2 interlocking decks + 4 weather bolsters',
      },
    ];
  }

  if (/table|desk|console|cabinet|credenza/.test(raw)) {
    return [
      {
        id: 'std',
        label: 'Standard Footprint',
        shortLabel: 'Standard',
        dims: [baseL, baseB, baseH],
        fabricMeters: 0,
        fabricMinWidthCm: 0,
        priceDelta: 0,
        supportsChaiseSide: false,
        shape: 'table',
        pieceCount: 1,
        pieceSummary: '1 monolithic top + steel/timber base',
      },
      {
        id: 'extended',
        label: 'Extended Bespoke',
        shortLabel: 'Extended',
        dims: [baseL + 300, baseB + 100, baseH],
        fabricMeters: 0,
        fabricMinWidthCm: 0,
        priceDelta: 6500,
        supportsChaiseSide: false,
        shape: 'table',
        pieceCount: 1,
        pieceSummary: 'Extended slab (+300 mm L) + reinforced subframe',
      },
    ];
  }

  if (/chair|swing|pouf/.test(raw) && !/sofa/.test(raw)) {
    return [
      {
        id: 'std',
        label: 'Studio Accent',
        shortLabel: 'Standard',
        dims: [baseL, baseB, baseH],
        fabricMeters: 2.8,
        fabricMinWidthCm: 137,
        priceDelta: 0,
        supportsChaiseSide: false,
        shape: 'chair',
        pieceCount: 1,
        pieceSummary: '1 sculptural shell + fitted seat cushion',
      },
      {
        id: 'wide',
        label: 'Lounge Oversize',
        shortLabel: 'Deep Lounge',
        dims: [baseL + 120, baseB + 90, baseH],
        fabricMeters: 3.6,
        fabricMinWidthCm: 137,
        priceDelta: 4200,
        supportsChaiseSide: false,
        shape: 'chair',
        pieceCount: 1,
        pieceSummary: 'Widened cradle (+120 mm) + deep lumbar pad',
      },
    ];
  }

  // Sofas & modular sectionals (matches dfurn-d2c-main SeaterId + L-Shape orientation)
  return [
    {
      id: '2s',
      label: '2-Seater',
      shortLabel: '2-Seater',
      dims: [1680, Math.min(baseB, 940), baseH],
      fabricMeters: 9,
      fabricMinWidthCm: 137,
      priceDelta: -9500,
      supportsChaiseSide: false,
      shape: '2s',
      pieceCount: 1,
      pieceSummary: '1 compact frame + 2 seat cushions',
    },
    {
      id: '3s',
      label: '3-Seater',
      shortLabel: '3-Seater',
      dims: [Math.min(Math.max(baseL, 2220), 2450), Math.min(baseB, 980), baseH],
      fabricMeters: 12,
      fabricMinWidthCm: 137,
      priceDelta: 0,
      supportsChaiseSide: false,
      shape: '3s',
      pieceCount: 2,
      pieceSummary: '2 locked modules + 3 seat cushions',
    },
    {
      id: '4s',
      label: '4-Seater',
      shortLabel: '4-Seater',
      dims: [2750, Math.min(baseB, 1000), baseH],
      fabricMeters: 15,
      fabricMinWidthCm: 137,
      priceDelta: 12500,
      supportsChaiseSide: false,
      shape: '4s',
      pieceCount: 2,
      pieceSummary: '2 extended modules + center alligator clip',
    },
    {
      id: 'l',
      label: 'L-Shape Sectional',
      shortLabel: 'L-Shape',
      dims: [Math.max(baseL, 2950), 1450, baseH],
      chaiseMm: 1450,
      fabricMeters: 18,
      fabricMinWidthCm: 137,
      priceDelta: 21000,
      supportsChaiseSide: true,
      shape: 'l',
      pieceCount: 3,
      pieceSummary: '3 modular blocks (Sofa + Corner + Chaise)',
    },
  ];
}

export function getDefaultSizeId(sizes: ProductSizeOption[], product: D2CProduct): string {
  const lower = `${product.dimensions} ${product.name}`.toLowerCase();
  if (lower.includes('2 seater') || lower.includes('2-seater')) {
    return sizes.find((s) => s.id === '2s')?.id ?? sizes[0].id;
  }
  if (lower.includes('l-shape') || lower.includes('3-module') || lower.includes('modular')) {
    return sizes.find((s) => s.id === '3s')?.id ?? sizes[0].id;
  }
  return sizes.find((s) => s.id === '3s')?.id ?? sizes[0].id;
}

export interface PincodeCheckResult {
  validFormat: boolean;
  serviceable: boolean;
  collectOwnFabric: boolean;
  cityLabel: string;
  installEta: string;
  message: string;
}

/**
 * Checks 6-digit Indian pincode serviceability and Ahmedabad Own-Fabric doorstep collection,
 * mirroring dfurn-d2c-main's Ahmedabad collection rule + PAN-India white-glove delivery.
 */
export function checkPincodeServiceability(rawPin: string): PincodeCheckResult {
  const clean = rawPin.replace(/\D/g, '').slice(0, 6);
  if (clean.length < 6) {
    return {
      validFormat: false,
      serviceable: false,
      collectOwnFabric: false,
      cityLabel: '',
      installEta: '',
      message: 'Enter a 6-digit Indian pincode to verify white-glove delivery.',
    };
  }

  const exact = INDIA_CITY_SUGGESTIONS.find((s) => s.pincode === clean);
  if (exact) {
    const isAhmedabad = clean.startsWith('380') || clean.startsWith('382');
    return {
      validFormat: true,
      serviceable: true,
      collectOwnFabric: isAhmedabad,
      cityLabel: exact.regionLabel,
      installEta: exact.deliveryEta,
      message: isAhmedabad
        ? `Delivered & fitted in ${exact.city} · Free Own-Fabric pickup available`
        : `Delivered & fitted in ${exact.city} (${exact.deliveryEta})`,
    };
  }

  if (clean.startsWith('380') || clean.startsWith('382')) {
    return {
      validFormat: true,
      serviceable: true,
      collectOwnFabric: true,
      cityLabel: 'Ahmedabad · Gujarat',
      installEta: '4 to 6 business days post dispatch',
      message: 'We deliver here · Free doorstep Own-Fabric pickup in Ahmedabad',
    };
  }

  if (clean.startsWith('452') || clean.startsWith('454')) {
    return {
      validFormat: true,
      serviceable: true,
      collectOwnFabric: false,
      cityLabel: 'Indore · Pithampur Workshop Belt',
      installEta: '2 to 4 business days post dispatch',
      message: 'Priority factory-direct white-glove installation available.',
    };
  }

  if (/^[1-8]\d{5}$/.test(clean)) {
    return {
      validFormat: true,
      serviceable: true,
      collectOwnFabric: false,
      cityLabel: `Pincode ${clean} · Pan-India Logistics`,
      installEta: '7 to 10 business days post dispatch',
      message: `Serviceable via D'furn white-glove fleet · Installed in your room.`,
    };
  }

  return {
    validFormat: true,
    serviceable: false,
    collectOwnFabric: false,
    cityLabel: `Pincode ${clean}`,
    installEta: '',
    message: `We do not reach ${clean} directly yet. Request a callback in Quote Bag for freight quote.`,
  };
}

export interface HybridConfigInputState {
  sizeId: string;
  chaiseSide: ChaiseSide;
  fabricMode: FabricSelectionMode;
  swatchIndex: number;
  catalogueId: string;
  catalogueShadeCode: string;
  ownFabricWay: OwnFabricWay;
  weaveStyleIdx: number;
  ropeColorIdx: number;
  frameIdx: number;
  cushionIdx: number;
}

export interface CompatibilityWarning {
  field: 'catalogue' | 'weave' | 'frame' | 'cushion';
  message: string;
}

export interface ResolvedHybridConfig {
  sku: string;
  summaryLabel: string;
  size: ProductSizeOption;
  dimensionsText: string;
  doorwayMinMm: number;
  mirrorImage: boolean;
  shownAsNote: string | null;
  variantImage: string | null;
  hasExactVariantImage: boolean;
  needsLiveTint: boolean;
  basePriceInr: number;
  configuredPriceInr: number;
  mrpPriceInr: number;
  discountPct: number;
  readyToShip: boolean;
  dispatchLabel: string;
  leadTimeDays: number;
  activeHex: string;
  activeSwatchName: string;
  activeCatalogue: MasterFabricCatalogue | null;
  activeCatalogueShade: MasterCatalogueShade | null;
  fabricNeedText: string | null;
  supportsOwnFabric: boolean;
  warnings: CompatibilityWarning[];
  priceBreakdown: Array<{ label: string; delta: number }>;
}

const OLIVE_SOFA_SIZE_IMAGES: Record<string, string> = {
  '2s': '/showcase/variants/olive-sofa-2s.jpg',
  '3s': '/showcase/prod-olive-sofa.png',
  '4s': '/showcase/variants/olive-sofa-4s.jpg',
  l: '/showcase/variants/olive-sofa-l.jpg',
};

const OLIVE_SOFA_CATALOGUE_SHADE_IMAGES: Record<string, string> = {
  // Terracotta / Clay performance textiles
  'NOVEL-07': '/showcase/variants/olive-sofa-novel-clay.jpg',
  'HILTON-06': '/showcase/variants/olive-sofa-novel-clay.jpg',
  'RUSK-02': '/showcase/variants/olive-sofa-novel-clay.jpg',
  'GREEN-06': '/showcase/variants/olive-sofa-novel-clay.jpg',
  'GARDEN-18': '/showcase/variants/olive-sofa-novel-clay.jpg',
  'PETALS-15': '/showcase/variants/olive-sofa-novel-clay.jpg',
  'BHF-35': '/showcase/variants/olive-sofa-novel-clay.jpg',
  // Warm Camel / Ochre Velvets & Taupe textures
  'TORANTO-05': '/showcase/variants/olive-sofa-velvet-camel.jpg',
  'LOGAN-04': '/showcase/variants/olive-sofa-velvet-camel.jpg',
  'HAZEL-02': '/showcase/variants/olive-sofa-velvet-camel.jpg',
  'WAFFLE-17': '/showcase/variants/olive-sofa-velvet-camel.jpg',
  'DELTA-02': '/showcase/variants/olive-sofa-velvet-camel.jpg',
  'BHF-03': '/showcase/variants/olive-sofa-velvet-camel.jpg',
  // Saddle Tan / Cognac Leatherettes
  'GRACE-03': '/showcase/variants/olive-sofa-leather-tan.jpg',
  'GRACE-11': '/showcase/variants/olive-sofa-leather-tan.jpg',
  'KIARA-09': '/showcase/variants/olive-sofa-leather-tan.jpg',
  'ALTRA-05': '/showcase/variants/olive-sofa-leather-tan.jpg',
  'HAZEL-14': '/showcase/variants/olive-sofa-leather-tan.jpg',
  // Forest Mineral / Pine / Moss
  'DELTA-07': '/showcase/variants/olive-sofa-delta-mineral.jpg',
  'NOVEL-12': '/showcase/variants/olive-sofa-delta-mineral.jpg',
  'WAFFLE-08': '/showcase/variants/olive-sofa-delta-mineral.jpg',
  'DIAMOND-09': '/showcase/variants/olive-sofa-delta-mineral.jpg',
  'GREEN-11': '/showcase/variants/olive-sofa-delta-mineral.jpg',
  'GARDEN-41': '/showcase/variants/olive-sofa-delta-mineral.jpg',
  'TOKYO-09': '/showcase/variants/olive-sofa-delta-mineral.jpg',
  'TORANTO-12': '/showcase/variants/olive-sofa-delta-mineral.jpg',
  'BHF-28': '/showcase/variants/olive-sofa-delta-mineral.jpg',
  // Linen / Chalk / Oatmeal neutrals
  'TOKYO-01': '/showcase/variants/olive-sofa-linen.png',
  'HILTON-02': '/showcase/variants/olive-sofa-linen.png',
  'WAFFLE-03': '/showcase/variants/olive-sofa-linen.png',
  'ALTRA-01': '/showcase/variants/olive-sofa-linen.png',
  'NOVEL-01': '/showcase/variants/olive-sofa-linen.png',
  'GARDEN-05': '/showcase/variants/olive-sofa-linen.png',
  'PETALS-04': '/showcase/variants/olive-sofa-linen.png',
  'KIARA-04': '/showcase/variants/olive-sofa-linen.png',
  'GREEN-02': '/showcase/variants/olive-sofa-linen.png',
  // Charcoal / Basalt / Dark tones
  'TOKYO-04': '/showcase/variants/olive-sofa-charcoal.png',
  'TOKYO-14': '/showcase/variants/olive-sofa-charcoal.png',
  'WAFFLE-24': '/showcase/variants/olive-sofa-charcoal.png',
  'ALTRA-10': '/showcase/variants/olive-sofa-charcoal.png',
  'DELTA-12': '/showcase/variants/olive-sofa-charcoal.png',
  'NOVEL-16': '/showcase/variants/olive-sofa-charcoal.png',
  'TORANTO-19': '/showcase/variants/olive-sofa-charcoal.png',
  'GRACE-27': '/showcase/variants/olive-sofa-charcoal.png',
  'GARDEN-62': '/showcase/variants/olive-sofa-charcoal.png',
  'PETALS-26': '/showcase/variants/olive-sofa-charcoal.png',
  'BHF-14': '/showcase/variants/olive-sofa-charcoal.png',
};

/**
 * Pure resolver combining dfurn-d2c-main's SKU + Own Fabric + photo-fallback rules
 * with live Option Price Deltas, Ready-vs-Made-to-Order split, and Herman Miller compatibility checks.
 */
export interface ProductCapabilities {
  isOutdoor: boolean;
  isTableOrStorage: boolean;
  hasWeaveOrRope: boolean;
  hasCushions: boolean;
  frameSectionLabel: string;
  frameTabLabel: string;
  featuredCatalogueSwatches: Array<{
    catalogueId: string;
    shadeCode: string;
    label: string;
    sublabel: string;
    hex: string;
  }>;
  allowedFrameIndices: number[];
  allowedCushionIndices: number[];
}

/**
 * Determines which physical option families genuinely apply to this furniture piece
 * (e.g. indoor upholstered sofas never show metal powder coats or exterior braided ropes,
 * and solid tables never show cushion cores).
 */
export function resolveProductCapabilities(product: D2CProduct): ProductCapabilities {
  const raw = `${product.kind ?? ''} ${product.rangeSlug} ${product.collectionCategory ?? ''} ${product.name} ${product.materials} ${product.materialFamily}`.toLowerCase();
  const isOutdoor =
    product.category === 'Outdoor' ||
    (product.kind ?? '').toLowerCase().startsWith('out') ||
    /outdoor|terrace|poolside|swing|lounger|daybed/.test(raw);

  const isTableOrStorage =
    /table|desk|console|cabinet|credenza|nightstand|shoe|tvunit|wardrobe/.test(raw) &&
    !/sofa|chair|daybed|lounger|swing/.test(raw);

  const hasWeaveOrRope =
    !isTableOrStorage &&
    (/woven|rope|wicker|cane|rattan|star weave|knit/.test(raw) ||
      product.materialFamily === 'Star Rope' ||
      product.materialFamily === 'Flat Wicker' ||
      (isOutdoor && /chair|swing/.test(raw)));

  const hasCushions = !isTableOrStorage;

  const allowedFrameIndices = FRAME_FINISH_OPTIONS.map((f, idx) => ({ f, idx }))
    .filter(({ f }) => {
      if (isTableOrStorage) {
        return f.id === 'natural-teak' || f.id === 'smoked-walnut' || f.id === 'matte-black';
      }
      if (isOutdoor) {
        return f.outdoorSafe !== false;
      }
      // Indoor upholstered sofas, beds, & chairs show wooden/plinth finishes (never powder coat)
      return f.finishKind === 'wood';
    })
    .map(({ idx }) => idx);

  const allowedCushionIndices = hasCushions
    ? CUSHION_PROFILE_OPTIONS.map((c, idx) => ({ c, idx }))
        .filter(({ c }) => (isOutdoor ? c.outdoorSafe : c.id !== 'quick-dry'))
        .map(({ idx }) => idx)
    : [];

  const frameSectionLabel = isTableOrStorage
    ? 'Timber Top & Base Finish'
    : isOutdoor
      ? 'Chassis & Powder Coat'
      : 'Plinth & Leg Timber Finish';

  const frameTabLabel = isTableOrStorage
    ? 'Finish'
    : isOutdoor
      ? 'Frame & Core'
      : hasCushions
        ? 'Timber & Comfort'
        : 'Timber Finish';

  const featuredCatalogueSwatches = isOutdoor
    ? [
        { catalogueId: 'GARDEN', shadeCode: 'GARDEN-18', label: 'Terracotta Sun', sublabel: 'Garden Acrylic', hex: '#aa5b41' },
        { catalogueId: 'GARDEN', shadeCode: 'GARDEN-41', label: 'Sage Canopy', sublabel: 'Garden Acrylic', hex: '#6e7b63' },
        { catalogueId: 'PETALS', shadeCode: 'PETALS-04', label: 'Linen Pebble', sublabel: 'Petals Guard', hex: '#cbc1b0' },
        { catalogueId: 'GARDEN', shadeCode: 'GARDEN-62', label: 'Graphite Marine', sublabel: 'Garden Acrylic', hex: '#3b3c3a' },
      ]
    : [
        { catalogueId: 'NOVEL', shadeCode: 'NOVEL-07', label: 'Saddle Clay', sublabel: 'Novel Signature', hex: '#a56046' },
        { catalogueId: 'TORANTO', shadeCode: 'TORANTO-05', label: 'Warm Camel', sublabel: 'Couture Velvet', hex: '#ae8965' },
        { catalogueId: 'GRACE', shadeCode: 'GRACE-03', label: 'Saddle Tan', sublabel: 'Leatherette', hex: '#8b5739' },
        { catalogueId: 'DELTA', shadeCode: 'DELTA-07', label: 'Forest Mineral', sublabel: 'Delta Weave', hex: '#435344' },
      ];

  return {
    isOutdoor,
    isTableOrStorage,
    hasWeaveOrRope,
    hasCushions,
    frameSectionLabel,
    frameTabLabel,
    featuredCatalogueSwatches,
    allowedFrameIndices: allowedFrameIndices.length > 0 ? allowedFrameIndices : [0],
    allowedCushionIndices,
  };
}

export function resolveHybridConfiguration(
  product: D2CProduct,
  input: HybridConfigInputState
): ResolvedHybridConfig {
  const sizes = resolveProductSizes(product);
  const size = sizes.find((s) => s.id === input.sizeId) ?? sizes[0];
  const defaultSizeId = getDefaultSizeId(sizes, product);
  const capabilities = resolveProductCapabilities(product);

  const isOutdoorProduct = capabilities.isOutdoor;

  const activeStudioFabric = product.fabricGallery[input.swatchIndex] ?? product.fabricGallery[0];
  const weaveStyle = WEAVE_ROPE_STYLES[input.weaveStyleIdx] ?? WEAVE_ROPE_STYLES[0];
  const ropeColor = ROPE_WEAVE_COLORS[input.ropeColorIdx] ?? ROPE_WEAVE_COLORS[0];

  const effectiveFrameIdx = capabilities.allowedFrameIndices.includes(input.frameIdx)
    ? input.frameIdx
    : capabilities.allowedFrameIndices[0];
  const frameFinish = FRAME_FINISH_OPTIONS[effectiveFrameIdx] ?? FRAME_FINISH_OPTIONS[0];

  const effectiveCushionIdx =
    capabilities.hasCushions && capabilities.allowedCushionIndices.length > 0
      ? capabilities.allowedCushionIndices.includes(input.cushionIdx)
        ? input.cushionIdx
        : capabilities.allowedCushionIndices[0]
      : -1;
  const cushionFeel =
    effectiveCushionIdx >= 0 ? CUSHION_PROFILE_OPTIONS[effectiveCushionIdx] : null;

  const activeCatalogue =
    input.fabricMode === 'catalogue'
      ? MASTER_FABRIC_CATALOGUES.find((c) => c.id === input.catalogueId) ?? MASTER_FABRIC_CATALOGUES[0]
      : null;
  const activeCatalogueShade = activeCatalogue
    ? activeCatalogue.shades.find((s) => s.code === input.catalogueShadeCode) ?? activeCatalogue.shades[0]
    : null;

  // Compatibility checks (only check active applicable groups)
  const warnings: CompatibilityWarning[] = [];
  if (isOutdoorProduct && activeCatalogue && !activeCatalogue.outdoorSafe) {
    warnings.push({
      field: 'catalogue',
      message: `${activeCatalogue.label} (${activeCatalogue.typeLabel}) is indoor-only and unsuitable for open rain exposure.`,
    });
  }
  if (capabilities.hasWeaveOrRope && isOutdoorProduct && !weaveStyle.outdoorSafe) {
    warnings.push({
      field: 'weave',
      message: `${weaveStyle.label} requires sheltered balconies and is not recommended for uncovered terraces.`,
    });
  }
  if (isOutdoorProduct && frameFinish.outdoorSafe === false) {
    warnings.push({
      field: 'frame',
      message: `${frameFinish.name} is an indoor timber finish; choose Natural Teak or Powder Coat for outdoor rain.`,
    });
  }
  if (capabilities.hasCushions && cushionFeel && isOutdoorProduct && !cushionFeel.outdoorSafe) {
    warnings.push({
      field: 'cushion',
      message: `${cushionFeel.name} lacks open-cell drainage; Quick-Dry Monsoon or Architectural Firm fits outdoor use.`,
    });
  }

  // Price deltas (skip weave/cushion deltas if product does not physically have them)
  const priceBreakdown: Array<{ label: string; delta: number }> = [];
  const sizeDelta = size.id === defaultSizeId ? 0 : size.priceDelta;
  if (sizeDelta !== 0) {
    priceBreakdown.push({ label: size.label, delta: sizeDelta });
  }

  let fabricDelta = 0;
  if (input.fabricMode === 'own' && size.fabricMeters > 0) {
    fabricDelta = -OWN_FABRIC_CREDIT_INR;
    priceBreakdown.push({ label: 'Own fabric supplied credit', delta: fabricDelta });
  } else if (activeCatalogue && activeCatalogue.priceDelta !== 0) {
    fabricDelta = activeCatalogue.priceDelta;
    priceBreakdown.push({
      label: `${activeCatalogue.label} (${activeCatalogue.tier})`,
      delta: fabricDelta,
    });
  }

  const weaveDelta = capabilities.hasWeaveOrRope
    ? (weaveStyle.priceDelta ?? 0) + (ropeColor.priceDelta ?? 0)
    : 0;
  if (weaveDelta !== 0) {
    priceBreakdown.push({ label: weaveStyle.label, delta: weaveDelta });
  }

  const frameDelta =
    effectiveFrameIdx === capabilities.allowedFrameIndices[0]
      ? 0
      : (frameFinish.priceDelta ?? 0);
  if (frameDelta !== 0) {
    priceBreakdown.push({ label: frameFinish.name, delta: frameDelta });
  }

  const cushionDelta =
    cushionFeel && effectiveCushionIdx !== capabilities.allowedCushionIndices[0]
      ? (cushionFeel.priceDelta ?? 0)
      : 0;
  if (cushionDelta !== 0 && cushionFeel) {
    priceBreakdown.push({ label: cushionFeel.name, delta: cushionDelta });
  }

  const dbVariants =
    'variants' in product && Array.isArray((product as { variants?: unknown[] }).variants)
      ? (
          product as {
            variants: Array<{
              variantKey: string;
              sku: string;
              sizeCode: string;
              shadeCode: string | null;
              isOwnFabric: boolean;
              mrpInr: number;
              sellingInr: number;
              discountPct: number;
              cutoutImageUrl: string | null;
            }>;
            offeredShadeCodes?: string[];
            readyToDeliver?: boolean;
          }
        ).variants
      : null;

  const offeredShadeCodes =
    'offeredShadeCodes' in product &&
    Array.isArray((product as { offeredShadeCodes?: string[] }).offeredShadeCodes)
      ? (product as { offeredShadeCodes: string[] }).offeredShadeCodes
      : [];

  const studioShadeCode = offeredShadeCodes[input.swatchIndex] ?? null;
  const matchedDbVariant = dbVariants
    ? input.fabricMode === 'own'
      ? dbVariants.find((v) => v.sizeCode === size.id && v.isOwnFabric) ??
        dbVariants.find((v) => v.sizeCode === size.id)
      : dbVariants.find((v) => v.sizeCode === size.id && v.shadeCode === studioShadeCode) ??
        dbVariants.find((v) => v.sizeCode === size.id && !v.isOwnFabric)
    : undefined;

  const basePriceInr = matchedDbVariant ? matchedDbVariant.sellingInr : product.numericPrice;
  const configuredPriceInr = matchedDbVariant
    ? Math.max(
        9900,
        basePriceInr +
          (input.fabricMode === 'catalogue' ? fabricDelta : 0) +
          weaveDelta +
          frameDelta +
          cushionDelta
      )
    : Math.max(
        9900,
        basePriceInr + sizeDelta + fabricDelta + weaveDelta + frameDelta + cushionDelta
      );
  const mrpPriceInr =
    matchedDbVariant &&
    input.fabricMode !== 'catalogue' &&
    weaveDelta === 0 &&
    frameDelta === 0 &&
    cushionDelta === 0
      ? matchedDbVariant.mrpInr
      : Math.round((configuredPriceInr * 1.15) / 100) * 100;
  const discountPct =
    matchedDbVariant &&
    input.fabricMode !== 'catalogue' &&
    weaveDelta === 0 &&
    frameDelta === 0 &&
    cushionDelta === 0
      ? matchedDbVariant.discountPct
      : Math.round(((mrpPriceInr - configuredPriceInr) / mrpPriceInr) * 100);

  const readyToDeliverDb =
    'readyToDeliver' in product &&
    Boolean((product as { readyToDeliver?: boolean }).readyToDeliver);
  const readyToShip = readyToDeliverDb && input.fabricMode === 'studio';
  const leadTimeDays = readyToShip
    ? 5
    : 15 +
      (capabilities.hasWeaveOrRope ? weaveStyle.leadTimeDeltaDays : 0) +
      (cushionFeel ? cushionFeel.leadTimeDeltaDays : 0);

  const dispatchLabel = readyToShip
    ? 'Ready to deliver · Dispatches within 3 to 5 business days'
    : input.fabricMode === 'own'
      ? 'Made to order · Ready 15 days after your fabric reaches us'
      : `Made to order · Crafted in ${leadTimeDays} days`;

  // Active finish display (human-friendly names; SKU keeps technical code)
  const activeSwatchName =
    input.fabricMode === 'own'
      ? `Your Own Fabric (${input.ownFabricWay === 'collect' ? 'Ahmedabad pickup' : 'Workshop courier'})`
      : input.fabricMode === 'catalogue' && activeCatalogueShade
        ? `${activeCatalogueShade.name} (${activeCatalogue?.typeLabel ?? 'Custom'})`
        : activeStudioFabric.name;

  const activeHex =
    input.fabricMode === 'own'
      ? '#d9d2c3' // CALICO_HEX from dfurn-d2c-main
      : input.fabricMode === 'catalogue' && activeCatalogueShade
        ? activeCatalogueShade.hex
        : activeStudioFabric.hex;

  // Complete bespoke variant rendering for olive-sofa across size silhouettes, fabrics & own-fabric calico
  // Plus live calibrated tint fallback so EVERY fabric book shade & size visually updates the piece preview
  let variantImage: string | null = matchedDbVariant?.cutoutImageUrl ?? null;
  let hasExactVariantImage = Boolean(matchedDbVariant?.cutoutImageUrl);
  let needsLiveTint = false;
  if (product.id === 'olive-sofa') {
    const sizePhoto = OLIVE_SOFA_SIZE_IMAGES[size.id];
    if (input.fabricMode === 'own') {
      variantImage =
        size.id !== defaultSizeId && sizePhoto
          ? sizePhoto
          : '/showcase/variants/olive-sofa-linen.png';
      hasExactVariantImage = false;
      needsLiveTint = true;
    } else if (input.fabricMode === 'catalogue' && activeCatalogueShade) {
      const catImg = OLIVE_SOFA_CATALOGUE_SHADE_IMAGES[activeCatalogueShade.code];
      if (catImg && size.id === defaultSizeId) {
        variantImage = catImg;
        hasExactVariantImage = true;
      } else if (catImg) {
        variantImage = sizePhoto ?? catImg;
        hasExactVariantImage = false;
        needsLiveTint = Boolean(sizePhoto);
      } else {
        variantImage =
          size.id !== defaultSizeId && sizePhoto
            ? sizePhoto
            : '/showcase/variants/olive-sofa-linen.png';
        hasExactVariantImage = false;
        needsLiveTint = true;
      }
    } else if (input.fabricMode === 'studio') {
      if (input.swatchIndex === 0 && sizePhoto) {
        variantImage = sizePhoto;
        hasExactVariantImage = true;
      } else if (size.id !== defaultSizeId && sizePhoto) {
        variantImage = sizePhoto;
        hasExactVariantImage = false;
        needsLiveTint = true;
      } else {
        variantImage = matchedDbVariant?.cutoutImageUrl || activeStudioFabric.image || product.image;
        hasExactVariantImage = size.id === defaultSizeId;
      }
    }
  } else if (matchedDbVariant?.cutoutImageUrl && input.fabricMode === 'studio') {
    variantImage = matchedDbVariant.cutoutImageUrl;
    hasExactVariantImage = true;
    needsLiveTint = false;
  } else if (input.fabricMode === 'catalogue' || input.fabricMode === 'own') {
    variantImage = activeStudioFabric.image || product.image;
    hasExactVariantImage = false;
    needsLiveTint = true;
  }

  const mirrorImage = size.supportsChaiseSide && input.chaiseSide === 'right';
  let shownAsNote: string | null = null;
  if (input.fabricMode === 'own') {
    shownAsNote = 'Calico tailoring preview · Built in your own fabric';
  } else if (input.fabricMode === 'catalogue' && activeCatalogueShade) {
    shownAsNote = `${activeCatalogue?.label} · ${activeCatalogueShade.name}`;
  } else if (size.id !== defaultSizeId) {
    shownAsNote = `Configured as ${size.label}${size.supportsChaiseSide ? ` (${input.chaiseSide === 'left' ? 'Left' : 'Right'} facing)` : ''}`;
  }

  // Real SKU code
  const slugCode = product.id.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase();
  const sizeCode = size.id.toUpperCase();
  const shadeCode =
    input.fabricMode === 'own'
      ? 'OWN'
      : input.fabricMode === 'catalogue' && activeCatalogueShade
        ? activeCatalogueShade.code.replace(/[^a-z0-9]/gi, '')
        : `ST${String(input.swatchIndex + 1).padStart(2, '0')}`;
  const sideCode = size.supportsChaiseSide ? `-${input.chaiseSide === 'left' ? 'L' : 'R'}` : '';
  const optionSuffix =
    (!capabilities.hasWeaveOrRope || input.weaveStyleIdx === 0) &&
    effectiveFrameIdx === capabilities.allowedFrameIndices[0] &&
    (!cushionFeel || effectiveCushionIdx === capabilities.allowedCushionIndices[0])
      ? ''
      : `-${capabilities.hasWeaveOrRope ? weaveStyle.id.slice(0, 2).toUpperCase() : ''}${frameFinish.id.slice(0, 2).toUpperCase()}`;
  const sku = `DF-${slugCode}-${sizeCode}${sideCode}-${shadeCode}${optionSuffix}`;

  const supportsOwnFabric = !capabilities.isTableOrStorage && size.fabricMeters > 0;
  const fabricNeedText = supportsOwnFabric
    ? `${size.label} needs ${size.fabricMeters} m of cloth, at least ${size.fabricMinWidthCm} cm wide.`
    : null;

  const hasWeaveChange = capabilities.hasWeaveOrRope && (input.weaveStyleIdx !== 0 || input.ropeColorIdx !== 0);
  const hasFrameChange = effectiveFrameIdx !== capabilities.allowedFrameIndices[0];
  const hasCushionChange =
    Boolean(cushionFeel) && effectiveCushionIdx !== capabilities.allowedCushionIndices[0];

  const sizePrefix =
    size.id === defaultSizeId && !size.supportsChaiseSide
      ? ''
      : `${size.label}${size.supportsChaiseSide ? ` (${input.chaiseSide === 'left' ? 'Left' : 'Right'} Chaise)` : ''}`;

  const baseSummary =
    hasWeaveChange || hasFrameChange || hasCushionChange
      ? formatCustomConfigLabel({
          swatchName: activeSwatchName,
          weaveStyle: capabilities.hasWeaveOrRope ? weaveStyle.label : undefined,
          weaveColor: capabilities.hasWeaveOrRope ? ropeColor.name : undefined,
          frameFinish: frameFinish.name,
          cushionFeel: cushionFeel ? cushionFeel.name : undefined,
        })
      : activeSwatchName;

  const summaryLabel = sizePrefix ? `${sizePrefix} · ${baseSummary}` : baseSummary;

  const dimensionsText = formatDimensionsMm(size.dims[0], size.dims[1], size.dims[2]);
  const doorwayMinMm = Math.min(size.dims[1], size.dims[2]) + 40;

  return {
    sku,
    summaryLabel,
    size,
    dimensionsText,
    doorwayMinMm,
    mirrorImage,
    shownAsNote,
    variantImage,
    hasExactVariantImage,
    needsLiveTint,
    basePriceInr,
    configuredPriceInr,
    mrpPriceInr,
    discountPct,
    readyToShip,
    dispatchLabel,
    leadTimeDays,
    activeHex,
    activeSwatchName,
    activeCatalogue,
    activeCatalogueShade,
    fabricNeedText,
    supportsOwnFabric,
    warnings,
    priceBreakdown,
  };
}
