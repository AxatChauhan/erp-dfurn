import {
  D2C_PRODUCTS,
  type D2CProduct,
} from '@/components/showcase/d2cCatalogEnrichment';
import {
  D2C_PRIMARY_CATEGORIES,
  type PrimaryCategoryMeta,
  type PrimaryCategorySlug,
} from '@/components/showcase/showcaseCategories';
import {
  D2C_SHOWCASE_SETS,
  SHOWCASE_SET_DISCOUNT_RATE,
  type ResolvedShowcaseSet,
  type ResolvedShowcaseSetPiece,
} from '@/components/showcase/showcaseSets';
import type { StorefrontProduct } from './storefront-service';

export interface ShowcaseCmsSectionDto {
  id: string;
  pageKey: string;
  sectionKey: string;
  title: string;
  subtitle: string;
  payload: Record<string, unknown>;
}

export interface ShowcaseSiteConfigDto {
  brandName: string;
  tagline: string;
  whatsappNumber: string;
  supportPhone: string;
  supportEmail: string;
  sellerLegalName: string;
  sellerGstin: string;
  sellerCin: string;
  sellerStateCode: string;
  sellerAddress: string;
  grievanceOfficerName: string;
  grievanceOfficerEmail: string;
  grievanceOfficerPhone: string;
  announcementText: string;
  announcementHref: string;
  announcementActive: boolean;
  defaultSeoTitle: string;
  defaultSeoDescription: string;
  ogImageUrl: string | null;
  ga4Id: string | null;
  metaPixelId: string | null;
  freeShippingThresholdInr: number;
  installLeadDays: number;
  installTimeSlots: string[];
}

export interface ShowcasePolicyDto {
  slug: string;
  title: string;
  contentMarkdown: string;
  seoTitle: string | null;
  seoDescription: string | null;
}

export interface ShowcaseCmsBootstrap {
  config: ShowcaseSiteConfigDto | null;
  sections: ShowcaseCmsSectionDto[];
  policies: ShowcasePolicyDto[];
}

export interface RawBundleSetRecord {
  id: string;
  slug: string;
  name: string;
  eyebrow: string;
  tagline: string;
  about: string;
  categorySlug: string;
  roomFootprint: string;
  leadTime: string;
  warranty: string;
  highlights: string[];
  piecesJson: unknown;
  discountType: string;
  discountPct: number | null;
  discountOffPaise: number | null;
  active: boolean;
  fromDay: string | null;
  toDay: string | null;
  posterUrl: string | null;
  squareUrl: string | null;
  galleryUrls: string[];
  posterAlt: string;
}

interface RawPieceEntry {
  productId?: string;
  slug?: string;
  sizeCode?: string;
  shadeCode?: string;
  qty?: number;
  quantity?: number;
  roleLabel?: string;
  hotspot?: { x: number; y: number; dx?: number; dy?: number };
}

function isWithinDateWindow(
  fromDay: string | null,
  toDay: string | null,
  referenceDay?: string
): boolean {
  if (!referenceDay || (!fromDay && !toDay)) return true;
  if (fromDay && referenceDay < fromDay) return false;
  if (toDay && referenceDay > toDay) return false;
  return true;
}

export function hydrateShowcaseSets(
  rawSets: RawBundleSetRecord[],
  products: (D2CProduct | StorefrontProduct)[] = D2C_PRODUCTS,
  spaces: PrimaryCategoryMeta[] = D2C_PRIMARY_CATEGORIES,
  referenceDay?: string
): ResolvedShowcaseSet[] {
  if (!rawSets || rawSets.length === 0) {
    return D2C_SHOWCASE_SETS;
  }

  const productBySlug = new Map<string, D2CProduct | StorefrontProduct>();
  const productByDbId = new Map<string, D2CProduct | StorefrontProduct>();
  for (const p of products) {
    productBySlug.set(p.id, p);
    if ('dbId' in p && p.dbId) {
      productByDbId.set(p.dbId, p);
    }
  }

  const spaceBySlug = new Map(spaces.map((s) => [s.slug, s]));
  const staticFallbackBySlug = new Map(D2C_SHOWCASE_SETS.map((s) => [s.slug, s]));
  const resolved: ResolvedShowcaseSet[] = [];

  for (const raw of rawSets) {
    if (!raw.active || !isWithinDateWindow(raw.fromDay, raw.toDay, referenceDay)) continue;

    const piecesArray = Array.isArray(raw.piecesJson)
      ? (raw.piecesJson as RawPieceEntry[])
      : [];

    const resolvedPieces: ResolvedShowcaseSetPiece[] = [];
    let valid = true;

    for (let idx = 0; idx < piecesArray.length; idx++) {
      const piece = piecesArray[idx];
      const slugOrId = piece.slug || piece.productId || '';
      const product =
        productBySlug.get(slugOrId) ??
        productByDbId.get(piece.productId ?? '') ??
        undefined;
      if (!product) {
        valid = false;
        break;
      }

      const qty = Math.max(1, Number(piece.qty ?? piece.quantity ?? 1) || 1);
      let defaultSwatchIndex = 0;
      const offered =
        'offeredShadeCodes' in product && Array.isArray((product as StorefrontProduct).offeredShadeCodes)
          ? (product as StorefrontProduct).offeredShadeCodes
          : [];
      if (piece.shadeCode && offered.length > 0) {
        const shadeIdx = offered.indexOf(piece.shadeCode);
        if (shadeIdx >= 0) defaultSwatchIndex = shadeIdx;
      }

      const staticSet = staticFallbackBySlug.get(raw.slug);
      const staticPiece = staticSet?.resolvedPieces.find((sp) => sp.productId === product.id);
      const clampDir = (v: number | undefined): -1 | 1 | undefined =>
        v === undefined ? undefined : v >= 0 ? 1 : -1;

      resolvedPieces.push({
        productId: product.id,
        product,
        quantity: qty,
        defaultSwatchIndex,
        roleLabel: piece.roleLabel || staticPiece?.roleLabel || `Piece ${idx + 1}`,
        hotspot: piece.hotspot
          ? {
              x: piece.hotspot.x,
              y: piece.hotspot.y,
              dx: clampDir(piece.hotspot.dx),
              dy: clampDir(piece.hotspot.dy),
            }
          : staticPiece?.hotspot ?? { x: 25 + idx * 20, y: 55 },
      });
    }

    if (!valid || resolvedPieces.length === 0) {
      const fb = staticFallbackBySlug.get(raw.slug);
      if (fb) resolved.push(fb);
      continue;
    }

    const individualTotal = resolvedPieces.reduce(
      (sum, p) => sum + p.product.numericPrice * p.quantity,
      0
    );
    const totalUnits = resolvedPieces.reduce((sum, p) => sum + p.quantity, 0);

    let discountAmount = 0;
    let discountPct = Math.round(SHOWCASE_SET_DISCOUNT_RATE * 100);
    if (raw.discountType === 'flat' && (raw.discountOffPaise ?? 0) > 0) {
      discountAmount = Math.min(individualTotal, Math.round((raw.discountOffPaise ?? 0) / 100));
      discountPct =
        individualTotal > 0 ? Math.round((discountAmount / individualTotal) * 100) : 0;
    } else {
      discountPct = raw.discountPct ?? Math.round(SHOWCASE_SET_DISCOUNT_RATE * 100);
      discountAmount = Math.round((individualTotal * discountPct) / 100);
    }

    const setPrice = Math.max(0, individualTotal - discountAmount);
    const staticMatch = staticFallbackBySlug.get(raw.slug);
    const cat = spaceBySlug.get(raw.categorySlug as PrimaryCategorySlug);

    resolved.push({
      id: raw.id || raw.slug,
      slug: raw.slug,
      name: raw.name,
      eyebrow: raw.eyebrow || 'Curated Room Set',
      tagline: raw.tagline,
      categorySlug: (cat?.slug ?? 'living') as PrimaryCategorySlug,
      roomFootprint: raw.roomFootprint,
      leadTime: raw.leadTime,
      warranty: raw.warranty,
      highlights: raw.highlights,
      heroImage:
        staticMatch?.heroImage || raw.posterUrl || resolvedPieces[0].product.lifestyleImage,
      roomBgImage: staticMatch?.roomBgImage,
      productsLayerImage:
        staticMatch?.productsLayerImage || `/showcase/d2c/sets/${raw.slug}-products.png`,
      segmentsImage: staticMatch?.segmentsImage,
      pieceVariantLayers: staticMatch?.pieceVariantLayers,
      pieces: resolvedPieces.map((rp) => ({
        productId: rp.productId,
        quantity: rp.quantity,
        defaultSwatchIndex: rp.defaultSwatchIndex,
        roleLabel: rp.roleLabel,
        hotspot: rp.hotspot,
      })),
      categoryTitle: cat?.title ?? raw.categorySlug,
      categoryIndex: cat?.index ?? '01',
      resolvedPieces,
      pricing: {
        individualTotal,
        discountPct,
        discountAmount,
        setPrice,
        totalUnits,
      },
    });
  }

  return resolved.length > 0 ? resolved : D2C_SHOWCASE_SETS;
}

export function serializeCmsBootstrap(raw: {
  config: {
    brandName: string;
    tagline: string;
    whatsappNumber: string;
    supportPhone: string;
    supportEmail: string;
    sellerLegalName: string;
    sellerGstin: string;
    sellerCin: string;
    sellerStateCode: string;
    sellerAddress: string;
    grievanceOfficerName: string;
    grievanceOfficerEmail: string;
    grievanceOfficerPhone: string;
    announcementText: string;
    announcementHref: string;
    announcementActive: boolean;
    defaultSeoTitle: string;
    defaultSeoDescription: string;
    ogImageUrl: string | null;
    ga4Id: string | null;
    metaPixelId: string | null;
    freeShippingThresholdPaise: number;
    installLeadDays: number;
    installTimeSlots: string[];
  } | null;
  sections: Array<{
    id: string;
    pageKey: string;
    sectionKey: string;
    title: string;
    subtitle: string;
    payloadJson: unknown;
  }>;
  policies: Array<{
    slug: string;
    title: string;
    contentMarkdown: string;
    seoTitle: string | null;
    seoDescription: string | null;
  }>;
}): ShowcaseCmsBootstrap {
  return {
    config: raw.config
      ? {
          brandName: raw.config.brandName,
          tagline: raw.config.tagline,
          whatsappNumber: raw.config.whatsappNumber,
          supportPhone: raw.config.supportPhone,
          supportEmail: raw.config.supportEmail,
          sellerLegalName: raw.config.sellerLegalName,
          sellerGstin: raw.config.sellerGstin,
          sellerCin: raw.config.sellerCin,
          sellerStateCode: raw.config.sellerStateCode,
          sellerAddress: raw.config.sellerAddress,
          grievanceOfficerName: raw.config.grievanceOfficerName,
          grievanceOfficerEmail: raw.config.grievanceOfficerEmail,
          grievanceOfficerPhone: raw.config.grievanceOfficerPhone,
          announcementText: raw.config.announcementText,
          announcementHref: raw.config.announcementHref,
          announcementActive: raw.config.announcementActive,
          defaultSeoTitle: raw.config.defaultSeoTitle,
          defaultSeoDescription: raw.config.defaultSeoDescription,
          ogImageUrl: raw.config.ogImageUrl,
          ga4Id: raw.config.ga4Id,
          metaPixelId: raw.config.metaPixelId,
          freeShippingThresholdInr: Math.round(
            (raw.config.freeShippingThresholdPaise ?? 5000000) / 100
          ),
          installLeadDays: raw.config.installLeadDays,
          installTimeSlots: raw.config.installTimeSlots,
        }
      : null,
    sections: raw.sections.map((s) => ({
      id: s.id,
      pageKey: s.pageKey,
      sectionKey: s.sectionKey,
      title: s.title,
      subtitle: s.subtitle,
      payload:
        s.payloadJson && typeof s.payloadJson === 'object' && !Array.isArray(s.payloadJson)
          ? (s.payloadJson as Record<string, unknown>)
          : {},
    })),
    policies: raw.policies.map((p) => ({
      slug: p.slug,
      title: p.title,
      contentMarkdown: p.contentMarkdown,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
    })),
  };
}
