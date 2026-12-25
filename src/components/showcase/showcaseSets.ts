import { getD2CProductById, type D2CProduct } from './d2cCatalogEnrichment';
import { D2C_MEDIA } from './d2cMediaManifest';
import {
  D2C_PRIMARY_CATEGORIES,
  getPrimaryCategoryBySlug,
  type PrimaryCategorySlug,
} from './showcaseCategories';

export const SHOWCASE_SET_DISCOUNT_RATE = 0.05;

export interface ShowcaseSetHotspot {
  x: number;
  y: number;
  dx?: -1 | 1;
  dy?: -1 | 1;
}

export interface ShowcaseSetPieceInput {
  productId: string;
  quantity: number;
  defaultSwatchIndex?: number;
  roleLabel: string;
  hotspot: ShowcaseSetHotspot;
}

export interface ShowcaseSetPieceVariantLayer {
  productId: string;
  /** Layer image rendered when the piece is on its default catalog swatch (or base cap). */
  defaultLayer: string;
  /** Per-swatch aligned cutout PNGs keyed by swatch index (e.g. 1: Linen, 2: Terracotta). */
  variants: Record<number, string>;
  /** Optional additive overlay layer kept on top of the default piece cap (e.g. walnut tabletop). */
  overlayVariants?: Record<number, string>;
}

export interface ShowcaseSetVariantStack {
  roomBgImage: string;
  layers: ShowcaseSetPieceVariantLayer[];
}

export interface ShowcaseSetDefinition {
  id: string;
  slug: string;
  name: string;
  categorySlug: PrimaryCategorySlug;
  eyebrow: string;
  tagline: string;
  roomFootprint: string;
  heroImage: string;
  /** Optional furniture-free empty room plate shown behind lifted products on hover (prevents double-product ghosting). */
  roomBgImage?: string;
  productsLayerImage: string;
  /** Optional RGB segment mask (R=piece 0, G=piece 1, B=piece 2) for live multi-finish recoloring in the set image. */
  segmentsImage?: string;
  /** Optional stack of genuine catalog variant product layers (replaces swatch changes with real catalog photos, not filters). */
  pieceVariantLayers?: ShowcaseSetVariantStack;
  imageAspect?: number;
  leadTime: string;
  warranty: string;
  highlights: string[];
  pieces: ShowcaseSetPieceInput[];
}

export interface ResolvedShowcaseSetPiece {
  productId: string;
  product: D2CProduct;
  quantity: number;
  defaultSwatchIndex: number;
  roleLabel: string;
  hotspot: ShowcaseSetHotspot;
}

export interface ShowcaseSetPricing {
  individualTotal: number;
  discountPct: number;
  discountAmount: number;
  setPrice: number;
  totalUnits: number;
}

export interface ResolvedShowcaseSet extends ShowcaseSetDefinition {
  categoryTitle: string;
  categoryIndex: string;
  resolvedPieces: ResolvedShowcaseSetPiece[];
  pricing: ShowcaseSetPricing;
}

export const SHOWCASE_SET_DEFINITIONS: ShowcaseSetDefinition[] = [
  // 01 · Living (2 sets)
  {
    id: 'set-serene-living',
    slug: 'serene-living-suite',
    name: 'Serene Living Suite',
    categorySlug: 'living',
    eyebrow: '01 · Living Ensemble',
    tagline:
      'Sculpted 3-module curved boucle sofa anchored by a woven lounge chair and solid timber wire table.',
    roomFootprint: 'Recommended space · 14 × 12 ft or larger',
    heroImage: '/showcase/d2c/sets/serene-living-suite.jpg',
    roomBgImage: '/showcase/d2c/sets/serene-living-suite-bg.jpg',
    productsLayerImage: '/showcase/d2c/sets/serene-living-suite-products.png',
    segmentsImage: '/showcase/d2c/sets/serene-living-suite-segments.png',
    pieceVariantLayers: {
      roomBgImage: '/showcase/d2c/sets/serene-living-suite-bg.jpg',
      layers: [
        {
          productId: 'olive-sofa',
          defaultLayer: '/showcase/d2c/sets/variants/serene-sofa-default.png',
          variants: {
            1: '/showcase/d2c/sets/variants/serene-sofa-linen.png',
            2: '/showcase/d2c/sets/variants/serene-sofa-terracotta.png',
            3: '/showcase/d2c/sets/variants/serene-sofa-charcoal.png',
          },
        },
        {
          productId: 'round-table',
          defaultLayer: '/showcase/d2c/sets/variants/serene-table-cap.png',
          variants: {},
          overlayVariants: {
            1: '/showcase/d2c/sets/variants/serene-table-walnut.png',
          },
        },
        {
          productId: 'woven-chair',
          defaultLayer: '/showcase/d2c/sets/variants/serene-chair-default.png',
          variants: {
            1: '/showcase/d2c/sets/variants/serene-chair-forest.png',
            2: '/showcase/d2c/sets/variants/serene-chair-espresso.png',
          },
        },
      ],
    },
    imageAspect: 16 / 9,
    leadTime: '14-18 Business Days',
    warranty: '5-Year Structural Warranty',
    highlights: [
      'Coordinated three-piece living layout ready for open-plan apartments and villas',
      'Includes curved modular sofa, hand-woven lounge chair, and solid acacia round table',
      'Automatic 5% curated set savings applied at checkout preview',
    ],
    pieces: [
      {
        productId: 'olive-sofa',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Centerpiece Sofa',
        hotspot: { x: 0.3, y: 0.64, dx: 1, dy: -1 },
      },
      {
        productId: 'round-table',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Center Table',
        hotspot: { x: 0.56, y: 0.72, dx: 1, dy: -1 },
      },
      {
        productId: 'woven-chair',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Accent Chair',
        hotspot: { x: 0.85, y: 0.7, dx: -1, dy: -1 },
      },
    ],
  },
  {
    id: 'set-kumo-corner',
    slug: 'kumo-conversation-corner',
    name: 'Kumo Conversation Corner',
    categorySlug: 'living',
    eyebrow: '01 · Living Compact Suite',
    tagline:
      'Rounded two-seater corner sofa paired with a natural stone plinth table and turned teak side table.',
    roomFootprint: 'Recommended space · 11 × 10 ft or larger',
    heroImage: '/showcase/d2c/sets/kumo-conversation-corner.jpg',
    productsLayerImage: '/showcase/d2c/sets/kumo-conversation-corner-products.png',
    imageAspect: 16 / 9,
    leadTime: '14-18 Business Days',
    warranty: '5-Year Structural Warranty',
    highlights: [
      'Compact architectural footprint proportioned for reading lounges and studio living rooms',
      'Pairs soft rounded upholstery with honed stone and turned solid teak surfaces',
      'Custom finish swatches selectable per piece before adding to your cart',
    ],
    pieces: [
      {
        productId: 'kumo-sofa',
        quantity: 1,
        defaultSwatchIndex: 9,
        roleLabel: 'Curved Two-Seater',
        hotspot: { x: 0.36, y: 0.64, dx: 1, dy: -1 },
      },
      {
        productId: 'tala-marble-side-table',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Stone Plinth Table',
        hotspot: { x: 0.14, y: 0.72, dx: 1, dy: -1 },
      },
      {
        productId: 'mira-living-side-table',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Solid Wood Table',
        hotspot: { x: 0.67, y: 0.76, dx: -1, dy: -1 },
      },
    ],
  },

  // 02 · Bedroom (2 sets)
  {
    id: 'set-kashi-master',
    slug: 'kashi-master-suite',
    name: 'Kashi Master Suite',
    categorySlug: 'bedroom',
    eyebrow: '02 · Primary Bedroom Suite',
    tagline:
      'Low-profile boucle king bed flanked by a pair of fluted teak bedside tables and a tailored end bench.',
    roomFootprint: 'Recommended space · 13 × 12 ft or larger',
    heroImage: '/showcase/d2c/sets/kashi-master-suite.jpg',
    productsLayerImage: '/showcase/d2c/sets/kashi-master-suite-products.png',
    imageAspect: 16 / 9,
    leadTime: '18-24 Business Days',
    warranty: '5-Year Structural Warranty',
    highlights: [
      'Complete four-piece master bedroom composition in matched boucle and oiled teak',
      'Includes Kashi Upholstered Bed, two Sutra Bedside Tables, and Neev End Bench',
      'Soft-close bedside drawers and orthopedic slatted steel bed support',
    ],
    pieces: [
      {
        productId: 'kashi-boucle-bed',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'King Upholstered Bed',
        hotspot: { x: 0.5, y: 0.6, dx: 1, dy: -1 },
      },
      {
        productId: 'sutra-bedside-table',
        quantity: 2,
        defaultSwatchIndex: 0,
        roleLabel: 'Fluted Bedside Pair',
        hotspot: { x: 0.31, y: 0.7, dx: -1, dy: -1 },
      },
      {
        productId: 'neev-bedroom-bench',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Tailored End Bench',
        hotspot: { x: 0.5, y: 0.82, dx: 1, dy: -1 },
      },
    ],
  },
  {
    id: 'set-vila-sanctuary',
    slug: 'vila-sanctuary-suite',
    name: 'Vila Quiet Sanctuary Set',
    categorySlug: 'bedroom',
    eyebrow: '02 · Rest & Reading Suite',
    tagline:
      'Restorative upholstered bed paired with a fluted teak nightstand and angled quiet reading chair.',
    roomFootprint: 'Recommended space · 12 × 11 ft or larger',
    heroImage: '/showcase/d2c/sets/vila-sanctuary-suite.jpg',
    productsLayerImage: '/showcase/d2c/sets/vila-sanctuary-suite-products.png',
    imageAspect: 16 / 9,
    leadTime: '18-24 Business Days',
    warranty: '5-Year Structural Warranty',
    highlights: [
      'Balanced three-piece suite built for calm evening reading and restful sleep',
      'Combines full boucle headboard comfort with a dedicated corner armchair',
      'Save 5% compared to ordering each bedroom piece individually',
    ],
    pieces: [
      {
        productId: 'kashi-boucle-bed',
        quantity: 1,
        defaultSwatchIndex: 1,
        roleLabel: 'King Upholstered Bed',
        hotspot: { x: 0.34, y: 0.64, dx: 1, dy: -1 },
      },
      {
        productId: 'sutra-bedside-table',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Bedside Nightstand',
        hotspot: { x: 0.1, y: 0.72, dx: 1, dy: -1 },
      },
      {
        productId: 'vila-reading-chair',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Corner Reading Chair',
        hotspot: { x: 0.85, y: 0.7, dx: -1, dy: -1 },
      },
    ],
  },

  // 03 · Outdoor (2 sets)
  {
    id: 'set-shaan-terrace',
    slug: 'shaan-terrace-lounge',
    name: 'Shaan Terrace Lounge Set',
    categorySlug: 'outdoor',
    eyebrow: '03 · All-Weather Terrace',
    tagline:
      'Marine-grade hexa outdoor daybed accompanied by two hand-woven lounge chairs and an acacia wire table.',
    roomFootprint: 'Recommended terrace · 12 × 10 ft or larger',
    heroImage: '/showcase/d2c/sets/shaan-terrace-lounge.jpg',
    productsLayerImage: '/showcase/d2c/sets/shaan-terrace-lounge-products.png',
    imageAspect: 16 / 9,
    leadTime: '10-14 Business Days',
    warranty: '5-Year Anti-Corrosion Frame Warranty',
    highlights: [
      'Four-piece patio layout engineered for coastal humidity, UV sun, and monsoon rain',
      'Quick-dry reticulated cushion cores paired with 2.0mm TIG-welded aluminum frames',
      'Includes two Kiya Woven Lounge Chairs for effortless conversation seating',
    ],
    pieces: [
      {
        productId: 'terracotta-daybed',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Hexa Outdoor Daybed',
        hotspot: { x: 0.42, y: 0.58, dx: 1, dy: -1 },
      },
      {
        productId: 'woven-chair',
        quantity: 2,
        defaultSwatchIndex: 0,
        roleLabel: 'Woven Lounge Pair',
        hotspot: { x: 0.77, y: 0.66, dx: -1, dy: -1 },
      },
      {
        productId: 'round-table',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Acacia Wire Table',
        hotspot: { x: 0.49, y: 0.72, dx: 1, dy: -1 },
      },
    ],
  },
  {
    id: 'set-poolside-horizon',
    slug: 'poolside-horizon-duo',
    name: 'Poolside Horizon Duo',
    categorySlug: 'outdoor',
    eyebrow: '03 · Pool Deck & Verandah',
    tagline:
      'Pair of reclining all-weather pool loungers anchored by a solid weather-sealed side table.',
    roomFootprint: 'Recommended deck · 10 × 8 ft or larger',
    heroImage: '/showcase/d2c/sets/poolside-horizon-duo.webp',
    productsLayerImage: '/showcase/d2c/sets/poolside-horizon-duo-products.png',
    imageAspect: 4 / 3,
    leadTime: '10-14 Business Days',
    warranty: '5-Year Anti-Corrosion Frame Warranty',
    highlights: [
      'Two contoured poolside loungers built with UV2000+ architectural weave',
      'Paired with Thali Side Table for refreshments, towels, and books',
      'Lightweight corrosion-proof frames move cleanly across stone and teak decks',
    ],
    pieces: [
      {
        productId: 'pool-lounger',
        quantity: 2,
        defaultSwatchIndex: 0,
        roleLabel: 'Pool Lounger Pair',
        hotspot: { x: 0.78, y: 0.76, dx: -1, dy: -1 },
      },
      {
        productId: 'thali-side-table',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Poolside Table',
        hotspot: { x: 0.69, y: 0.68, dx: -1, dy: -1 },
      },
    ],
  },

  // 04 · Work from Home (2 sets)
  {
    id: 'set-kalp-executive',
    slug: 'kalp-executive-study',
    name: 'Kalp Executive Study',
    categorySlug: 'work-from-home',
    eyebrow: '04 · Architectural Home Office',
    tagline:
      'Smoked-walnut architectural desk with concealed cable management, studio task chair, and low credenza.',
    roomFootprint: 'Recommended study · 11 × 10 ft or larger',
    heroImage: '/showcase/d2c/sets/kalp-executive-study.jpg',
    productsLayerImage: '/showcase/d2c/sets/kalp-executive-study-products.png',
    imageAspect: 16 / 9,
    leadTime: '18-24 Business Days',
    warranty: '5-Year Structural Warranty',
    highlights: [
      'Full three-piece study set designed for quiet all-day focus',
      'Concealed rear cable channel keeps monitors and chargers visually clean',
      'Stambh Low Credenza organizes files, printers, and studio reference books',
    ],
    pieces: [
      {
        productId: 'kalp-walnut-desk',
        quantity: 1,
        defaultSwatchIndex: 1,
        roleLabel: 'Walnut Work Desk',
        hotspot: { x: 0.44, y: 0.72, dx: 1, dy: -1 },
      },
      {
        productId: 'rekha-ergo-chair',
        quantity: 1,
        defaultSwatchIndex: 1,
        roleLabel: 'Ergonomic Task Chair',
        hotspot: { x: 0.39, y: 0.64, dx: -1, dy: -1 },
      },
      {
        productId: 'stambh-credenza',
        quantity: 1,
        defaultSwatchIndex: 1,
        roleLabel: 'Storage Credenza',
        hotspot: { x: 0.56, y: 0.68, dx: 1, dy: -1 },
      },
    ],
  },
  {
    id: 'set-bindu-compact',
    slug: 'bindu-compact-studio',
    name: 'Bindu Compact Studio',
    categorySlug: 'work-from-home',
    eyebrow: '04 · Compact Study Nook',
    tagline:
      'Slim solid-teak task table paired with the ergonomic Rekha chair for bedrooms and focused alcoves.',
    roomFootprint: 'Recommended nook · 6 × 5 ft or larger',
    heroImage: '/showcase/d2c/sets/bindu-compact-studio.jpg',
    productsLayerImage: '/showcase/d2c/sets/bindu-compact-studio-products.png',
    imageAspect: 16 / 9,
    leadTime: '18-24 Business Days',
    warranty: '5-Year Structural Warranty',
    highlights: [
      'Space-conscious two-piece desk and chair set for urban apartments',
      'Warm residential upholstery avoids bulky corporate office aesthetics',
      'Instant 5% set discount over individual piece pricing',
    ],
    pieces: [
      {
        productId: 'bindu-task-table',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Compact Task Table',
        hotspot: { x: 0.4, y: 0.58, dx: -1, dy: -1 },
      },
      {
        productId: 'rekha-ergo-chair',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Studio Task Chair',
        hotspot: { x: 0.66, y: 0.58, dx: 1, dy: -1 },
      },
    ],
  },

  // 05 · Foyers (2 sets)
  {
    id: 'set-pravesh-grand',
    slug: 'pravesh-grand-foyer',
    name: 'Pravesh Grand Foyer',
    categorySlug: 'foyers',
    eyebrow: '05 · Architectural Entryway',
    tagline:
      'Honed travertine and fluted teak console paired with an oat-boucle entry bench and woven accent pouf.',
    roomFootprint: 'Recommended corridor · 9 × 6 ft or larger',
    heroImage: '/showcase/d2c/sets/pravesh-grand-foyer.jpg',
    productsLayerImage: '/showcase/d2c/sets/pravesh-grand-foyer-products.png',
    imageAspect: 16 / 9,
    leadTime: '18-24 Business Days',
    warranty: '5-Year Structural Warranty',
    highlights: [
      'Complete welcoming entry composition scaled for 380 mm corridor clearance',
      'Includes Pravesh Console, Dwaar Foyer Bench, and a pair of Aangan Poufs',
      'Stain-sealed stone console top handles keys, trays, and floral vessels daily',
    ],
    pieces: [
      {
        productId: 'pravesh-console-table',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Travertine Console',
        hotspot: { x: 0.7, y: 0.65, dx: -1, dy: -1 },
      },
      {
        productId: 'dwaar-entry-bench',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Boucle Entry Bench',
        hotspot: { x: 0.25, y: 0.72, dx: 1, dy: -1 },
      },
      {
        productId: 'aangan-pouf',
        quantity: 2,
        defaultSwatchIndex: 0,
        roleLabel: 'Woven Accent Poufs',
        hotspot: { x: 0.4, y: 0.72, dx: 1, dy: -1 },
      },
    ],
  },
  {
    id: 'set-paduka-entry',
    slug: 'paduka-organized-entry',
    name: 'Paduka Organized Entry',
    categorySlug: 'foyers',
    eyebrow: '05 · Utility & Seating Entry',
    tagline:
      'Breathable slatted teak shoe cabinet joined by a tailored foyer bench and tuck-away woven pouf.',
    roomFootprint: 'Recommended foyer · 8 × 5 ft or larger',
    heroImage: '/showcase/d2c/sets/paduka-organized-entry.jpg',
    productsLayerImage: '/showcase/d2c/sets/paduka-organized-entry-products.png',
    imageAspect: 16 / 9,
    leadTime: '18-24 Business Days',
    warranty: '5-Year Structural Warranty',
    highlights: [
      'Conceals up to 16 pairs of footwear behind ventilated vertical teak slats',
      'Provides comfortable bench seating plus a movable pouf for guests',
      'Save 5% across all three coordinated entryway pieces',
    ],
    pieces: [
      {
        productId: 'paduka-shoe-cabinet',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Slatted Shoe Cabinet',
        hotspot: { x: 0.77, y: 0.62, dx: -1, dy: -1 },
      },
      {
        productId: 'dwaar-entry-bench',
        quantity: 1,
        defaultSwatchIndex: 0,
        roleLabel: 'Entry Seating Bench',
        hotspot: { x: 0.37, y: 0.68, dx: 1, dy: -1 },
      },
      {
        productId: 'aangan-pouf',
        quantity: 1,
        defaultSwatchIndex: 1,
        roleLabel: 'Accent Pouf',
        hotspot: { x: 0.53, y: 0.78, dx: 1, dy: -1 },
      },
    ],
  },
];

export function computeSetPricing(
  pieces: Array<{ product: Pick<D2CProduct, 'numericPrice'>; quantity: number }>
): ShowcaseSetPricing {
  const individualTotal = pieces.reduce((sum, piece) => {
    const qty = Math.max(1, Math.floor(piece.quantity || 1));
    return sum + piece.product.numericPrice * qty;
  }, 0);

  const totalUnits = pieces.reduce(
    (sum, piece) => sum + Math.max(1, Math.floor(piece.quantity || 1)),
    0
  );

  const setPrice = Math.round(individualTotal * (1 - SHOWCASE_SET_DISCOUNT_RATE));
  const discountAmount = Math.max(0, individualTotal - setPrice);

  return {
    individualTotal,
    discountPct: Math.round(SHOWCASE_SET_DISCOUNT_RATE * 100),
    discountAmount,
    setPrice,
    totalUnits,
  };
}

function resolveSet(def: ShowcaseSetDefinition): ResolvedShowcaseSet {
  const cat = getPrimaryCategoryBySlug(def.categorySlug);
  const resolvedPieces: ResolvedShowcaseSetPiece[] = def.pieces.map((p) => {
    const product = getD2CProductById(p.productId);
    if (!product) {
      throw new Error(`Unknown productId "${p.productId}" in showcase set "${def.slug}"`);
    }
    const maxSwatch = Math.max(0, product.swatches.length - 1);
    const defaultSwatchIndex = Math.min(maxSwatch, Math.max(0, p.defaultSwatchIndex ?? 0));
    return {
      productId: p.productId,
      product,
      quantity: p.quantity,
      defaultSwatchIndex,
      roleLabel: p.roleLabel,
      hotspot: p.hotspot,
    };
  });

  return {
    ...def,
    categoryTitle: cat?.title ?? def.categorySlug,
    categoryIndex: cat?.index ?? '01',
    resolvedPieces,
    pricing: computeSetPricing(resolvedPieces),
  };
}

export const D2C_SHOWCASE_SETS: ResolvedShowcaseSet[] = SHOWCASE_SET_DEFINITIONS.map(resolveSet);

export function getAllResolvedShowcaseSets(): ResolvedShowcaseSet[] {
  return D2C_SHOWCASE_SETS;
}

export function getShowcaseSetBySlug(slug: string): ResolvedShowcaseSet | undefined {
  return D2C_SHOWCASE_SETS.find((s) => s.slug === slug);
}

export function getShowcaseSetsByCategory(
  categorySlug: PrimaryCategorySlug | 'all'
): ResolvedShowcaseSet[] {
  if (categorySlug === 'all') return D2C_SHOWCASE_SETS;
  return D2C_SHOWCASE_SETS.filter((s) => s.categorySlug === categorySlug);
}

export function getShowcaseSetGroups() {
  return D2C_PRIMARY_CATEGORIES.map((category) => ({
    category,
    sets: D2C_SHOWCASE_SETS.filter((s) => s.categorySlug === category.slug),
  }));
}
