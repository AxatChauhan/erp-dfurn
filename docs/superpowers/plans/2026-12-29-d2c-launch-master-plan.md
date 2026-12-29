# D'furn D2C Storefront, ERP Control Center & Main Inventory Launch Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the D2C ERP module (`src/app/(dashboard)/d2c/*`), align its product/variant creation flow with `C:\Users\DELL\Downloads\dfurn-d2c-main (1)\dfurn-d2c-main`, build the Main Inventory & Raw Material database with automated BOM explosion and low-stock alerts on order arrival, ship full user/retention analytics at `/d2c/analytics`, and close all large-scale D2C launch blockers before 1st Jan 2027.

**Architecture:** Extend `prisma/schema.prisma` with normalized raw-material inventory, BOM consumption checks, in-app ERP notifications, session/funnel analytics, cart persistence, and product reviews while keeping all storefront reads fast via Next.js Server Components (`Promise.all`) and server-side pricing/stock calculations. Modularize the D2C product editor into focused tab components backed by pure domain helpers so every business rule is unit-tested under `node --test`.

**Tech Stack:** Next.js 16.5 (App Router), React 19, TypeScript 5, Prisma 5.20 + PostgreSQL, Tailwind CSS 4, `node:test`, Playwright, Razorpay API, MSG91 SMS, SMTP/Resend Email, Firebase Cloud Messaging (FCM).

**Spec:** User requirements (29 Dec 2026) + client reference at `C:\Users\DELL\Downloads\dfurn-d2c-main (1)\dfurn-d2c-main` (including `docs/DECISIONS.md` and `docs/superpowers/specs/2026-12-07-admin-products-design.md`).

## Global Constraints

- **Target launch date:** 1st Jan 2027 (all launch-critical tasks Phases 1 to 5 must pass verification gates prior to cutover).
- **UI & formatting rules (`dfurn-erp` / `dfurn-ui-engineering`):** Zero em dashes (`—`) anywhere in user-facing text, error messages, or tooltips (use `–` for empty values and `·` as separators). Selected/active state is strictly `#000000`; primary CTA/brand mark is `#FF7700`; tri-state status is Green (`#27AE60`), Orange (`#FF7700`), Red (`#E74C3C`).
- **Dimensions & currency:** Always display `L <mm> × B <mm> × H <mm> mm` (never `W`) and Indian Rupee formatting (`₹`, paise integers in DB).
- **Performance & SSR:** No client-side `useEffect` fetch waterfalls on dashboard tables; use Next.js Server Components with `Promise.all` and `useDeferredValue` for search.
- **No shortcuts:** All mutations show a blocking overlay (`BlockingSaveOverlay`), prices follow maker-checker (`typedById !== checkedById`), and raw-material / FG ledgers are insert-only.
- **Verification gates:** Every phase concludes with `npx prisma validate`, `npx tsc --noEmit`, relevant `node --test` suites, and `npm run build` at final handoff.

## Review Focus

1. **Cross-variant shade/size edits wiping verified prices:** When a staff member adds or removes sizes or shades in the product editor, existing verified variants (`checkedById` set) must remain intact while newly generated combinations enter as unverified (`Needs Check`) and removed shades deactivate rather than deleting order-history references.
2. **Double-deduction or false low-stock alerts on idempotent payment webhooks:** Razorpay retries or duplicate webhook deliveries (`D2cPaymentEvent`) must never run BOM explosion, reserve raw materials, or fire duplicate admin alerts twice for the same order.
3. **Finished Goods vs. Made-to-Order BOM split:** If an order has 3 units of a SKU and 2 are `free` in `D2cStockEntry` (FG), BOM raw-material explosion must only calculate materials for the remaining 1 unit to manufacture, never all 3.
4. **Checkout OTP bypass & stale cart prices:** `place-order` must verify the shopper's session or OTP token matches the order mobile, and server pricing (`resolveServerOrderPricing`) must ignore any client-supplied totals or unverified variant prices.
5. **Ephemeral media uploads & unconfigured cron on non-Vercel hosts:** Media uploads in production must fail loudly if persistent object storage (`NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` or S3/R2) is unconfigured, and `d2c-expire-unpaid` must support a standard bearer secret callable from any host cron.

---

## Phase 1: Main Inventory, Raw Material DB, BOM Explosion & Order-Arrival Alerts

### Task 1: Schema Extensions & RBAC Permissions

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `src/lib/rbac/permissions.ts`
- Test: `tests/d2c-rbac.test.js`

**Interfaces:**
- Produces Prisma models: `RawMaterial`, `RawMaterialStockEntry`, `D2cOrderMaterialCheck`, `ErpInAppNotification`, `D2cAnalyticsSession`, `D2cAnalyticsEvent`, `D2cCustomerCartItem`, `D2cProductReview`, `D2cWishlistItem`.
- Produces permission keys in `PERMISSION_MODULES`: `inventory.view`, `inventory.edit`, `inventory.procure`, plus `d2c.analytics`.

- [ ] **Step 1: Write failing RBAC test for new inventory & analytics permission keys**

Add assertion in `tests/d2c-rbac.test.js` checking `PERMISSION_MODULES` exposes `inventory.view`, `inventory.edit`, `inventory.procure`, and `d2c.analytics`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/d2c-rbac.test.js`
Expected: FAIL because `inventory` module permissions do not exist yet.

- [ ] **Step 3: Add models to `prisma/schema.prisma`**

Add:
- `RawMaterial` (`id`, `code` unique, `name`, `category` e.g. `Board | Laminate | Fabric | Hardware | Foam | Metal | Packaging`, `uom`, `reorderLevel Float`, `minOrderQty Float`, `leadTimeDays Int`, `unitCostPaise Int`, `supplierName String?`, `catalogueEntryId String?`, `isActive Boolean`, `stockEntries`, `checks`).
- `RawMaterialStockEntry` (`id`, `materialId`, `qty Float`, `entryType` (`INWARD | CONSUME | RESERVE | RELEASE | ADJUSTMENT`), `referenceType` (`D2C_ORDER | JOB_ORDER | PO | MANUAL`), `referenceId String?`, `unitCostPaise Int`, `note`, `createdById`, `createdAt`).
- `D2cOrderMaterialCheck` (`id`, `orderId` unique, `fgCoveredUnits Int`, `mtoUnits Int`, `hasShortage Boolean`, `shortageCount Int`, `breakdownJson Json`, `checkedAt DateTime`).
- `ErpInAppNotification` (`id`, `userId String?`, `roleTarget String?`, `kind` (`D2C_ORDER_ARRIVED | LOW_STOCK_ALERT | SYSTEM`), `title`, `body`, `href`, `payloadJson Json?`, `isRead Boolean`, `createdAt`).
- `D2cAnalyticsSession` (`id`, `visitorId`, `customerId String?`, `landingPath`, `source`, `campaign`, `device`, `pageCount Int`, `startedAt`, `lastSeenAt`, `convertedOrderId String?`).
- `D2cAnalyticsEvent` (`id`, `sessionId`, `visitorId`, `customerId String?`, `eventType`, `path`, `productSlug String?`, `searchQuery String?`, `metaJson Json?`, `createdAt`).
- `D2cCustomerCartItem` (`id`, `customerId`, `slug`, `sizeCode`, `shadeCode String?`, `qty Int`, `selectedOptionsJson Json?`, `updatedAt`).
- `D2cProductReview` (`id`, `productId`, `orderId String?`, `customerId String?`, `reviewerName`, `rating Int`, `title`, `comment`, `photoUrls String[]`, `isVerifiedBuyer Boolean`, `status` (`PENDING | APPROVED | REJECTED`), `createdAt`).
- `D2cWishlistItem` (`id`, `customerId`, `productId`, `variantKey String?`, `createdAt`, `@@unique([customerId, productId])`).
- Extend `D2cCoupon` with `applicableCategorySlugs String[] @default([])` and `applicableProductSlugs String[] @default([])`.

- [ ] **Step 4: Register RBAC permissions in `src/lib/rbac/permissions.ts`**

Add the `inventory` module (`inventory.view`, `inventory.edit`, `inventory.procure`) and add `d2c.analytics` under the `d2c` module.

- [ ] **Step 5: Push schema & verify tests**

Run: `npx prisma validate && npx prisma generate && node --test tests/d2c-rbac.test.js`
Expected: PASS and valid Prisma client generated.

- [ ] **Step 6: Commit**

```bash
git add prisma/schema.prisma src/lib/rbac/permissions.ts tests/d2c-rbac.test.js
git commit -m "feat(schema): add raw material inventory, order alerts, analytics, and D2C launch models"
```

---

### Task 2: Raw Material Inventory & BOM Explosion Engine

**Files:**
- Create: `src/lib/inventory/raw-material-service.ts`
- Create: `src/lib/inventory/bom-explosion.ts`
- Create: `src/app/api/inventory/raw-materials/route.ts`
- Create: `src/app/api/inventory/raw-materials/[id]/ledger/route.ts`
- Test: `tests/inventory-bom-explosion.test.js`

**Interfaces:**
- Produces `computeMaterialBalances(entries)` in `src/lib/inventory/raw-material-service.ts` returning `{ onHand, reserved, available }` per `materialId`.
- Produces `evaluateOrderRawMaterials(orderId: string)` and pure `calculateOrderMaterialRequirements(input)` in `src/lib/inventory/bom-explosion.ts` returning `{ fgCoveredUnits, mtoUnits, materialsRequired: Array<{ materialId, code, name, uom, requiredQty, availableQty, reorderLevel, shortageQty, needsOrder, belowReorder }>, unmappedLines: string[] }`.

- [ ] **Step 1: Write failing unit tests for FG-first split, BOM + fabric explosion, and low-stock flagging**

Write tests in `tests/inventory-bom-explosion.test.js` covering:
1. Order qty 3 with FG `free = 2` explodes BOM for `mtoUnits = 1` only.
2. BOM part mapped to `RawMaterial` (`qtyPerUnit * mtoUnits`) + `D2cShade` linked via `CatalogueEntry.materialIds` using `size.fabricMeters * mtoUnits`.
3. Material with `available = 5`, `required = 8`, `reorderLevel = 10` sets `shortageQty = 3`, `needsOrder = true`, `belowReorder = true`.
4. Material with `available = 12`, `required = 4`, `reorderLevel = 10` leaves `availableAfter = 8 < 10`, flagging `belowReorder = true`, `needsOrder = false`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/inventory-bom-explosion.test.js`
Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Implement `src/lib/inventory/raw-material-service.ts` & `src/lib/inventory/bom-explosion.ts`**

- Implement insert-only stock ledger helpers (`INWARD`, `CONSUME`, `RESERVE`, `RELEASE`, `ADJUSTMENT`) and `getRawMaterialsSnapshot()`.
- In `bom-explosion.ts`, query `D2cOrder` lines -> `D2cProductVariant` (using `erpVariantId` -> `Variant.bom` fallback `D2cProduct.masterProduct.bom`), resolve fabric meters from `parseSizesJson(product.sizesJson)` + `D2cShade.catalogueEntry.materialIds`, subtract FG `free` from `getInventorySnapshot()`, and compute exact shortages.
- Support optional `reserveOnConfirm` transactionally inside `evaluateAndPersistOrderMaterialsTx(tx, orderId)`.

- [ ] **Step 4: Implement API routes `/api/inventory/raw-materials` and `/api/inventory/raw-materials/[id]/ledger`**

Enforce `requireAnyPermissionApi(req, ['inventory.view'])` on `GET` and `inventory.edit` on `POST`/`PATCH`. Return HTTP 409 on duplicate `code`, and block negative adjustments below `0` unless explicit override.

- [ ] **Step 5: Run tests & typecheck**

Run: `node --test tests/inventory-bom-explosion.test.js && npx tsc --noEmit`
Expected: PASS, 0 TypeScript errors.

- [ ] **Step 6: Commit**

```bash
git add src/lib/inventory/ src/app/api/inventory/ tests/inventory-bom-explosion.test.js
git commit -m "feat(inventory): add raw material ledger, API, and BOM explosion engine"
```

---

### Task 3: Order-Arrival Low-Stock Alerts & Main Inventory ERP Screen

**Files:**
- Create: `src/lib/d2c/order-arrival-alert.ts`
- Create: `src/app/(dashboard)/inventory/page.tsx`
- Create: `src/components/inventory/RawInventoryClient.tsx`
- Create: `src/app/api/notifications/route.ts`
- Modify: `src/lib/d2c/checkout-service.ts` (inside `settleRazorpayWebhook`)
- Modify: `src/app/(dashboard)/Sidebar.tsx`
- Test: `tests/d2c-order-arrival-alert.test.js`

**Interfaces:**
- Produces `notifyOrderArrivalAndMaterialCheck(orderId: string): Promise<void>` in `src/lib/d2c/order-arrival-alert.ts`.
- Produces `/inventory` Server Component page + `/api/notifications` (`GET` unread list, `PATCH` mark read).

- [ ] **Step 1: Write failing test for alert message formatting & idempotent execution**

Test in `tests/d2c-order-arrival-alert.test.js` verifying `buildOrderArrivalAlertPayload` produces a concise summary naming the order ID, total items, materials to order (`shortageQty`), and low-stock items (`belowReorder`), with zero em dashes.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/d2c-order-arrival-alert.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `notifyOrderArrivalAndMaterialCheck` and wire into `settleRazorpayWebhook`**

- Inside `settleRazorpayWebhook` (`src/lib/d2c/checkout-service.ts`), after confirming the order and issuing the receipt/job order, call `notifyOrderArrivalAndMaterialCheck(payment.orderId)`.
- `notifyOrderArrivalAndMaterialCheck` skips if `D2cOrderMaterialCheck` already exists for `orderId`, runs `evaluateAndPersistOrderMaterialsTx`, writes `ErpInAppNotification` rows (`D2C_ORDER_ARRIVED` and if shortages exist `LOW_STOCK_ALERT`), and dispatches `sendPushToAdmins` via `src/lib/telephony/admin-notifications.ts` (plus optional WhatsApp/email alert to procurement).

- [ ] **Step 4: Build `/inventory` Main Inventory & Raw Materials page + Notification Bell in `Sidebar.tsx`**

- Build `src/app/(dashboard)/inventory/page.tsx` using SSR `Promise.all` (no client fetch waterfall) displaying Raw Materials table with category filter chips (`#000000` active), `On Hand`, `Reserved`, `Available`, `Reorder Level`, tri-state stock status badge, Stock Inward/Adjust modal, and "Pending D2C Procurement Needs" banner linking directly to orders causing shortages.
- Add `Main Inventory` link in `Sidebar.tsx` (gated by `inventory.view`) and an in-app Notification Bell drawer polling `/api/notifications` with unread count and "Mark all read".

- [ ] **Step 5: Run tests & verify build**

Run: `node --test tests/d2c-order-arrival-alert.test.js && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/d2c/order-arrival-alert.ts src/lib/d2c/checkout-service.ts src/app/(dashboard)/inventory/ src/components/inventory/ src/app/api/notifications/ src/app/(dashboard)/Sidebar.tsx tests/d2c-order-arrival-alert.test.js
git commit -m "feat(inventory): build main raw material dashboard and order-arrival low-stock alerts"
```

---

## Phase 2: Reference-Aligned Product & Variant Making Flow

### Task 4: Variant Matrix Builder & Fabric Chain Domain Logic

**Files:**
- Create: `src/lib/d2c/variant-matrix.ts`
- Modify: `src/app/api/d2c-admin/products/[slug]/route.ts`
- Modify: `src/app/api/d2c-admin/products/[slug]/variants/route.ts`
- Test: `tests/d2c-variant-matrix.test.js`

**Interfaces:**
- Produces `computeVariantMatrixPlan(params: { slug, sizes, offeredShadeCodes, ownFabricSend, ownFabricCollect, existingVariants, shadeMap })` returning `{ toCreate, toReactivate, toDeactivate }` without deleting existing variants or clearing verified prices on untouched variants.

- [ ] **Step 1: Write failing tests for matrix sync & maker-checker preservation**

Test in `tests/d2c-variant-matrix.test.js`:
1. 2 sizes × 3 shades + own fabric produces 8 expected `variantKey`s (`<size>:<shade>` and `<size>:own`).
2. Existing verified variant keeps `checkedById` and `mrpPaise` untouched when a new shade is added.
3. Removing a shade sets `isActive: false` instead of deleting the row.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/d2c-variant-matrix.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `computeVariantMatrixPlan` and auto-sync in `PUT /api/d2c-admin/products/[slug]`**

When `sizesJson`, `offeredShadeCodes`, `ownFabricSend`, or `ownFabricCollect` changes on `PUT`, automatically upsert/reactivate/deactivate `D2cProductVariant` rows inside a Prisma transaction and return the updated `variants` + `readiness`. Also support linking `erpVariantId` per `D2cProductVariant` in `POST /api/d2c-admin/products/[slug]/variants`.

- [ ] **Step 4: Run tests**

Run: `node --test tests/d2c-variant-matrix.test.js tests/d2c-pricing-readiness.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/d2c/variant-matrix.ts src/app/api/d2c-admin/products/ tests/d2c-variant-matrix.test.js
git commit -m "feat(d2c-catalog): auto-sync size x shade variant matrix and ERP variant linking"
```

---

### Task 5: Reference-Style Product Workbench UI (Specs, Shade Picker, Collapsible Variants, Copy & Preview)

**Files:**
- Modify: `src/components/d2c-admin/ProductEditorClient.tsx`
- Create: `src/components/d2c-admin/ProductSpecsTab.tsx`
- Create: `src/components/d2c-admin/ShadePickerModal.tsx`
- Create: `src/components/d2c-admin/ProductVariantsTab.tsx`
- Create: `src/components/d2c-admin/ProductTextTab.tsx`
- Create: `src/app/showcase/preview/[token]/page.tsx`
- Create: `src/app/api/d2c-admin/products/[slug]/preview-link/route.ts`

**Interfaces:**
- Produces 5 focused tabs matching `dfurn-d2c-main`:
  - `ProductSpecsTab` + `ShadePickerModal`: Category master spec rows (inherited vs overridden vs hidden), 3-step Fabric Chain (Fabric Type → Visual Shade Picker grouped by Catalogue & Tier with search, duplicate-name lock, drag/reorder default shade → Own Fabric), and Sizes (`L × B × H mm`, `fabricMeters`, `fabricMinWidthCm`).
  - `ProductVariantsTab`: Collapsible grey size/seater group headers with inline dimensions/fabric meters, filter chips (`All`, `Needs Photo`, `Needs Price/Check`, `Ready`), bulk `Upload many photos` matching filenames by `<sizeCode>-<shadeCode>` or SKU, Fabric B2B/MRP rate per meter display, per-variant `erpVariantId` selector, and `Verify n pending` bulk checker button.
  - `ProductTextTab`: Vertical sub-tabs (`Search & Social`, `About`, `FAQs`, `Alt Texts`), live char counters, and live Google/WhatsApp/Instagram preview cards.
  - `Preview as customer`: Generates signed 24h preview token allowing staff to inspect unpublished/paused products on `/showcase/preview/[token]`.

- [ ] **Step 1: Build `ShadePickerModal.tsx` and `ProductSpecsTab.tsx`**

Implement grouped shade selection (Fabric Type → Book → Tier), duplicate-name warning, and drag/arrow reordering so index 0 is the storefront default shade.

- [ ] **Step 2: Build `ProductVariantsTab.tsx` with collapsible size rows & bulk photo upload**

Group variants by `sizeCode` with inline size/fabric-meter editing, `Starting from ₹...` banner, SKU-matched multi-file upload, and maker-checker verify actions.

- [ ] **Step 3: Build `ProductTextTab.tsx` and `/showcase/preview/[token]`**

Add FAQ editor (`faqsJson`), SERP/WhatsApp/IG snippet preview card, and HMAC-signed 24h preview token route bypassing `isPaused` / `readiness` only for valid tokens.

- [ ] **Step 4: Wire tabs + unsaved-changes Discard/Save bar in `ProductEditorClient.tsx`**

Enforce Black (`#000000`) active tabs, Orange (`#FF7700`) Save CTA, `BlockingSaveOverlay`, and zero em dashes.

- [ ] **Step 5: Verify TypeScript & catalog tests**

Run: `npx tsc --noEmit && node --test tests/d2c-admin-catalog-api.test.js`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/d2c-admin/ src/app/showcase/preview/ src/app/api/d2c-admin/products/
git commit -m "feat(d2c-admin): align product and variant workbench with reference flow"
```

---

### Task 6: Media Upload Validation & Storage Hardening

**Files:**
- Create: `src/lib/d2c/image-pipeline.ts`
- Modify: `src/app/api/d2c-admin/products/[slug]/media/route.ts`
- Modify: `src/lib/d2c/storage.ts`
- Test: `tests/d2c-storage-audit.test.js`

- [ ] **Step 1: Write failing tests for media file validation & production storage guard**

Add tests in `tests/d2c-storage-audit.test.js` verifying `validateMediaUpload` rejects files > 5 MB, non-image/video extensions, and checks `assertPersistentStorageConfigured()` when `NODE_ENV === 'production'` without Supabase/object storage env vars.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/d2c-storage-audit.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/d2c/image-pipeline.ts` & harden `src/lib/d2c/storage.ts`**

Validate MIME magic bytes (JPEG/PNG/WebP/MP4/WebM), enforce max upload size (5 MB images, 25 MB video), and support optional `sharp` resize/WebP normalization if installed while keeping persistent object storage mandatory in production.

- [ ] **Step 4: Run tests**

Run: `node --test tests/d2c-storage-audit.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/d2c/image-pipeline.ts src/lib/d2c/storage.ts src/app/api/d2c-admin/products/\[slug\]/media/route.ts tests/d2c-storage-audit.test.js
git commit -m "feat(d2c-media): validate media uploads and enforce persistent storage in production"
```

---

## Phase 3: Complete D2C Sub-Modules (Coupons, Login/Cart Sync, Order Tracking & Returns)

### Task 7: Coupons Edit, Category/Product Scoping & Redemption Tracking

**Files:**
- Modify: `src/lib/d2c/pricing-engine.ts`
- Modify: `src/app/api/d2c-admin/coupons/route.ts`
- Modify: `src/components/d2c-admin/CouponsClient.tsx`
- Test: `tests/d2c-pricing-readiness.test.js`

- [ ] **Step 1: Write failing tests for category/product-scoped coupon eligibility**

Test `evaluateCouponDiscount` rejects a coupon scoped to `["sofas"]` when the cart only contains `["beds"]`, and applies discount only to eligible lines when mixed.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/d2c-pricing-readiness.test.js`
Expected: FAIL.

- [ ] **Step 3: Update `pricing-engine.ts`, `coupons/route.ts`, and `CouponsClient.tsx`**

Support `PUT /api/d2c-admin/coupons` for editing coupon dates, `capInr`, `minOrderInr`, `maxUses`, `perMobile`, `applicableCategorySlugs`, and `applicableProductSlugs`; show live `uses / maxUses` progress bar and edit modal in `CouponsClient.tsx`.

- [ ] **Step 4: Run tests**

Run: `node --test tests/d2c-pricing-readiness.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/d2c/pricing-engine.ts src/app/api/d2c-admin/coupons/route.ts src/components/d2c-admin/CouponsClient.tsx tests/d2c-pricing-readiness.test.js
git commit -m "feat(d2c-coupons): add coupon editing, product/category scoping, and usage tracking"
```

---

### Task 8: Customer Login Hardening, Checkout OTP Gate & Persistent DB Cart

**Files:**
- Create: `src/app/api/showcase/cart/route.ts`
- Modify: `src/app/api/showcase/checkout/place-order/route.ts`
- Modify: `src/components/showcase/CheckoutClient.tsx`
- Modify: `src/components/showcase/ShowcaseContext.tsx`
- Modify: `src/components/showcase/AccountDashboardClient.tsx`
- Test: `tests/d2c-customer-auth.test.js`

- [ ] **Step 1: Write failing tests for checkout mobile verification & DB cart sync**

Test in `tests/d2c-customer-auth.test.js` that `place-order` rejects unauthenticated checkout when no verified OTP session matches `body.mobile` (while allowing authenticated customers whose session mobile matches).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/d2c-customer-auth.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `/api/showcase/cart`, checkout OTP gate, and "Sign out everywhere" button**

- Add `GET/PUT /api/showcase/cart` syncing `D2cCustomerCartItem` for logged-in shoppers (`ShowcaseContext` merges localStorage cart into DB on login).
- Require inline OTP verification in `CheckoutClient.tsx` before calling `place-order` when the shopper is not signed in, and enforce matching authenticated `D2cCustomer` mobile in `place-order/route.ts`.
- Add `"Sign out all devices"` button in `AccountDashboardClient.tsx` calling `PATCH /api/showcase/account` with `{ action: 'sign_out_everywhere' }`.

- [ ] **Step 4: Run tests**

Run: `node --test tests/d2c-customer-auth.test.js tests/d2c-checkout-webhook.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/showcase/cart/ src/app/api/showcase/checkout/place-order/route.ts src/components/showcase/ tests/d2c-customer-auth.test.js
git commit -m "feat(d2c-auth): enforce checkout OTP verification, DB cart sync, and sign-out-everywhere"
```

---

### Task 9: Order Tracking Sync, Retry Payment, Self-Serve Cancellation & Claims

**Files:**
- Create: `src/app/api/showcase/order/[id]/claim/route.ts`
- Modify: `src/lib/d2c/orders-service.ts`
- Modify: `src/app/api/jobs/[id]/route.ts` (or job-order update handler to push stage changes back to D2C)
- Modify: `src/app/showcase/order/[id]/page.tsx`
- Modify: `src/components/showcase/AccountDashboardClient.tsx`
- Test: `tests/d2c-orders-refunds.test.js`

- [ ] **Step 1: Write failing tests for ERP JobOrder -> D2C stage sync & self-serve cancel/claim guards**

Test `mapErpJobStatusToD2cStage` and verify `claim` rejects empty descriptions or unauthenticated callers.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/d2c-orders-refunds.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement Retry Payment, Self-Serve Cancel, Claim Ticket, and ERP-to-D2C Sync**

- On `/showcase/order/[id]`: show **"Retry Payment"** button when `order.status === 'awaiting_payment'`; show **"Cancel Order"** button when `canCustomerSelfCancel` is true; show **"Report Damage / Support Request"** modal with image upload creating a `D2cSupportTicket` linked to `orderId`.
- When ERP `JobOrder` production/status updates, automatically sync `D2cOrder.status` + `D2cOrderLine.currentStageIndex` and trigger customer notification.

- [ ] **Step 4: Run tests**

Run: `node --test tests/d2c-orders-refunds.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/showcase/order/ src/lib/d2c/orders-service.ts src/app/showcase/order/ src/components/showcase/AccountDashboardClient.tsx tests/d2c-orders-refunds.test.js
git commit -m "feat(d2c-orders): add payment retry, self-serve cancel/claims, and ERP job stage sync"
```

---

## Phase 4: Site Analytics, User Tracking & Retention Dashboard

### Task 10: Funnel, Session & Retention Telemetry Collector

**Files:**
- Create: `src/lib/d2c/analytics-service.ts`
- Modify: `src/app/api/showcase/track/route.ts`
- Modify: `src/components/showcase/ShowcaseContext.tsx`
- Modify: `src/components/showcase/ProductDetailClient.tsx`
- Modify: `src/components/showcase/ProductsCatalogClient.tsx`
- Test: `tests/d2c-ops-analytics.test.js`

**Interfaces:**
- Produces `recordStorefrontEvent(input)` and `getFullD2cAnalytics(filters: { period: '7d' | '30d' | '90d' | 'fy', source?: string })` returning KPIs, daily/weekly revenue & visit series, conversion funnel (`sessions -> product_view -> add_to_cart -> begin_checkout -> paid_order`), retention metrics (`repeatBuyerPct`, `returningVisitorPct`, `cohort30dRetentionPct`, `avgCustomerLtvPaise`), hourly order heatmap, zero-result search queries, and unserved pincodes.

- [ ] **Step 1: Write failing tests for funnel rates, repeat-buyer retention & bounce rate calculation**

Add tests in `tests/d2c-ops-analytics.test.js` exercising `computeRetentionAndFunnelMetrics` with multi-order customers, single-page bounced sessions, and zero-result searches.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/d2c-ops-analytics.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/d2c/analytics-service.ts` and upgrade `POST /api/showcase/track`**

- Generate/persist anonymous `df_vid` (visitor cookie/localStorage) and `df_sid` (30-min rolling session ID) in `ShowcaseContext.tsx`.
- Emit lightweight non-blocking beacons (`navigator.sendBeacon` / `fetch keepalive`) for `page_view`, `product_view`, `add_to_cart`, `begin_checkout`, and `search_zero_result`, recording both `D2cPageView` (fast daily rollups) and `D2cAnalyticsSession` / `D2cAnalyticsEvent`.
- Link `D2cAnalyticsSession.customerId` and `convertedOrderId` on login and paid checkout.

- [ ] **Step 4: Run tests**

Run: `node --test tests/d2c-ops-analytics.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/d2c/analytics-service.ts src/app/api/showcase/track/route.ts src/components/showcase/ tests/d2c-ops-analytics.test.js
git commit -m "feat(d2c-analytics): track storefront sessions, conversion funnel, and retention cohorts"
```

---

### Task 11: Full `/d2c/analytics` Dashboard UI & CSV Exports

**Files:**
- Modify: `src/app/(dashboard)/d2c/analytics/page.tsx` (replace redirect with SSR analytics page)
- Create: `src/components/d2c-admin/AnalyticsClient.tsx`
- Modify: `src/app/api/d2c-admin/analytics/route.ts`
- Modify: `src/app/(dashboard)/Sidebar.tsx` (direct link to `/d2c/analytics` alongside `/d2c`)

- [ ] **Step 1: Upgrade `/api/d2c-admin/analytics` to support `?period=&tab=&format=csv`**

Return full JSON analytics payload for `overview`, `funnel`, `products`, `regions`, and `traffic`, plus BOM-safe UTF-8 CSV exports for orders, traffic, and retention cohorts.

- [ ] **Step 2: Implement `/d2c/analytics/page.tsx` (SSR) + `AnalyticsClient.tsx`**

Implement 5 Black-pill tabs (`Overview`, `Users & Retention`, `Products`, `Regions & Pins`, `Traffic & UTM`) featuring:
- Period selector (`7d`, `30d`, `90d`, `FY`) + period-over-period delta indicators.
- SVG/CSS clean charts: Revenue vs Visits trend, Conversion Funnel bar breakdown (`View -> Cart -> Checkout -> Paid`), Order Timing Heatmap (Day × Time band), Returning vs New Customer Revenue split, 30/60/90-day Retention table, Zero-Result Search terms, and Unserved Pincode demand.
- Strictly adhere to `dfurn-ui-engineering` palette (`#000000` active tabs, `#FF7700` CTAs, `–` for uncomputed values, zero em dashes).

- [ ] **Step 3: Verify TypeScript & SSR build**

Run: `npx tsc --noEmit`
Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add src/app/(dashboard)/d2c/analytics/page.tsx src/components/d2c-admin/AnalyticsClient.tsx src/app/api/d2c-admin/analytics/route.ts src/app/(dashboard)/Sidebar.tsx
git commit -m "feat(d2c-analytics): launch full site analytics, funnel, and retention dashboard"
```

---

## Phase 5: Large-Scale Store Launch Essentials (Messaging, Reviews/Wishlist, Facets, Marketing & Final Verification)

### Task 12: Real Transactional Email + SMS/WhatsApp Delivery

**Files:**
- Modify: `src/lib/d2c/notify-service.ts`
- Modify: `package.json` (add `nodemailer` + `@types/nodemailer` if using SMTP, or native `fetch` for Resend/MSG91)
- Test: `tests/d2c-notify.test.js`

- [ ] **Step 1: Write failing test for email/SMS payload construction & failure safety**

Test in `tests/d2c-notify.test.js` that `sendD2cEmail` uses configured Resend/SMTP transport when env vars exist, attaches/links order summary cleanly, and never throws uncaught rejections on provider timeout.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/d2c-notify.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement real Email transport (`RESEND_API_KEY` or `SMTP_HOST`) and WhatsApp/SMS template dispatch in `src/lib/d2c/notify-service.ts`**

Support Resend HTTPS API (zero extra binary deps) and optional SMTP fallback, plus MSG91 OTP/order/dispatch templates and `.env.example` documentation of all required keys.

- [ ] **Step 4: Run tests**

Run: `node --test tests/d2c-notify.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/d2c/notify-service.ts tests/d2c-notify.test.js
git commit -m "feat(d2c-notify): wire production email and SMS/WhatsApp dispatch"
```

---

### Task 13: Verified Reviews, Wishlist, Faceted Filtering & GA4 / Meta Pixel Hooks

**Files:**
- Create: `src/app/api/showcase/reviews/route.ts`
- Create: `src/app/api/showcase/wishlist/route.ts`
- Create: `src/app/api/d2c-admin/reviews/route.ts`
- Modify: `src/components/showcase/ProductDetailClient.tsx`
- Modify: `src/components/showcase/ProductsCatalogClient.tsx`
- Modify: `src/app/showcase/layout.tsx`
- Test: `tests/showcase-d2c-ux.test.js`

- [ ] **Step 1: Implement Verified-Buyer Reviews & Wishlist APIs**

- `POST /api/showcase/reviews` checks if the signed-in `D2cCustomer` has a paid/delivered `D2cOrder` containing that `productId` (sets `isVerifiedBuyer: true`), defaults `status: 'PENDING'` for moderation via `/api/d2c-admin/reviews`.
- `GET/POST/DELETE /api/showcase/wishlist` persists saved items for signed-in customers.

- [ ] **Step 2: Add Faceted Filters to `ProductsCatalogClient.tsx` & Review Block to `ProductDetailClient.tsx`**

Add instant filters (`Category`, `Price Band`, `Ready to Deliver Only`, `Material Family`) using `useDeferredValue`, plus verified review cards on product detail pages.

- [ ] **Step 3: Wire GA4 (`ga4Id`) and Meta Pixel (`metaPixelId`) Ecommerce Events in `src/app/showcase/layout.tsx` & `ShowcaseContext.tsx`**

Load scripts only when `D2cSiteConfig.ga4Id` / `metaPixelId` are non-empty, and emit `view_item`, `add_to_cart`, `begin_checkout`, and `purchase` events.

- [ ] **Step 4: Run UX tests & typecheck**

Run: `node --test tests/showcase-d2c-ux.test.js && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/showcase/reviews/ src/app/api/showcase/wishlist/ src/app/api/d2c-admin/reviews/ src/components/showcase/ src/app/showcase/layout.tsx tests/showcase-d2c-ux.test.js
git commit -m "feat(showcase): add verified reviews, wishlist, faceted filters, and GA4/Meta pixel hooks"
```

---

### Task 14: Launch Hardening, GST/Cron Check & Full Verification Gate

**Files:**
- Modify: `src/app/api/cron/d2c-expire-unpaid/route.ts` (support standard `CRON_SECRET` Bearer auth across Vercel or VPS cron)
- Modify: `src/lib/d2c/order-rules.ts` (verify intra-state CGST+SGST vs inter-state IGST calculation on invoice snapshots)
- Create: `tests/e2e/d2c-launch-smoke.spec.ts`

- [ ] **Step 1: Verify GST CGST/SGST vs IGST split & unpaid-order expiry cron auth**

Verify `buildDocumentSnapshot` in `src/lib/d2c/order-rules.ts` splits `gstPaise` 50/50 CGST+SGST when `buyerStateCode === sellerStateCode` (`24` Gujarat) and 100% IGST otherwise; ensure `/api/cron/d2c-expire-unpaid` releases expired unpaid orders cleanly via `CRON_SECRET`.

- [ ] **Step 2: Write Playwright end-to-end launch smoke test (`tests/e2e/d2c-launch-smoke.spec.ts`)**

Cover: browse `/showcase` -> select product/shade -> add to cart -> OTP sign-in -> place order -> sandbox payment webhook -> verify `/d2c/orders/[id]`, `/inventory` low-stock notification, and `/d2c/analytics` render cleanly with zero console errors.

- [ ] **Step 3: Run full verification pipeline**

Run:
```bash
npx prisma validate
npx tsc --noEmit
node --test tests/d2c-*.test.js tests/inventory-*.test.js tests/showcase-*.test.js
npm run build
```
Expected: All schema checks, TypeScript checks, unit tests, and production Next.js build pass with 0 errors.

- [ ] **Step 4: Final pre-launch operational checklist**

Confirm production `.env` values prior to 1st Jan cutover:
- `DATABASE_URL` + `DIRECT_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- `MSG91_AUTH_KEY` + OTP/Order/Dispatch template IDs, `RESEND_API_KEY` (or SMTP)
- `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` + `D2C_MEDIA_BUCKET`
- `CRON_SECRET` scheduled every 15 minutes on `/api/cron/d2c-expire-unpaid`
- `D2cSiteConfig` populated in `/d2c/cms` with Seller GSTIN, Legal Name, Grievance Officer, GA4/Meta Pixel IDs, and approved Policy pages.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/cron/d2c-expire-unpaid/route.ts src/lib/d2c/order-rules.ts tests/e2e/d2c-launch-smoke.spec.ts
git commit -m "chore(d2c-launch): finalize GST invoice split, cron auth, and E2E launch smoke test"
```

---

## Self-Review Checklist

1. **Spec coverage:**
   - Reference product/variant flow (`dfurn-d2c-main`): Tasks 4, 5, 6.
   - Sub-modules (`coupons`, `login handling`, `order tracking`, cart sync, returns/claims): Tasks 7, 8, 9.
   - Main inventory & raw material DB + BOM check + order-arrival low-stock notifications: Tasks 1, 2, 3.
   - Site analytics (`user tracking`, `retention`, `site visits`, funnel, cohorts): Tasks 10, 11.
   - Large-scale D2C store launch essentials (email/SMS, reviews, wishlist, faceted search, GA4/Meta, GST split, cron, E2E smoke test): Tasks 12, 13, 14.
2. **Type consistency:** `RawMaterial`, `RawMaterialStockEntry`, `D2cOrderMaterialCheck`, `ErpInAppNotification`, `D2cAnalyticsSession`, `D2cAnalyticsEvent`, `evaluateOrderRawMaterials`, `notifyOrderArrivalAndMaterialCheck`, `computeVariantMatrixPlan`, `recordStorefrontEvent`, and `getFullD2cAnalytics` are referenced consistently across all tasks.
3. **Zero em dashes:** Verified across the plan text.
