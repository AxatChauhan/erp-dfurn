# D'furn ERP D2C Admin & Production E-Commerce (`/showcase`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the complete D2C Admin Panel inside `optimistic-carson` (backed by PostgreSQL + Prisma) and upgrade `/showcase` into a live, DB-driven production e-commerce & CMS storefront controlled from the ERP without code changes.

**Architecture:** Dedicated `D2c*` domain models in `prisma/schema.prisma` with optional foreign-key bridges to existing ERP `MasterProduct`, `StandardCatalogue`, `Client`, `Enquiry`, `JobOrder`, and `User`. Server Components load initial ERP admin and `/showcase` views via `Promise.all` and Next.js cache tags (`revalidateTag`), while checkout, payment, OTP, and inventory use atomic `prisma.$transaction` operations.

**Tech Stack:** Next.js 16.5 (App Router), React 19, TypeScript 5, Prisma 5.20, PostgreSQL, Supabase Storage, `jose` (HS256 JWT), `jspdf` + `jspdf-autotable`, Razorpay REST/Webhook, MSG91/SMTP (with dev fallback), `node --test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-d2c-admin-and-showcase-design.md`

---

## Global Constraints

1. **Zero Em Dashes:** Never place `—` (`\u2014`) in user-facing text, labels, placeholders, toasts, errors, or PDFs. Use `·` for inline separators and `–` for empty values.
2. **Locked 5-Color ERP Palette & Active Black:** Active/selected tabs, chips, and toggles in `/d2c/*` admin screens MUST use Black (`#000000`), never Orange. Brand Orange (`#FF7700`) is reserved for primary CTAs, links, focus rings, and brand marks. Status tri-state is strictly Green (`#27AE60`), Orange (`#FF7700`), Red (`#E74C3C`).
3. **Dimensions Format:** Always display `L 1400 × B 700 × H 750 mm` (Breadth `B`, never `W`).
4. **GST-Inclusive Pricing & HSN:** Displayed D2C selling prices and tier surcharges are GST-inclusive in integer paise (`Int`). Tax invoices back-calculate 18% GST (`taxable = Math.round(gross / 1.18)`) split CGST/SGST intra-state or IGST inter-state using `D2cProduct.hsnCode || D2cCategory.hsnCode`.
5. **No-Delete Immutables:** Shade codes (`D2cShade.code`), coupon codes (`D2cCoupon.code`), room sets (`D2cBundleSet`), and financial documents (`D2cDocument`) are never deleted or reused; toggle `isHidden` / `active = false`.
6. **Maker-Checker & Dual-Person Approval:** Variant price verification requires `checkedById !== typedById` and matching MRP/discount snapshot; lifestyle media approval requires `approvedById !== uploadedById`.
7. **Zero-Trust Auth Split & RBAC:** ERP `/api/d2c-admin/*` verifies `auth_token` via `requireSession()` + `d2c.*` RBAC permissions (`401` JSON if unauthenticated, `403` if unauthorized, `SUPER_ADMIN` required for overrides/unlimited refunds). Storefront customer `/api/showcase/*` uses separate `df_d2c_session` signed JWT validated against `D2cCustomer.sessionKey`.
8. **Performance & DB Hygiene:** Every list query is paginated (`take`/`skip`), independent queries run in `Promise.all`, relations use `_count`, heavy modals use `next/dynamic({ ssr: false })`, and table routes fetch initial data in Server Components.
9. **Local Only:** Never run `git push`.

## Review Focus

1. **Concurrent Checkout on Last Install Slot:** Two buyers submitting checkout simultaneously for the last slot on a date must not both succeed; checkout `$transaction` must acquire an advisory lock (`pg_advisory_xact_lock`) on `(installDate, installTime)` before counting active orders and inserting.
2. **Stale Price Verification After Edit:** Editing a variant's `mrpPaise` or `discountPct` must immediately clear/invalidate `checkedMrpPaise`/`checkedDiscountPct` verification so unverified price edits cannot silently stay live on `/showcase`.
3. **Late / Duplicate / Mismatched Razorpay Webhooks:** Receiving `payment.captured` after an order expired/cancelled (`status === 'cancelled'`), or for an unexpected amount, must record `late` or `amount_mismatch` + set `D2cOrder.flag` (and auto-refund late payments) rather than silently marking the order confirmed.
4. **Coupon vs. Set Non-Stacking & Expiry Boundary:** When both a Room Set discount and a Coupon apply to a cart, server pricing must pick strictly the single higher discount (`Math.max(setDiscount, couponDiscount)`), and reject coupons outside India date (`Asia/Kolkata`) bounds or past `perMobile` / `maxUses` limits.
5. **Dual-Person Override Bypass Prevention:** Passing the same `userId` in API payload or switching cookies cannot let the price creator verify their own variant price or approve their own uploaded lifestyle asset (only `SUPER_ADMIN` override logged explicitly to `D2cAuditLog` is permitted if needed).

---

## File Structure Overview

- **Schema & Seed:** `prisma/schema.prisma`, `prisma/seed-d2c.ts`, `prisma/data/pincodes-in.json`, `prisma/data/fabric-catalogue.json`
- **RBAC & Auth:** `src/lib/rbac/permissions.ts`, `src/lib/d2c/customer-session.ts`, `src/middleware.ts`
- **Core Domain Lib (`src/lib/d2c/`):**
  - `pricing-engine.ts` (GST back-calc, curated variant + book tier + option deltas, Set vs Coupon rule)
  - `readiness.ts` (6-check product validator & status calculator)
  - `inventory-service.ts` (FIFO FG ledger, age bands, set-aside & dispatch deduction)
  - `orders-service.ts` (atomic checkout, slot lock, 24h cancel, Razorpay refund, ERP `Client` + `JobOrder` bridge)
  - `documents-pdf.ts` (`jspdf` Receipt Voucher, Tax Invoice, Credit Note from frozen snapshots)
  - `delivery-service.ts` (pincode lookup, install slot availability, `D2cUnservedPin`)
  - `notify-service.ts` (MSG91 OTP/order SMS + SMTP email with dev log fallback)
  - `storage.ts` (Supabase `d2c-media` upload + local fallback)
  - `storefront-service.ts` (cached Prisma loaders with `cacheTag('d2c-*')`)
  - `audit.ts` (`logD2cAudit` helper)
- **ERP Admin UI & APIs:**
  - `src/app/(dashboard)/Sidebar.tsx` (add D2C Storefront nav group)
  - `src/app/(dashboard)/d2c/` (`page.tsx`, `analytics/`, `products/`, `products/[slug]/`, `categories/[slug]/specs/`, `catalogues/`, `inventory/`, `orders/`, `orders/[id]/`, `promotions/`, `logistics/`, `support/`, `cms/`)
  - `src/components/d2c-admin/` (modular client components using `MilestoneWizardShell`, pill toggles, `UI.info`, Black active states)
  - `src/app/api/d2c-admin/**` (strict RBAC + Zod + `revalidateTag` + `D2cAuditLog`)
- **Storefront `/showcase` & Public APIs:**
  - `src/components/showcase/` (upgrade `ShowcaseContext.tsx`, `ShowcaseNavbar.tsx`, `ShowcaseProductCard.tsx`, `ProductDetailClient.tsx`, `CustomizeModal.tsx`, `QuoteBagDrawer.tsx`, `LoginClient.tsx`, `AccountSheet.tsx`, Home CMS sections)
  - `src/app/showcase/` (new routes: `sets/`, `sets/[slug]/`, `cart/`, `checkout/`, `checkout/pay/`, `order/[id]/`, `account/`, `help/`, `dealer/`, `policies/[slug]/`)
  - `src/app/api/showcase/**`, `src/app/api/webhooks/razorpay/route.ts`, `src/app/api/cron/d2c-expire-unpaid/route.ts`, `src/app/sitemap.ts`, `src/app/robots.ts`

---

## Phase 1: Schema, RBAC, Seed Data & Pure Domain Logic

### Task 1: Add D2C Prisma Models & Validate Schema

**Files:**
- Modify: `prisma/schema.prisma`
- Test: `npx prisma validate`

**Interfaces:**
- Produces: Prisma models `D2cSpace`, `D2cCategory`, `D2cFabricBook`, `D2cShade`, `D2cProduct`, `D2cProductVariant`, `D2cMediaAsset`, `D2cStockEntry`, `D2cBundleSet`, `D2cCoupon`, `D2cPageSection`, `D2cPolicyPage`, `D2cSiteConfig`, `D2cDeliveryTier`, `D2cNewsletterSub`, `D2cCustomer`, `D2cCustomerAddress`, `D2cOtpChallenge`, `D2cOrder`, `D2cOrderLine`, `D2cPayment`, `D2cRefund`, `D2cDocument`, `D2cOrderNote`, `D2cPaymentEvent`, `D2cOrderAttempt`, `D2cFormAttempt`, `D2cLogisticsPartner`, `D2cLogisticsCrew`, `D2cLogisticsVehicle`, `D2cInstallAssignment`, `D2cSupportTicket`, `D2cDealerEnquiry`, `D2cDataRequest`, `D2cPageView`, `D2cUnservedPin`, `D2cAuditLog`, plus reverse relations on `MasterProduct`, `Variant`, `StandardCatalogue`, `CatalogueEntry`, `Client`, `Enquiry`, `JobOrder`, `User`.

- [x] **Step 1:** Add all 37 `D2c*` models and `@@index` constraints to `prisma/schema.prisma` per Spec §4 (including `hsnCode` on `D2cCategory` & `D2cProduct`, `tierSurchargePaise` on `D2cFabricBook`, `freeShippingThresholdPaise` on `D2cSiteConfig`, `allowExtendedFabricBooks` on `D2cProduct`).
- [x] **Step 2:** Run `npx prisma validate && npx prisma generate` and confirm exit code `0`.
- [x] **Step 3:** Push schema to configured PostgreSQL (`npx prisma db push`) after verifying DB connectivity.

---

### Task 2: Register `d2c.*` Permissions in RBAC & Middleware

**Files:**
- Modify: `src/lib/rbac/permissions.ts`
- Modify: `src/middleware.ts`
- Test: `tests/d2c-rbac.test.js`

**Interfaces:**
- Produces: `d2c.view`, `d2c.catalog`, `d2c.pricingApprove`, `d2c.orders`, `d2c.refunds`, `d2c.inventory`, `d2c.promotions`, `d2c.logistics`, `d2c.support`, `d2c.cms`, `d2c.audit` in `PERMISSION_MODULES` and default role maps.

- [x] **Step 1: Write failing test** (`tests/d2c-rbac.test.js`) asserting `ALL_PERMISSION_KEYS` includes all 11 `d2c.*` keys, `SUPER_ADMIN` gets all `true`, and `SALES` defaults `d2c.refunds === false` and `d2c.pricingApprove === false`.
- [x] **Step 2:** Run `node --test tests/d2c-rbac.test.js` -> expect FAIL.
- [x] **Step 3:** Update `src/lib/rbac/permissions.ts` with `d2c_catalog`, `d2c_commerce`, `d2c_cms` permission modules; update `src/middleware.ts` so public `/api/showcase/*`, `/api/webhooks/razorpay`, `/api/cron/d2c-expire-unpaid`, `/sitemap.xml`, `/robots.txt` bypass ERP user-login redirect while `/api/d2c-admin/*` requires verified ERP `auth_token` (returning `401` JSON if missing).
- [x] **Step 4:** Run `node --test tests/d2c-rbac.test.js` -> expect PASS.

---

### Task 3: Pure Pricing, GST, Set vs. Coupon & 6-Check Readiness Engines

**Files:**
- Create: `src/lib/d2c/pricing-engine.ts`
- Create: `src/lib/d2c/readiness.ts`
- Test: `tests/d2c-pricing-readiness.test.js`

**Interfaces:**
- Produces:
  - `calculateGstSplit(grossInclusivePaise: number, sellerStateCode: string, buyerStateCode: string): { taxablePaise: number; cgstPaise: number; sgstPaise: number; igstPaise: number; totalGstPaise: number }`
  - `computeOrderPricing(input: OrderPricingInput): OrderPricingResult` (computes variant + fabric book tier surcharge + extra options, auto-matches active `D2cBundleSet`s, validates `D2cCoupon`, enforces `Math.max(setDiscount, couponDiscount)` non-stacking, applies `deliveryFeePaise` unless subtotal `>= freeShippingThresholdPaise`)
  - `evaluateProductReadiness(product, variants, category): { checks: ReadinessCheck[]; state: 'off' | 'needs-assets' | 'live' | 'paused' | 'needs-attention'; activeSizeCodes: string[] }`

- [x] **Step 1: Write failing unit tests** covering GST intra-state (CGST+SGST) vs inter-state (IGST), Set vs Coupon bigger-wins non-stacking, free shipping threshold boundary, maker-checker stale price detection when `mrpPaise` changes, and all 6 readiness checks (including SEO title `<= 50`, description `120..160`, unique shade names, `L × B × H mm` size check).
- [x] **Step 2:** Run `node --test tests/d2c-pricing-readiness.test.js` -> expect FAIL.
- [x] **Step 3:** Implement `src/lib/d2c/pricing-engine.ts` and `src/lib/d2c/readiness.ts`.
- [x] **Step 4:** Run `node --test tests/d2c-pricing-readiness.test.js` -> expect PASS.

---

### Task 4: Extract Seed Data & Build Idempotent `prisma/seed-d2c.ts`

**Files:**
- Create: `prisma/data/pincodes-in.json` (extracted from `C:\Users\DELL\Downloads\dfurn-d2c-main (1)\dfurn-d2c-main\delivery-area\pincodes.json`)
- Create: `prisma/data/fabric-catalogue.json` (extracted from `C:\Users\DELL\Downloads\dfurn-d2c-main (1)\dfurn-d2c-main\fabric-catalogue\`)
- Create: `prisma/seed-d2c.ts`
- Test: `npx tsx prisma/seed-d2c.ts`

**Interfaces:**
- Produces: Populated `D2cSpace` (5 spaces), `D2cCategory` (all ranges + `hsnCode` + `masterSpecsJson`), `D2cFabricBook` (all 17+ books + BHF rope), `D2cShade` (all shades), `D2cProduct` + `D2cProductVariant` (all 107+ current `/showcase` products with verified initial prices so live `/showcase` has zero outage), `D2cPageSection` (Hero, Story, Journey, Craft Reel, About), `D2cPolicyPage`, `D2cSiteConfig`, and `D2cDeliveryTier` (Gujarat + DNH&DD + key metros).

- [x] **Step 1:** Copy/normalize `pincodes.json` and `fabric-catalogue` data into `prisma/data/`.
- [x] **Step 2:** Implement idempotent `prisma/seed-d2c.ts` using Prisma `upsert` so running it twice creates zero duplicates.
- [x] **Step 3:** Run `npx tsx prisma/seed-d2c.ts` twice and verify row counts (`> 100` products, `5` spaces, `17+` fabric books).

---

## Phase 2: ERP D2C Admin — Catalog, Master Books, Inventory & CMS

### Task 5: Media Upload (`storage.ts`), Audit Logger (`audit.ts`) & Storefront Cache Layer (`storefront-service.ts`)

**Files:**
- Create: `src/lib/d2c/storage.ts`
- Create: `src/lib/d2c/audit.ts`
- Create: `src/lib/d2c/storefront-service.ts`
- Test: `tests/d2c-storage-audit.test.js`

**Interfaces:**
- Produces: `uploadD2cMedia(file, folder)`, `logD2cAudit({ actorUserId, actorName, area, action, entity, entityId, before, after })`, `getCachedCatalog()`, `getCachedCms()`, `revalidateD2cTags(tags)`.

- [x] **Step 1:** Write failing test for `logD2cAudit` formatting & safe filename sanitization in `storage.ts`.
- [x] **Step 2:** Implement `storage.ts` (Supabase `d2c-media` bucket + local `public/uploads/d2c/` fallback), `audit.ts`, and `storefront-service.ts` (`unstable_cache` with tags `d2c-catalog`, `d2c-cms`, `d2c-sets`).
- [x] **Step 3:** Run test and `npx tsc --noEmit`.

---

### Task 6: ERP D2C Admin Navigation & Catalog / Product Management (`/d2c/products`)

**Files:**
- Modify: `src/app/(dashboard)/Sidebar.tsx`
- Create: `src/app/(dashboard)/d2c/products/page.tsx`
- Create: `src/app/(dashboard)/d2c/products/[slug]/page.tsx`
- Create: `src/app/(dashboard)/d2c/categories/[slug]/specs/page.tsx`
- Create: `src/components/d2c-admin/ProductListClient.tsx`
- Create: `src/components/d2c-admin/CreateProductWizardModal.tsx` (using `MilestoneWizardShell`)
- Create: `src/components/d2c-admin/ProductEditorClient.tsx` (5 tabs: Specs, Options, Variants & Maker-Checker Pricing, Lifestyle Media & Callout Pins, Website Text & SEO)
- Create: `src/app/api/d2c-admin/products/route.ts`
- Create: `src/app/api/d2c-admin/products/[slug]/route.ts`
- Create: `src/app/api/d2c-admin/products/[slug]/variants/route.ts`
- Create: `src/app/api/d2c-admin/products/[slug]/media/route.ts`
- Create: `src/app/api/d2c-admin/categories/route.ts`
- Test: `tests/d2c-admin-catalog-api.test.js`

- [x] **Step 1:** Write integration test verifying: (a) creating a variant price sets `typedById` and `checkedById = null`, (b) same user attempting `VERIFY` returns `403` unless `SUPER_ADMIN`, (c) another authorized user verifies it, (d) editing MRP resets verification, (e) dual-person lifestyle media approval blocks self-approval.
- [x] **Step 2:** Run test -> expect FAIL.
- [x] **Step 3:** Implement API routes with `requireSession()` + `d2c.catalog` / `d2c.pricingApprove` RBAC, `revalidateTag('d2c-catalog')`, and `logD2cAudit`.
- [x] **Step 4:** Build Server Component pages & ERP-mandated UI components (`Black` active tabs, `L × B × H mm` inputs, pill toggles, `MilestoneWizardShell`, global blocking overlay on save, zero `—`).
- [x] **Step 5:** Run tests & `npx tsc --noEmit`.

---

### Task 7: Master Fabric Books (`/d2c/catalogues`), FG Inventory (`/d2c/inventory`) & Storefront CMS (`/d2c/cms`)

**Files:**
- Create: `src/lib/d2c/inventory-service.ts`
- Create: `src/app/(dashboard)/d2c/catalogues/page.tsx`
- Create: `src/app/(dashboard)/d2c/inventory/page.tsx`
- Create: `src/app/(dashboard)/d2c/cms/page.tsx`
- Create: `src/components/d2c-admin/CataloguesClient.tsx`
- Create: `src/components/d2c-admin/InventoryClient.tsx`
- Create: `src/components/d2c-admin/CmsSettingsClient.tsx` (4 tabs: Homepage & Story CMS, Policies & Brand/GST Info, India Post Pincode Delivery Picker & Slots, Audit Log)
- Create: `src/app/api/d2c-admin/catalogues/route.ts`
- Create: `src/app/api/d2c-admin/inventory/route.ts`
- Create: `src/app/api/d2c-admin/cms/route.ts`
- Create: `src/app/api/d2c-admin/settings/delivery/route.ts`
- Test: `tests/d2c-inventory-cms.test.js`

- [x] **Step 1:** Write failing test for FIFO inventory age bands (`<30d`, `30-60d`, `>60d`), `free = Math.max(0, inStock - setAside)`, and immutable shade hide/show (`isHidden` toggle never deletes shade codes).
- [x] **Step 2:** Implement `inventory-service.ts`, API routes, and ERP admin UIs (including India Post State -> City -> Pincode tree picker in `/d2c/cms`).
- [x] **Step 3:** Run tests & `npx tsc --noEmit`.

---

## Phase 3: ERP D2C Admin — Orders, Promotions, Logistics, Support & Analytics

### Task 8: Order Lifecycle, GST PDFs, Refunds & ERP `JobOrder` Sync (`/d2c/orders`)

**Files:**
- Create: `src/lib/d2c/orders-service.ts`
- Create: `src/lib/d2c/documents-pdf.ts`
- Create: `src/lib/d2c/notify-service.ts`
- Create: `src/app/(dashboard)/d2c/orders/page.tsx`
- Create: `src/app/(dashboard)/d2c/orders/[id]/page.tsx`
- Create: `src/components/d2c-admin/OrdersListClient.tsx`
- Create: `src/components/d2c-admin/OrderDetailClient.tsx`
- Create: `src/app/api/d2c-admin/orders/route.ts`
- Create: `src/app/api/d2c-admin/orders/[id]/route.ts`
- Create: `src/app/api/d2c-admin/orders/[id]/refund/route.ts`
- Create: `src/app/api/d2c-admin/orders/[id]/sync-job/route.ts`
- Create: `src/app/api/d2c-admin/job-orders/[id]/complete/route.ts`
- Test: `tests/d2c-orders-refunds.test.js`

- [x] **Step 1:** Write failing tests verifying: (a) moving an order to `out_for_installation` generates an insert-only Tax Invoice snapshot (`D2cDocument`) and deducts FG stock if `inStock >= qty` (or logs MTO dispatch if `0`), (b) flagged orders cannot advance until `Mark Checked` with non-empty note, (c) non-`SUPER_ADMIN` refund `> ₹5,000` returns `403`, (d) `sync-job` creates linked ERP `Client` + `JobOrder`.
- [x] **Step 2:** Implement `orders-service.ts`, `documents-pdf.ts` (`jspdf` GST Receipt/Invoice/Credit Note), `notify-service.ts`, APIs, and Order UI.
- [x] **Step 3:** Run tests & `npx tsc --noEmit`.

---

### Task 9: Promotions (`/d2c/promotions`), Logistics (`/d2c/logistics`), Support (`/d2c/support`) & Analytics (`/d2c`, `/d2c/analytics`)

**Files:**
- Create: `src/app/(dashboard)/d2c/page.tsx`
- Create: `src/app/(dashboard)/d2c/analytics/page.tsx`
- Create: `src/app/(dashboard)/d2c/promotions/page.tsx`
- Create: `src/app/(dashboard)/d2c/logistics/page.tsx`
- Create: `src/app/(dashboard)/d2c/support/page.tsx`
- Create: `src/components/d2c-admin/PromotionsClient.tsx`
- Create: `src/components/d2c-admin/LogisticsClient.tsx`
- Create: `src/components/d2c-admin/SupportClient.tsx`
- Create: `src/components/d2c-admin/AnalyticsClient.tsx`
- Create: `src/app/api/d2c-admin/promotions/route.ts`
- Create: `src/app/api/d2c-admin/logistics/route.ts`
- Create: `src/app/api/d2c-admin/support/route.ts`
- Create: `src/app/api/d2c-admin/analytics/route.ts` (includes CSV export)
- Test: `tests/d2c-ops-analytics.test.js`

- [x] **Step 1:** Write failing test for coupon code immutability (cannot delete or reuse code), set 2-6 piece validation, vehicle/crew expiry flag logic (`insuranceTo`, `pucTo`, `licenceTo`), and DPDP 30-day overdue calculation.
- [x] **Step 2:** Implement APIs and Server-Component-backed admin pages with `Promise.all`, Black active pills, and CSV export.
- [x] **Step 3:** Run tests & `npx tsc --noEmit`.

---

## Phase 4: Storefront (`/showcase`) Data Migration, Sets & Quote-to-ERP Bridge

### Task 10: Switch `/showcase` Catalog, Categories, CMS & Product Details to Live DB

**Files:**
- Modify: `src/app/showcase/page.tsx`, `src/app/showcase/categories/[slug]/page.tsx`, `src/app/showcase/products/page.tsx`, `src/app/showcase/products/[id]/page.tsx`, `src/app/showcase/about/page.tsx`
- Modify: `src/components/showcase/ShowcaseContext.tsx` (key swatches by `shadeCode`, support live cart/set items)
- Modify: `src/components/showcase/ShowcaseNavbar.tsx`, `BestsellersSection.tsx`, `BrandStoryAndSpacesSection.tsx`, `ProcessJourneySection.tsx`, `D2cFooter.tsx`
- Modify: `src/components/showcase/ShowcaseProductCard.tsx`, `ProductDetailClient.tsx`, `CustomizeModal.tsx`
- Create: `src/app/showcase/sets/page.tsx`, `src/app/showcase/sets/[slug]/page.tsx`, `src/app/showcase/policies/[slug]/page.tsx`
- Create: `src/app/api/showcase/quote-request/route.ts`, `src/app/api/showcase/newsletter/route.ts`, `src/app/api/showcase/track/route.ts`
- Modify: `src/components/showcase/QuoteBagDrawer.tsx` (wire B2B Quote Request to `/api/showcase/quote-request` creating real ERP `Client` + `Enquiry`, plus `"Proceed to Checkout"` link to `/showcase/checkout`)

- [x] **Step 1:** Convert `/showcase` routes into Server Components reading `getCachedCatalog()`, `getCachedCms()`, `getCachedSets()` and passing hydrated props into existing motion/UI components.
- [x] **Step 2:** Refactor `ProductDetailClient.tsx`, `CustomizeModal.tsx`, and `ShowcaseProductCard.tsx` to use immutable `shadeCode`s, DB variant MRP/`% off`, `"Ready to deliver"` FG stock badge, category `masterSpecs`, per-product `extraOptions`, and hide sizes with zero verified variants.
- [x] **Step 3:** Build `/showcase/sets` + `/showcase/sets/[slug]` (with per-piece shade swapping keeping set discount) and `/showcase/policies/[slug]`.
- [x] **Step 4:** Wire `QuoteBagDrawer.tsx` B2B Quote Request to `/api/showcase/quote-request` (creates ERP `Client` + `Enquiry` with `originKey`), wire newsletter to `/api/showcase/newsletter`, and add cookieless `D2cPageView` beacon to `/api/showcase/track`.

---

## Phase 5: Storefront Checkout, Customer OTP Portal, Webhooks, Cron & SEO

### Task 11: Customer OTP Auth (`/showcase/login`, `/showcase/account`) & Support / Dealer Routes

**Files:**
- Create: `src/lib/d2c/customer-session.ts`
- Create: `src/app/api/showcase/auth/send-otp/route.ts`
- Create: `src/app/api/showcase/auth/verify-otp/route.ts`
- Create: `src/app/api/showcase/auth/logout/route.ts`
- Create: `src/app/api/showcase/account/route.ts`
- Create: `src/app/api/showcase/account/data-request/route.ts`
- Create: `src/app/api/showcase/support/route.ts`
- Create: `src/app/api/showcase/dealer/route.ts`
- Modify: `src/components/showcase/LoginClient.tsx` & `src/components/showcase/AccountSheet.tsx`
- Create: `src/app/showcase/account/page.tsx`, `src/app/showcase/help/page.tsx`, `src/app/showcase/dealer/page.tsx`
- Test: `tests/d2c-customer-auth.test.js`

- [x] **Step 1:** Write failing test for OTP generation/rate-limit (100/hr, 500/day), `df_d2c_session` JWT signing, and `"Sign out all devices"` rotating `D2cCustomer.sessionKey` to invalidate existing cookies.
- [x] **Step 2:** Implement OTP APIs, session helpers, real `/showcase/login`, `/showcase/account` (Orders, Addresses, Saved Swatches, Tickets, DPDP Copy/Delete, PDF Invoice download), `/showcase/help`, and `/showcase/dealer`.
- [x] **Step 3:** Run tests & `npx tsc --noEmit`.

---

### Task 12: Atomic Checkout, Razorpay Payment & Webhook, 48h Expiry Cron & Dynamic SEO

**Files:**
- Create: `src/app/showcase/cart/page.tsx`
- Create: `src/app/showcase/checkout/page.tsx`
- Create: `src/app/showcase/checkout/pay/page.tsx`
- Create: `src/app/showcase/order/[id]/page.tsx`
- Create: `src/app/api/showcase/delivery/check/route.ts` (checks `D2cDeliveryTier`, returns available install dates/slots, logs `D2cUnservedPin`)
- Create: `src/app/api/showcase/checkout/place-order/route.ts`
- Create: `src/app/api/showcase/checkout/create-payment/route.ts`
- Create: `src/app/api/webhooks/razorpay/route.ts`
- Create: `src/app/api/cron/d2c-expire-unpaid/route.ts`
- Create: `src/app/sitemap.ts`, `src/app/robots.ts`
- Modify: `vercel.json` (add daily 03:00 IST / 21:30 UTC cron for `/api/cron/d2c-expire-unpaid`)
- Test: `tests/d2c-checkout-webhook.test.js`

- [x] **Step 1:** Write failing integration tests covering: (a) idempotent `place-order` on `requestId`, (b) atomic slot lock rejecting concurrent checkout over `perSlotCapacity`, (c) unserved pincode rejection + `D2cUnservedPin` increment, (d) Razorpay webhook HMAC verification, `payment.captured` creating ERP `Client` + `JobOrder` + Receipt PDF, `amount_mismatch` flagging, `late` auto-refund, (e) 48h expiry cron freeing unpaid slots.
- [x] **Step 2:** Implement checkout routes, Razorpay/sandbox gateway handler, webhook, cron, and dynamic SEO `sitemap.ts` + `robots.ts`.
- [x] **Step 3:** Run full verification gate (`npx prisma validate && npx tsc --noEmit && npm test && npm run build`) and Playwright E2E smoke test covering ERP admin edit -> `/showcase` live update -> checkout -> order management.

---

## Self-Review Check

- **Spec Coverage:** Every section of `docs/superpowers/specs/2026-12-23-d2c-admin-and-showcase-design.md` (37 Prisma models, 11 RBAC permissions, 13+ ERP admin workflows, CMS control, GST-inclusive HSN invoicing, strict tier pincodes, curated SKU + book tier pricing, MTO + FG inventory, OTP auth, Razorpay webhooks, 48h cron, SEO) maps directly to Tasks 1 through 12.
- **Zero Em Dashes:** Checked across all constraints and labels.
- **Consistent Signatures:** `evaluateProductReadiness`, `computeOrderPricing`, `calculateGstSplit`, `logD2cAudit`, `revalidateD2cTags` match across Tasks 3, 5, 6, 8, 10, 12.
