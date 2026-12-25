import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { D2C_PRODUCTS } from '../src/components/showcase/d2cCatalogEnrichment';
import { D2C_PRIMARY_CATEGORIES } from '../src/components/showcase/showcaseCategories';
import { D2C_SHOWCASE_SETS } from '../src/components/showcase/showcaseSets';
import { D2C_MEDIA } from '../src/components/showcase/d2cMediaManifest';
import { resolveProductSizes } from '../src/components/showcase/d2cHybridEngine';
import { INDIA_CITY_SUGGESTIONS } from '../src/components/showcase/quotePricing';

const prisma = new PrismaClient();

function truncateSeoTitle(raw: string): string {
  const clean = raw.replaceAll('\u2014', '·').trim();
  if (clean.length <= 50) return clean;
  return `${clean.slice(0, 47).trim()}...`;
}

function buildSeoDescription(name: string, tagline: string, materials: string): string {
  let desc = `${name} crafted to order in India. ${tagline} ${materials}. 5-year structural warranty & delivery.`
    .replaceAll('\u2014', '·')
    .replace(/\s+/g, ' ')
    .trim();
  if (desc.length < 120) {
    desc = `${desc} Custom L x B x H mm sizing and performance upholstery options available direct from D'furn workshop.`;
  }
  if (desc.length > 160) {
    desc = `${desc.slice(0, 157).trim()}...`;
  }
  return desc;
}

function inferHsnForRange(rangeSlug: string): string {
  if (
    rangeSlug.includes('sofa') ||
    rangeSlug.includes('chair') ||
    rangeSlug.includes('lounger') ||
    rangeSlug.includes('swing') ||
    rangeSlug.includes('bench') ||
    rangeSlug.includes('pouf')
  ) {
    return '9401';
  }
  return '9403';
}

function sanitizeShadeCode(prefix: string, idx: number): string {
  return `${prefix.toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 20)}-S${String(idx + 1).padStart(2, '0')}`;
}

async function main() {
  console.log('Seeding D2C Storefront & Admin domain...');

  const adminUser = await prisma.user.findFirst({
    where: { role: 'SUPER_ADMIN' },
    select: { id: true, name: true },
  });
  const checkerId = adminUser?.id ?? 'seed-checker';
  const checkerName = adminUser?.name ?? 'System Seed';

  // 1. Site Config
  await prisma.d2cSiteConfig.upsert({
    where: { id: 'default' },
    create: {
      id: 'default',
      brandName: "d'furn",
      tagline: 'Architectural Living & Outdoor Furniture',
      sellerLegalName: "D'furn Modular Systems",
      sellerStateCode: '24',
      sellerAddress: 'Ahmedabad & Pithampur Workshop, Gujarat / MP, India',
      freeShippingThresholdPaise: 5000000,
      perSlotCapacity: 2,
      installLeadDays: 14,
      installTimeSlots: ['10:00 AM to 1:00 PM', '2:00 PM to 5:00 PM'],
      defaultSeoTitle: "D'furn · Architectural Furniture Crafted in India",
      defaultSeoDescription:
        'Modular sofas, beds, outdoor lounges, workspace and foyer furniture made to order in India.',
    },
    update: {},
  });

  // 2. Spaces & Categories (Ranges)
  const spaceIdBySlug = new Map<string, string>();
  const categoryIdBySlug = new Map<string, string>();

  for (let sIdx = 0; sIdx < D2C_PRIMARY_CATEGORIES.length; sIdx++) {
    const sp = D2C_PRIMARY_CATEGORIES[sIdx];
    const space = await prisma.d2cSpace.upsert({
      where: { slug: sp.slug },
      create: {
        slug: sp.slug,
        name: sp.title,
        indexLabel: sp.index,
        eyebrow: sp.eyebrow,
        description: sp.description,
        heroEmptyImage: sp.heroEmptyImage,
        heroFurnishedImage: sp.heroFurnishedImage,
        stripImage: sp.stripImage,
        sortOrder: sIdx,
        isActive: true,
      },
      update: {
        name: sp.title,
        indexLabel: sp.index,
        eyebrow: sp.eyebrow,
        description: sp.description,
        heroEmptyImage: sp.heroEmptyImage,
        heroFurnishedImage: sp.heroFurnishedImage,
        stripImage: sp.stripImage,
        sortOrder: sIdx,
      },
    });
    spaceIdBySlug.set(sp.slug, space.id);

    for (let rIdx = 0; rIdx < sp.ranges.length; rIdx++) {
      const rg = sp.ranges[rIdx];
      // Swings appears under both living and outdoor in showcaseCategories; keep first primary owner
      if (categoryIdBySlug.has(rg.slug)) continue;
      const cat = await prisma.d2cCategory.upsert({
        where: { slug: rg.slug },
        create: {
          spaceId: space.id,
          slug: rg.slug,
          name: rg.label,
          tagline: sp.eyebrow,
          description: sp.description,
          previewImage: rg.previewImage ?? sp.stripImage,
          sceneType: sp.slug === 'outdoor' ? 'sun' : sp.slug === 'work-from-home' ? 'rise' : 'day',
          hsnCode: inferHsnForRange(rg.slug),
          sortOrder: rIdx,
          isActive: true,
          showComingSoon: false,
          masterSpecsJson: [
            { name: 'Warranty', kind: 'fixed', source: 'values', value: '5-Year Structural Warranty' },
            { name: 'Origin', kind: 'fixed', source: 'values', value: 'Crafted in India' },
          ],
          collectRegionsJson: [{ name: 'Ahmedabad & Gandhinagar', pincodes: ['380', '382'] }],
        },
        update: {
          name: rg.label,
          previewImage: rg.previewImage ?? sp.stripImage,
        },
      });
      categoryIdBySlug.set(rg.slug, cat.id);
    }
  }

  // 3. Master Fabric Books & 398 Shades
  const catJsonPath = path.join(__dirname, 'data', 'fabric-catalogue.json');
  const priceListPath = path.join(__dirname, 'data', 'fabric-price-list.json');
  const catData = JSON.parse(fs.readFileSync(catJsonPath, 'utf8')) as {
    catalogues: Array<{
      id: string;
      supplier?: string;
      type: string;
      tier: string;
      texture?: string;
      composition?: string;
      martindale?: string;
      care?: string[];
      priceItem?: string | null;
      shades: Array<{
        code: string;
        name: string;
        hex: string;
        print?: boolean;
        visible?: boolean;
      }>;
    }>;
  };
  const priceList = JSON.parse(fs.readFileSync(priceListPath, 'utf8')) as {
    items: Array<{ item: string; b2b: number; mrp: number; oldRate?: number | null }>;
  };
  const priceByItem = new Map(priceList.items.map((i) => [i.item, i]));

  const tierMap: Record<string, { label: string; surchargePaise: number }> = {
    standard: { label: 'Standard', surchargePaise: 0 },
    'semi-premium': { label: 'Premium', surchargePaise: 350000 },
    premium: { label: 'Ultra Premium', surchargePaise: 650000 },
  };

  for (let bIdx = 0; bIdx < catData.catalogues.length; bIdx++) {
    const rawBook = catData.catalogues[bIdx];
    const pr = rawBook.priceItem ? priceByItem.get(rawBook.priceItem) : undefined;
    const tierInfo = tierMap[rawBook.tier] ?? { label: 'Standard', surchargePaise: 0 };

    const book = await prisma.d2cFabricBook.upsert({
      where: { code: rawBook.id },
      create: {
        code: rawBook.id,
        name: rawBook.id.charAt(0) + rawBook.id.slice(1).toLowerCase(),
        tier: tierInfo.label,
        tierSurchargePaise: tierInfo.surchargePaise,
        materialFamily: rawBook.type === 'outdoor-rope' ? 'Star Rope' : rawBook.type === 'outdoor' ? 'Outdoor Acrylic' : 'Boucle',
        cardCategory: 'fabric',
        supplierName: rawBook.supplier ?? null,
        martindale: rawBook.martindale ?? null,
        composition: rawBook.composition ?? null,
        careNote: rawBook.care?.join(' · ') ?? null,
        indoorSafe: rawBook.type !== 'outdoor' && rawBook.type !== 'outdoor-rope',
        outdoorSafe: rawBook.type === 'outdoor' || rawBook.type === 'outdoor-rope',
        b2bRateInr: pr?.b2b ?? 0,
        mrpRateInr: pr?.mrp ?? 0,
        oldRateInr: pr?.oldRate ?? null,
        isActive: true,
        sortOrder: bIdx,
      },
      update: {},
    });

    const shadeRows = rawBook.shades.map((sh, shIdx) => ({
      fabricBookId: book.id,
      code: sh.code,
      name: sh.name,
      hex: sh.hex || '#888888',
      swatchImageUrl: `/showcase/fabric-swatches/${sh.code}.jpg`,
      isTwoTone: Boolean(sh.print),
      isHidden: sh.visible === false,
      sortOrder: shIdx,
    }));
    if (shadeRows.length > 0) {
      await prisma.d2cShade.createMany({ data: shadeRows, skipDuplicates: true });
    }
  }

  // Ensure a Studio Swatches book exists for product-specific studio finishes
  const studioBook = await prisma.d2cFabricBook.upsert({
    where: { code: 'STUDIO' },
    create: {
      code: 'STUDIO',
      name: 'Studio Signature Finishes',
      tier: 'Standard',
      tierSurchargePaise: 0,
      materialFamily: 'Boucle',
      cardCategory: 'fabric',
      indoorSafe: true,
      outdoorSafe: true,
      isActive: true,
      sortOrder: 99,
    },
    update: {},
  });

  // 4. Products, Variants & Media Assets
  let productCount = 0;
  const bestsellerRanks: Record<string, number> = {
    'olive-sofa': 1,
    'terracotta-daybed': 2,
    'woven-chair': 3,
    'kashi-boucle-bed': 4,
    'kalp-walnut-desk': 5,
    'pravesh-console-table': 6,
  };
  for (const prod of D2C_PRODUCTS) {
    const categoryId =
      categoryIdBySlug.get(prod.rangeSlug) ??
      categoryIdBySlug.values().next().value;
    if (!categoryId) continue;

    const secondarySpaceIds = prod.primaryCategories
      .map((s) => spaceIdBySlug.get(s))
      .filter((id): id is string => Boolean(id));

    const sizes = resolveProductSizes(prod);
    const sizesPayload = sizes.map((sz) => ({
      code: sz.id,
      label: sz.label,
      lMm: sz.dims[0],
      bMm: sz.dims[1],
      hMm: sz.dims[2],
      fabricMeters: sz.fabricMeters,
      note: sz.pieceSummary,
    }));

    // Create stable shade codes for product studio swatches (batch insert)
    const offeredShadeCodes: string[] = [];
    const altTexts: Record<string, string> = {};
    const usedNames = new Set<string>();
    const studioShadeRows: Array<{
      fabricBookId: string;
      code: string;
      name: string;
      hex: string;
      swatchImageUrl: string;
      macroImageUrl: string | null;
      isHidden: boolean;
      sortOrder: number;
    }> = [];

    for (let swIdx = 0; swIdx < prod.swatches.length; swIdx++) {
      const sw = prod.swatches[swIdx];
      let uniqueName = sw.name.trim();
      if (usedNames.has(uniqueName.toLowerCase())) {
        uniqueName = `${uniqueName} ${swIdx + 1}`;
      }
      usedNames.add(uniqueName.toLowerCase());

      const shadeCode = sanitizeShadeCode(prod.id, swIdx);
      offeredShadeCodes.push(shadeCode);
      altTexts[shadeCode.toLowerCase()] = `${prod.name} in ${uniqueName}`;

      studioShadeRows.push({
        fabricBookId: studioBook.id,
        code: shadeCode,
        name: uniqueName,
        hex: sw.hex || '#777777',
        swatchImageUrl: sw.image,
        macroImageUrl: prod.fabricGallery[swIdx]?.macroImage ?? prod.swatchMacroImage,
        isHidden: false,
        sortOrder: swIdx,
      });
    }
    if (studioShadeRows.length > 0) {
      await prisma.d2cShade.createMany({ data: studioShadeRows, skipDuplicates: true });
    }

    const defaultSizeCode = sizesPayload[0]?.code ?? 'std';
    const mainVariantKey = offeredShadeCodes[0] ? `${defaultSizeCode}:${offeredShadeCodes[0]}` : null;
    const highlights = prod.highlights.slice(0, 5);
    while (highlights.length < 3) {
      highlights.push('Crafted to order inside Dfurn Indian workshop.');
    }

    const dbProd = await prisma.d2cProduct.upsert({
      where: { slug: prod.id },
      create: {
        slug: prod.id,
        name: prod.name,
        tagline: prod.tagline,
        categoryId,
        secondarySpaceIds,
        kind: prod.kind ?? 'sofa',
        materialFamily: prod.materialFamily,
        hsnCode: inferHsnForRange(prod.rangeSlug),
        allowExtendedFabricBooks: true,
        isBestseller: Boolean(prod.isBestseller),
        bestsellerRank: prod.isBestseller ? bestsellerRanks[prod.id] ?? 10 : null,
        isPaused: false,
        everLive: true,
        isPreviewPricing: Boolean(prod.isPreviewPricing),
        pairsWithSlugs: prod.pairsWithIds ?? [],
        photoScale: prod.photoScale ?? 1.0,
        sketchUrl: prod.sketchSrc ?? null,
        calloutsJson: prod.callouts as unknown as object,
        intro: prod.tagline,
        descriptionParagraphs: [prod.tagline, `${prod.materials}. ${prod.weatherRating}.`],
        highlights,
        specsValuesJson: Object.fromEntries(prod.specs.map((s) => [s.label, s.value])),
        sizesJson: sizesPayload,
        leadTimeText: prod.leadTime,
        warrantyText: prod.warranty,
        weatherRating: prod.weatherRating,
        offeredShadeCodes,
        ownFabricSend: prod.kind === 'sofa' || prod.kind === 'lounge',
        ownFabricCollect: prod.kind === 'sofa' || prod.kind === 'lounge',
        seoTitle: truncateSeoTitle(`${prod.name} · D'furn`),
        seoDescription: buildSeoDescription(prod.name, prod.tagline, prod.materials),
        mainVariantKey,
        altTextsJson: altTexts,
      },
      update: {},
    });

    // Seed verified variants per size x studio shade (batch insert)
    const variantRows: Array<{
      productId: string;
      variantKey: string;
      sku: string;
      sizeCode: string;
      sizeLabel: string;
      shadeCode: string;
      shadeName: string;
      isOwnFabric: boolean;
      mrpPaise: number;
      discountPct: number;
      sellingPaise: number;
      typedById: string;
      typedByName: string;
      typedAt: Date;
      checkedById: string;
      checkedByName: string;
      checkedAt: Date;
      checkedMrpPaise: number;
      checkedDiscountPct: number;
      cutoutImageUrl: string;
      isActive: boolean;
    }> = [];
    const now = new Date();
    for (const sz of sizes) {
      const sellingInr = Math.max(1000, prod.numericPrice + sz.priceDelta);
      const sellingPaise = sellingInr * 100;
      const mrpPaise = Math.round(sellingPaise / 0.85);
      const discountPct = 15;

      for (let swIdx = 0; swIdx < offeredShadeCodes.length; swIdx++) {
        const shadeCode = offeredShadeCodes[swIdx];
        const sw = prod.swatches[swIdx];
        const variantKey = `${sz.id}:${shadeCode}`;
        const sku = `${prod.id.toUpperCase()}-${sz.id.toUpperCase()}-${shadeCode}`;

        variantRows.push({
          productId: dbProd.id,
          variantKey,
          sku,
          sizeCode: sz.id,
          sizeLabel: sz.label,
          shadeCode,
          shadeName: sw?.name ?? shadeCode,
          isOwnFabric: false,
          mrpPaise,
          discountPct,
          sellingPaise,
          typedById: 'seed-maker',
          typedByName: 'Catalog Seed',
          typedAt: now,
          checkedById: checkerId,
          checkedByName: checkerName,
          checkedAt: now,
          checkedMrpPaise: mrpPaise,
          checkedDiscountPct: discountPct,
          cutoutImageUrl: sw?.image ?? prod.image,
          isActive: true,
        });
      }
    }
    if (variantRows.length > 0) {
      await prisma.d2cProductVariant.createMany({ data: variantRows, skipDuplicates: true });
    }

    // Seed approved lifestyle image
    if (prod.lifestyleImage) {
      const existingMedia = await prisma.d2cMediaAsset.findFirst({
        where: { productId: dbProd.id, url: prod.lifestyleImage },
      });
      if (!existingMedia) {
        await prisma.d2cMediaAsset.create({
          data: {
            productId: dbProd.id,
            kind: 'room',
            url: prod.lifestyleImage,
            altText: `${prod.name} styled in architectural space`,
            uses: ['gallery', 'category'],
            sortOrder: 0,
            uploadedById: 'seed-maker',
            uploadedByName: 'Catalog Seed',
            approved: true,
            approvedById: checkerId,
            approvedByName: checkerName,
            approvedAt: new Date(),
          },
        });
      }
    }
    productCount += 1;
  }

  // 5. Bundle Sets
  for (const s of D2C_SHOWCASE_SETS) {
    await prisma.d2cBundleSet.upsert({
      where: { slug: s.slug },
      create: {
        slug: s.slug,
        name: s.name,
        eyebrow: s.eyebrow,
        tagline: s.tagline,
        about: s.tagline,
        categorySlug: s.categorySlug,
        roomFootprint: s.roomFootprint,
        leadTime: s.leadTime,
        warranty: s.warranty,
        highlights: s.highlights,
        piecesJson: s.pieces.map((p) => ({
          slug: p.productId,
          qty: p.quantity,
          roleLabel: p.roleLabel,
          hotspot: { ...p.hotspot },
          defaultSwatchIndex: p.defaultSwatchIndex ?? 0,
        })) as unknown as object,
        discountType: 'percent',
        discountPct: 5,
        active: true,
        posterUrl: s.heroImage,
        posterAlt: `${s.name} room set`,
      },
      update: {},
    });
  }

  // 6. Delivery Tiers from India Post pincodes + key metros
  const pincodesJson = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'data', 'pincodes-in.json'), 'utf8')
  ) as {
    states: Array<{
      state: string;
      cities: Array<{ name: string; tier: number; areas: Array<[string, string]> }>;
    }>;
  };

  const ahmedabadPins = new Set<string>();
  const gujaratRestPins = new Set<string>();
  for (const st of pincodesJson.states) {
    for (const city of st.cities) {
      for (const [pin] of city.areas) {
        if (city.name === 'Ahmedabad' || city.name === 'Gandhinagar') {
          ahmedabadPins.add(pin);
        } else {
          gujaratRestPins.add(pin);
        }
      }
    }
  }
  const metroPins = INDIA_CITY_SUGGESTIONS.map((c) => c.pincode).filter(
    (p) => !ahmedabadPins.has(p) && !gujaratRestPins.has(p)
  );

  await prisma.d2cDeliveryTier.upsert({
    where: { name: 'Ahmedabad & Gandhinagar' },
    create: {
      name: 'Ahmedabad & Gandhinagar',
      note: 'In-house Dfurn crew · Free own-fabric doorstep pickup',
      extraLeadDays: 0,
      deliveryFeePaise: 0,
      pincodes: Array.from(ahmedabadPins),
      isActive: true,
      sortOrder: 0,
    },
    update: {},
  });

  await prisma.d2cDeliveryTier.upsert({
    where: { name: 'Gujarat & DNH&DD' },
    create: {
      name: 'Gujarat & DNH&DD',
      note: 'Regional white-glove crew delivery & installation',
      extraLeadDays: 2,
      deliveryFeePaise: 150000,
      pincodes: Array.from(gujaratRestPins),
      isActive: true,
      sortOrder: 1,
    },
    update: {},
  });

  await prisma.d2cDeliveryTier.upsert({
    where: { name: 'Major Indian Metros' },
    create: {
      name: 'Major Indian Metros',
      note: 'Corner-crated metro fleet (Mumbai, Pune, Indore, Bengaluru, Delhi NCR, Hyderabad, Chennai, Goa)',
      extraLeadDays: 4,
      deliveryFeePaise: 250000,
      pincodes: metroPins,
      isActive: true,
      sortOrder: 2,
    },
    update: {},
  });

  // 7. CMS Page Sections & Policy Pages
  const defaultSections = [
    {
      pageKey: 'home',
      sectionKey: 'hero_rooms',
      title: 'Architectural Living, Crafted in India',
      subtitle: 'Direct from our Ahmedabad & Pithampur workshops.',
      payloadJson: { media: D2C_MEDIA.hero },
      sortOrder: 0,
    },
    {
      pageKey: 'home',
      sectionKey: 'bestsellers_header',
      title: 'Bestsellers',
      subtitle: 'Most requested pieces across indoor and outdoor collections.',
      payloadJson: { maxItems: 3 },
      sortOrder: 1,
    },
    {
      pageKey: 'home',
      sectionKey: 'story_chapters',
      title: 'Our Story, Process & Spaces',
      subtitle: '14-point quality check before packing.',
      payloadJson: { media: D2C_MEDIA.trust },
      sortOrder: 2,
    },
    {
      pageKey: 'home',
      sectionKey: 'process_journey',
      title: 'From Order to Room Installation',
      subtitle: 'Every stage tracked live.',
      payloadJson: { images: D2C_MEDIA.journey },
      sortOrder: 3,
    },
    {
      pageKey: 'about',
      sectionKey: 'hero',
      title: 'Furniture built carefully for everyday living.',
      subtitle:
        "D'furn designs and builds living room sofas, beds, all-weather outdoor seating, home office desks, and entryway furniture inside our own Indian workshops.",
      payloadJson: {},
      sortOrder: 0,
    },
    {
      pageKey: 'about',
      sectionKey: 'workshop',
      title: 'From raw wood and aluminum to the room you live in.',
      subtitle:
        'Browse our catalogue to check dimensions, fabrics, and delivery slots online, or reach out for custom room sizes for homes and commercial spaces.',
      payloadJson: {},
      sortOrder: 1,
    },
  ];
  for (const sec of defaultSections) {
    await prisma.d2cPageSection.upsert({
      where: { pageKey_sectionKey: { pageKey: sec.pageKey, sectionKey: sec.sectionKey } },
      create: sec,
      update: {},
    });
  }

  const defaultPolicies = [
    {
      slug: 'privacy',
      title: 'Privacy & Data Rights',
      contentMarkdown: `D'furn Modular Systems respects your privacy and follows India's Digital Personal Data Protection (DPDP) Act, 2023.

## What we collect
- Your name, mobile number, and email address to send order updates and GST invoices.
- Your delivery address, floor, lift availability, and optional GSTIN to deliver and set up your furniture.
- Essential cookies only to keep you signed in and remember your shopping bag. We do not sell your personal details to third parties.

## Your rights
- You can view, correct, download a copy of your data, or request account deletion anytime from your My Account page.
- Payment cards and UPI details are handled directly by Razorpay on encrypted pages and are never stored on our servers.`,
    },
    {
      slug: 'terms',
      title: 'Terms of Sale',
      contentMarkdown: `These terms apply to all online furniture orders placed on D'furn Showcase in India.

## Pricing & GST
- Every price shown on the website includes 18% GST.
- Delivery charges, if any, depend on your pincode and are waived automatically when your order meets the free-delivery threshold shown at checkout.
- If a cart includes a Curated Room Set discount and a coupon code, checkout automatically gives you whichever saves more money.

## Custom Made-to-Order Builds
- Each piece is built to your chosen size, color, and fabric after your order is confirmed.
- Because wood grain and woven fabrics vary naturally, small shade differences from screen lighting can occur.`,
    },
    {
      slug: 'warranty',
      title: '5-Year Structural Warranty',
      contentMarkdown: `Every D'furn piece is checked across 14 quality points before packing and is covered directly under your Order ID and GST invoice.

## What is covered
- 5 Years on solid wood frames, modular brackets, and rust-proof outdoor aluminum welds.
- 3 Years on multi-layer seat foam and outdoor quick-dry cord resilience.
- 1 Year on upholstery stitching, zippers, and powder-coated surface finishes.

## What is not covered
- Normal daily wear, fabric cuts, pet scratches, or damage caused by moving furniture after installation.
- To claim warranty support, visit Help & Support with your Order ID and photos.`,
    },
    {
      slug: 'shipping-returns',
      title: 'Delivery & Room Setup',
      contentMarkdown: `Our team delivers and installs your furniture directly in your room across serviceable Indian pincodes.

## Delivery & Installation
- Expected build and dispatch timelines are shown before checkout based on your pincode.
- You choose a preferred installation date and time window during checkout.
- Our trained delivery crew unpacks, aligns brackets, checks stability, and clears away all packing boxes.

## Damage in Transit
- Please inspect your furniture with our installation team at delivery. If any transit damage is noticed, report it within 48 hours on Help & Support for free repair or replacement.`,
    },
    {
      slug: 'cancellation-refunds',
      title: 'Cancellation & Refunds',
      contentMarkdown: `We keep cancellations simple and fair for made-to-order furniture.

## 24-Hour Free Cancellation
- You can cancel any paid order within 24 hours of placing it for a full 100% refund directly from My Account, before workshop cutting begins.
- After 24 hours or once workshop production starts, cancellations may carry a material and cutting charge decided case-by-case through Help & Support.

## Refund Timelines
- Approved refunds are sent back to your original payment method (UPI, card, or bank account) via Razorpay within 5 to 7 business days.`,
    },
    {
      slug: 'grievance-redressal',
      title: 'Grievance & Consumer Support',
      contentMarkdown: `In line with India's Consumer Protection (E-Commerce) Rules, 2020, we provide a clear point of contact for unresolved concerns.

## How to raise a complaint
- First raise a ticket on our Help & Support page with your Order ID or mobile number.
- If your concern is not resolved, write directly to our Grievance Officer listed on the Policies & Legal page.
- We acknowledge every complaint within 48 hours and work to resolve it within 30 days.`,
    },
  ];
  for (const pol of defaultPolicies) {
    await prisma.d2cPolicyPage.upsert({
      where: { slug: pol.slug },
      create: { ...pol, isPublished: true },
      update: {},
    });
  }

  console.log(`Seeded ${productCount} products, ${D2C_SHOWCASE_SETS.length} sets, ${catData.catalogues.length} fabric books.`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
