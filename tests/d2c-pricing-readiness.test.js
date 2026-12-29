const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');

if (typeof Module.registerHooks === 'function') {
  Module.registerHooks({
    resolve(specifier, context, nextResolve) {
      try {
        return nextResolve(specifier, context);
      } catch (err) {
        if (specifier.startsWith('.') && context.parentURL && !specifier.endsWith('.ts')) {
          const parentPath = fileURLToPath(context.parentURL);
          const candidate = path.resolve(path.dirname(parentPath), `${specifier}.ts`);
          if (fs.existsSync(candidate)) {
            return { url: pathToFileURL(candidate).href, shortCircuit: true };
          }
        }
        throw err;
      }
    },
  });
}

const ROOT = path.resolve(__dirname, '..');

test('Task 3 RED: calculateGstSplit back-calculates 18% GST intra-state and inter-state', () => {
  const { calculateGstSplit } = require(path.join(ROOT, 'src/lib/d2c/pricing-engine.ts'));

  const intra = calculateGstSplit(4290000, '24', '24');
  assert.equal(intra.taxablePaise + intra.cgstPaise + intra.sgstPaise, 4290000);
  assert.equal(intra.igstPaise, 0);
  assert.ok(intra.cgstPaise > 0 && intra.sgstPaise > 0);
  assert.equal(intra.taxablePaise, Math.round(4290000 / 1.18));

  const inter = calculateGstSplit(4290000, '24', '27');
  assert.equal(inter.taxablePaise + inter.igstPaise, 4290000);
  assert.equal(inter.cgstPaise, 0);
  assert.equal(inter.sgstPaise, 0);
});

test('Task 3 RED: isVariantPriceVerified enforces maker-checker and invalidates stale checks', () => {
  const { isVariantPriceVerified, computeSellingPaise } = require(path.join(
    ROOT,
    'src/lib/d2c/pricing-engine.ts'
  ));

  assert.equal(computeSellingPaise(5000000, 10), 4500000);

  assert.equal(
    isVariantPriceVerified({
      mrpPaise: 5000000,
      discountPct: 10,
      typedById: 'u1',
      checkedById: 'u2',
      checkedMrpPaise: 5000000,
      checkedDiscountPct: 10,
    }),
    true
  );

  // Self-check must fail
  assert.equal(
    isVariantPriceVerified({
      mrpPaise: 5000000,
      discountPct: 10,
      typedById: 'u1',
      checkedById: 'u1',
      checkedMrpPaise: 5000000,
      checkedDiscountPct: 10,
    }),
    false
  );

  // Edited MRP after verification must fail
  assert.equal(
    isVariantPriceVerified({
      mrpPaise: 5200000,
      discountPct: 10,
      typedById: 'u1',
      checkedById: 'u2',
      checkedMrpPaise: 5000000,
      checkedDiscountPct: 10,
    }),
    false
  );
});

test('Task 3 RED: computeOrderPricing applies bigger of Set vs Coupon and free shipping threshold', () => {
  const { computeOrderPricing } = require(path.join(ROOT, 'src/lib/d2c/pricing-engine.ts'));

  const result = computeOrderPricing({
    lines: [
      {
        productId: 'p1',
        slug: 'kumo-sofa',
        title: 'Kumo sofa',
        hsnCode: '9401',
        sizeCode: '3s',
        shadeCode: 'NOVEL-07',
        qty: 1,
        baseUnitPaise: 4000000,
        bookTierSurchargePaise: 350000,
        optionDeltasPaise: 150000,
      },
      {
        productId: 'p2',
        slug: 'charu-coffee-table',
        title: 'Charu coffee table',
        hsnCode: '9403',
        sizeCode: 'std',
        shadeCode: 'TEAK-01',
        qty: 1,
        baseUnitPaise: 1500000,
        bookTierSurchargePaise: 0,
        optionDeltasPaise: 0,
      },
    ],
    activeSets: [
      {
        id: 's1',
        slug: 'living-duo',
        name: 'Living Duo',
        discountType: 'percent',
        discountPct: 10,
        discountOffPaise: null,
        pieces: [
          { productId: 'p1', slug: 'kumo-sofa', sizeCode: '3s', qty: 1 },
          { productId: 'p2', slug: 'charu-coffee-table', sizeCode: 'std', qty: 1 },
        ],
      },
    ],
    coupon: {
      code: 'SAVE3000',
      discountType: 'flat',
      pct: null,
      offPaise: 300000,
      capPaise: null,
      minOrderPaise: 1000000,
      fromDay: '2026-01-01',
      toDay: '2026-12-31',
      maxUses: 100,
      usedCount: 5,
      perMobile: 1,
      mobileUsedCount: 0,
      mobile: null,
      active: true,
    },
    customerMobile: '9876543210',
    todayIst: '2026-12-23',
    deliveryFeePaise: 250000,
    freeShippingThresholdPaise: 5000000,
    sellerStateCode: '24',
    buyerStateCode: '24',
  });

  // Subtotal = 45,00,000 + 15,00,000 = 60,00,000 paise (₹60,000)
  assert.equal(result.subtotalPaise, 6000000);
  // Set = 10% (₹6,000 = 600000 paise) > Coupon ₹3,000 (300000 paise) -> Set wins, never stack
  assert.equal(result.setDiscountPaise, 600000);
  assert.equal(result.couponDiscountPaise, 0);
  assert.equal(result.appliedDiscountKind, 'set');
  // Post-discount 54,00,000 >= 50,00,000 threshold -> free delivery
  assert.equal(result.deliveryFeePaise, 0);
  assert.equal(result.totalPaise, 5400000);
});

test('Task 3 RED: evaluateProductReadiness checks all 6 gates and L B H mm dimensions', () => {
  const { evaluateProductReadiness } = require(path.join(ROOT, 'src/lib/d2c/readiness.ts'));

  const baseProduct = {
    slug: 'kumo-sofa',
    isPaused: false,
    everLive: false,
    offeredShadeCodes: ['NOVEL-07', 'NOVEL-12'],
    ownFabricSend: false,
    ownFabricCollect: false,
    mainVariantKey: '3s:NOVEL-07',
    intro: 'Soft rounded two seater.',
    descriptionParagraphs: ['Crafted in Ahmedabad.'],
    highlights: ['Solid wood', 'Curved back', 'High resilience foam'],
    seoTitle: 'Kumo Sofa · Dfurn',
    seoDescription: 'Handcrafted curved modular sofa upholstered in performance boucle with solid hardwood chassis and 5 year structural warranty across India.',
    altTextsJson: { 'novel-07': 'Kumo sofa in Saddle Clay', 'novel-12': 'Kumo sofa in Moss Pine' },
    sizesJson: [{ code: '3s', label: '3-Seater', lMm: 2100, bMm: 950, hMm: 780 }],
    specsValuesJson: { Frame: 'Teak' },
    hiddenSpecs: [],
    extraSpecsJson: [],
    faqsJson: [],
  };
  const shades = [
    { code: 'NOVEL-07', name: 'Saddle Clay', isHidden: false },
    { code: 'NOVEL-12', name: 'Moss Pine', isHidden: false },
  ];
  const variants = [
    {
      variantKey: '3s:NOVEL-07',
      sizeCode: '3s',
      shadeCode: 'NOVEL-07',
      isOwnFabric: false,
      mrpPaise: 5000000,
      discountPct: 10,
      typedById: 'u1',
      checkedById: 'u2',
      checkedMrpPaise: 5000000,
      checkedDiscountPct: 10,
      cutoutImageUrl: '/photos/kumo/novel-07.webp',
      isActive: true,
    },
  ];
  const category = { masterSpecsJson: [{ name: 'Frame', kind: 'fixed', value: 'Hardwood' }] };

  const pass = evaluateProductReadiness(baseProduct, variants, shades, category);
  assert.equal(pass.state, 'live');
  assert.ok(pass.checks.every((c) => c.ok));

  // Long SEO title > 50 must fail text check
  const badSeo = evaluateProductReadiness(
    { ...baseProduct, seoTitle: 'A'.repeat(55) },
    variants,
    shades,
    category
  );
  assert.equal(badSeo.state, 'needs-assets');
  assert.equal(badSeo.checks.find((c) => c.id === 'text').ok, false);
});

test('Task 7 RED: computeOrderPricing enforces category and product coupon scoping', () => {
  const { computeOrderPricing } = require(path.join(ROOT, 'src/lib/d2c/pricing-engine.ts'));

  const baseInput = {
    lines: [
      {
        productId: 'p1',
        slug: 'kumo-sofa',
        categorySlug: 'sofas',
        title: 'Kumo Sofa',
        hsnCode: '9401',
        sizeCode: '3s',
        shadeCode: 'NOVEL-07',
        qty: 1,
        baseUnitPaise: 4000000,
      },
      {
        productId: 'p2',
        slug: 'noor-bed',
        categorySlug: 'beds',
        title: 'Noor Bed',
        hsnCode: '9403',
        sizeCode: 'queen',
        shadeCode: 'NOVEL-07',
        qty: 1,
        baseUnitPaise: 6000000,
      },
    ],
    activeSets: [],
    customerMobile: '9876543210',
    todayIst: '2026-12-29',
    deliveryFeePaise: 0,
    freeShippingThresholdPaise: 5000000,
    sellerStateCode: '24',
    buyerStateCode: '24',
  };

  // Coupon scoped ONLY to sofas (10% off): applies 10% of 40,00,000 = 4,00,000 paise ONLY to line 0
  const sofaOnly = computeOrderPricing({
    ...baseInput,
    coupon: {
      code: 'SOFA10',
      discountType: 'percent',
      pct: 10,
      offPaise: null,
      capPaise: null,
      minOrderPaise: 0,
      fromDay: null,
      toDay: null,
      maxUses: null,
      usedCount: 0,
      perMobile: 1,
      mobileUsedCount: 0,
      mobile: null,
      applicableCategorySlugs: ['sofas'],
      applicableProductSlugs: [],
      active: true,
    },
  });
  assert.equal(sofaOnly.couponDiscountPaise, 400000);
  assert.equal(sofaOnly.lines[0].couponSharePaise, 400000);
  assert.equal(sofaOnly.lines[1].couponSharePaise, 0);

  // Coupon scoped to chairs: rejects when cart has only sofas and beds
  const wrongCat = computeOrderPricing({
    ...baseInput,
    coupon: {
      code: 'CHAIR10',
      discountType: 'percent',
      pct: 10,
      offPaise: null,
      capPaise: null,
      minOrderPaise: 0,
      fromDay: null,
      toDay: null,
      maxUses: null,
      usedCount: 0,
      perMobile: 1,
      mobileUsedCount: 0,
      mobile: null,
      applicableCategorySlugs: ['lounge-chairs'],
      applicableProductSlugs: [],
      active: true,
    },
  });
  assert.equal(wrongCat.couponDiscountPaise, 0);
  assert.ok(wrongCat.couponRejectionReason);
});
