# Handover Note: D2C Admin Panel & `/showcase` Storefront Integration

**Date:** 2026-12-23  
**Branch:** `feat/dfurn-showcase-landing`  
**Design Spec:** `docs/superpowers/specs/2026-12-23-d2c-admin-and-showcase-design.md`  
**Implementation Plan:** `docs/superpowers/plans/2026-12-23-d2c-admin-and-showcase-plan.md`

---

## 1. Completed Tasks vs. Mid-Turn Interruption

### Completed (Phases 1 to 4 + Task 11 Implementation)
- **Phase 1 (Tasks 1-4 · Schema, RBAC, Pure Engines, Seed):**
  - `prisma/schema.prisma`: 37 `D2c*` models + reverse relations on ERP models (`User`, `Client`, `Enquiry`, `JobOrder`, `MasterProduct`, `Variant`, `StandardCatalogue`, `CatalogueEntry`).
  - `src/lib/rbac/permissions.ts`, `src/middleware.ts`: 11 `d2c.*` permissions and public route bypasses for `/api/showcase`, `/api/webhooks/razorpay`, `/api/cron/d2c-expire-unpaid`, `/sitemap.xml`, `/robots.txt`.
  - `src/lib/d2c/pricing-engine.ts`, `src/lib/d2c/readiness.ts`: GST-inclusive 18% back-calculation, Set vs Coupon non-stacking rule, maker-checker variant verification, 6 readiness checks, `L × B × H mm` formatting.
  - `prisma/data/{pincodes-in.json,fabric-catalogue.json,fabric-price-list.json}`, `public/showcase/fabric-swatches/*`, `prisma/seed-d2c.ts`.
- **Phase 2 (Tasks 5-7 · Catalog, Fabric Books, Inventory, CMS Admin):**
  - `src/lib/d2c/{storage,audit,storefront-service,catalog-admin-rules,inventory-service}.ts`.
  - `src/app/(dashboard)/Sidebar.tsx`, `src/components/d2c-admin/{AdminUIPrimitives,CreateProductWizardModal,ProductListClient,ProductEditorClient,CategorySpecsClient,CataloguesClient,InventoryClient,CmsSettingsClient}.tsx`.
  - `src/app/api/d2c-admin/{products,products/[slug],products/[slug]/variants,products/[slug]/media,categories,catalogues,inventory,cms,settings/delivery}/route.ts`.
  - `src/app/(dashboard)/d2c/{products,products/[slug],categories/[slug]/specs,catalogues,inventory,cms}/page.tsx`.
- **Phase 3 (Tasks 8-9 · Orders, Refunds, PDFs, JobOrder Sync, Ops, Analytics):**
  - `src/lib/d2c/{order-rules,documents-pdf,notify-service,orders-service,ops-rules}.ts`.
  - `src/app/api/d2c-admin/{orders,orders/[id],orders/[id]/refund,orders/[id]/sync-job,documents/[id]/pdf,job-orders/[id]/complete,promotions,logistics,support,analytics}/route.ts`.
  - `src/app/(dashboard)/d2c/{page,analytics/page,orders/page,orders/[id]/page,promotions/page,logistics/page,support/page}.tsx` + client components in `src/components/d2c-admin/`.
- **Phase 4 (Task 10 · `/showcase` Storefront Hydration & Quote Bag):**
  - `src/lib/d2c/showcase-hydrator.ts`, `src/app/showcase/layout.tsx`, `src/app/showcase/{categories/[slug],products/[id],sets/[slug],policies/[slug]}/page.tsx`.
  - Updated `src/components/showcase/{ShowcaseContext,QuoteBagDrawer,D2cFooter,BestsellersSection,CategoryAccordionSection,CategoryLandingClient,ProductsCatalogClient,SearchOverlay,ShowcaseNavbar,RoomWipeHero,SetsCatalogClient,SetDetailClient,ShowcaseProductCard,ProductDetailClient,CustomizeModal,d2cHybridEngine}.*`.
  - Public APIs: `src/app/api/showcase/{quote-request,newsletter,track}/route.ts`.
- **Phase 5 · Task 11 (Customer OTP Auth, Account, Support, Dealer — written on disk, not yet compiled via `tsc`):**
  - `src/lib/d2c/{customer-session,customer-session-server}.ts`.
  - `src/app/api/showcase/auth/{send-otp,verify-otp,logout}/route.ts`, `src/app/api/showcase/account/{route,data-request/route,orders/[id]/pdf/route}.ts`, `src/app/api/showcase/{support,dealer}/route.ts`.
  - Updated `src/components/showcase/{LoginClient,AccountSheet,ShowcaseContext}.tsx` + created `src/components/showcase/AccountDashboardClient.tsx` + `src/app/showcase/{account,help,dealer}/page.tsx`.
  - Test: `tests/d2c-customer-auth.test.js`.

### Interrupted Mid-Turn in Task 12 (Remaining to Finish)
- **Already written in Task 12 (not yet verified by `tsc`/`build`):**
  - `src/lib/d2c/{checkout-rules,checkout-service}.ts`
  - `src/app/api/showcase/delivery/check/route.ts`, `src/app/api/showcase/checkout/{place-order,create-payment}/route.ts`, `src/app/api/showcase/order/[id]/route.ts`
  - `src/app/api/webhooks/razorpay/route.ts`, `src/app/api/cron/d2c-expire-unpaid/route.ts`, `vercel.json`
  - `src/app/{sitemap,robots}.ts`
  - `src/app/showcase/cart/page.tsx`, `src/app/showcase/checkout/page.tsx`, `src/components/showcase/CheckoutClient.tsx`
  - Test: `tests/d2c-checkout-webhook.test.js`
- **NOT written (cancelled mid-turn before file creation):**
  1. `src/app/showcase/checkout/pay/page.tsx` — Razorpay Standard Checkout + dev sandbox settlement trigger.
  2. `src/app/showcase/order/[id]/page.tsx` — Live order tracking timeline + PDF downloads.

---

## 2. Verification Status (Ran vs. Not Yet Run)

| Check | Status | Notes |
|---|---|---|
| `prisma validate` / `db push` / `generate` | **RAN & PASSED** | Synced schema to Supabase PostgreSQL during Phase 1 (before Task 11-12 files; no schema changes since). |
| `npx tsx prisma/seed-d2c.ts` | **RAN & PASSED** | Seeded 111 products, 10 sets, 17 fabric books during Phase 1. |
| Phase 1-3 Unit/Rule Tests (`tests/d2c-{rbac,pricing-readiness,storage-audit,admin-catalog-api,inventory-cms,orders-refunds,ops-analytics}.test.js`) | **RAN & PASSED (during Phase 4 gate)** | 25/25 total assertions passed across `tests/d2c-*.test.js` + `tests/showcase-landing.test.js` in `task-572`. |
| `npx tsx --test tests/rbac-permissions.test.ts` | **RAN & PASSED** (Phase 1) | Not re-run after Phase 1. |
| `tests/d2c-customer-auth.test.js` | **RAN & PASSED** (2/2) | Pure rules in `customer-session.ts` passed; API routes not integration-tested against live HTTP yet. |
| `tests/d2c-checkout-webhook.test.js` | **RAN & PASSED** (2/2) | Pure rules in `checkout-rules.ts` passed; checkout/webhook API routes not HTTP-tested yet. |
| `npx tsc --noEmit` | **STALE — MUST RE-RUN** | Passed after Phase 4 edits (`task-572`), has **NOT** been run since writing Task 11 UI/APIs and Task 12 checkout/webhook/SEO files. |
| `npm run build` | **NOT RUN** | Required next after creating the 2 missing pages to verify `cacheComponents: true` + `<Suspense>` build cleanly. |
| `npm test` (full suite) | **NOT RUN** | Only targeted `d2c-*.test.js` + `showcase-landing.test.js` subsets were run. |
| Playwright E2E checks | **NOT RUN** | End-to-end flows (`/d2c` admin -> `/showcase` live update -> OTP -> checkout -> order tracking) need Playwright verification. |
| `dfurn-auditor` & Final Code Review | **NOT RUN** | Pending final check for zero em dashes (`—`), Black active pills, `L × B × H mm`, and fresh reviewer pass. |

---

## 3. Known Gaps, Wiring Notes & Pending Env/Config

1. **Missing UI Routes:** Create `src/app/showcase/checkout/pay/page.tsx` and `src/app/showcase/order/[id]/page.tsx`.
2. **Double-Check `LoginClient.tsx` OTP Policy vs. Plan:** `src/app/api/showcase/auth/send-otp/route.ts` uses `evaluateOtpSendEligibility` (currently 3 OTPs per mobile per hour with 30s cooldown). Confirm `CustomerSession` & `AccountDashboardClient` pass `tsc --noEmit` cleanly after finishing the two missing pages.
3. **Hardcoded / Fallback Areas in `/showcase` Components:**
   - `d2cCatalogEnrichment.ts` / `showcaseCategories.ts` / `showcaseSets.ts` static exports remain intact as fallbacks (and to keep `tests/d2c-sets.test.js` passing), while `ShowcaseLayout` hydrates DB data via `ShowcaseProvider`.
   - `AboutClient.tsx` and `ShowcaseClient.tsx` child sections (hero/pillars) still use static copy arrays rather than reading `cmsSections` from `useShowcase()` — wire `cmsSections` into `AboutClient` / homepage CMS blocks if CMS copy editing on `/showcase` & `/showcase/about` is required immediately.
   - `ProductDetailClient.tsx` and `CustomizeModal.tsx` still check pincodes locally via `checkPincodeServiceability` on the PDP while online `/showcase/checkout` uses `POST /api/showcase/delivery/check` (strict DB `D2cDeliveryTier`). Optionally wire PDP pincode check to `POST /api/showcase/delivery/check` as well.
4. **Pending Environment Variables (for Production / Live Integrations):**
   - `D2C_CUSTOMER_SESSION_SECRET` (falls back to `SESSION_SECRET` or dev string in local dev).
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (without these, `create-payment` runs in `sandbox` mode outside production and `/api/webhooks/razorpay` returns 500).
   - `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_OTP`, `MSG91_TEMPLATE_ORDER`, `MSG91_TEMPLATE_READY`, `MSG91_TEMPLATE_INSTALL` (dev OTP logs to console and returns `devOtpHint` when unset in non-production).
   - `SMTP_HOST` / email transport credentials (currently logs dev email in `notify-service.ts`).
   - `CRON_SECRET` (protects `/api/cron/d2c-expire-unpaid`), `NEXT_PUBLIC_SITE_URL` (used by `src/app/sitemap.ts` & `src/app/robots.ts`).

---

## 4. Suggested Next Steps for Resuming Agent

1. Create `src/app/showcase/checkout/pay/page.tsx` and `src/app/showcase/order/[id]/page.tsx`.
2. Run `npx prisma validate && npx tsc --noEmit && npm run build && npm test && npx tsx --test tests/rbac-permissions.test.ts` and fix any TypeScript or Next.js `cacheComponents` issues.
3. Verify `/d2c` admin + `/showcase` + `/showcase/checkout` end-to-end with Playwright against `npm run dev` (including OTP dev sandbox flow and Razorpay sandbox payment simulation).
4. Run a `dfurn-auditor` sweep for zero `—` (em dashes) and ERP UI rules, run final code review, and check off Task 11 Step 3 & Task 12 Steps 2-3 in the plan.
