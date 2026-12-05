# D'furn Mobile CRM (`dfurn-telephony-android`) Site Parity & Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Synchronize `dfurn-telephony-android` with every workflow, validation rule, data transfer behavior, UI detail view, and role fix shipped in the hardened web Leads module (`feat/leads-prod-hardening`).

**Architecture:** Extract pure Kotlin domain helpers (`LeadRules.kt`, `LeadConversionMapper.kt`, `SiteVisitMapper.kt`, `DispositionMapper.kt`) with JVM JUnit tests so every conversion gate, product/measurement normalization, status transition, and sequential code rule stays 100% deterministic and mirrors `src/lib/lead-engine/lead-rules.ts`, `conversion-mapper.ts`, and `src/lib/telephony/disposition-mapper.ts`. Wire those helpers into `SupabaseCloudClient.kt`, `LeadDetailBottomSheet.kt`, `MainActivity.kt`, and `OverlayManager.kt`.

**Tech Stack:** Kotlin (Android SDK 26-34, ViewBinding, Material Components, OkHttp, Coroutines, Coil) + JUnit 4 JVM unit tests (`./gradlew test`, `./gradlew assembleDebug`).

## Global Constraints

- Zero em dashes (`\u2014`) in UI copy, notifications, hints, or comments (`–` dash allowed for missing placeholders).
- Zero prefilled canned WhatsApp/SMS pitch scripts (direct WhatsApp chat & direct dial only, matching `getWhatsAppBrandIntroMessage` zero-script mandate).
- Canonical role parity: Manager/Admin write powers restricted to `SUPER_ADMIN` and `MANAGER` (remove stale `'ADMIN'` role creation/checks; keep `LEAD_ANALYST` telemetry access distinct from Lead deletion/unassignment).
- Canonical `LeadEngineItem.status` values only: `NEW`, `CONTACTED`, `INTERESTED`, `FOLLOW_UP`, `QUALIFIED`, `CONVERTED`, `DISQUALIFIED` (purge `IN_DISCUSSION`).
- Strict Enquiry Conversion Gate: `Enquiry` button is disabled/greyed out until the lead has prior contact evidence AND is in `INTERESTED` or `QUALIFIED` status (and not already `CONVERTED`).

## Review Focus

- A lead marked `INTERESTED` manually without any call/contact timestamp must stay blocked (`Convert` button disabled) until contacted.
- A lead with `SiteVisit` `productRequirements` using Android format (`quantity`, `dimensions: { l, b, h }`, `productCode`, `productName`) must display full product rows inside Lead Detail and transfer exact `quantity`, `L x B x H mm`, `MasterProduct` price/refId, and `opportunityValue` to `EnquiryItem` & `Enquiry`.
- Submitting a call disposition in `OverlayManager` (e.g. `INTERESTED_CATALOG`, `FOLLOW_UP`, `NOT_ICP`) must update BOTH `TelephonyCallSession` and `LeadEngineItem` (`status`, `nextFollowUpAt`, `rawIntelligence.leadStageDates`, `auditLog`).
- Non-admin callers must be able to change lead stage and save persistent notes (`auditLog` + `enrichmentLog`), while only `SUPER_ADMIN`/`MANAGER` can unassign or delete (and delete must block with clear error if `convertedEnquiryId` is already set).
- Offline `LocalLeadStore` cache must serialize/deserialize new fields (`leadStageDates`, `convertedEnquiryId`, `hasCallSessions`) cleanly without breaking cached sessions on upgrade.

---

### Task 1: Add Kotlin Domain Parity Helpers & Unit Tests (Rules, Site Visits, Disposition, Enquiry Transfer)

**Files:**
- Modify: `dfurn-telephony-android/app/build.gradle.kts` (ensure JUnit 4 + `org.json` / mockable JSON test support for JVM tests)
- Create:
  - `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadRules.kt` (`canConvertToEnquiry`, `isManagerOrAdminRole`, `normalizeSiteVisitProducts`, `normalizeSiteVisitMeasurements`, `buildLeadJourneySteps`, phone deduplication/formatting)
  - `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/DispositionMapper.kt` (`resolveDispositionLeadUpdate` matching web `src/lib/telephony/disposition-mapper.ts`)
  - `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadConversionMapper.kt` (`buildSequentialClientCode`, `buildSequentialEnquiryCode`, `buildLeadToEnquiryTransfer` matching web `conversion-mapper.ts`)
- Test:
  - `dfurn-telephony-android/app/src/test/java/com/dfurn/telephony/LeadSyncParityTest.kt`

- [ ] **Step 1: Add `testImplementation("junit:junit:4.13.2")` and `testImplementation("org.json:json:20231013")` to `app/build.gradle.kts`**
- [ ] **Step 2: Write failing JVM tests in `LeadSyncParityTest.kt`**
  - Verify `canConvertToEnquiry` blocks `NEW`, `CONTACTED`, `INTERESTED` without contact evidence, and `CONVERTED`; allows `INTERESTED`/`QUALIFIED` when `contactedAt`, `callsCount > 0`, or `auditLog` contact entry exists.
  - Verify `resolveDispositionLeadUpdate` maps `INTERESTED_CATALOG`/`QUOTE_REQUESTED` -> `INTERESTED`, `FOLLOW_UP`/`BUSY_CALLBACK` -> `FOLLOW_UP`, `NOT_ICP` -> `DISQUALIFIED`, `GATEKEEPER` -> `CONTACTED`.
  - Verify `normalizeSiteVisitProducts` and `buildLeadToEnquiryTransfer` preserve `quantity: 3`, `L 650 x B 650 x H 1150 mm`, `MasterProduct` price/`refId`/`categoryId`, `opportunityValue`, client `addresses`/`phones`/`emails`/`taxId`, `CALLER_NOTE` + call `CommunicationLog`s.
  - Verify `isManagerOrAdminRole` returns `true` only for `SUPER_ADMIN` and `MANAGER`.
- [ ] **Step 3: Run `./gradlew test` to confirm RED failure**
- [ ] **Step 4: Implement `LeadRules.kt`, `DispositionMapper.kt`, and `LeadConversionMapper.kt`**
- [ ] **Step 5: Run `./gradlew test` to confirm GREEN pass**
- [ ] **Step 6: Commit**

---

### Task 2: Sync Auth Roles, Lead Data Models, Offline Cache & Lead List Filters

**Files:**
- Modify:
  - `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/AuthSessionManager.kt` (`isManagerOrAdmin` -> `SUPER_ADMIN`, `MANAGER`; separate `isAnalyst`)
  - `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadItem.kt` & `LeadDetailModels.kt` (add `email`, `whatsappPhone`, `website`, `segment`, `qualityScore`, `convertedEnquiryId`, `convertedEnquiryNumber`, `contactedAt`, `callsCount`, `auditLog`, `enrichmentLog`, `primaryDecisionMaker`, labeled phones, site visit logistics + product thumbnail/unitPrice/dims)
  - `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LocalLeadStore.kt` (persist new `LeadItem` summary fields cleanly)
  - `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadAdapter.kt` (show `Converted` enquiry badge, called badge, segment/score)
  - `dfurn-telephony-android/app/src/main/res/layout/activity_main.xml` & `MainActivity.kt` (replace `'IN_DISCUSSION'` filter bug; add status chips for `Dial Queue (NEW)`, `Contacted`, `Interested`, `Follow-Up`, `Qualified`, `Converted`, and Admin-only `Unassigned`; remove `'ADMIN'` from `showAddManagerDialog` and offer `MANAGER` & `SALES`)

- [ ] **Step 1: Update role helpers in `AuthSessionManager.kt` and role dropdown in `MainActivity.showAddManagerDialog()`**
- [ ] **Step 2: Extend `LeadItem`, `LeadDetailModels`, and `LocalLeadStore` with `convertedEnquiryId`, `convertedEnquiryNumber`, `contactedAt`, `auditLog`, multi-phone & product fields**
- [ ] **Step 3: Fix `SupabaseCloudClient.fetchLeads` query (purge `IN_DISCUSSION`, include `rawIntelligence`, `auditLog`, `convertedEnquiry:Enquiry(id,enquiryNumber,stage)`, `_count`/call/visit counts, support `UNASSIGNED`, `INTERESTED`, `QUALIFIED`, `CONVERTED` filters)**
- [ ] **Step 4: Update `MainActivity` chips & `LeadAdapter` badges; remove canned WhatsApp greeting in `MainActivity.openWhatsAppLead` & `OverlayManager`**
- [ ] **Step 5: Run `./gradlew test assembleDebug` and commit**

---

### Task 3: Sync Lead Cloud Operations (`SupabaseCloudClient` + `ApiClient`)

**Files:**
- Modify:
  - `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/SupabaseCloudClient.kt`
  - `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/ApiClient.kt`

- [ ] **Step 1: Upgrade `fetchLeadProfile`**: parse full `SiteVisitDetail` (`productRequirements` enriched with `MasterProduct` thumbnail/rate/SKU, `measurements`, `liftAvailable`, `loadingBayAccess`, `powerReady`, `floorPlanAvailable`), `auditLog` entries (`LeadAuditEntry`), `rawIntelligence.leadStageDates`, `convertedEnquiry`, and all phone numbers.
- [ ] **Step 2: Add `updateLeadStatus(leadId, newStatus, session, note?, nextFollowUpAt?)`**: transitions `LeadEngineItem.status`, updates `rawIntelligence.leadStageDates`, `nextFollowUpAt`, and prepends structured `STATUS_TRANSITION` entry to `auditLog`.
- [ ] **Step 3: Add `addPersistentNote(leadId, note, session)`**: appends `{ timestamp, action: 'CALLER_NOTE', note, changedBy, userRole }` to `auditLog` and updates `enrichmentLog` (available to assigned callers + `SUPER_ADMIN`/`MANAGER`).
- [ ] **Step 4: Fix `submitCallDispositionDirect` and `postCallLog`**: use `DispositionMapper` so call logging and overlay outcomes automatically update `LeadEngineItem.status`, `leadStageDates`, `nextFollowUpAt`, and `auditLog` (instead of hardcoded `'CONTACTED'` or skipping `LeadEngineItem`).
- [ ] **Step 5: Add Manager/Admin operations (`isManagerOrAdminRole`)**:
  - `assignOrUnassignLead(leadId, employeeIdOrNull)` (supports unassigning to General Queue)
  - `updatePriorityAndDirective(leadId, isStarred, bossPriority, bossNotes)`
  - `deleteLead(leadId)` (checks `convertedEnquiryId == null`, refuses converted leads cleanly)
- [ ] **Step 6: Upgrade `convertToEnquiry(leadId, session)`**:
  - Enforce `LeadRules.canConvertToEnquiry` gate before converting.
  - Find-or-create/enrich `Client` with sequential `DF/C/B2B/NNNNN`, deduplicated phones/`phoneDetails`/emails, `addresses`, `taxId` (GSTIN).
  - Generate sequential `Enquiry.enquiryNumber` (`DF_ENQ_DDMMYYYY_NN`), copy `salespersonId` + `salespersonName`, `categoryId`, `opportunityValue`, `propertyType`, `nextFollowUp`, `notes`, `brief`, `stageDates`, `history`.
  - Resolve `MasterProduct` rates/SKUs and insert all `EnquiryItem`s (with real `quantity` & `L x B x H mm`) + room measurements + `EnquiryFile`s (site photos & call recordings) + `CommunicationLog`s (`CALLER_NOTE` + call sessions + conversion log) + link `LeadSiteVisit` & `TelephonyCallSession`.
- [ ] **Step 7: Run `./gradlew test assembleDebug` and commit**

---

### Task 4: Upgrade `LeadDetailBottomSheet` UI & Layouts for Full Site Parity

**Files:**
- Modify:
  - `dfurn-telephony-android/app/src/main/res/layout/dialog_lead_detail.xml`
  - `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadDetailBottomSheet.kt`
  - Create (if needed for clean itemized rows):
    - `dfurn-telephony-android/app/src/main/res/layout/item_visit_product_row.xml`
    - `dfurn-telephony-android/app/src/main/res/layout/item_audit_note_row.xml`

- [ ] **Step 1: Add Stage Transition Bar & Gated Enquiry Conversion Button**
  - Add horizontal stage buttons (`Contacted`, `Interested`, `Follow-Up`, `Disqualified`) styled `#000000` active (white text) vs `#FFFFFF` inactive.
  - Disable/grey out `btnSheetConvertEnquiry` (`.isEnabled = false`, `#E5E7EB` grey background, helper caption) until `canConvertToEnquiry` is satisfied (or show orange `Converted: DF_ENQ_...` pill when already converted).
- [ ] **Step 2: Add Multi-Channel Contacts Card**
  - Display Decision Maker + Primary + WhatsApp + Alternate phone numbers with 1-tap Dial / WhatsApp (no canned pitch) / Copy buttons, plus Email / Website links.
- [ ] **Step 3: Render Site Visits, Added Products, Measurements & Site Photos Card**
  - For every `SiteVisitDetail`, display visit code, status, geofence badge, readiness, logistics pills (`Lift`, `Loading Bay`, `Power`, `Floor Plan`), itemized **Added Products** (`productName`, SKU badge, `Qty: N`, `L x B x H mm`, thumbnail via Coil, subtotal if rate > 0), **Room Measurements**, `visitNotes`, and tap-to-zoom site photo thumbnails.
- [ ] **Step 4: Add Persistent Caller / Account Notes Section + Activity Trail**
  - Add note input (`etCallerNote`) + `Save Note` button wired to `ApiClient.addPersistentNote(...)`, plus rendered chronological `auditLog` trail (visible to both callers and managers).
- [ ] **Step 5: Add Manager/Admin Controls Card (visible only when `isManagerOrAdminRole(session.role)`)**
  - Single-lead Assignee spinner including `Unassign (General Queue)` (`null`).
  - Priority Star toggle & `Edit Directive` dialog.
  - `Delete Lead` button with confirmation dialog (disabled with explanation if already converted to Enquiry).
- [ ] **Step 6: Verify `./gradlew test`, `./gradlew assembleDebug`, and `tests/` web invariants + Commit**
