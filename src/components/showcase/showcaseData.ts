import type { JoineryCallout } from './StageCraftOverlay';
import { CATALOG_INVENTORY_PRODUCTS } from './catalogInventory.generated';

export type ShowcaseProductId = string;

export interface ProductSwatch {
  name: string;
  hex: string;
  image: string;
  aspect?: number;
  callouts?: JoineryCallout[];
}

export interface ProductSpecRow {
  label: string;
  value: string;
}

export interface ShowcaseProduct {
  id: ShowcaseProductId;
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
}

export interface RigidityPoint {
  id: number;
  badge: string;
  title: string;
  description: string;
  xPercent: number;
  yPercent: number;
}

export interface ShopLookItem {
  productId: ShowcaseProductId;
  name: string;
  priceLabel: string;
  oldPriceLabel: string;
  image: string;
  xPercent: number;
  yPercent: number;
  cardLeftPercent: number;
  cardTopPercent: number;
}

export interface ShopLookScene {
  id: 'outdoor' | 'living';
  tabLabel: string;
  title: string;
  image: string;
  alt: string;
  items: ShopLookItem[];
}

export interface HeroEnvironment {
  id: string;
  thumbLabel: string;
  eyebrow: string;
  titleLine1: string;
  titleLine2: string;
  image: string;
  alt: string;
  callouts: JoineryCallout[];
}

export interface FactoryBeat {
  id: string;
  step: string;
  label: string;
  startSec: number;
  endSec: number;
}

export const FACTORY_VIDEO_SRC = '/showcase/factory-montage.mp4';
export const FACTORY_VIDEO_WEBM_SRC = '/showcase/factory-montage.webm';
export const FACTORY_POSTER_SRC = '/showcase/factory-poster.jpg';

export const FACTORY_VIDEO_BEATS: FactoryBeat[] = [
  {
    id: 'raw-steel',
    step: '01',
    label: '01 RAW STEEL',
    startSec: 0,
    endSec: 1.0,
  },
  {
    id: 'precision-joinery',
    step: '02',
    label: '02 PRECISION JOINERY',
    startSec: 1.0,
    endSec: 2.0,
  },
  {
    id: 'living-finish',
    step: '03',
    label: '03 LIVING FINISH',
    startSec: 2.0,
    endSec: 2.8,
  },
];

const SOFA_VARIANT_CALLOUTS: JoineryCallout[] = [
  {
    id: 'back',
    part: 'Backrest pitch',
    detail: 'Curved ergonomics · sinuous spring & webbing core',
    x: 0.36,
    y: 0.43,
  },
  {
    id: 'seat',
    part: 'Cushion core',
    detail: 'Triple-density foam · 45,000+ rub-count boucle',
    x: 0.37,
    y: 0.62,
  },
  {
    id: 'arm',
    part: 'Seam tailoring',
    detail: 'Sculpted piping · 3-module steel lock clips',
    x: 0.84,
    y: 0.56,
  },
  {
    id: 'base',
    part: 'Recessed plinth',
    detail: 'Kiln-dried hardwood chassis · non-marking glides',
    x: 0.22,
    y: 0.77,
  },
];

const DAYBED_VARIANT_CALLOUTS: JoineryCallout[] = [
  {
    id: 'back',
    part: 'Angled bolsters',
    detail: 'Weighted weatherproof cushions · solution-dyed acrylic',
    x: 0.31,
    y: 0.28,
  },
  {
    id: 'seat',
    part: 'Hexa island deck',
    detail: 'Open-cell quick-dry reticulated foam · rapid drainage',
    x: 0.55,
    y: 0.48,
  },
  {
    id: 'base',
    part: 'TIG-welded chassis',
    detail: '2.0mm marine aluminum · AkzoNobel matte powder coat',
    x: 0.31,
    y: 0.71,
  },
];

const CHAIR_VARIANT_CALLOUTS: JoineryCallout[] = [
  {
    id: 'back',
    part: 'Braided wicker shell',
    detail: 'Hand-tensioned UV2000+ outdoor cord · zero sag',
    x: 0.34,
    y: 0.35,
  },
  {
    id: 'seat',
    part: 'Weather pillow pad',
    detail: 'Quick-dry cushion insert · removable zip cover',
    x: 0.42,
    y: 0.54,
  },
  {
    id: 'base',
    part: 'Tapered steel legs',
    detail: 'Zinc-primed powder coat · floor-safe nylon glides',
    x: 0.25,
    y: 0.70,
  },
];

const TABLE_VARIANT_CALLOUTS: JoineryCallout[] = [
  {
    id: 'back',
    part: 'Table top',
    detail: '28mm kiln-seasoned timber · matte PU water seal',
    x: 0.48,
    y: 0.30,
  },
  {
    id: 'arm',
    part: 'Edge profile',
    detail: 'Softly bullnosed timber rim · hand-oiled grain',
    x: 0.76,
    y: 0.34,
  },
  {
    id: 'base',
    part: 'Flared wire drum',
    detail: '24-rod solid steel cage · matte obsidian powder coat',
    x: 0.50,
    y: 0.68,
  },
];

export const SIGNATURE_SHOWCASE_PRODUCTS: ShowcaseProduct[] = [
  {
    id: 'olive-sofa',
    name: 'Serene Curve Modular Sofa',
    tagline: 'Sculpted 3-module architectural curve engineered for deep living-room lounging.',
    category: 'Living',
    collectionCategory: 'Sofas',
    kind: 'sofa',
    priceLabel: 'From ₹68,500',
    numericPrice: 68500,
    image: '/showcase/prod-olive-sofa.png',
    imageAspect: 410 / 185,
    photoScale: 1,
    sketchSrc: null,
    dimensions: '295 × 145 × 76 cm · 3-Module Curve',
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
      { label: 'Overall Footprint', value: '295 × 145 × 76 cm (Seat H: 42 cm)' },
      { label: 'Chassis', value: 'Kiln-Dried Beech & Pine + Sinuous Spring Suspension' },
      { label: 'Upholstery', value: '520 GSM Performance Boucle · Textured Linen' },
      { label: 'Dispatch Lead Time', value: '14-18 Business Days (White-Glove)' },
      { label: 'Structural Warranty', value: '5 Years Frame & Suspension' },
    ],
    swatches: [
      {
        name: 'Moss Olive Boucle',
        hex: '#737D61',
        image: '/showcase/prod-olive-sofa.png',
        aspect: 410 / 185,
      },
      {
        name: 'Oatmeal Linen',
        hex: '#DDD6C9',
        image: '/showcase/variants/olive-sofa-linen.png',
        aspect: 960 / 540,
        callouts: SOFA_VARIANT_CALLOUTS,
      },
      {
        name: 'Warm Terracotta',
        hex: '#B96449',
        image: '/showcase/variants/olive-sofa-terracotta.png',
        aspect: 960 / 540,
        callouts: SOFA_VARIANT_CALLOUTS,
      },
      {
        name: 'Charcoal Weave',
        hex: '#383838',
        image: '/showcase/variants/olive-sofa-charcoal.png',
        aspect: 960 / 540,
        callouts: SOFA_VARIANT_CALLOUTS,
      },
    ],
    callouts: [
      {
        id: 'back',
        part: 'Backrest pitch',
        detail: 'Curved ergonomics · sinuous spring & webbing core',
        x: 0.36,
        y: 0.30,
      },
      {
        id: 'seat',
        part: 'Cushion core',
        detail: 'Triple-density foam · 45,000+ rub-count boucle',
        x: 0.37,
        y: 0.50,
      },
      {
        id: 'arm',
        part: 'Seam tailoring',
        detail: 'Sculpted piping · 3-module steel lock clips',
        x: 0.84,
        y: 0.44,
      },
      {
        id: 'base',
        part: 'Recessed plinth',
        detail: 'Kiln-dried hardwood chassis · non-marking glides',
        x: 0.20,
        y: 0.75,
      },
    ],
  },
  {
    id: 'terracotta-daybed',
    name: 'Shaan Hexa Outdoor Daybed',
    tagline: 'All-weather architectural daybed built on a 2.0mm TIG-welded marine aluminum chassis.',
    category: 'Outdoor',
    collectionCategory: 'Outdoor Sofas',
    kind: 'outsofa',
    priceLabel: 'From ₹24,900',
    numericPrice: 24900,
    image: '/showcase/prod-terracotta-daybed.png',
    imageAspect: 287 / 142,
    photoScale: 1,
    sketchSrc: null,
    dimensions: '195 × 140 × 74 cm · Hexa Frame',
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
      { label: 'Dimensions', value: '195 × 140 × 74 cm (Hexagonal Island)' },
      { label: 'Frame Metallurgy', value: '2.0mm 6063-T5 Architectural Aluminum' },
      { label: 'Cushion Core', value: 'Reticulated Quick-Dry Outdoor Foam + Zip Covers' },
      { label: 'Dispatch Lead Time', value: '10-14 Business Days' },
      { label: 'Weather Rating', value: 'Coastal Rust-Free · UV 2,000+ Hours' },
    ],
    swatches: [
      {
        name: 'Sienna Rust + Matte Black',
        hex: '#B45D43',
        image: '/showcase/prod-terracotta-daybed.png',
        aspect: 287 / 142,
      },
      {
        name: 'Sandstone + Graphite',
        hex: '#D4C8B8',
        image: '/showcase/variants/daybed-sandstone.png',
        aspect: 960 / 540,
        callouts: DAYBED_VARIANT_CALLOUTS,
      },
      {
        name: 'Sage Outdoor Weave',
        hex: '#78866B',
        image: '/showcase/variants/daybed-sage.png',
        aspect: 960 / 540,
        callouts: DAYBED_VARIANT_CALLOUTS,
      },
      {
        name: 'Slate Grey',
        hex: '#63686E',
        image: '/showcase/variants/daybed-slate.png',
        aspect: 960 / 540,
        callouts: DAYBED_VARIANT_CALLOUTS,
      },
    ],
    callouts: [
      {
        id: 'back',
        part: 'Angled bolsters',
        detail: 'Weighted weatherproof cushions · solution-dyed acrylic',
        x: 0.31,
        y: 0.25,
      },
      {
        id: 'seat',
        part: 'Hexa island deck',
        detail: 'Open-cell quick-dry reticulated foam · rapid drainage',
        x: 0.55,
        y: 0.48,
      },
      {
        id: 'base',
        part: 'TIG-welded chassis',
        detail: '2.0mm marine aluminum · AkzoNobel matte powder coat',
        x: 0.31,
        y: 0.72,
      },
    ],
  },
  {
    id: 'woven-chair',
    name: 'Kiya Woven Lounge Chair',
    tagline: 'Hand-tensioned UV-stabilized wicker silhouette paired with crisp powder-coated steel.',
    category: 'Outdoor',
    collectionCategory: 'Outdoor Chairs',
    kind: 'outchair',
    priceLabel: 'From ₹9,500',
    numericPrice: 9500,
    image: '/showcase/prod-woven-chair.png',
    imageAspect: 185 / 174,
    photoScale: 1,
    sketchSrc: null,
    dimensions: '64 × 62 × 78 cm',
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
      { label: 'Dimensions', value: '64 × 62 × 78 cm (Seat H: 44 cm)' },
      { label: 'Weave Spec', value: 'UV-Stabilized High-Tensile Braided Outdoor Wicker' },
      { label: 'Base Finish', value: 'Zinc-Primed Electrostatic Powder Coat' },
      { label: 'Dispatch Lead Time', value: '7-10 Business Days' },
      { label: 'Weight Capacity', value: 'Tested to 150 kg Static Load' },
    ],
    swatches: [
      {
        name: 'Natural Cane + Ice Blue',
        hex: '#C6A378',
        image: '/showcase/prod-woven-chair.png',
        aspect: 185 / 174,
      },
      {
        name: 'Forest Rope + Cream',
        hex: '#445848',
        image: '/showcase/variants/chair-forest.png',
        aspect: 1,
        callouts: CHAIR_VARIANT_CALLOUTS,
      },
      {
        name: 'Espresso Wicker',
        hex: '#5A4332',
        image: '/showcase/variants/chair-espresso.png',
        aspect: 1,
        callouts: CHAIR_VARIANT_CALLOUTS,
      },
    ],
    callouts: [
      {
        id: 'back',
        part: 'Braided wicker shell',
        detail: 'Hand-tensioned UV2000+ outdoor cord · zero sag',
        x: 0.34,
        y: 0.34,
      },
      {
        id: 'seat',
        part: 'Weather pillow pad',
        detail: 'Quick-dry cushion insert · removable zip cover',
        x: 0.42,
        y: 0.53,
      },
      {
        id: 'base',
        part: 'Tapered steel legs',
        detail: 'Zinc-primed powder coat · floor-safe nylon glides',
        x: 0.25,
        y: 0.69,
      },
    ],
  },
  {
    id: 'round-table',
    name: 'Kiya Wood & Wire Table',
    tagline: 'Solid kiln-seasoned hardwood grain anchored on a sculptural flared steel-rod drum.',
    category: 'Outdoor',
    collectionCategory: 'Outdoor Tables',
    kind: 'outtable',
    priceLabel: 'From ₹16,000',
    numericPrice: 16000,
    image: '/showcase/prod-round-table.png',
    imageAspect: 164 / 127,
    photoScale: 1,
    sketchSrc: null,
    dimensions: '80 cm Dia × 46 cm H',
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
      { label: 'Dimensions', value: '80 cm Diameter × 46 cm Height' },
      { label: 'Tabletop', value: '28mm Solid Seasoned Acacia · Smoked Walnut' },
      { label: 'Base Structure', value: '8mm Flared Solid Steel Wire Drum (Matte Black)' },
      { label: 'Dispatch Lead Time', value: '7-10 Business Days' },
      { label: 'Finish Protection', value: 'Low-VOC Matte Hardwax & Water Seal' },
    ],
    swatches: [
      {
        name: 'Acacia Wood + Obsidian Wire',
        hex: '#9C6234',
        image: '/showcase/prod-round-table.png',
        aspect: 164 / 127,
      },
      {
        name: 'Smoked Walnut + Matte Black',
        hex: '#593A22',
        image: '/showcase/variants/table-walnut.png',
        aspect: 960 / 720,
        callouts: TABLE_VARIANT_CALLOUTS,
      },
    ],
    callouts: [
      {
        id: 'back',
        part: 'Table top',
        detail: '28mm kiln-seasoned acacia · matte PU water seal',
        x: 0.48,
        y: 0.28,
      },
      {
        id: 'arm',
        part: 'Edge profile',
        detail: 'Softly bullnosed timber rim · hand-oiled grain',
        x: 0.76,
        y: 0.33,
      },
      {
        id: 'base',
        part: 'Flared wire drum',
        detail: '24-rod solid steel cage · matte obsidian powder coat',
        x: 0.50,
        y: 0.68,
      },
    ],
  },
];

export const SHOWCASE_PRODUCTS: ShowcaseProduct[] = [
  ...SIGNATURE_SHOWCASE_PRODUCTS,
  ...CATALOG_INVENTORY_PRODUCTS,
];

export const RIGIDITY_POINTS: RigidityPoint[] = [
  {
    id: 0,
    badge: 'Point 01 · Structural Rigidity',
    title: 'TIG-Welded Powder-Coated Aluminum',
    description:
      '2.0mm thick tubular aluminum chassis with marine-grade welds · zero coastal rust.',
    xPercent: 41,
    yPercent: 63,
  },
  {
    id: 1,
    badge: 'Point 02 · Tensioned Support',
    title: 'UV-Stabilized Braided Outdoor Rope',
    description:
      'High-tensile polyolefin cord hand-tensioned for 2,000+ sunlight hours.',
    xPercent: 71,
    yPercent: 73,
  },
  {
    id: 2,
    badge: 'Point 03 · All-Weather Comfort',
    title: 'Quick-Dry Performance Cushion Core',
    description:
      'Open-cell reticulated outdoor foam in water-repellent solution-dyed weave.',
    xPercent: 73,
    yPercent: 34,
  },
];

export const RIGIDITY_CALLOUTS: JoineryCallout[] = RIGIDITY_POINTS.map((pt, idx) => ({
  id: ['base', 'arm', 'seat'][idx] ?? `rig-${pt.id}`,
  part: pt.title,
  detail: pt.description,
  x: pt.xPercent / 100,
  y: pt.yPercent / 100,
  ...(idx === 0 ? { dy: 1 as const } : {}),
}));

export const SHOP_LOOK_SCENES: Record<'outdoor' | 'living', ShopLookScene> = {
  outdoor: {
    id: 'outdoor',
    tabLabel: '01 Outdoor Patio Look',
    title: 'Sunlit Courtyard Lounge',
    image: '/showcase/shop-look-outdoor.jpg',
    alt: 'D-furn outdoor courtyard scene featuring the Shaan Hexa Outdoor Daybed, Kiya Woven Lounge Chairs, and Kiya Wood & Wire Table',
    items: [
      {
        productId: 'terracotta-daybed',
        name: 'Shaan Hexa Outdoor Daybed',
        priceLabel: '₹24,900',
        oldPriceLabel: '₹29,500',
        image: '/showcase/prod-terracotta-daybed.png',
        xPercent: 51,
        yPercent: 57,
        cardLeftPercent: 34,
        cardTopPercent: 14,
      },
      {
        productId: 'woven-chair',
        name: 'Kiya Woven Lounge Chair',
        priceLabel: '₹9,500',
        oldPriceLabel: '₹11,900',
        image: '/showcase/prod-woven-chair.png',
        xPercent: 21,
        yPercent: 60,
        cardLeftPercent: 4,
        cardTopPercent: 44,
      },
      {
        productId: 'round-table',
        name: 'Kiya Wood & Wire Table',
        priceLabel: '₹16,000',
        oldPriceLabel: '₹18,500',
        image: '/showcase/prod-round-table.png',
        xPercent: 49,
        yPercent: 66,
        cardLeftPercent: 62,
        cardTopPercent: 62,
      },
    ],
  },
  living: {
    id: 'living',
    tabLabel: '02 Living Room Look',
    title: 'Architectural Living Studio',
    image: '/showcase/shop-look-living.jpg',
    alt: 'D-furn living room scene featuring the Serene Curve Modular Sofa, Kiya Wood & Wire Table, and Kiya Woven Accent Chair',
    items: [
      {
        productId: 'olive-sofa',
        name: 'Serene Curve Modular Sofa',
        priceLabel: '₹68,500',
        oldPriceLabel: '₹76,000',
        image: '/showcase/prod-olive-sofa.png',
        xPercent: 41,
        yPercent: 59,
        cardLeftPercent: 6,
        cardTopPercent: 16,
      },
      {
        productId: 'round-table',
        name: 'Kiya Wood & Wire Table',
        priceLabel: '₹16,000',
        oldPriceLabel: '₹18,500',
        image: '/showcase/prod-round-table.png',
        xPercent: 56,
        yPercent: 69,
        cardLeftPercent: 39,
        cardTopPercent: 64,
      },
      {
        productId: 'woven-chair',
        name: 'Kiya Woven Accent Chair',
        priceLabel: '₹9,500',
        oldPriceLabel: '₹11,900',
        image: '/showcase/prod-woven-chair.png',
        xPercent: 86,
        yPercent: 67,
        cardLeftPercent: 66,
        cardTopPercent: 28,
      },
    ],
  },
};

export const HERO_ENVIRONMENTS: HeroEnvironment[] = [
  {
    id: 'pavilion',
    thumbLabel: 'Pavilion',
    eyebrow: 'Indoor & Outdoor Architectural Collection',
    titleLine1: 'Your space.',
    titleLine2: 'Reinvented for life.',
    image: '/showcase/hero-showcase.jpg',
    alt: 'Sunlit architectural pavilion with D-furn modular olive sofa and round wood table',
    callouts: [
      {
        id: 'hero-sofa',
        part: 'Serene Curve Modular Sofa',
        detail: '520 GSM olive boucle · From ₹68,500',
        x: 0.56,
        y: 0.57,
        dy: 1,
        productId: 'olive-sofa',
        actionLabel: 'Inspect sofa',
      },
      {
        id: 'hero-table',
        part: 'Kiya Wood & Wire Table',
        detail: '28mm solid acacia · flared steel cage · ₹16,000',
        x: 0.62,
        y: 0.72,
        productId: 'round-table',
        actionLabel: 'Inspect table',
      },
      {
        id: 'hero-arm',
        part: 'Curved Modular Joinery',
        detail: 'Kiln-dried hardwood chassis · zero-drift lock clips',
        x: 0.87,
        y: 0.63,
        productId: 'olive-sofa',
        actionLabel: 'Full specs',
      },
    ],
  },
  {
    id: 'outdoor',
    thumbLabel: 'Outdoor',
    eyebrow: 'All-Weather Terrace & Patio Series',
    titleLine1: 'Built for open skies.',
    titleLine2: 'Rigidity meets warmth.',
    image: '/showcase/shop-look-outdoor.jpg',
    alt: 'Sunlit courtyard terrace with D-furn terracotta hexagonal daybed and woven chairs',
    callouts: [
      {
        id: 'hero-daybed',
        part: 'Shaan Hexa Outdoor Daybed',
        detail: '2.0mm TIG-welded aluminum · quick-dry foam · ₹24,900',
        x: 0.51,
        y: 0.57,
        dy: 1,
        productId: 'terracotta-daybed',
        actionLabel: 'Inspect daybed',
      },
      {
        id: 'hero-chair',
        part: 'Kiya Woven Lounge Chair',
        detail: 'UV2000+ braided wicker · powder-coated steel · ₹9,500',
        x: 0.21,
        y: 0.60,
        productId: 'woven-chair',
        actionLabel: 'Inspect chair',
      },
      {
        id: 'hero-outtable',
        part: 'Kiya Wood & Wire Table',
        detail: 'Sealed acacia top · coastal-grade finish · ₹16,000',
        x: 0.49,
        y: 0.66,
        productId: 'round-table',
        actionLabel: 'Inspect table',
      },
    ],
  },
  {
    id: 'living',
    thumbLabel: 'Living',
    eyebrow: 'Modular Living Room Architecture',
    titleLine1: 'Sculpted comfort.',
    titleLine2: 'Tailored to your floorplan.',
    image: '/showcase/shop-look-living.jpg',
    alt: 'Warm plaster living room with D-furn curved modular sofa and accent table',
    callouts: [
      {
        id: 'hero-liv-sofa',
        part: 'Serene Curve Modular Sofa',
        detail: '3-module curved lounge · stain-shield weave · ₹68,500',
        x: 0.41,
        y: 0.59,
        dy: 1,
        productId: 'olive-sofa',
        actionLabel: 'Inspect sofa',
      },
      {
        id: 'hero-liv-table',
        part: 'Kiya Wood & Wire Table',
        detail: 'Solid acacia · steel wire drum base · ₹16,000',
        x: 0.56,
        y: 0.69,
        productId: 'round-table',
        actionLabel: 'Inspect table',
      },
      {
        id: 'hero-liv-chair',
        part: 'Kiya Woven Accent Chair',
        detail: 'Natural cane silhouette · quick-dry cushion · ₹9,500',
        x: 0.86,
        y: 0.67,
        productId: 'woven-chair',
        actionLabel: 'Inspect chair',
      },
    ],
  },
];

export const STONE_BACKDROP_STYLE = {
  background:
    'radial-gradient(ellipse at 72% 15%, rgba(255,255,255,0.88) 0%, rgba(244,243,237,0.72) 48%, rgba(229,226,219,0.85) 100%), repeating-linear-gradient(128deg, rgba(255,255,255,0.5) 0px, rgba(255,255,255,0.5) 75px, rgba(0,0,0,0.04) 75px, rgba(0,0,0,0.04) 140px)',
} as const;

export function filterShowcaseProducts(
  products: ShowcaseProduct[],
  query: string
): ShowcaseProduct[] {
  const q = query.trim().toLowerCase();
  if (!q) return products;
  return products.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.materials.toLowerCase().includes(q) ||
      p.tagline.toLowerCase().includes(q)
  );
}

export const EN_HI_COPY = {
  EN: {
    hours: 'Mon - Sat 9:30 - 19:00 IST',
    contactForm: 'Contact Form',
    whatsapp: 'WhatsApp',
    taglineLine1: 'Your space.',
    taglineLine2: 'Reinvented.',
    keepInTouch: "Let's Keep in Touch",
    newsletterSub:
      'Sign up and get lookbooks, trade swatches, and 10% off your first modular order.',
    emailPlaceholder: 'Enter your email',
    newsletterAria: 'Newsletter email address',
    replayTransition: 'Replay Video Slide-Up Transition',
    replayIntro: 'Replay Factory Intro',
    toastAgreeError: 'Please agree to the Terms of service and Privacy policy.',
    toastSubscribeSuccess: 'Subscribed! Your 10% welcome & catalog code is on the way.',
    signUp: 'Sign Up',
    agreePrefix: 'I agree to the',
    terms: 'Terms of service',
    andWord: 'and',
    privacy: 'Privacy policy',
    linksLeft: [
      { label: 'About', href: '/showcase#sec-products' },
      { label: 'Catalogue', href: '/showcase/products' },
      { label: 'FAQs', href: '/showcase#sec-rigidity' },
      { label: 'Shipping & Warranty', href: '/showcase#sec-rigidity' },
      { label: 'Terms of service', href: '/privacy' },
      { label: 'Privacy policy', href: '/privacy' },
    ],
    linksRight: [
      { label: "D'furn for Business", href: '/login' },
      { label: 'Hospitality Projects', href: '/showcase#sec-shop-look' },
      { label: 'Architects & Trade', href: '/showcase#sec-shop-look' },
      { label: 'Custom Project', href: '/showcase/products' },
      { label: 'Press Info', href: '/showcase#sec-footer' },
    ],
  },
  HI: {
    hours: 'सोम - शनि 9:30 - 19:00 IST',
    contactForm: 'संपर्क फ़ॉर्म',
    whatsapp: 'व्हाट्सएप',
    taglineLine1: 'आपका स्थान।',
    taglineLine2: 'नए रूप में।',
    keepInTouch: 'संपर्क में रहें',
    newsletterSub:
      'लुकबुक, ट्रेड स्वैच और पहले मॉड्यूलर ऑर्डर पर 10% छूट के लिए साइन अप करें।',
    emailPlaceholder: 'अपना ईमेल दर्ज करें',
    newsletterAria: 'न्यूज़लेटर ईमेल पता',
    replayTransition: 'स्लाइड-अप ट्रांज़िशन फिर देखें',
    replayIntro: 'फ़ैक्टरी इंट्रो फिर देखें',
    toastAgreeError: 'कृपया सेवा की शर्तों और गोपनीयता नीति से सहमत हों।',
    toastSubscribeSuccess: 'सब्सक्राइब हो गया! आपका 10% स्वागत और कैटलॉग कोड भेजा जा रहा है।',
    signUp: 'साइन अप',
    agreePrefix: 'मैं सहमत हूँ',
    terms: 'सेवा की शर्तें',
    andWord: 'और',
    privacy: 'गोपनीयता नीति',
    linksLeft: [
      { label: 'हमारे बारे में', href: '/showcase#sec-products' },
      { label: 'कैटलॉग', href: '/showcase/products' },
      { label: 'सामान्य प्रश्न', href: '/showcase#sec-rigidity' },
      { label: 'शिपिंग व वारंटी', href: '/showcase#sec-rigidity' },
      { label: 'सेवा की शर्तें', href: '/privacy' },
      { label: 'गोपनीयता नीति', href: '/privacy' },
    ],
    linksRight: [
      { label: "डी'फ़र्न बिज़नेस", href: '/login' },
      { label: 'हॉस्पिटैलिटी प्रोजेक्ट्स', href: '/showcase#sec-shop-look' },
      { label: 'आर्किटेक्ट्स व ट्रेड', href: '/showcase#sec-shop-look' },
      { label: 'कस्टम प्रोजेक्ट', href: '/showcase/products' },
      { label: 'प्रेस जानकारी', href: '/showcase#sec-footer' },
    ],
  },
} as const;
