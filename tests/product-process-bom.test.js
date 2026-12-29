import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
Module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const target = path.join(root, 'src', specifier.slice(2));
      for (const candidate of [target, `${target}.ts`, `${target}.tsx`, `${target}/index.ts`]) {
        try {
          return nextResolve(pathToFileURL(candidate).href, context);
        } catch {
          // continue
        }
      }
    }
    if (specifier.startsWith('.') && !specifier.endsWith('.ts') && !specifier.endsWith('.js') && context.parentURL) {
      const parentDir = path.dirname(new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
      const target = path.join(parentDir, specifier);
      for (const candidate of [`${target}.ts`, `${target}.tsx`, `${target}/index.ts`]) {
        try {
          return nextResolve(pathToFileURL(candidate).href, context);
        } catch {
          // continue
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const perms = await import('../src/lib/rbac/permissions.ts');

test('Task 1 RED: products.processes RBAC key and route rules exist', () => {
  assert.equal(perms.DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN['products.processes'], true);
  assert.equal(perms.DEFAULT_ROLE_PERMISSIONS.MANAGER['products.processes'], true);
  assert.equal(perms.DEFAULT_ROLE_PERMISSIONS.INVENTORY['products.processes'], true);
  assert.equal(perms.DEFAULT_ROLE_PERMISSIONS.SALES['products.processes'], false);

  assert.deepEqual(perms.getRequiredPermissionsForPagePath('/products/processes'), ['products.processes']);
  assert.deepEqual(perms.getRequiredPermissionsForApiPath('/api/products/processes', 'GET'), [
    'products.catalogue',
    'products.processes',
  ]);
  assert.deepEqual(perms.getRequiredPermissionsForApiPath('/api/products/processes', 'POST'), [
    'products.processes',
    'products.edit',
  ]);
});

test('Task 2 RED: computeBomMaterialCostInr, computeProcessChartCostInr, and normalizeProcessChartMap', async () => {
  const rules = await import('../src/lib/products/process-bom-rules.ts');

  const materials = [
    { id: 'mat-1', code: 'RM-HDHMR-18', name: '18mm HDHMR Board', uom: 'Sheets', unitCostPaise: 240000 },
    { id: 'mat-2', code: 'RM-EDGE-2MM', name: '2mm PVC Edge Band', uom: 'Meters', unitCostPaise: 3500 },
  ];
  const parts = [
    { code: 'P01', name: 'Side Panel', l: 800, w: 500, thk: 18, sourcing: 'in-house', materialId: 'mat-1', qtyPerUnit: 2, wastagePct: 10 },
    { code: 'P02', name: 'Edging', l: 0, w: 0, thk: 0, sourcing: 'in-house', materialCode: 'RM-EDGE-2MM', qtyPerUnit: 10, wastagePct: 0 },
    { code: 'P03', name: 'Unmapped Screws', l: 0, w: 0, thk: 0, sourcing: 'in-house', qtyPerUnit: 8 },
  ];

  const bomCost = rules.computeBomMaterialCostInr(parts, materials);
  assert.equal(bomCost.mappedCount, 2);
  assert.equal(bomCost.unmappedCount, 1);
  // (2 * 2400 * 1.1) + (10 * 35) = 5280 + 350 = 5630
  assert.equal(bomCost.totalMaterialCostInr, 5630);

  const catalog = [
    { id: 'proc-1', code: 'PRC-CUT', name: 'CNC Panel Cutting', departmentId: 'dep-1', defaultMinutes: 45, laborCostInr: 320, energyCostInr: 90 },
  ];
  const normalized = rules.normalizeProcessChartMap(
    {
      'dep-1': ['CNC Panel Cutting', { processId: 'proc-1', code: 'PRC-CUT', name: 'CNC Panel Cutting', minutes: 60, laborCostInr: 400, energyCostInr: 100 }],
    },
    catalog
  );
  assert.equal(normalized['dep-1'].length, 2);
  assert.equal(normalized['dep-1'][0].code, 'PRC-CUT');
  assert.equal(normalized['dep-1'][0].laborCostInr, 320);

  const procCost = rules.computeProcessChartCostInr(normalized);
  assert.equal(procCost.stepCount, 2);
  assert.equal(procCost.totalMinutes, 105);
  assert.equal(procCost.totalLaborCostInr, 720);
  assert.equal(procCost.totalEnergyCostInr, 190);
});

test('Task 3 RED: calculateOrderMaterialRequirements honors wastagePct across multi-section BOMs', async () => {
  const bomRules = await import('../src/lib/inventory/bom-rules.ts');
  const materials = [
    {
      id: 'm1',
      code: 'RM-FOAM-40',
      name: '40D PU Foam',
      uom: 'Sheets',
      reorderLevel: 5,
      minOrderQty: 5,
      leadTimeDays: 5,
      unitCostPaise: 120000,
      availableQty: 10,
    },
  ];
  const evalRes = bomRules.calculateOrderMaterialRequirements({
    lines: [
      {
        slug: 'test-sofa',
        sku: 'TEST-SOFA-3S-GLC01',
        title: 'Test Sofa',
        qty: 2,
        sizeCode: '3s',
        shadeCode: 'GLC-01',
        isOwnFabric: false,
        fgFreeQty: 0,
        bomParts: [
          { code: 'P01', name: 'Seat Core', materialId: 'm1', qtyPerUnit: 2, wastagePct: 10 },
        ],
        shadeMaterialCodes: [],
      },
    ],
    materials,
  });

  // 2 units * 2 qtyPerUnit * 1.10 wastage = 4.4 sheets
  assert.equal(evalRes.materialsRequired.length, 1);
  assert.equal(evalRes.materialsRequired[0].requiredQty, 4.4);
});

test('Task 4 RED: buildInitialProcessChartAndBom builds initial processChart and BOM from wizard selections', async () => {
  const rules = await import('../src/lib/products/process-bom-rules.ts');
  const out = rules.buildInitialProcessChartAndBom({
    productCode: 'PRD-SOFA-01',
    selectedProcesses: [
      { id: 'p1', code: 'PRC-CARP-01', name: 'Panel Cutting', departmentId: 'd1', defaultMinutes: 35, laborCostInr: 220, energyCostInr: 65 },
    ],
    selectedMaterials: [
      { materialId: 'm1', materialCode: 'RM-HDHMR-18', materialName: '18mm HDHMR Board', uom: 'Sheets', qtyPerUnit: 2.5, wastagePct: 5 },
    ],
  });

  assert.equal(out.processChart['d1'].length, 1);
  assert.equal(out.processChart['d1'][0].code, 'PRC-CARP-01');
  assert.equal(out.bom.configured, true);
  assert.equal(out.bom.sections.consumables.parts.length, 1);
  assert.equal(out.bom.sections.consumables.parts[0].materialId, 'm1');
  assert.equal(out.bom.sections.consumables.parts[0].qtyPerUnit, 2.5);
});

test('Task 5 RED: generateNextShadeCode picks sequential zero-padded code and detects variant outliers', async () => {
  const catalogRules = await import('../src/lib/d2c/catalog-admin-rules.ts');
  const next = catalogRules.generateNextShadeCode('NOVEL', ['NOVEL-01', 'NOVEL-02', 'NOVEL-09']);
  assert.equal(next, 'NOVEL-10');

  const warnings = await import('../src/lib/d2c/variant-warnings.ts');
  const flagged = warnings.detectVariantOutlierWarnings([
    { variantKey: '2s:glc-01', sizeCode: '2s', sellingPaise: 3200000 },
    { variantKey: '3s:glc-01', sizeCode: '3s', sellingPaise: 4200000 },
    { variantKey: '4s:glc-01', sizeCode: '4s', sellingPaise: 14500000 }, // >2.5x median outlier
  ]);
  assert.equal(flagged['4s:glc-01'] != null, true);
  assert.equal(flagged['3s:glc-01'] == null, true);
});

test('Task 6 RED: buildDeterministicCopyDraft respects SEO limits and generates alt texts', async () => {
  const warnings = await import('../src/lib/d2c/variant-warnings.ts');
  const draft = warnings.buildDeterministicCopyDraft({
    name: 'Kumo Curved Sofa',
    categoryName: 'Sofas',
    shades: [{ code: 'NOVEL-07', name: 'Teal' }],
    sizes: [{ label: '3-Seater', lMm: 2100, bMm: 950, hMm: 780 }],
  });
  assert.equal(draft.seoTitle.length > 0 && draft.seoTitle.length <= 50, true);
  assert.equal(draft.seoDescription.length >= 120 && draft.seoDescription.length <= 160, true);
  assert.equal(draft.highlights.length >= 3 && draft.highlights.length <= 5, true);
  assert.equal(draft.altTexts['novel-07'].includes('Teal'), true);
});

test('Final Fix RED: computeCostingSummary, resolveCostingRollupPatch, and qtyPerUnit:0 safety', async () => {
  const rules = await import('../src/lib/products/process-bom-rules.ts');
  const bomRules = await import('../src/lib/inventory/bom-rules.ts');

  // 1. Unified costing summary includes overheads + commission
  const cost = rules.computeCostingSummary({
    materialCost: 1000,
    labourCost: 500,
    energyCost: 100,
    overheadsPct: 10, // +160 on 1600
    commissionPct: 5, // +100 on 2000
    baseSellingRate: 2000,
  });
  assert.equal(cost.totalCost, 1860);
  assert.equal(cost.marginPct, 7);

  // 2. Rollup patch preserves manual values when unmapped/empty
  const partialPatch = rules.resolveCostingRollupPatch(
    { materialCost: 999, labourCost: 555, energyCost: 77 },
    { totalMaterialCostInr: 0, mappedCount: 0, unmappedCount: 1 },
    { totalLaborCostInr: 400, totalEnergyCostInr: 80, stepCount: 2 }
  );
  assert.equal(partialPatch.materialCost, 999);
  assert.equal(partialPatch.labourCost, 400);
  assert.equal(partialPatch.energyCost, 80);

  // 3. qtyPerUnit: 0 and NaN stay 0 in both BOM evaluators
  const evalZero = bomRules.calculateOrderMaterialRequirements({
    lines: [
      {
        slug: 's1',
        sku: 'S1-3S-GLC01',
        title: 'S1',
        qty: 2,
        sizeCode: '3s',
        shadeCode: 'GLC01',
        isOwnFabric: false,
        fgFreeQty: 0,
        bomParts: [{ materialId: 'm1', qtyPerUnit: 0 }, { materialId: 'm1', qtyPerUnit: Number.NaN }],
      },
    ],
    materials: [{ id: 'm1', code: 'RM-1', name: 'M1', uom: 'Nos', reorderLevel: 0, minOrderQty: 1, leadTimeDays: 5, unitCostPaise: 10000, availableQty: 10 }],
  });
  assert.equal(evalZero.materialsRequired.length, 0);
});
