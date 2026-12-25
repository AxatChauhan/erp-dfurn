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
const custPath = path.join(ROOT, 'src/components/showcase/d2cCustomizationOptions.ts');

test('d2cCustomizationOptions exposes weaves, ropes, frames, cushions, and clean labels without em dashes', () => {
  const {
    WEAVE_ROPE_STYLES,
    ROPE_WEAVE_COLORS,
    FRAME_FINISH_OPTIONS,
    CUSHION_PROFILE_OPTIONS,
    formatCustomConfigLabel,
    selectRelatedProducts,
  } = require(custPath);

  assert.ok(WEAVE_ROPE_STYLES.length >= 4);
  assert.ok(ROPE_WEAVE_COLORS.length >= 5);
  assert.ok(FRAME_FINISH_OPTIONS.length >= 4);
  assert.ok(CUSHION_PROFILE_OPTIONS.length >= 3);

  const label = formatCustomConfigLabel({
    swatchName: 'Moss Olive Boucle',
    weaveStyle: 'Star Rope (7mm)',
    weaveColor: 'Warm Taupe',
    frameFinish: 'Natural Teak',
    cushionFeel: 'Quick-Dry Monsoon',
  });
  assert.equal(
    label,
    'Moss Olive Boucle · Star Rope (7mm) (Warm Taupe) · Natural Teak · Quick-Dry Monsoon'
  );
  assert.ok(!label.includes('—'));

  const catalog = [
    { id: 'a', primaryCategories: ['living'], rangeSlug: 'sofas', pairsWithIds: ['b'] },
    { id: 'b', primaryCategories: ['outdoor'], rangeSlug: 'outdoor-tables', pairsWithIds: [] },
    { id: 'c', primaryCategories: ['living'], rangeSlug: 'chairs', pairsWithIds: [] },
    { id: 'd', primaryCategories: ['outdoor'], rangeSlug: 'outdoor-chairs', pairsWithIds: [] },
  ];
  const rec = selectRelatedProducts(catalog[0], catalog, ['d', 'a'], 'recommended', 3);
  assert.equal(rec.length, 3);
  assert.equal(rec[0].id, 'b');
  assert.ok(!rec.some((p) => p.id === 'a'));

  const recent = selectRelatedProducts(catalog[0], catalog, ['d', 'a', 'c'], 'recently-viewed', 4);
  assert.deepEqual(
    recent.map((p) => p.id),
    ['d', 'c']
  );
});

test('CUSTOMIZATION_DIMENSIONS and bespoke size presets expose 5 customization dimensions, performance specs, and combo counts', () => {
  const {
    CUSTOMIZATION_DIMENSIONS,
    BESPOKE_SIZE_PRESETS,
    computeTotalCombinationCount,
  } = require(custPath);

  assert.equal(CUSTOMIZATION_DIMENSIONS.length, 5);
  for (const dim of CUSTOMIZATION_DIMENSIONS) {
    assert.ok(dim.proofBadges.length >= 3, `expected >= 3 proof badges in ${dim.id}`);
    assert.ok(dim.swatches.length >= 6, `expected >= 6 swatches in ${dim.id}`);
    assert.ok(!JSON.stringify(dim).includes('\u2014'));
  }

  assert.ok(BESPOKE_SIZE_PRESETS.length >= 4);
  assert.ok(computeTotalCombinationCount() >= 600);
});

test('d2cHybridEngine resolves 17 catalogues, L-shape mirror, own-fabric credit, pincode pickup, and outdoor guardrails', () => {
  const {
    FRAME_FINISH_OPTIONS,
    MASTER_FABRIC_CATALOGUES,
    OWN_FABRIC_CREDIT_INR,
    checkPincodeServiceability,
    resolveHybridConfiguration,
    resolveProductCapabilities,
    resolveProductSizes,
  } = (() => {
    const cust = require(custPath);
    const eng = require(path.join(ROOT, 'src/components/showcase/d2cHybridEngine.ts'));
    return { ...cust, ...eng };
  })();

  assert.equal(MASTER_FABRIC_CATALOGUES.length, 17);
  assert.equal(OWN_FABRIC_CREDIT_INR, 4000);
  assert.ok(!JSON.stringify(MASTER_FABRIC_CATALOGUES).includes('\u2014'));

  const outdoorSofa = {
    id: 'test-outdoor-sofa',
    name: 'Test Outdoor Sofa',
    tagline: 'Outdoor test',
    category: 'Outdoor',
    kind: 'outsofa',
    priceLabel: '₹50,000',
    numericPrice: 50000,
    image: '/showcase/prod-terracotta-daybed.png',
    dimensions: 'L 2200 × B 960 × H 760 mm',
    materials: 'Aluminum',
    leadTime: '15 Days',
    warranty: '5 Years',
    weatherRating: 'UV 2000+',
    highlights: [],
    specs: [],
    swatches: [{ name: 'Chalk Stone', hex: '#ded7ca', image: '/showcase/prod-terracotta-daybed.png' }],
    callouts: [],
    primaryCategories: ['outdoor'],
    rangeSlug: 'outdoor-sofas',
    rangeLabel: 'Outdoor Sofas',
    materialFamily: 'Outdoor Acrylic',
    swatchMacroImage: '',
    lifestyleImage: '',
    fabricGallery: [
      { name: 'Chalk Stone', family: 'Outdoor Acrylic', hex: '#ded7ca', image: '/showcase/prod-terracotta-daybed.png', macroImage: '' },
    ],
    isPreviewPricing: false,
  };

  const sizes = resolveProductSizes(outdoorSofa);
  assert.ok(sizes.some((s) => s.id === 'l' && s.supportsChaiseSide));

  // Default 3s ready-to-ship configuration
  const baseCfg = resolveHybridConfiguration(outdoorSofa, {
    sizeId: '3s',
    chaiseSide: 'left',
    fabricMode: 'studio',
    swatchIndex: 0,
    catalogueId: 'GARDEN',
    catalogueShadeCode: 'GARDEN-05',
    ownFabricWay: 'collect',
    weaveStyleIdx: 0,
    ropeColorIdx: 0,
    frameIdx: 0,
    cushionIdx: 1, // Quick-Dry Monsoon
  });
  assert.ok(baseCfg.sku.startsWith('DF-TESTOU-3S-'));
  assert.equal(baseCfg.warnings.length, 0);

  // L-shape Right facing + Own Fabric credit + automatic outdoor frame/cushion safety clamping
  const customCfg = resolveHybridConfiguration(outdoorSofa, {
    sizeId: 'l',
    chaiseSide: 'right',
    fabricMode: 'own',
    swatchIndex: 0,
    catalogueId: 'TORANTO',
    catalogueShadeCode: 'TORANTO-05',
    ownFabricWay: 'collect',
    weaveStyleIdx: 3, // Open Lattice (ignored on non-woven outdoor sofa)
    ropeColorIdx: 0,
    frameIdx: 1, // Smoked Walnut -> auto-clamped to exterior-safe Natural Teak
    cushionIdx: 0, // Cloud Soft -> auto-clamped to exterior-safe Quick-Dry Monsoon
  });
  assert.equal(customCfg.mirrorImage, true);
  assert.ok(customCfg.fabricNeedText && customCfg.fabricNeedText.includes('18 m'));
  assert.equal(customCfg.warnings.length, 0);
  assert.ok(customCfg.configuredPriceInr > 50000); // L-shape surcharge minus ₹4,000 + options

  // Indoor velvet on uncovered outdoor sofa triggers explicit guardrail warning
  const indoorVelvetOnOutdoor = resolveHybridConfiguration(outdoorSofa, {
    sizeId: '3s',
    chaiseSide: 'left',
    fabricMode: 'catalogue',
    swatchIndex: 0,
    catalogueId: 'TORANTO',
    catalogueShadeCode: 'TORANTO-05',
    ownFabricWay: 'send',
    weaveStyleIdx: 0,
    ropeColorIdx: 0,
    frameIdx: 0,
    cushionIdx: 1,
  });
  assert.equal(indoorVelvetOnOutdoor.warnings.length, 1);

  // Ahmedabad Own-Fabric doorstep collection check
  const ahmedabad = checkPincodeServiceability('380015');
  assert.equal(ahmedabad.serviceable, true);
  assert.equal(ahmedabad.collectOwnFabric, true);

  const mumbai = checkPincodeServiceability('400001');
  assert.equal(mumbai.serviceable, true);
  assert.equal(mumbai.collectOwnFabric, false);

  // Everything is Made-to-Order + complete olive-sofa variant image mapping
  assert.equal(baseCfg.readyToShip, false);
  const oliveSofa = {
    ...outdoorSofa,
    id: 'olive-sofa',
    name: 'Serene Curve Modular Sofa',
    category: 'Living',
    kind: 'sofa',
    rangeSlug: 'sofas',
    materialFamily: 'Boucle',
    materials: 'Kiln-Dried Hardwood Frame · Performance Boucle',
  };
  const oliveL = resolveHybridConfiguration(oliveSofa, {
    sizeId: 'l',
    chaiseSide: 'right',
    fabricMode: 'studio',
    swatchIndex: 0,
    catalogueId: 'NOVEL',
    catalogueShadeCode: 'NOVEL-07',
    ownFabricWay: 'send',
    weaveStyleIdx: 0,
    ropeColorIdx: 0,
    frameIdx: 0,
    cushionIdx: 0,
  });
  assert.equal(oliveL.readyToShip, false);
  assert.equal(oliveL.variantImage, '/showcase/variants/olive-sofa-l.jpg');
  assert.equal(oliveL.mirrorImage, true);

  const oliveVelvet = resolveHybridConfiguration(oliveSofa, {
    sizeId: '3s',
    chaiseSide: 'left',
    fabricMode: 'catalogue',
    swatchIndex: 0,
    catalogueId: 'TORANTO',
    catalogueShadeCode: 'TORANTO-05',
    ownFabricWay: 'send',
    weaveStyleIdx: 0,
    ropeColorIdx: 0,
    frameIdx: 0,
    cushionIdx: 0,
  });
  assert.equal(oliveVelvet.variantImage, '/showcase/variants/olive-sofa-velvet-camel.jpg');
  assert.equal(oliveVelvet.hasExactVariantImage, true);

  // Capabilities: indoor sofa hides weave/rope & powder coats; outdoor woven chair keeps weave/rope; table hides cushions
  const sofaCaps = resolveProductCapabilities({ ...oliveSofa, materials: 'Kiln-Dried Hardwood', materialFamily: 'Boucle' });
  assert.equal(sofaCaps.hasWeaveOrRope, false);
  assert.ok(
    sofaCaps.allowedFrameIndices.every((idx) => FRAME_FINISH_OPTIONS[idx].finishKind === 'wood')
  );
  assert.ok(!oliveL.summaryLabel.includes('Star Rope'));
  assert.ok(!oliveL.summaryLabel.includes('Powder Coat'));

  const chairCaps = resolveProductCapabilities({
    ...outdoorSofa,
    id: 'woven-chair',
    kind: 'outchair',
    materialFamily: 'Star Rope',
    materials: 'Braided Star Rope',
  });
  assert.equal(chairCaps.hasWeaveOrRope, true);

  const tableCaps = resolveProductCapabilities({
    ...oliveSofa,
    id: 'round-table',
    name: 'Kiya Wood & Wire Table',
    kind: 'outtable',
    rangeSlug: 'outdoor-tables',
    materialFamily: 'Solid Timber',
    materials: 'Solid Timber & Steel',
  });
  assert.equal(tableCaps.hasCushions, false);
  assert.equal(tableCaps.hasWeaveOrRope, false);
});
