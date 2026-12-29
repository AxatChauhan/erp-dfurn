# Unified Product Making, Premade Processes & Raw Material Mapping Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a complete Manufacturing Process Master library, interactive Raw Material selection & auto-costing inside ERP product creation (`/products`), seamless ERP -> D2C product handoff, and remaining D2C product-workbench parity matching `C:\Users\DELL\Downloads\dfurn-d2c-main (2)\dfurn-d2c-main`.

**Architecture:** Extends the existing Prisma schema (`ManufacturingProcess`), RBAC (`products.processes`), and `/products` workspace (`MasterProductWizardModal`, `ProductConfigWorkspace`, `/api/products/config`) so every Master Product and Variant stores structured `processChart` sequences (linked to premade processes) and structured `bom.sections.*.parts[]` items (linked directly to `RawMaterial` records in `/inventory`). Those exact BOM & process records auto-calculate unit costing and feed `src/lib/inventory/bom-explosion.ts` on D2C order arrival, while one-click sync pushes configured products into `/d2c/products/[slug]`.

**Tech Stack:** Next.js 16 (App Router, `cacheComponents: true`), React 19, Prisma 5 (`postgresql`), Node 24 native test runner (`node --test`), TypeScript 5.

**Reference Baseline:** `C:\Users\DELL\Downloads\dfurn-d2c-main (2)\dfurn-d2c-main` (`app/admin/products/*`, `app/admin/catalogues/*`, `d2c/specs/*`, `lib/d2c/*`).

---

## Global Constraints

- Follow `dfurn-erp` and `dfurn-ui-engineering` standards: 5-color palette (`#000000` active, `#FF7700` primary CTA, `#FAF8F5`/`#F4F3ED` surfaces, `#E5DFD3` border, `#27AE60`/`#E74C3C` semantic), strict `L × B × H mm` dimension format, and **zero em dashes** (`\u2014`) anywhere in UI or responses.
- Keep Next.js 16 `cacheComponents: true` compatibility: do **not** add `export const dynamic = 'force-dynamic'` in any page/layout; rely on server auth/cookies or `<Suspense>`.
- Separate pure calculation/validation helpers (`src/lib/products/process-bom-rules.ts`, `src/lib/d2c/variant-warnings.ts`) from `@/lib/prisma` so `node --test` executes them directly without Next.js runtime dependencies.
- Keep existing `MasterProduct.bom` JSON shape backward-compatible with `src/lib/inventory/bom-explosion.ts` (`bom.sections.*.parts[]` containing `code`, `name`, `materialId`, `materialCode`, `qtyPerUnit`, `wastagePct`, `uom`).
- Keep `/inventory` strictly for **Raw Material Inventory** and `/d2c/inventory` strictly for **Finished Goods (FG) Inventory**, with clear navigation labels and direct cross-links between them.

## Review Focus

1. **BOM explosion backward compatibility**: Products configured with both `assembly` parts and non-part `consumables` (foam, glue, hardware, packaging) must flatten cleanly in `bom-explosion.ts` without losing `qtyPerUnit` or double-counting wastage.
2. **Dual-cost integrity on Step 5 Costing**: Changing a Raw Material's `unitCostPaise` or adding a BOM line/Process must recompute suggested cost without silently clobbering manually locked overrides unless the staff clicks recalculate.
3. **RBAC on Process Master & Product Config**: `INVENTORY` / `MANAGER` / `SUPER_ADMIN` permissions must guard `/products/processes` and `/api/products/processes`, preventing unauthorized edits while letting authorized product engineers read premade processes.
4. **D2C Dirty State & Self-Check Prevention**: Editing fields in `ProductEditorClient` must surface an unsaved-changes counter (`Discard` / `Save Changes`) and warn on browser navigation; outlier price checks (`looks off`) must warn without blocking deliberate saves.
5. **Additive DB Migration Safety**: New Prisma models/fields must be pushed safely (`npx prisma migrate diff` preview + `npx prisma db push --skip-generate`) and verified against empty DB tables before runtime.

---

## Phase 1: Schema, RBAC, Navigation Clarity & Process Master Module

### Task 1: Schema (`ManufacturingProcess`), RBAC & Sidebar Clarity

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `src/lib/rbac/permissions.ts`
- Modify: `src/app/(dashboard)/Sidebar.tsx`
- Modify: `src/components/inventory/RawInventoryClient.tsx`
- Modify: `src/components/d2c-admin/InventoryClient.tsx`
- Test: `tests/product-process-bom.test.js`

**Interfaces:**
- Produces:
  - Prisma model `ManufacturingProcess` (`id`, `code`, `name`, `departmentId`, `department`, `categoryTag`, `defaultMinutes`, `laborCostInr`, `energyCostInr`, `description`, `sortOrder`, `isActive`, `createdAt`, `updatedAt`)
  - Optional relation on `Department`: `processes ManufacturingProcess[]`
  - Permission key `'products.processes'` in `PERMISSION_MODULES`, `DEFAULT_ROLE_PERMISSIONS` (`SUPER_ADMIN`, `MANAGER`, `INVENTORY`), and `getRequiredPermissionForApiPath` / `getRequiredPermissionForPagePath`.

- [ ] **Step 1: Write failing RBAC & route test**
  Create `tests/product-process-bom.test.js` testing `DEFAULT_ROLE_PERMISSIONS` for `'products.processes'` on `SUPER_ADMIN`, `MANAGER`, `INVENTORY`, and `SALES` (`false`).
- [ ] **Step 2: Run test to verify failure**
  Run: `node --test tests/product-process-bom.test.js`
  Expected: FAIL (`products.processes` not registered).
- [ ] **Step 3: Update Prisma schema, RBAC, Sidebar labels & Inventory cross-links**
  - Add `ManufacturingProcess` model + `Department.processes` in `prisma/schema.prisma`.
  - Add `'products.processes'` in `src/lib/rbac/permissions.ts` (`PERMISSION_MODULES`, `DEFAULT_ROLE_PERMISSIONS`, page rule for `/products/processes`, API rule for `/api/products/processes`).
  - Update `src/app/(dashboard)/Sidebar.tsx` under Products:
    - Rename `"Main Inventory"` -> `"Raw Material Inventory"` (`/inventory`)
    - Add `"Manufacturing Processes"` (`/products/processes`)
  - Add header action links between `/inventory` ("View FG Inventory -> /d2c/inventory") in `RawInventoryClient.tsx` and `/d2c/inventory` ("Raw Material Inventory -> /inventory") in `InventoryClient.tsx`.
- [ ] **Step 4: Validate schema & run test**
  Run: `npx prisma validate && npx prisma generate && node --test tests/product-process-bom.test.js`
  Expected: PASS.
- [ ] **Step 5: Commit**
  Message: `feat(products,rbac): add ManufacturingProcess model, RBAC key, and clear inventory navigation`

---

### Task 2: Premade Process Library Module (`/products/processes`) & Pure Costing/BOM Rules

**Files:**
- Create: `src/lib/products/process-bom-rules.ts`
- Create: `src/lib/products/default-processes.ts`
- Create: `src/app/api/products/processes/route.ts`
- Create: `src/app/api/products/processes/[id]/route.ts`
- Create: `src/app/(dashboard)/products/processes/page.tsx`
- Create: `src/components/products/ProcessesMasterClient.tsx`
- Test: `tests/product-process-bom.test.js`

**Interfaces:**
- Produces in `src/lib/products/process-bom-rules.ts`:
  - `StructuredProcessStep`: `{ processId?: string; code?: string; name: string; minutes: number; laborCostInr: number; energyCostInr: number; notes?: string }`
  - `StructuredBomPart`: `{ code: string; name: string; l: number; w: number; thk: number; sourcing: 'in-house' | 'outsourced' | 'both'; materialId?: string; materialCode?: string; materialName?: string; uom?: string; qtyPerUnit: number; wastagePct?: number }`
  - `computeBomMaterialCostInr(parts, materialsByIdOrCode): { totalMaterialCostInr: number; mappedCount: number; unmappedCount: number }`
  - `computeProcessChartCostInr(processChart): { totalLaborCostInr: number; totalEnergyCostInr: number; totalMinutes: number; stepCount: number }`
  - `normalizeProcessChartMap(rawChart, processCatalogByIdOrName): Record<string, StructuredProcessStep[]>` (handles legacy `string[]` steps safely!)
- Produces in `src/lib/products/default-processes.ts`:
  - `DEFAULT_MANUFACTURING_PROCESSES`: 18 furniture factory operations across `Carpentry`, `Edge Banding`, `Finishing & Polish`, `Metal Fabrication`, `Assembly`, plus `Upholstery & Tailoring` / `Packaging & QC` (auto-seeded on first `GET` or SSR if table is empty).

- [ ] **Step 1: Add unit tests for `computeBomMaterialCostInr`, `computeProcessChartCostInr`, and `normalizeProcessChartMap`** (including legacy `string[]` charts + wastage math + unmapped count).
- [ ] **Step 2: Run `node --test tests/product-process-bom.test.js` to verify RED.**
- [ ] **Step 3: Implement `process-bom-rules.ts`, `default-processes.ts`, API routes (`/api/products/processes`, `/api/products/processes/[id]`), and `/products/processes` page + `ProcessesMasterClient.tsx`.**
  - Enforce RBAC (`products.processes` for mutations; authenticated ERP product viewer for `GET`).
  - Support search, department filter chips (`#000000` active), inline create/edit modal (`#FF7700` Save), active/inactive toggle, and safe delete block if needed.
- [ ] **Step 4: Run `node --test tests/product-process-bom.test.js` and `npx tsc --noEmit`.**
- [ ] **Step 5: Commit.**

---

## Phase 2: Premade Processes & Raw Material Selection in ERP Product Making

### Task 3: Upgrade `ProductConfigWorkspace` Steps 1, 2, 3 & 5 + BOM Explosion Sync

**Files:**
- Modify: `src/app/api/products/config/route.ts`
- Modify: `src/app/(dashboard)/products/components/ProductConfigWorkspace.tsx`
- Modify: `src/lib/inventory/bom-explosion.ts` (support `sections.consumables` as well as `sections.assembly` and honor `wastagePct`)
- Modify: `src/lib/inventory/bom-rules.ts`
- Test: `tests/product-process-bom.test.js`

**Interfaces:**
- `GET /api/products/config` returns `availableProcesses` (`ManufacturingProcess[]` filtered cleanly) and `rawMaterials` (active `RawMaterial[]` with current free stock balance & unitCostInr) alongside `entity`.
- Step 1 (`Process Chart`): Dept cards let staff click **Add Premade Process** (checkbox picker by dept + search), reorder ↑/↓, edit step `minutes` / `laborCostInr` / `energyCostInr`, or add a custom one-off step.
- Step 2 (`Bill of Materials`): Keeps cut parts (`code`, `name`, `l × w × thk`, `sourcing`, `qtyPerUnit`) **and** separates **General Consumables & Hardware** (foam, adhesive, fasteners, upholstery backing, cartons) stored cleanly under `bom.sections.consumables.parts`.
- Step 3 (`Part & Raw Material Mapping`): Interactive table mapping **every BOM part & consumable** to an actual `RawMaterial` (`materialId`, `materialCode`, `uom`, `qtyPerUnit`, `wastagePct`), showing live `/inventory` stock badge (`In Stock` / `Low` / `Out`) and material line cost.
- Step 5 (`Costing`): Shows breakdown from BOM + Process Chart with **"Auto-Calculate from BOM & Processes"** button updating `materialCost`, `labourCost`, `energyCost`, `totalCost`, and `marginPct`.

- [ ] **Step 1: Add failing test for `wastagePct` & multi-section BOM extraction (`assembly` + `consumables`) in `bom-explosion` / `bom-rules`.**
- [ ] **Step 2: Run unit test to verify failure.**
- [ ] **Step 3: Update `bom-rules.ts`, `bom-explosion.ts`, `/api/products/config/route.ts`, and `ProductConfigWorkspace.tsx`.**
- [ ] **Step 4: Run `node --test tests/product-process-bom.test.js tests/inventory-bom-explosion.test.js` and `npx tsc --noEmit`.**
- [ ] **Step 5: Commit.**

---

### Task 4: Master Product Creation Wizard Upgrade & One-Click ERP -> D2C Sync

**Files:**
- Modify: `src/app/(dashboard)/products/components/MasterProductWizardModal.tsx`
- Modify: `src/app/(dashboard)/products/components/ProductDetailModal.tsx`
- Modify: `src/app/(dashboard)/products/ProductsClient.tsx`
- Modify: `src/app/(dashboard)/products/page.tsx`
- Modify: `src/app/api/products/master-products/route.ts`
- Create: `src/app/api/products/master-products/[id]/publish-d2c/route.ts`
- Test: `tests/product-process-bom.test.js`

**Interfaces:**
- Upgrade `MasterProductWizardModal` with:
  - Step 4: **Processes & Raw Materials Quick-Setup** (pick premade processes grouped by chosen `selectedDeptIds` + pick initial `RawMaterial` lines with `qtyPerUnit`) right inside creation!
  - Save action supports both **"Create Product"** and **"Create & Open Full Config Workspace"**.
- Add `POST /api/products/master-products/[id]/publish-d2c`:
  - Upserts a draft `D2cProduct` linked via `masterProductId` + transfers `sizesJson` (`L × B × H mm`) and starter `D2cProductVariant` link (`erpVariantId`) -> returns `/d2c/products/[slug]`.
  - Expose **"Push / Edit in D2C Storefront"** button inside `ProductDetailModal.tsx`.

- [ ] **Step 1: Add unit test for wizard payload normalization (`buildInitialProcessChartAndBom`) and D2C publish payload builder.**
- [ ] **Step 2: Verify test fails (RED).**
- [ ] **Step 3: Implement wizard steps, API persistence, D2C publish endpoint, and `ProductDetailModal` button.**
- [ ] **Step 4: Run unit tests + `npx tsc --noEmit`.**
- [ ] **Step 5: Commit.**

---

## Phase 3: Complete Product-Making Parity from `dfurn-d2c-main (2)`

### Task 5: Master Catalogues & Category Master Specs Parity

**Files:**
- Modify: `src/components/d2c-admin/CataloguesClient.tsx`
- Modify: `src/app/api/d2c-admin/catalogues/route.ts`
- Modify: `src/components/d2c-admin/CategorySpecsClient.tsx`
- Modify: `src/app/api/d2c-admin/categories/route.ts`
- Test: `tests/d2c-review-fixes.test.js`

**Interfaces:**
- `CataloguesClient` (`/d2c/catalogues`):
  - Group books by material family (`Indoor fabric`, `Outdoor fabric`, `Outdoor rope`, `Powder coat`, `Pre-laminated wood`, `Laminate`).
  - Show supplier / B2B rate / width / composition / tier metadata, **Rename Shade**, **Add Shade** (server generates next sequential `BOOK-NN` code + optional swatch upload + hex), and **Approve Catalogue**.
- `CategorySpecsClient` (`/d2c/categories/[slug]/specs`):
  - Reorder parameters (↑ / ↓), pick `Customisable` source (`Values` vs `Catalogue selection` with allowed catalogues & `Own fabric` toggle), and edit collection pincode regions (`collectRegions`).

- [ ] **Step 1: Add unit test for auto next-shade-code generator & `masterSpecsJson` validation.**
- [ ] **Step 2: Verify RED.**
- [ ] **Step 3: Implement `CataloguesClient`, `CategorySpecsClient`, and supporting `PATCH`/`POST` API handlers.**
- [ ] **Step 4: Verify GREEN + `npx tsc --noEmit`.**
- [ ] **Step 5: Commit.**

---

### Task 6: D2C Product Workbench Parity (Dirty Bar, B2B Cost/Outlier Warnings, Process/BOM Health, AI Copy Drafts)

**Files:**
- Create: `src/lib/d2c/variant-warnings.ts`
- Create: `src/app/api/d2c-admin/products/[slug]/ai-draft/route.ts`
- Modify: `src/components/d2c-admin/ProductEditorClient.tsx`
- Modify: `src/components/d2c-admin/ProductVariantsTab.tsx`
- Modify: `src/components/d2c-admin/ProductTextTab.tsx`
- Modify: `src/app/(dashboard)/d2c/products/[slug]/page.tsx`
- Test: `tests/product-process-bom.test.js`

**Interfaces:**
- `detectVariantOutlierWarnings(variants)`: flags >2.5x/0.4x price jumps across sizes or unusual discount differences (`looks off`) without blocking deliberate saves.
- `ProductEditorClient`:
  - Dirty state tracker + floating sticky top bar (`Unsaved changes · Discard / Save Changes`) + `window.beforeunload` navigation warning.
  - Passes linked `masterProduct` process count, raw material count, and `fabricBooks` B2B rates into `ProductVariantsTab` (displaying B2B fabric ₹/m per shade and ERP BOM/Process health pill per variant).
  - Supports **Custom Option Groups** from master fabric card (`kind: 'fabric'`) in Tab 3 (`Options`).
- `ProductTextTab` + `/api/d2c-admin/products/[slug]/ai-draft`:
  - **"Draft with AI"** button generates deterministic/Gemini-assisted SEO title, meta description, intro, 3–5 highlights, and shade alt text from specs & shades—previewed for explicit **"Apply Draft"** approval (never auto-saved).

- [ ] **Step 1: Add failing unit tests for `detectVariantOutlierWarnings` and deterministic fallback copy draft builder.**
- [ ] **Step 2: Run tests to verify RED.**
- [ ] **Step 3: Implement `variant-warnings.ts`, `ai-draft/route.ts`, and UI updates across `ProductEditorClient.tsx`, `ProductVariantsTab.tsx`, `ProductTextTab.tsx`, and `d2c/products/[slug]/page.tsx`.**
- [ ] **Step 4: Run full verification pipeline (`npx prisma validate`, `npx tsc --noEmit`, all `node --test` suites, `npm run build`, and `npx prisma db push` if schema changed).**
- [ ] **Step 5: Commit & verify localhost production server.**
