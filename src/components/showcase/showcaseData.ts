export type ShowcaseProductId =
  | 'olive-sofa'
  | 'terracotta-daybed'
  | 'woven-chair'
  | 'round-table';

export interface ProductSwatch {
  name: string;
  hex: string;
}

export interface ShowcaseProduct {
  id: ShowcaseProductId;
  name: string;
  category: 'Living' | 'Outdoor';
  priceLabel: string;
  numericPrice: number;
  image: string;
  dimensions: string;
  materials: string;
  swatches: ProductSwatch[];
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
}

export const SHOWCASE_PRODUCTS: ShowcaseProduct[] = [
  {
    id: 'olive-sofa',
    name: 'Serene Curve Modular Sofa',
    category: 'Living',
    priceLabel: 'From ₹68,500',
    numericPrice: 68500,
    image: '/showcase/prod-olive-sofa.png',
    dimensions: '295 × 145 × 76 cm (3-Module Curve)',
    materials: 'Kiln-Dried Hardwood Frame • Performance Bouclé',
    swatches: [
      { name: 'Moss Olive Bouclé', hex: '#737D61' },
      { name: 'Oatmeal Linen', hex: '#DDD6C9' },
      { name: 'Warm Terracotta', hex: '#B96449' },
      { name: 'Charcoal Weave', hex: '#383838' },
    ],
  },
  {
    id: 'terracotta-daybed',
    name: 'Shaan Hexa Outdoor Daybed',
    category: 'Outdoor',
    priceLabel: 'From ₹24,900',
    numericPrice: 24900,
    image: '/showcase/prod-terracotta-daybed.png',
    dimensions: '195 × 140 × 74 cm (Hexa Frame)',
    materials: 'TIG-Welded Powder-Coated Aluminum • Quick-Dry Cushion',
    swatches: [
      { name: 'Sienna Rust + Matte Black', hex: '#B45D43' },
      { name: 'Sandstone + Graphite', hex: '#D4C8B8' },
      { name: 'Sage Outdoor Weave', hex: '#78866B' },
      { name: 'Slate Grey', hex: '#63686E' },
    ],
  },
  {
    id: 'woven-chair',
    name: 'Kiya Woven Lounge Chair',
    category: 'Outdoor',
    priceLabel: 'From ₹9,500',
    numericPrice: 9500,
    image: '/showcase/prod-woven-chair.png',
    dimensions: '64 × 62 × 78 cm',
    materials: 'UV-Stabilized Braided Outdoor Wicker • Powder-Coated Legs',
    swatches: [
      { name: 'Natural Cane + Ice Blue', hex: '#C6A378' },
      { name: 'Forest Rope + Cream', hex: '#445848' },
      { name: 'Espresso Wicker', hex: '#5A4332' },
    ],
  },
  {
    id: 'round-table',
    name: 'Kiya Wood & Wire Table',
    category: 'Outdoor',
    priceLabel: 'From ₹16,000',
    numericPrice: 16000,
    image: '/showcase/prod-round-table.png',
    dimensions: '80 cm Dia × 46 cm H',
    materials: 'Treated Solid Acacia Top • Flared Steel Wire Base',
    swatches: [
      { name: 'Acacia Wood + Obsidian Wire', hex: '#9C6234' },
      { name: 'Smoked Walnut + Matte Black', hex: '#593A22' },
    ],
  },
];

export const RIGIDITY_POINTS: RigidityPoint[] = [
  {
    id: 0,
    badge: 'Point 01 • Structural Rigidity',
    title: 'TIG-Welded Powder-Coated Aluminum',
    description:
      '2.0mm thick architectural tubular aluminum frame with seamless corner welds and marine-grade powder coating — zero rust in monsoon or coastal climates.',
    xPercent: 41,
    yPercent: 64,
  },
  {
    id: 1,
    badge: 'Point 02 • Tensioned Support',
    title: 'UV-Stabilized Braided Outdoor Rope',
    description:
      'High-tensile polyolefin braided cord hand-tensioned around the chassis for ergonomic suspension and zero sag across 2,000+ sunlight hours.',
    xPercent: 71,
    yPercent: 72,
  },
  {
    id: 2,
    badge: 'Point 03 • All-Weather Comfort',
    title: 'Quick-Dry Performance Cushion Core',
    description:
      'Open-cell reticulated outdoor foam wrapped in water-repellent solution-dyed acrylic fabric with removable zippered covers.',
    xPercent: 66,
    yPercent: 38,
  },
];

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
        xPercent: 50,
        yPercent: 55,
        cardLeftPercent: 42,
        cardTopPercent: 22,
      },
      {
        productId: 'woven-chair',
        name: 'Kiya Woven Lounge Chair',
        priceLabel: '₹9,500',
        oldPriceLabel: '₹11,900',
        image: '/showcase/prod-woven-chair.png',
        xPercent: 20,
        yPercent: 64,
        cardLeftPercent: 8,
        cardTopPercent: 33,
      },
      {
        productId: 'round-table',
        name: 'Kiya Wood & Wire Table',
        priceLabel: '₹16,000',
        oldPriceLabel: '₹18,500',
        image: '/showcase/prod-round-table.png',
        xPercent: 49,
        yPercent: 74,
        cardLeftPercent: 54,
        cardTopPercent: 63,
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
        xPercent: 42,
        yPercent: 58,
        cardLeftPercent: 22,
        cardTopPercent: 24,
      },
      {
        productId: 'round-table',
        name: 'Kiya Wood & Wire Table',
        priceLabel: '₹16,000',
        oldPriceLabel: '₹18,500',
        image: '/showcase/prod-round-table.png',
        xPercent: 56,
        yPercent: 72,
        cardLeftPercent: 48,
        cardTopPercent: 42,
      },
      {
        productId: 'woven-chair',
        name: 'Kiya Woven Accent Chair',
        priceLabel: '₹9,500',
        oldPriceLabel: '₹11,900',
        image: '/showcase/prod-woven-chair.png',
        xPercent: 83,
        yPercent: 69,
        cardLeftPercent: 62,
        cardTopPercent: 32,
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
  },
  {
    id: 'outdoor',
    thumbLabel: 'Outdoor',
    eyebrow: 'All-Weather Terrace & Patio Series',
    titleLine1: 'Built for open skies.',
    titleLine2: 'Rigidity meets warmth.',
    image: '/showcase/shop-look-outdoor.jpg',
    alt: 'Sunlit courtyard terrace with D-furn terracotta hexagonal daybed and woven chairs',
  },
  {
    id: 'living',
    thumbLabel: 'Living',
    eyebrow: 'Modular Living Room Architecture',
    titleLine1: 'Sculpted comfort.',
    titleLine2: 'Tailored to your floorplan.',
    image: '/showcase/shop-look-living.jpg',
    alt: 'Warm plaster living room with D-furn curved modular sofa and accent table',
  },
];
