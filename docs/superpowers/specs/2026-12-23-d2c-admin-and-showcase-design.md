# D'furn ERP D2C Admin Panel & Production E-Commerce (`/showcase`) Design Specification

**Date:** 2026-12-23
**Status:** Approved Business Rules · Ready for Implementation Plan
**Target Repository:** `optimistic-carson` (Next.js 16.5, React 19, TypeScript 5, Prisma 5.20, PostgreSQL)
**Reference Client Prototype:** `dfurn-d2c-main` (13-module `/admin` design & domain rules)

---

## 1. Intent & Why

Currently, the ERP's public storefront at `/showcase` renders products, categories, swatches, media assets, editorial sections, and policies from static TypeScript manifests (`d2cCatalogEnrichment.ts`, `showcaseCategories.ts`, `d2cMediaManifest.ts`, `catalogInventory.generated.ts`, `d2cPreviewProducts.ts`), while its cart (`QuoteBagDrawer`) and customer panel (`AccountSheet`) run on browser storage without real persistence, checkout, or ERP syncing. Any catalog, price, media, or copy update requires editing source code and redeploying.

Meanwhile, the client built `dfurn-d2c-main` as a standalone D2C prototype containing 13 admin modules tailored to how D'furn operates (`Products`, `Inventory`, `Master catalogues`, `Orders`, `Coupons`, `Sets`, `Logistics`, `Support`, `Analytics`, `Data requests`, `Settings`, `Team`, `Activity log`), including maker-checker pricing, 6-check product readiness, dual-person lifestyle photo approval, India Post pincode delivery zones, bundle sets, and GST invoice/credit-note snapshots. However, it relied on GitHub JSON commits and lacked a real ERP backend.

**Goal:** Build the complete D2C Admin Panel directly inside the ERP (`optimistic-carson`) backed by PostgreSQL + Prisma, and upgrade `/showcase` into a full, live, database-driven production D2C e-commerce & CMS platform controlled entirely from the ERP with zero code edits or redeploys.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Zero-Code Content & Catalog Control:** Every Space, Category/Range, Product, Variant, Shade/Material Book, Bundle Set, Coupon, Delivery Pincode/Slot, CMS Page Section, Policy Page, Banner, and SEO metadata on `/showcase` is editable from the ERP and reflects immediately on `/showcase` via Next.js cache tag revalidation (`revalidateTag`).
2. **Full Client Admin Parity (`dfurn-d2c-main`):** Preserve every operational safeguard the client designed:
   - **6-Check Product Readiness Gate** (shades, priced variants per size/seater, main photo, complete website copy & SEO limits, shade alt text, size dimensions) before a product auto-publishes.
   - **Maker-Checker Variant Pricing** (`typedBy` cannot be the same ERP `User` as `checkedBy`; editing MRP or discount invalidates verification automatically).
   - **Dual-Person Lifestyle Media Approval** (`uploadedById` != `approvedById` for lifestyle/room assets).
   - **No-Delete Immutable Safeguards** for Master Shade Codes (hide instead of delete), Coupons (deactivate instead of delete, never reuse code), Bundle Sets (deactivate instead of delete), and Financial Documents (insert-only Receipt Voucher, Tax Invoice, Credit Note snapshots).
   - **India Post Pincode Serviceability & Install Slot Capacity** (`perSlot` limit, `leadDays`, crew tiers).
   - **DPDP Compliance** (30-day SLA data copy/erasure request queue + cookie/marketing consent tracking).
3. **Production E-Commerce Additions Beyond Prototype:**
   - **Visual CMS & Editorial Control** for `/showcase` (Hero before/after room wipes, Bestseller overrides, Story chapters, Process Journey steps, Craft Reel, Trust plaques, Footer links, Announcement bar, Policy pages, Redirects).
   - **Dual-Track Cart & Checkout on `/showcase`:**
     - **Direct D2C Checkout:** OTP mobile verification -> Delivery pincode & install slot picker -> Coupon vs. Best-Set automatic discount ("bigger saving wins, never stack") -> GST calculation -> Razorpay payment + webhook verification -> Order confirmation & tracking -> Auto-created/linked ERP `Client` + `JobOrder`.
     - **B2B / Trade Quote Request:** One-click Quote Bag submission directly into ERP `Enquiry` + `Client` (replacing the current mock `DF/REQ/xxxx` preview).
   - **Live Inventory & Production Sync:** Real-time finished goods stock ledger (`D2cStockEntry`) per SKU (`slug:size:shadeCode`), age banding (`< 30d`, `30-60d`, `> 60d`), order reservation on crew assignment, and deduction on dispatch (`out_for_installation`).
   - **Customer Account Portal (`/showcase/account`):** Real OTP sign-in (`df_d2c_session` signed JWT, session revocation key), saved addresses, live order progress tracker synced to install/production stages, downloadable GST Receipt/Invoice/Credit Note PDFs, support ticket raising, and DPDP data request submission.
   - **Abandoned Cart & Checkout Recovery Signals, Stock Reservation & Expiry Cron, SEO Sitemap/Robots/JSON-LD, Newsletter Subscribers.**
4. **ERP Design & Engineering Compliance (`dfurn-erp`, `dfurn-ui-engineering`, `prisma-guard`, `security-rbac`):**
   - Strictly zero em dashes (`—`) in all UI text, placeholders, toasts, errors, and PDFs (use `·` separators and `–` for empty values).
   - Active/selected states strictly Black (`#000000`); Brand Orange (`#FF7700`) strictly for primary CTAs, links, focus rings, brand marks; tri-state status strictly Green (`#27AE60`), Orange (`#FF7700`), Red (`#E74C3C`).
   - Dimensions formatted as `L 1400 × B 700 × H 750 mm` (Breadth `B`, never `W`).
   - Milestone stepper wizards (`MilestoneWizardShell`) for multi-field creation, pill toggles (`<= 5` options), info popovers (`UI.info`) for standing guidance, bold names with faint codes beneath, global blocking overlay on mutations, Server Component initial SSR with `Promise.all`, and strict `SUPER_ADMIN` / `d2c.*` RBAC verification.

### Non-Goals
- Multi-vendor marketplace (multiple third-party sellers or payouts).
- Multi-currency / international shipping checkout (storefront pricing and GST remain INR / India-focused, with B2B Quote Bag available for custom enquiries).
- Native mobile customer shopping app (mobile web responsive `/showcase` only).
- Rewriting existing ERP B2B modules (`/clients`, `/enquiries`, `/quotations`, `/hrm`, `/lead-engine`, `/products` factory BOM/process charts).

### Anti-Goals
- Storing catalog/CMS state in GitHub JSON commits or static TypeScript files.
- Maintaining two ORMs (Drizzle + Prisma) or a second separate staff OTP login system for admins (ERP `User` + RBAC governs all admin screens).
- Breaking existing `/showcase` routes or visual craft (RoomWalkIntro, RoomWipeHero, StageCraftOverlay, CustomizeModal, infinite scroll loop must keep working seamlessly while reading live DB data).

---

## 3. Architecture Choice & High-Level Topology

**Chosen Approach:** **Dedicated Prisma D2C Domain Linked to Core ERP** (Approach 1).

```
+-------------------------------------------------------------------+
|                     ERP DASHBOARD (/d2c/*)                        |
|  Protected by ERP auth_token (jose HS256) + d2c.* RBAC            |
|  SSR Server Components -> Client Islands -> /api/d2c-admin/*      |
+---------------------------------+---------------------------------+
                                  |
                         Prisma + PostgreSQL
         +------------------------+------------------------+
         |                        |                        |
   D2c* Domain Models       Optional FK Bridges      Core ERP Models
  (Catalog, CMS, Orders,   (masterProductId,       (MasterProduct,
   Coupons, Sets, Stock,    standardCatalogueId,    StandardCatalogue,
   Logistics, Support,      erpClientId,            Client, Enquiry,
   Analytics, Audit)        erpEnquiryId,           JobOrder, User)
                            erpJobOrderId)
         |
         +---- revalidateTag('d2c-*') ---->
                                  |
+---------------------------------+---------------------------------+
|                    PUBLIC STOREFRONT (/showcase/*)                |
|  Server Components (ISR / tag-cached) + Interactive Client Shell  |
|  - /showcase (CMS Home)         - /showcase/cart & /checkout      |
|  - /showcase/categories/[slug]  - /showcase/orders/[id]           |
|  - /showcase/products & /[id]   - /showcase/account               |
|  - /showcase/sets & /[slug]     - /showcase/help & /dealer        |
|  - /showcase/about, /policies/[slug], /login                      |
|  Public & Customer APIs: /api/showcase/* + /api/webhooks/razorpay |
+-------------------------------------------------------------------+
```

### Existing Assets & Migration Strategy
- The 107+ products currently in `src/components/showcase/catalogInventory.generated.ts`, `d2cCatalogEnrichment.ts`, `d2cPreviewProducts.ts`, `showcaseCategories.ts`, and `d2cMediaManifest.ts`, plus the fabric shade cards from `C:\Users\DELL\Downloads\dfurn-d2c-main (1)\dfurn-d2c-main\fabric-catalogue\` and India Post pincode directory from `delivery-area\pincodes.json` (extracted into `prisma/data/` inside `optimistic-carson`), will be imported via an idempotent Prisma seed script (`prisma/seed-d2c.ts`) so `/showcase` remains 100% populated on day one with zero visual regression.
- Static assets remain served from `public/photos/` and `public/showcase/`; newly uploaded product cutouts, swatches, lifestyle photos, and CMS images upload to **Supabase Storage** (`d2c-media` bucket via `src/lib/d2c/storage.ts`) with local filesystem fallback in local dev if Supabase env vars are absent.

### 3.1 Confirmed Business Rules & Architectural Defaults
1. **GST-Inclusive Pricing & HSN (Owner Confirmed):** All displayed D2C prices (`D2cProductVariant.sellingPaise`, `mrpPaise`, `D2cSiteConfig` tier surcharges) are **GST-inclusive**. Tax Invoices & Credit Notes back-calculate 18% GST (`taxable = round(gross / 1.18)`, split CGST 9% + SGST 9% intra-state or IGST 18% inter-state) using per-product `hsnCode` (falling back to `D2cCategory.hsnCode`, e.g. `9401` seating, `9403` tables/beds/desks). Delivery fees come from `D2cDeliveryTier.deliveryFeePaise`, waived when cart subtotal >= `D2cSiteConfig.freeShippingThresholdPaise` (default ₹50,000 = `5000000` paise).
2. **Strict Tier Pincode Whitelist + Quote Fallback (Owner Confirmed):** Direct Razorpay checkout strictly accepts pincodes present in active `D2cDeliveryTier` records (seeded initially with Gujarat + DNH&DD + key metros, all editable in `/d2c/cms`). Any unserved pincode is logged to `D2cUnservedPin` and routed to the B2B / Custom Quote Request flow (creating an ERP `Client` + `Enquiry`).
3. **Curated Variant Maker-Checker + Fabric Book Surcharges (Owner Confirmed):** `D2cProductVariant` rows are materialized and maker-checker verified (`checkedById !== typedById`) for each product's curated `offeredShadeCodes` (+ `Own Fabric` `:own`). When a product enables extended Master Fabric Books, server-side checkout computes `verifiedSizeBasePaise + bookTierSurchargePaise + optionDeltasPaise` using editable DB tier rates (`D2cFabricBook.tierSurchargePaise`) and product `extraOptionsJson` deltas.
4. **FG Stock & Made-to-Order Checkout (Builder Call):** Customers can always check out when `free` FG stock is `0` (Made-to-Order). `"Ready to deliver"` is a badge only when `free > 0`. Moving an order to `out_for_installation` deducts FG stock via `D2cStockEntry` when `inStock >= qty`, and skips deduction (recording an MTO dispatch note) if `inStock === 0` so warehouse dispatch is never deadlocked.
5. **ERP `JobOrder` & `MasterProduct` Bridge (Builder Call):** On Razorpay `payment.captured`, the server automatically finds/creates the ERP `Client` and creates a linked `JobOrder` (`D2cOrder.erpJobOrderId`, plus a manual `"Sync to ERP Job Order"` fallback button on `/d2c/orders/[id]`). A lightweight `/api/d2c-admin/job-orders/[id]/complete` hook allows factory completion to auto-post FG inward stock (`D2cStockEntry` source `ERP_JOB_ORDER`). `MasterProduct` / `StandardCatalogue` FKs are reporting/reference links and do not silently overwrite D2C maker-checker prices.
6. **Install Slot Hold, 48h Unpaid Expiry & 24h Self-Cancel (Builder Call):** Install slot capacity is reserved on order creation (`awaiting_payment`) inside `prisma.$transaction`, and `/api/cron/d2c-expire-unpaid` expires unpaid orders older than 48h (`UNPAID_HOURS = 48`) to free slots. `cancelUntil` is `paidAt + 24 hours`; customer cancellation before `cancelUntil` cancels the order and immediately calls Razorpay Refund (recording `failed` for staff retry if the gateway call fails).
7. **Customer Mobile OTP Auth & Guest B2B Quote (Builder Call):** `/showcase/login` and `/showcase/account` use **Mobile OTP** (`D2cOtpChallenge` + `df_d2c_session` JWT verified against `D2cCustomer.sessionKey`). B2B Quote Bag submission works without login (IP rate-limited via `D2cFormAttempt`).
8. **6-Check Readiness & Auto-Publish (Builder Call):** The 6 checks validate: (1) offered shades (non-empty, unique names), (2) priced & verified variants per active size, (3) `mainVariantKey` has a photo & verified price, (4) complete copy + SEO title (`<= 50` chars) + SEO description (`120-160` chars), (5) alt text for every offered shade, and (6) `L × B × H mm` dimensions on every active size. Lifestyle photo approval is tracked on `D2cMediaAsset` (`approvedById !== uploadedById`) and only approved lifestyle assets render on `/showcase`. Passing all 6 checks sets readiness to `live` unless `isPaused` is toggled `true` by staff.

---

## 4. Database Schema Design (`prisma/schema.prisma`)

All monetary amounts in D2C commerce tables are stored as integer **paise** (`Int` or `BigInt` where totals can exceed ₹2.14 Cr, e.g. `BigInt` serialized cleanly or `Int` for unit prices; use `Int` for unit/order totals up to ₹2 Cr or `BigInt` with JSON serializer helper; specifically, let's standardize on **`Int` paise** for item/line values (safe up to ₹2.14 Crore per order) and validate upper bounds in Zod/service helpers, with `BigInt` converted to `Number` in DTOs only for aggregate analytics sums.

### 4.1 Catalog, Master Shades & Merchandising
1. **`D2cSpace`**: `id`, `slug` (unique: `living`, `bedroom`, `outdoor`, `work-from-home`, `foyers`), `name`, `indexLabel` (`01`..`05`), `eyebrow`, `description`, `heroEmptyImage`, `heroFurnishedImage`, `stripImage`, `sortOrder`, `isActive`, `categories[]`.
2. **`D2cCategory`**: `id`, `spaceId` (FK -> `D2cSpace`), `slug` (unique: `sofas`, `outdoor-sofas`, etc.), `name`, `tagline`, `description`, `previewImage`, `sceneType` (`day|door|fill|rise|sun`), `hsnCode` (`String` default `'9403'`), `sortOrder`, `isActive`, `showComingSoon` (boolean), `masterSpecsJson` (array of `SpecParam`: `{ name, kind: 'custom'|'fixed', source: 'values'|'catalogue', values?, catalogueIds?, ownFabric?, value? }`), `collectRegionsJson` (`{ name, pincodes[] }[]`), `seoTitle`, `seoDescription`, `products[]`.
3. **`D2cFabricBook`**: `id`, `code` (unique, e.g. `NOVEL`, `BHF`), `name`, `tier` (e.g. `Standard`, `Premium`, `Ultra Premium`), `tierSurchargePaise` (`Int` default `0`), `materialFamily` (`Boucle`, `Outdoor Acrylic`, `Star Rope`, `Flat Wicker`, `Solid Timber`, `Powder Coat`), `cardCategory` (`fabric` | `powder-coat`), `supplierName`, `b2bRateInr`, `mrpRateInr`, `oldRateInr`, `standardCatalogueId` (optional FK -> `StandardCatalogue`), `isActive`, `sortOrder`, `shades[]`.
4. **`D2cShade`**: `id`, `fabricBookId` (FK -> `D2cFabricBook`), `code` (unique, immutable e.g. `NOVEL-07`, `BHF-101`, **never renamed or deleted**), `name`, `hex`, `swatchImageUrl`, `macroImageUrl`, `isTwoTone` (`Boolean`), `isHidden` (`Boolean` — hides from storefront without deleting historical order references), `catalogueEntryId` (optional FK -> `CatalogueEntry`), `sortOrder`.
5. **`D2cProduct`**:
   - Identity & ERP Bridge: `id`, `slug` (unique), `name`, `tagline`, `categoryId` (FK -> `D2cCategory`), `secondarySpaceIds` (`String[]`), `masterProductId` (optional unique/indexed FK -> `MasterProduct`), `kind`, `materialFamily`, `hsnCode` (`String?`, falls back to `D2cCategory.hsnCode`), `allowExtendedFabricBooks` (`Boolean`, default `true`).
   - Storefront Merchandising: `isBestseller` (`Boolean`), `bestsellerRank` (`Int?`), `isPaused` (`Boolean`, default `false`), `everLive` (`Boolean`, default `false`), `isLegacyColours` (`Boolean`), `isPreviewPricing` (`Boolean`), `pairsWithSlugs` (`String[]`), `shownConfigJson` (`{ sizeCode, side? }`), `photoScale` (`Float`), `sketchUrl`, `calloutsJson` (JoineryCallout hotspots `[{ id, part, detail, x, y }]`).
   - Specs & Copy (DB replaces `content/*.json` & `d2c/products/*.json`): `intro`, `descriptionParagraphs` (`String[]`), `highlights` (`String[]`), `faqsJson` (`[{ q, a }]`), `specsValuesJson` (`Record<string, string>`), `hiddenSpecs` (`String[]`), `extraSpecsJson` (`[{ name, kind, value?, values? }]`), `sizesJson` (array of size specs `{ code, label, lMm, bMm, hMm, fabricMeters?, note? }`, stored in `mm`, displayed as `L × B × H mm`), `leadTimeText`, `warrantyText`, `weatherRating`.
   - Options & Swatches: `stockOptionLabel` (`String` default `"Finish / Fabric"`), `offeredShadeCodes` (`String[]` in display order), `ownFabricSend` (`Boolean`), `ownFabricCollect` (`Boolean`), `extraOptionsJson` (`[{ id, label, kind: 'fabric'|'values', codes?, values?: [{ code, name, hex, priceDeltaPaise? }], defaultCode }]`).
   - SEO & Readiness: `seoTitle`, `seoDescription`, `mainVariantKey` (`String?`), `altTextsJson` (`Record<string, string>` keyed by lower-case shade code), `readinessCacheJson` (computed 6-check status + `state`: `off | needs-assets | live | paused | needs-attention`), `variants[]`, `media[]`.
6. **`D2cProductVariant`**:
   - `id`, `productId` (FK -> `D2cProduct`), `variantKey` (`3s:NOVEL-07` or `3s:own`), `sku` (unique e.g. `KUMO-3S-NOVEL-07`), `sizeCode`, `sizeLabel`, `shadeCode` (`String?`), `shadeName`, `isOwnFabric` (`Boolean`), `erpVariantId` (optional FK -> `Variant`).
   - **Maker-Checker Pricing**: `mrpPaise` (`Int?`), `discountPct` (`Int` 0..90), `sellingPaise` (`Int?` computed), `typedById` (`String?`), `typedByName` (`String?`), `typedAt` (`DateTime?`), `checkedById` (`String?`), `checkedByName` (`String?`), `checkedAt` (`DateTime?`), `checkedMrpPaise` (`Int?`), `checkedDiscountPct` (`Int?`). (Server rule: `isPriceVerified` is true ONLY when `mrpPaise > 0 && checkedById != null && checkedById !== typedById && checkedMrpPaise === mrpPaise && checkedDiscountPct === discountPct`).
   - Media & Status: `cutoutImageUrl`, `widthPx`, `heightPx`, `isActive` (`Boolean`, default `true`).
   - Unique index `@@unique([productId, variantKey])`.
7. **`D2cMediaAsset`**: `id`, `productId` (optional FK -> `D2cProduct`), `setId` (optional FK -> `D2cBundleSet`), `kind` (`room | closeup | drawing | video | banner | swatch`), `url`, `shadeCode` (`String?`), `altText`, `uses` (`String[]`: `gallery`, `category`, `home`, `share`), `sortOrder`, `uploadedById`, `uploadedByName`, `approved` (`Boolean`, default `false`), `approvedById`, `approvedByName`, `approvedAt`, `createdAt`. (Server rule: `approvedById !== uploadedById`, except `SUPER_ADMIN` emergency override if explicitly logged).

### 4.2 Inventory, Bundle Sets & Coupons
8. **`D2cStockEntry`** (Insert-only FG stock ledger, never mutable counter): `id`, `sku`, `productId` (FK -> `D2cProduct`), `sizeCode`, `shadeCode`, `qty` (`Int`, positive = inward/production, negative = dispatch/adjustment), `unitCostPaise` (`Int`), `sourceType` (`MANUAL | ERP_JOB_ORDER | ORDER_DISPATCH | ORDER_CANCEL_RETURN | ADJUSTMENT`), `referenceId` (`String?`, e.g. `orderId` or `jobNumber`), `note`, `createdById`, `createdByName`, `createdAt`.
   - *Stock Calculation Rule:* `inStock = SUM(qty)`, `setAside = SUM(open paid order lines with crew/install assigned not yet out_for_installation)`, `free = MAX(0, inStock - setAside)`, `age` computed via FIFO over positive inward layers (`< 30d`, `30-60d`, `> 60d`).
9. **`D2cBundleSet`**: `id`, `slug` (unique), `name`, `tagline`, `about`, `piecesJson` (`[{ productId, slug, sizeCode, shadeCode, qty }]`, 2 to 6 pieces), `discountType` (`percent | flat`), `discountPct` (`Int?`), `discountOffPaise` (`Int?`), `active` (`Boolean`), `fromDay` (`String?` YYYY-MM-DD), `toDay` (`String?` YYYY-MM-DD), `posterUrl`, `squareUrl`, `galleryUrls` (`String[]`), `posterAlt`, `createdById`, `createdAt`, `updatedAt`.
10. **`D2cCoupon`**: `code` (PK, uppercase immutable, never deleted or reused), `mobile` (`String?` for 1-customer targeted coupons), `discountType` (`percent | flat`), `pct` (`Int?`), `offPaise` (`Int?`), `capPaise` (`Int?`), `minOrderPaise` (`Int` default `0`), `fromDay` (`String?`), `toDay` (`String?`), `maxUses` (`Int?`), `perMobile` (`Int` default `1`), `active` (`Boolean` default `true`), `note`, `createdById`, `createdByName`, `createdAt`.

### 4.3 Storefront CMS, Policies & Delivery Settings
11. **`D2cPageSection`**: `id`, `pageKey` (`home | about | craft | footer`), `sectionKey` (`hero_rooms | bestsellers_header | craft_reel | story_chapters | customization_flex | process_journey | announcement_bar | trust_metrics | commissioned_spaces`), `title`, `subtitle`, `payloadJson` (typed JSON per section schema), `isActive` (`Boolean`), `sortOrder`, `updatedById`, `updatedAt`.
12. **`D2cPolicyPage`**: `id`, `slug` (unique: `privacy | terms | warranty | shipping-returns | fabric-care`), `title`, `contentMarkdown` (`Text`), `seoTitle`, `seoDescription`, `isPublished`, `updatedById`, `updatedAt`.
13. **`D2cSiteConfig`**: singleton (`id = 'default'`), `brandName`, `tagline`, `whatsappNumber`, `supportPhone`, `supportEmail`, `sellerLegalName`, `sellerGstin`, `sellerStateCode`, `sellerAddress`, `announcementText`, `announcementHref`, `announcementActive`, `defaultSeoTitle`, `defaultSeoDescription`, `ogImageUrl`, `ga4Id`, `metaPixelId`, `freeShippingThresholdPaise` (`Int` default `5000000`), `perSlotCapacity` (`Int` default `2`), `installLeadDays` (`Int` default `14`), `installTimeSlots` (`String[]`, e.g. `['10:00 AM - 1:00 PM', '2:00 PM - 5:00 PM']`), `updatedAt`.
14. **`D2cDeliveryTier`**: `id`, `name` (unique, e.g. `Ahmedabad & Gandhinagar`, `Rest of Gujarat`), `note`, `extraLeadDays` (`Int` default `0`), `deliveryFeePaise` (`Int` default `0`), `pincodes` (`String[]`), `isActive`, `sortOrder`, `updatedAt`.
15. **`D2cNewsletterSub`**: `id`, `email` (unique), `source`, `isActive`, `subscribedAt`.

### 4.4 Customers, Checkout, Orders, Payments, Documents & Logistics
16. **`D2cCustomer`**: `id`, `mobile` (unique E.164 / 10-digit), `name`, `email`, `buyerGstin`, `marketingOptIn`, `whatsappUpdates`, `sessionKey` (UUID rotated on sign-out everywhere or mobile change), `erpClientId` (optional FK -> `Client`), `addresses[]`, `orders[]`, `tickets[]`, `createdAt`, `updatedAt`.
17. **`D2cCustomerAddress`**: `id`, `customerId` (FK -> `D2cCustomer`), `tag`, `line1`, `landmark`, `city`, `state`, `stateCode`, `pincode`, `floor`, `hasLift` (`Boolean`), `isDefault`, `createdAt`.
18. **`D2cOtpChallenge`**: `id`, `mobile`, `purpose` (`sign_in | checkout | change_mobile`), `codeHash`, `expiresAt`, `attempts`, `ip`, `createdAt`.
19. **`D2cOrder`**:
    - `id` (PK e.g. `DFW-100001` via Postgres sequence or atomic counter), `requestId` (`String?` unique for idempotent checkout), `customerId` (FK -> `D2cCustomer`), `mobile`, `customerName`, `customerEmail`, `buyerGstin`.
    - Status & Flags: `status` (`awaiting_payment | confirmed | in_production | ready_to_ship | out_for_installation | installed | cancelled`), `flag` (`String?`, e.g. `amount_mismatch | late_payment | manual_review`), `flagClearedNote`, `flagClearedById`.
    - Financials (Paise): `subtotalPaise`, `setDiscountPaise`, `couponCode`, `couponDiscountPaise`, `deliveryFeePaise`, `taxablePaise`, `gstPaise`, `totalPaise`, `paidPaise`, `refundedPaise`, `appliedSetsJson`.
    - Delivery & Attribution: `addressSnapshotJson`, `stateCode`, `installDate` (`String?` YYYY-MM-DD), `installTime` (`String?`), `trafficSource`, `utmCampaign`, `placedAt`, `paidAt`, `cancelUntil`, `cancelledAt`, `cancelReason`.
    - ERP Sync Bridges: `erpClientId` (optional FK -> `Client`), `erpJobOrderId` (optional FK -> `JobOrder`), `erpEnquiryId` (optional FK -> `Enquiry`).
    - Relations: `lines[]`, `payments[]`, `refunds[]`, `documents[]`, `notes[]`, `installAssignment`, `tickets[]`.
20. **`D2cOrderLine`**: `id`, `orderId`, `position`, `productId`, `slug`, `title`, `sizeCode`, `sizeLabel`, `shadeCode`, `shadeName`, `shadeHex`, `isOwnFabric`, `selectedOptionsJson` (`[{ group, label, code, name, priceDeltaPaise }]`), `mrpPaise`, `discountPct`, `qty`, `unitPaise`, `linePaise`, `couponSharePaise`, `setSharePaise`, `stagesJson`, `currentStageIndex` (`Int`), `photoUrl`.
21. **`D2cPayment`**: `id`, `orderId`, `amountPaise`, `gateway` (`razorpay | simulated`), `gatewayOrderId`, `gatewayPaymentId` (unique), `status` (`pending | paid | failed | amount_mismatch | late`), `method`, `error`, `isDuplicate` (`Boolean`), `createdAt`, `updatedAt`.
22. **`D2cRefund`**: `id`, `orderId`, `gatewayPaymentId`, `gatewayRefundId` (unique), `amountPaise`, `status` (`pending | processed | failed`), `reason`, `initiatedById`, `createdAt`, `updatedAt`.
23. **`D2cDocument`** (Insert-only): `id`, `number` (unique e.g. `DF/INV/26-27/0001`), `kind` (`receipt | invoice | credit_note`), `orderId`, `refundId`, `fy`, `issuedAt`, `snapshotJson` (frozen seller/buyer GSTIN, HSN, CGST/SGST/IGST breakdown, line items).
24. **`D2cOrderNote`**, **`D2cPaymentEvent`** (webhook idempotency on `eventId`), **`D2cOrderAttempt`** & **`D2cFormAttempt`** (rate limiting).
25. **`D2cLogisticsPartner`**, **`D2cLogisticsCrew`** (licence expiry tracking), **`D2cLogisticsVehicle`** (insurance & PUC expiry tracking), **`D2cInstallAssignment`** (1-to-1 with `D2cOrder`, triggers stock reservation).

### 4.5 Support, DPDP Data Requests, Analytics & Audit
26. **`D2cSupportTicket`**: `id`, `ticketCode` (unique `DF-TKT-0001`), `customerId`, `mobile`, `orderId`, `topic`, `message`, `preferredContact` (`wa | call`), `status` (`Open | Replied | Resolved`), `assignedToId`, `internalReplyNote`, `createdAt`, `updatedAt`.
27. **`D2cDealerEnquiry`**: `id`, `name`, `firm`, `mobile`, `email`, `city`, `gstin`, `message`, `status` (`NEW | CONTACTED | CONVERTED`), `erpEnquiryId`, `createdAt`.
28. **`D2cDataRequest`**: `id`, `customerId`, `mobile`, `kind` (`copy | deletion`), `status` (`open | done`), `dueAt` (`createdAt + 30 days`), `handledAt`, `handledById`, `notes`, `createdAt`.
29. **`D2cPageView`**: composite key `(day, path, country, region, city, source, campaign, device)` -> `views` (`Int`) for privacy-preserving, cookieless analytics.
30. **`D2cUnservedPin`**: `pin` (PK), `checks` (`Int`), `lastAt`.
31. **`D2cAuditLog`**: `id`, `actorUserId` (FK -> `User`), `actorName`, `area` (`Orders | Products | Catalogues | Inventory | Coupons | Sets | Logistics | Support | DataRequests | CMS | Settings`), `action`, `entity`, `entityId`, `beforeJson`, `afterJson`, `createdAt`.

---

## 5. ERP Admin Panel Structure & UX Design

### 5.1 Sidebar & Navigation (`src/app/(dashboard)/Sidebar.tsx`)
Add a collapsible **D2C Storefront** module group in the ERP Sidebar (using `lucide-react` icons, Black active indicator `#000000` with `#FF7700` active dot, `<Link prefetch={true}>`):
1. **D2C Overview & Analytics** (`/d2c` & `/d2c/analytics`): Executive D2C KPIs (Revenue, Orders, AOV, Unpaid, Conversion), WoW & YoY Financial Year charts, Order Time Heatmap, Top Products/Shades/Sizes, Regional & Unserved Pincode demand, Cookieless Traffic Attribution, CSV Export.
2. **D2C Catalog & Products** (`/d2c/products` & `/d2c/products/[slug]`):
   - Left Rail: Spaces (`Living`, `Bedroom`, `Outdoor`, `WFH`, `Foyers`) + Categories/Ranges visibility, sort order, "Coming Soon" toggle, Master Specifications editor (`/d2c/categories/[slug]/specs`), and `+ New D2C Product` Milestone Wizard (creates standalone or links an existing ERP `MasterProduct`).
   - Product Detail Workspace (6-check live readiness header + Publish/Pause toggle + Live Preview link):
     - **Specifications Tab**: Size matrix (`L × B × H mm` with `B` label), category master specs overrides, extra specs, fabric books & own-fabric send/collect toggles, shade picker.
     - **Options Tab**: Custom made-to-order option groups (frame finish, weave style, cushion feel) + price deltas.
     - **Variants & Pricing Tab**: Size × Shade grid, bulk photo upload, maker-checker MRP & eligible discount (`%`), "Verify pending prices" button (enforces `checkedById !== typedById`), "Starting from" preview.
     - **Lifestyle & Media Tab**: Upload room/closeup/drawing/video assets to Supabase Storage, dual-person Approve button (`approvedById !== uploadedById`), placement tags (`gallery`, `category`, `home`, `share`), interactive Joinery Callout pin editor on hero photo.
     - **Website Text & SEO Tab**: Intro, paragraphs, 3-5 highlights, FAQs, shade alt texts, live character counters for SEO Title (`<= 50`) & SEO Description (`120-160`).
3. **Master Fabric & Finish Books** (`/d2c/catalogues`): Manage `D2cFabricBook` tiers, B2B/MRP rates, and toggle individual `D2cShade` visibility (`isHidden`) without ever deleting shade codes; shows "Used in N products" impact guard.
4. **D2C Inventory (FG)** (`/d2c/inventory`): Live SKU stock value, cost/margin KPIs, FIFO stock aging bars (`< 30d`, `30-60d`, `> 60d`), set-aside breakdown by Order, manual inward/adjustment ledger drawer, and automatic inward link from completed ERP `JobOrder`s.
5. **D2C Orders** (`/d2c/orders` & `/d2c/orders/[id]`):
   - Status filter pills (`All`, `Awaiting Payment`, `Confirmed`, `In Production`, `Ready to Ship`, `Out for Install`, `Installed`, `Cancelled`, `Flagged`), date range, search.
   - Order Detail: Stepper progress bar, Razorpay payment/mismatch alerts (`Mark Checked` with mandatory note), line items with exact selected options & shade code, status progression (`Out for installation` automatically issues Tax Invoice & deducts FG stock), Refund modal (role-capped vs `SUPER_ADMIN` unlimited) + Credit Note PDF, "Sync to ERP Job Order" bridge, internal notes, audit history.
6. **Promotions (Coupons & Sets)** (`/d2c/promotions`):
   - Tab 1: **Coupons** (`+ New Coupon` wizard: code, `%` or flat `₹`, cap, min order, date window, max uses, per-mobile limit, single-mobile target, active toggle).
   - Tab 2: **Room Sets** (`+ New Set` wizard: 2-6 exact SKU pieces, `%` or flat `₹` discount, date window, poster/square/gallery media, auto-calc "Customers pay from ₹X").
7. **Delivery & Logistics** (`/d2c/logistics`):
   - Schedule tab (Today / Next 7d / Next 30d / Past), unassigned alerts, one-click Crew + Vehicle + Partner assignment modal (reserves FG stock).
   - Partners, Crew (Drivers/Fitters), and Vehicles directories with automatic red/orange alerts for expiring Driving Licences, Vehicle Insurance, and PUC certificates.
8. **Support & Enquiries** (`/d2c/support`):
   - Tab 1: **Customer Tickets** (Open / Replied / Resolved, WhatsApp/Call deep-links, Order link, internal notes).
   - Tab 2: **Dealer & Trade Enquiries** (with "Convert to ERP Enquiry" button).
   - Tab 3: **DPDP Data Requests** (30-day due countdown, overdue flags, Copy/Erasure checklist, Mark Done).
   - Tab 4: **Newsletter Subscribers**.
9. **Storefront CMS & Settings** (`/d2c/cms`):
   - Tab 1: **Homepage & Story CMS** (Hero before/after room images & headlines, Bestsellers manual/auto curation, Craft Proof Reel media, Story 4 chapters, Process Journey 6 scenes, Announcement bar).
   - Tab 2: **Policies & Brand Info** (Privacy, Terms, Warranty, Care markdown editors, Seller GSTIN/Address for PDF invoices, WhatsApp/GA4/Meta Pixel IDs).
   - Tab 3: **Delivery Pincodes & Slots** (India Post Gujarat/DNH&DD/Pan-India pincode picker by State -> City -> Area, Crew Tiers, `perSlot` capacity, `leadDays`).
   - Tab 4: **D2C Audit Log** (immutable before/after diff log across all D2C admin actions).

### 5.2 RBAC Integration (`src/lib/rbac/permissions.ts`)
Add a `d2c` module group (or split into `d2c_catalog`, `d2c_commerce`, `d2c_cms`) in `PERMISSION_MODULES`:
- `d2c.view`: View D2C Overview, Analytics & Read-Only screens
- `d2c.catalog`: Manage Spaces, Categories, Products, Master Catalogues & Specs
- `d2c.pricingApprove`: Verify/Approve Maker-Checker Variant Prices & Lifestyle Photos
- `d2c.orders`: Manage D2C Orders, Status Transitions & Documents
- `d2c.refunds`: Issue Refunds (`SUPER_ADMIN` unlimited; authorized managers up to ₹5,000 cap, enforced server-side)
- `d2c.inventory`: Manage FG Stock Ledger entries
- `d2c.promotions`: Manage Coupons & Room Sets
- `d2c.logistics`: Manage Install Schedule, Crew, Partners, Vehicles
- `d2c.support`: Manage Tickets, Dealer Enquiries & DPDP Data Requests
- `d2c.cms`: Manage Storefront CMS, Policies, Pincodes & Delivery Settings
- `d2c.audit`: View D2C Audit Log

---

## 6. Storefront (`/showcase`) Upgrade & Checkout Architecture

1. **Data Layer Replacement (`src/lib/d2c/storefront-service.ts`):**
   - Replace hardcoded imports from `d2cCatalogEnrichment.ts`, `showcaseCategories.ts`, and `d2cMediaManifest.ts` with cached Prisma loaders (`unstable_cache` / Next.js `use cache` + `cacheTag('d2c-catalog')`, `cacheTag('d2c-cms')`, `cacheTag('d2c-sets')`).
   - Every ERP admin save calls `revalidateTag(...)` so `/showcase` updates instantaneously without rebuilds.
2. **Preserved Visual Experience:**
   - All existing `/showcase` components (`RoomWalkIntro`, `RoomWipeHero`, `CategoryAccordionSection`, `BestsellersSection`, `CraftProofReelSection`, `BrandStoryAndSpacesSection`, `CustomizationFlexSection`, `ProcessJourneySection`, `ProductDetailClient`, `StageCraftOverlay`, `CustomizeModal`) retain their exact motion, aesthetics, and layout, fed dynamically from DB props.
3. **New Production E-Commerce Routes under `/showcase`:**
   - `/showcase/sets` & `/showcase/sets/[slug]`: Curated room bundles with 4-step piece shade customization (keeps set discount on shade changes within same design/size) and "Add Set to Cart".
   - `/showcase/cart`: Full-page cart view (complementing `QuoteBagDrawer`), automatic Best-Set vs Coupon calculation ("bigger saving wins"), pincode serviceability widget (records `D2cUnservedPin` if unserved).
   - `/showcase/checkout` & `/showcase/checkout/pay` & `/showcase/order/[id]`:
     - Step 1: Mobile OTP verification (`D2cOtpChallenge` via MSG91 or dev-mode log fallback, capped at 100/hr & 500/day site-wide).
     - Step 2: Saved or new Delivery Address + optional Buyer GSTIN + live Install Date & Time Slot picker (enforces `perSlot` concurrency atomically inside a Prisma `$transaction`).
     - Step 3: Payment via Razorpay Checkout (with idempotent `requestId`, webhook handler `/api/webhooks/razorpay` verifying HMAC-SHA256 signature, handling `payment.captured`, `payment.failed`, `amount_mismatch`, `late` payments, `refund.processed`).
     - Alternative Path inside Cart/Drawer: **"Request B2B / Custom Quote"** submits directly into ERP `Client` + `Enquiry` (`originKey: showcase:...`) and returns a real `DF_ENQ_...` number.
   - `/showcase/account` (`/orders`, `/addresses`, `/swatches`, `/data-privacy`): Real OTP-authenticated customer portal (`df_d2c_session` signed with `jose`, validated against `D2cCustomer.sessionKey` so "Sign out everywhere" works), live order stages, PDF Receipt/Invoice/Credit Note downloads, support tickets, DPDP Copy/Delete requests.
   - `/showcase/help`, `/showcase/dealer`, `/showcase/policies/[slug]`: Ticket submission, dealer B2B form, DB-managed legal/care policies.
   - **Cron / Maintenance (`/api/cron/d2c-expire-unpaid`):** Secured via `CRON_SECRET`, cancels unpaid orders older than 48h (unless flagged or payment pending), releasing reserved install slots and emailing customer.
   - **Dynamic SEO:** `/sitemap.xml` and `/robots.txt` dynamically generated from live `D2cSpace`, `D2cCategory`, `D2cProduct`, `D2cBundleSet`, `D2cPolicyPage`.

---

## 7. Security, Performance & Compliance Mandates

1. **Zero-Trust Auth Split:**
   - ERP Admin APIs (`/api/d2c-admin/*`) and pages (`/d2c/*`) strictly verify the ERP `auth_token` JWT via `requireSession()` + `d2c.*` RBAC permissions (`401` JSON on missing auth, `403` on missing permission, `SUPER_ADMIN` required for overrides).
   - Customer Storefront APIs (`/api/showcase/account/*`, `/api/showcase/checkout/*`) verify a separate signed `df_d2c_session` httpOnly cookie (`D2cCustomer.sessionKey` checked in DB) so customer sessions can never touch ERP routes.
2. **Server-Side Pricing & Atomic Transactions:**
   - Checkout never trusts client-submitted prices, discounts, or totals. All line totals, set savings, coupon caps, delivery fees, and 18% GST (CGST/SGST intra-state vs IGST inter-state based on `D2cSiteConfig.sellerStateCode` vs destination `stateCode`) are recomputed server-side from verified `D2cProductVariant` records inside `prisma.$transaction`.
   - Install slot booking checks capacity atomically inside the checkout transaction to prevent double-booking the last slot.
3. **Performance (< 400ms):**
   - All `/d2c/*` ERP pages load initial page-1 rows in Server Components using `Promise.all([...])`, pagination (`take`/`skip`), and `_count` aggregations.
   - Heavy admin modals/drawers load via `next/dynamic({ ssr: false })`.
   - Storefront pages leverage `unstable_cache` / `cacheTag` with targeted `revalidateTag` invalidations on admin writes.
4. **PDF Generation:**
   - Use existing `jspdf` + `jspdf-autotable` (already installed in `optimistic-carson/package.json`) for GST Tax Invoices, Receipt Vouchers, and Credit Notes from frozen `D2cDocument.snapshotJson` without adding `@react-pdf/renderer`.

---

## 8. What's Left to the Builder (Implementation Details)

- Exact file paths under `src/app/(dashboard)/d2c/`, `src/app/api/d2c-admin/`, `src/app/api/showcase/`, `src/lib/d2c/`, and `src/components/d2c-admin/`.
- Specific Zod validation schemas, error messages (compliant with zero em-dash rule), and unit/integration test suites (`node --test` + Playwright E2E).
- Idempotent seed script (`prisma/seed-d2c.ts`) mapping existing `/showcase` static products, media paths, fabric books, and India Post pincodes into PostgreSQL.
- Environment variable configuration helper (`RAZORPAY_*`, `MSG91_*`, `SMTP_*`, `D2C_CUSTOMER_SESSION_SECRET` / `SESSION_SECRET`, `CRON_SECRET`) with graceful local dev/sandbox fallbacks when live payment/SMS keys are not yet configured.
