import { unstable_cache, revalidateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { cacheGetOrSet, cacheInvalidatePrefixes } from './cache';
import { evaluateProductReadiness, formatDimensionsLbh, parseSizesJson } from './readiness';
import { buildEffectiveProductSpecs } from './spec-helpers';
import { isVariantPriceVerified } from './pricing-engine';
import type { D2CProduct, FabricGalleryItem, MaterialFamily } from '@/components/showcase/d2cCatalogEnrichment';
import type { PrimaryCategoryMeta, PrimaryCategorySlug } from '@/components/showcase/showcaseCategories';
import { D2C_MEDIA } from '@/components/showcase/d2cMediaManifest';

export const D2C_CACHE_TAGS = {
  catalog: 'd2c-catalog',
  cms: 'd2c-cms',
  sets: 'd2c-sets',
} as const;

export type D2cCacheTagKey = keyof typeof D2C_CACHE_TAGS;

export function revalidateD2cTags(keys: D2cCacheTagKey[] = ['catalog', 'cms', 'sets']) {
  for (const key of keys) {
    revalidateTag(D2C_CACHE_TAGS[key], 'max');
  }
  void cacheInvalidatePrefixes(['d2c:']);
}

export interface StorefrontProduct extends D2CProduct {
  dbId: string;
  hsnCode: string;
  allowExtendedFabricBooks: boolean;
  readyToDeliver: boolean;
  freeStockQty: number;
  sizes: Array<{
    code: string;
    label: string;
    lMm: number;
    bMm: number;
    hMm: number;
    fabricMeters?: number;
    note?: string;
    startingSellingInr: number;
    startingMrpInr: number;
    discountPct: number;
  }>;
  variants: Array<{
    variantKey: string;
    sku: string;
    sizeCode: string;
    sizeLabel: string;
    shadeCode: string | null;
    shadeName: string;
    isOwnFabric: boolean;
    mrpInr: number;
    sellingInr: number;
    discountPct: number;
    cutoutImageUrl: string | null;
  }>;
  offeredShadeCodes: string[];
  ownFabricSend: boolean;
  ownFabricCollect: boolean;
  extraOptions: unknown[];
}

export interface StorefrontCatalogPayload {
  spaces: PrimaryCategoryMeta[];
  categories: Array<{
    id: string;
    slug: string;
    name: string;
    spaceSlug: string;
    hsnCode: string;
    isActive: boolean;
    showComingSoon: boolean;
    masterSpecs: unknown[];
  }>;
  products: StorefrontProduct[];
  fabricBooks: Array<{
    id: string;
    code: string;
    name: string;
    tier: string;
    tierSurchargeInr: number;
    materialFamily: string;
    martindale: string | null;
    composition: string | null;
    weatherSpec: string | null;
    careNote: string | null;
    indoorSafe: boolean;
    outdoorSafe: boolean;
    shades: Array<{
      code: string;
      name: string;
      hex: string;
      swatchImageUrl: string | null;
    }>;
  }>;
}

const VALID_SPACE_SLUGS = new Set<PrimaryCategorySlug>([
  'living',
  'bedroom',
  'outdoor',
  'work-from-home',
  'foyers',
]);

function toPrimarySpaceSlug(slug: string): PrimaryCategorySlug {
  return VALID_SPACE_SLUGS.has(slug as PrimaryCategorySlug)
    ? (slug as PrimaryCategorySlug)
    : 'living';
}

function toMaterialFamily(raw: string): MaterialFamily {
  const valid: MaterialFamily[] = ['Boucle', 'Outdoor Acrylic', 'Star Rope', 'Flat Wicker', 'Solid Timber'];
  return valid.includes(raw as MaterialFamily) ? (raw as MaterialFamily) : 'Boucle';
}

const loadCatalogInternal = unstable_cache(
  async (): Promise<StorefrontCatalogPayload> => {
    const [spacesDb, categoriesDb, productsDb, booksDb, shadesDb, stockSums] = await Promise.all([
      prisma.d2cSpace.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        include: {
          categories: {
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' },
          },
        },
      }),
      prisma.d2cCategory.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        include: { space: { select: { slug: true } } },
      }),
      prisma.d2cProduct.findMany({
        where: { isPaused: false },
        orderBy: [{ isBestseller: 'desc' }, { bestsellerRank: 'asc' }, { createdAt: 'asc' }],
        include: {
          category: { include: { space: { select: { slug: true } } } },
          variants: { where: { isActive: true } },
          media: { where: { approved: true }, orderBy: { sortOrder: 'asc' } },
        },
      }),
      prisma.d2cFabricBook.findMany({
        where: { isActive: true, code: { not: 'STUDIO' } },
        orderBy: { sortOrder: 'asc' },
        include: {
          shades: { where: { isHidden: false }, orderBy: { sortOrder: 'asc' } },
        },
      }),
      prisma.d2cShade.findMany({ select: { code: true, name: true, hex: true, swatchImageUrl: true, macroImageUrl: true, isHidden: true } }),
      prisma.d2cStockEntry.groupBy({
        by: ['productId'],
        _sum: { qty: true },
      }),
    ]);

    const shadeByCode = new Map(shadesDb.map((s) => [s.code, s]));
    const spaceSlugById = new Map(spacesDb.map((s) => [s.id, s.slug]));
    const stockByProduct = new Map(stockSums.map((s) => [s.productId, Math.max(0, s._sum.qty ?? 0)]));

    const spaces: PrimaryCategoryMeta[] = spacesDb.map((sp) => ({
      slug: toPrimarySpaceSlug(sp.slug),
      index: sp.indexLabel,
      title: sp.name,
      shortLabel: sp.name,
      eyebrow: sp.eyebrow,
      description: sp.description,
      heroEmptyImage: sp.heroEmptyImage || D2C_MEDIA.hero.living.empty,
      heroFurnishedImage: sp.heroFurnishedImage || D2C_MEDIA.hero.living.furnished,
      stripImage: sp.stripImage || D2C_MEDIA.categories.living,
      ranges: sp.categories.map((c) => ({
        slug: c.slug,
        label: c.name,
        previewImage: c.previewImage || sp.stripImage,
      })),
    }));

    const categories = categoriesDb.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      spaceSlug: c.space.slug,
      hsnCode: c.hsnCode,
      isActive: c.isActive,
      showComingSoon: c.showComingSoon,
      masterSpecs: Array.isArray(c.masterSpecsJson) ? (c.masterSpecsJson as unknown[]) : [],
    }));

    const products: StorefrontProduct[] = [];

    for (const p of productsDb) {
      if (!p.category.isActive || p.category.showComingSoon) continue;

      const report = evaluateProductReadiness(p, p.variants, shadesDb, p.category);
      if (report.state !== 'live') continue;

      const verifiedVariants = p.variants
        .filter((v) => report.activeSizeCodes.includes(v.sizeCode) && isVariantPriceVerified(v))
        .map((v) => ({
          variantKey: v.variantKey,
          sku: v.sku,
          sizeCode: v.sizeCode,
          sizeLabel: v.sizeLabel,
          shadeCode: v.shadeCode,
          shadeName: v.shadeName,
          isOwnFabric: v.isOwnFabric,
          mrpInr: Math.round((v.mrpPaise ?? 0) / 100),
          sellingInr: Math.round((v.sellingPaise ?? 0) / 100),
          discountPct: v.discountPct,
          cutoutImageUrl: v.cutoutImageUrl,
        }));

      if (verifiedVariants.length === 0) continue;

      const parsedSizes = parseSizesJson(p.sizesJson).filter((s) =>
        report.activeSizeCodes.includes(s.code)
      );
      const sizes = parsedSizes.map((sz) => {
        const sizeVars = verifiedVariants.filter((v) => v.sizeCode === sz.code);
        const minVar = sizeVars.reduce((best, cur) =>
          cur.sellingInr < best.sellingInr ? cur : best
        );
        return {
          ...sz,
          startingSellingInr: minVar.sellingInr,
          startingMrpInr: minVar.mrpInr,
          discountPct: minVar.discountPct,
        };
      });

      const lowestVariant = verifiedVariants.reduce((best, cur) =>
        cur.sellingInr < best.sellingInr ? cur : best
      );
      const mainVar =
        verifiedVariants.find((v) => v.variantKey === p.mainVariantKey) ?? lowestVariant;

      const offeredShades = p.offeredShadeCodes
        .map((code) => shadeByCode.get(code))
        .filter((s): s is NonNullable<typeof s> => Boolean(s && !s.isHidden));

      const matFamily = toMaterialFamily(p.materialFamily);
      const fabricGallery: FabricGalleryItem[] = offeredShades.map((sh) => {
        const matchVar = verifiedVariants.find((v) => v.shadeCode === sh.code && v.cutoutImageUrl);
        return {
          name: sh.name,
          family: matFamily,
          hex: sh.hex,
          image: matchVar?.cutoutImageUrl || sh.swatchImageUrl || mainVar.cutoutImageUrl || '',
          macroImage: sh.macroImageUrl || sh.swatchImageUrl || D2C_MEDIA.custom.weaveDetail,
        };
      });

      const primaryCategories = Array.from(
        new Set<PrimaryCategorySlug>([
          toPrimarySpaceSlug(p.category.space.slug),
          ...p.secondarySpaceIds
            .map((id) => spaceSlugById.get(id))
            .filter((s): s is string => Boolean(s))
            .map(toPrimarySpaceSlug),
        ])
      );

      const firstDim = sizes[0]
        ? formatDimensionsLbh(sizes[0].lMm, sizes[0].bMm, sizes[0].hMm)
        : 'Custom sizing';
      const specsObj =
        p.specsValuesJson && typeof p.specsValuesJson === 'object'
          ? (p.specsValuesJson as Record<string, string>)
          : {};
      const specs = buildEffectiveProductSpecs({
        masterSpecsJson: p.category.masterSpecsJson,
        specsValuesJson: p.specsValuesJson,
        hiddenSpecs: p.hiddenSpecs,
        extraSpecsJson: p.extraSpecsJson,
      });
      const freeStockQty = stockByProduct.get(p.id) ?? 0;

      products.push({
        dbId: p.id,
        id: p.slug,
        name: p.name,
        tagline: p.tagline,
        category: p.category.space.slug === 'outdoor' ? 'Outdoor' : 'Living',
        collectionCategory: p.category.name,
        kind: p.kind,
        hsnCode: p.hsnCode || p.category.hsnCode,
        allowExtendedFabricBooks: p.allowExtendedFabricBooks,
        priceLabel: `₹${lowestVariant.sellingInr.toLocaleString('en-IN')}`,
        numericPrice: lowestVariant.sellingInr,
        image: mainVar.cutoutImageUrl || fabricGallery[0]?.image || D2C_MEDIA.previewProducts.bedBoucle,
        photoScale: p.photoScale,
        sketchSrc: p.sketchUrl,
        dimensions: firstDim,
        materials: specsObj['Material Family'] || p.materialFamily,
        leadTime: p.leadTimeText,
        warranty: p.warrantyText,
        weatherRating: p.weatherRating,
        highlights: p.highlights,
        specs,
        swatches: fabricGallery.map((g) => ({ name: g.name, hex: g.hex, image: g.image })),
        callouts: Array.isArray(p.calloutsJson) ? (p.calloutsJson as never[]) : [],
        primaryCategories,
        rangeSlug: p.category.slug,
        rangeLabel: p.category.name,
        materialFamily: matFamily,
        swatchMacroImage: fabricGallery[0]?.macroImage || D2C_MEDIA.custom.weaveDetail,
        lifestyleImage: p.media[0]?.url || D2C_MEDIA.lifestyle.living,
        fabricGallery,
        isPreviewPricing: p.isPreviewPricing,
        isBestseller: p.isBestseller,
        pairsWithIds: p.pairsWithSlugs,
        readyToDeliver: freeStockQty > 0,
        freeStockQty,
        sizes,
        variants: verifiedVariants,
        offeredShadeCodes: offeredShades.map((s) => s.code),
        ownFabricSend: p.ownFabricSend,
        ownFabricCollect: p.ownFabricCollect,
        extraOptions: Array.isArray(p.extraOptionsJson) ? (p.extraOptionsJson as unknown[]) : [],
      });
    }

    const fabricBooks = booksDb.map((b) => ({
      id: b.id,
      code: b.code,
      name: b.name,
      tier: b.tier,
      tierSurchargeInr: Math.round(b.tierSurchargePaise / 100),
      materialFamily: b.materialFamily,
      martindale: b.martindale,
      composition: b.composition,
      weatherSpec: b.weatherSpec,
      careNote: b.careNote,
      indoorSafe: b.indoorSafe,
      outdoorSafe: b.outdoorSafe,
      shades: b.shades.map((s) => ({
        code: s.code,
        name: s.name,
        hex: s.hex,
        swatchImageUrl: s.swatchImageUrl,
      })),
    }));

    return { spaces, categories, products, fabricBooks };
  },
  ['d2c-storefront-catalog-v1'],
  { tags: [D2C_CACHE_TAGS.catalog], revalidate: 300 }
);

export async function getCachedCatalog(): Promise<StorefrontCatalogPayload> {
  return cacheGetOrSet('d2c:catalog:v1', 300, () => loadCatalogInternal());
}

const loadCmsInternal = unstable_cache(
  async () => {
    const [config, sections, policies] = await Promise.all([
      prisma.d2cSiteConfig.findUnique({ where: { id: 'default' } }),
      prisma.d2cPageSection.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
      prisma.d2cPolicyPage.findMany({ where: { isPublished: true } }),
    ]);
    return { config, sections, policies };
  },
  ['d2c-storefront-cms-v1'],
  { tags: [D2C_CACHE_TAGS.cms], revalidate: 300 }
);

export async function getCachedCms() {
  return cacheGetOrSet('d2c:cms:v1', 300, () => loadCmsInternal());
}

const loadSetsInternal = unstable_cache(
  async () => {
    const sets = await prisma.d2cBundleSet.findMany({
      where: { active: true },
      orderBy: { createdAt: 'desc' },
    });
    return sets;
  },
  ['d2c-storefront-sets-v1'],
  { tags: [D2C_CACHE_TAGS.sets], revalidate: 300 }
);

export async function getCachedSets() {
  return cacheGetOrSet('d2c:sets:v1', 300, () => loadSetsInternal());
}
