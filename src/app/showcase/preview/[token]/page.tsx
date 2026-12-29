import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { verifyD2cPreviewToken } from '@/lib/d2c/preview-token';
import { formatDimensionsLbh, parseSizesJson } from '@/lib/d2c/readiness';
import { ProductDetailClient } from '@/components/showcase/ProductDetailClient';
import type { StorefrontProduct } from '@/lib/d2c/storefront-service';
import type { FabricGalleryItem, MaterialFamily } from '@/components/showcase/d2cCatalogEnrichment';
import type { PrimaryCategorySlug } from '@/components/showcase/showcaseCategories';
import { D2C_MEDIA } from '@/components/showcase/d2cMediaManifest';

async function PreviewResolver({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const verified = verifyD2cPreviewToken(decodeURIComponent(token));
  if (!verified) notFound();

  const [p, shadesDb] = await Promise.all([
    prisma.d2cProduct.findUnique({
      where: { slug: verified.slug },
      include: {
        category: { include: { space: { select: { slug: true } } } },
        variants: { where: { isActive: true } },
        media: { orderBy: { sortOrder: 'asc' } },
      },
    }),
    prisma.d2cShade.findMany({
      select: { code: true, name: true, hex: true, swatchImageUrl: true, macroImageUrl: true, isHidden: true },
    }),
  ]);

  if (!p) notFound();

  const shadeByCode = new Map(shadesDb.map((s) => [s.code, s]));
  const parsedSizes = parseSizesJson(p.sizesJson);
  const previewVariants = p.variants.map((v) => ({
    variantKey: v.variantKey,
    sku: v.sku,
    sizeCode: v.sizeCode,
    sizeLabel: v.sizeLabel,
    shadeCode: v.shadeCode,
    shadeName: v.shadeName,
    isOwnFabric: v.isOwnFabric,
    mrpInr: Math.round((v.mrpPaise ?? 0) / 100),
    sellingInr: Math.round((v.sellingPaise ?? v.mrpPaise ?? 0) / 100),
    discountPct: v.discountPct,
    cutoutImageUrl: v.cutoutImageUrl,
  }));

  const sizes = parsedSizes.map((sz) => {
    const sizeVars = previewVariants.filter((v) => v.sizeCode === sz.code);
    const minVar = sizeVars.length
      ? sizeVars.reduce((best, cur) => (cur.sellingInr < best.sellingInr ? cur : best))
      : null;
    return {
      ...sz,
      startingSellingInr: minVar?.sellingInr ?? 0,
      startingMrpInr: minVar?.mrpInr ?? 0,
      discountPct: minVar?.discountPct ?? 0,
    };
  });

  const lowestPrice = previewVariants.length
    ? Math.min(...previewVariants.map((v) => v.sellingInr))
    : 0;
  const mainVar =
    previewVariants.find((v) => v.variantKey === p.mainVariantKey) ?? previewVariants[0];

  const offeredShades = p.offeredShadeCodes
    .map((c) => shadeByCode.get(c))
    .filter((s): s is NonNullable<typeof s> => Boolean(s && !s.isHidden));

  const matFamily = (p.materialFamily || 'Boucle') as MaterialFamily;
  const fabricGallery: FabricGalleryItem[] = offeredShades.map((sh) => {
    const matchVar = previewVariants.find((v) => v.shadeCode === sh.code && v.cutoutImageUrl);
    return {
      name: sh.name,
      family: matFamily,
      hex: sh.hex,
      image: matchVar?.cutoutImageUrl || sh.swatchImageUrl || mainVar?.cutoutImageUrl || '',
      macroImage: sh.macroImageUrl || sh.swatchImageUrl || D2C_MEDIA.custom.weaveDetail,
    };
  });

  const specsObj =
    p.specsValuesJson && typeof p.specsValuesJson === 'object'
      ? (p.specsValuesJson as Record<string, string>)
      : {};

  const previewProduct: StorefrontProduct = {
    dbId: p.id,
    id: p.slug,
    name: p.name,
    tagline: p.tagline,
    category: p.category.space.slug === 'outdoor' ? 'Outdoor' : 'Living',
    collectionCategory: p.category.name,
    kind: p.kind,
    hsnCode: p.hsnCode || p.category.hsnCode,
    allowExtendedFabricBooks: p.allowExtendedFabricBooks,
    priceLabel: lowestPrice > 0 ? `₹${lowestPrice.toLocaleString('en-IN')}` : '₹0',
    numericPrice: lowestPrice,
    image: mainVar?.cutoutImageUrl || fabricGallery[0]?.image || D2C_MEDIA.previewProducts.bedBoucle,
    photoScale: p.photoScale,
    sketchSrc: p.sketchUrl,
    dimensions: parsedSizes[0]
      ? formatDimensionsLbh(parsedSizes[0].lMm, parsedSizes[0].bMm, parsedSizes[0].hMm)
      : 'Custom sizing',
    materials: specsObj['Material Family'] || p.materialFamily,
    leadTime: p.leadTimeText,
    warranty: p.warrantyText,
    weatherRating: p.weatherRating,
    highlights: p.highlights,
    specs: Object.entries(specsObj).map(([label, value]) => ({ label, value })),
    swatches: fabricGallery.map((g) => ({ name: g.name, hex: g.hex, image: g.image })),
    callouts: Array.isArray(p.calloutsJson) ? (p.calloutsJson as never[]) : [],
    primaryCategories: [(p.category.space.slug || 'living') as PrimaryCategorySlug],
    rangeSlug: p.category.slug,
    rangeLabel: p.category.name,
    materialFamily: matFamily,
    swatchMacroImage: fabricGallery[0]?.macroImage || D2C_MEDIA.custom.weaveDetail,
    lifestyleImage: p.media[0]?.url || D2C_MEDIA.lifestyle.living,
    fabricGallery,
    isPreviewPricing: true,
    isBestseller: p.isBestseller,
    pairsWithIds: p.pairsWithSlugs,
    readyToDeliver: false,
    freeStockQty: 0,
    sizes,
    variants: previewVariants,
    offeredShadeCodes: offeredShades.map((s) => s.code),
    ownFabricSend: p.ownFabricSend,
    ownFabricCollect: p.ownFabricCollect,
    extraOptions: Array.isArray(p.extraOptionsJson) ? (p.extraOptionsJson as unknown[]) : [],
  };

  return (
    <div>
      <div className="bg-[#000000] text-white px-4 py-2.5 text-[12px] flex flex-wrap items-center justify-between gap-2 sticky top-0 z-50">
        <span>
          <strong>Staff Preview (24h link)</strong> · {p.name} ({p.isPaused ? 'Paused' : 'Draft / Live Check'})
        </span>
        <Link
          href={`/d2c/products/${p.slug}`}
          className="px-3 py-1 rounded-full bg-[#FF7700] text-white font-semibold"
        >
          Back to ERP Editor
        </Link>
      </div>
      <ProductDetailClient product={previewProduct} />
    </div>
  );
}

export default function ShowcaseStaffPreviewPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <PreviewResolver params={params} />
    </Suspense>
  );
}
