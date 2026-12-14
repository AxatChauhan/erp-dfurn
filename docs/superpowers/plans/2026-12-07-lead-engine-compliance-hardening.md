# Lead Engine Compliance Hardening Implementation Plan

> **For agentic workers:** Execute **natively** in the main session using `superpowers:executing-plans` (no subagents, per user instruction). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring D'furn's Lead Sweeper, AI Enricher/Qualifier, ERP media/outreach layer, and Android Telephony App (`dfurn-telephony-android`) into zero-cost compliance with India's DPDP Act 2023, TRAI TCCCPR 2018 (DND), IT Act 2000, Meta WhatsApp Policy, and crawling norms, plus integrate verified Office `Sq.Ft` display on ERP and Android lead cards (strictly `null`/unpredicted if not found) with zero loss of existing workflows.

**Architecture:** Replace public Supabase object URLs ONLY for `call-recordings` and `site-photos` (leaving `app-releases` and product images untouched) with an authenticated same-origin media proxy (`/api/telephony/media`) and signed-URL support in the Android app. Add a hashed `DncSuppression` table, DPDP Section 12 PII erasure endpoint, strict DNC enforcement across UI and outreach APIs, PII gitignore hygiene, retention auto-purge, and verified `officeSqFt` extraction + card display (while showing `leadCode` only inside lead detail cards/modals, not list rows). Lead-gen crawlers (`maps-harvester.ts`, `website-crawler.ts`, `mca-registry.ts`) remain completely untouched per user mandate.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript 5, Prisma 5.20 + PostgreSQL, Supabase Storage, Node.js native test runner (`node --test`).

**Spec:** Compliance audit findings in [lead-engine-compliance-audit-report.md](file:///C:/Users/DELL/.gemini/antigravity/brain/acf520db-89b8-4102-a5bb-01f3b1aee0f8/lead-engine-compliance-audit-report.md)

## Global Constraints

- **Zero workflow loss:** Call playback (`<audio>`), site photo viewing, AI audio disposition, lead-to-enquiry conversion (`EnquiryFile`), and AI dossier enrichment scripts (`export-pending-for-ai.ts` / `commit-ai-optimization.ts`) must remain 100% functional.
- **Zero em dashes (`—`):** Strictly banned in all user-facing strings, toasts, errors, comments, and logs; use `-`, `:`, or `·` instead.
- **Owner UI mandates:** Selected/active chips use Black (`#000000`), primary CTAs use Orange (`#FF7700`), and error/DNC states use Red.
- **Verification gates:** `npx prisma validate`, `npx tsc --noEmit`, `npm test`, and `npm run build` must exit 0.

## Easy-to-Interpret System Fix Map

```mermaid
flowchart TD
    subgraph P0 ["Phase 1: Immediate Security & PII Exposure Fixes"]
        M1["Private Supabase Bucket + /api/telephony/media Proxy<br/>(Keeps audio & photo playback working for ERP & Enquiries)"]
        M2["Untrack & Gitignore Dossier JSON/CSV Files<br/>(Keeps local AI enrichment scripts working)"]
        M3["Remove LINKEDIN_SESSION_COOKIE Authenticated Scraping (Zero Cost)"]
    end

    subgraph P1 ["Phase 2: DPDP Rights, DNC Enforcement & Call Notice"]
        M4["Prisma Schema: DncSuppression Table + Retention/DNC/Notice Fields"]
        M5["Enforce doNotCall in message-log, disposition-mapper & UI Modals"]
        M6["POST /api/lead-engine/leads/[id]/erase (DPDP Sec. 12)<br/>(Scrubs PII even on converted leads; adds hashed suppression)"]
        M7["Call Recording Notice Flag + Sensitive Token Redaction in AI Transcripts"]
    end

    subgraph P2 ["Phase 3: Ethical Crawling, India Scope & Retention Purge"]
        M8["robots.txt Guard + Organic Maps Consent Handling (Zero Paid APIs)"]
        M9["Drop Non-+91 Personal Phones & Retention Purge Script (180d TTL)"]
    end

    subgraph P3 ["Phase 4: Android App Parity & Verified Office Sq.Ft"]
        M10["Android App: Signed Storage URLs, DNC/Erase Controls & Transcript Redaction"]
        M11["Verified Office Sq.Ft Extraction & Card Display (ERP + Android, Zero Guessing)"]
    end

    P0 --> P1 --> P2 --> P3
```

| Issue Found | Root Cause | Code Fix | Workflow Preserved |
|---|---|---|---|
| Public call recordings & site photos | `supabase-storage.ts` returns `/object/public/...` | Upload private + serve via `/api/telephony/media` (signed URL 302 redirect with `Range` support) + rewrite legacy URLs on read | `<audio>`, `<img>`, and `EnquiryFile` keep working with zero UI rewrite |
| PII files tracked in Git | `pending-leads-dossier.json`, `ai-optimized-results.json`, `output/` not ignored | Add to `.gitignore` + `git rm --cached` | `export-pending-for-ai.ts` & `commit-ai-optimization.ts` work locally |
| `doNotCall` ignored in outreach/UI | `toggle-dnc` unused in UI; `message-log` doesn't check `doNotCall` | Enforce `403` in `message-log`, auto-DNC on `DO_NOT_CALL`/`WRONG_NUMBER`, add UI toggle | Active leads dial/message normally; opted-out leads are safely blocked |
| No DPDP erasure or re-scrape guard | `DELETE` returns `409` if converted; hard delete loses exclusion memory | Add `POST .../erase` + `DncSuppression` phone-hash table checked by `scout-runner` | Accounting/Enquiry history preserved; person is never re-scraped |
| LinkedIn `li_at` scraping | `agentic-qualifier.ts` scrapes with personal `li_at` session cookie | Remove `LINKEDIN_SESSION_COOKIE` authenticated fetch | Public website social discovery & headcount extraction continue untouched |
| Maps cookie bypass & missing `robots.txt` | `maps-harvester.ts` injects fake `CONSENT`/`SOCS` cookies; crawler skips `robots.txt` | Remove cookie bypass (click consent organically if shown) + add `robots-guard.ts` | Discovery stays ₹0.00 via Playwright with clean `robots.txt` compliance |

## Review Focus

- **Path traversal & bucket abuse on `/api/telephony/media`:** Requesting `../`, leading `/`, or non-whitelisted bucket names must return `400`/`403` and never hit Supabase.
- **Legacy public URL compatibility:** Existing rows in `TelephonyCallSession.recordingUrl`, `LeadAttachment.url`, and `EnquiryFile.url` containing `.../storage/v1/object/public/...` must rewrite cleanly to `/api/telephony/media?...` on API read so playback never breaks after flipping the Supabase bucket to Private.
- **Role isolation on `/api/telephony/media` and `/api/lead-engine/leads/[id]/erase`:** `SALES`/`USER` must only access media for leads/enquiries assigned to them (`403` otherwise); `erase` must require `leads.delete` or `leads.edit` manager/admin permission.
- **Suppression survival after lead deletion/erasure:** If a lead is erased or deleted after opting out, `DncSuppression` must still block `scout-runner.ts` and manual creation from re-ingesting that phone hash.
- **Non-blocking `robots.txt` timeouts:** Slow or malformed `robots.txt` on a target domain must fail safely within 2 seconds without hanging the 300s scout job.

---

### Task 1: Private Supabase Media Storage & Authenticated Proxy Route

**Files:**
- Create: `src/app/api/telephony/media/route.ts`
- Modify: `src/lib/telephony/supabase-storage.ts:42-124`
- Modify: `src/app/api/telephony/recording/route.ts:120-260`
- Modify: `src/app/api/telephony/site-photos/route.ts:41-68`
- Modify: `src/app/api/lead-engine/leads/[id]/route.ts:100-184`
- Modify: `src/app/api/lead-engine/analyst-metrics/route.ts:485-500`
- Modify: `src/app/api/telephony/leads/[id]/route.ts:32-99`
- Test: `tests/compliance-media-proxy.test.js`

**Interfaces:**
- Produces in `src/lib/telephony/supabase-storage.ts`:
  - `buildProxyMediaUrl(bucket: string, storagePath: string): string`
  - `toSecureMediaUrl(rawUrl: string | null | undefined): string | null`
  - `parseSecureMediaRef(rawUrl: string): { bucket: string; storagePath: string } | null`
  - `createSignedStorageUrl(bucket: string, storagePath: string, expiresInSeconds?: number): Promise<string | null>`
  - `UploadRecordingResult` keeps `publicUrl` (populated with proxy URL for backward-compatible callers) AND adds `proxyUrl: string`.

- [ ] **Step 1: Write the failing unit tests in `tests/compliance-media-proxy.test.js`**

Test `buildProxyMediaUrl`, `toSecureMediaUrl` (converts legacy `https://xyz.supabase.co/storage/v1/object/public/call-recordings/2026-12-07/a.m4a` to `/api/telephony/media?bucket=call-recordings&path=2026-12-07%2Fa.m4a`, preserves already-proxied `/api/telephony/media?...`, returns `null` for `null`), and `parseSecureMediaRef` (rejects `..`, backslashes, unknown buckets).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/compliance-media-proxy.test.js`
Expected: FAIL (`toSecureMediaUrl` / `buildProxyMediaUrl` not exported).

- [ ] **Step 3: Implement helper functions and signed-URL generator in `src/lib/telephony/supabase-storage.ts`**

Add `ALLOWED_MEDIA_BUCKETS = new Set(['call-recordings', 'site-photos'])`, `buildProxyMediaUrl`, `parseSecureMediaRef`, `toSecureMediaUrl`, and `createSignedStorageUrl` (calling Supabase `POST ${url}/storage/v1/object/sign/${bucket}/${storagePath}` with `{ expiresIn }`). Update `uploadMediaToSupabase` so `publicUrl` and `proxyUrl` both return `buildProxyMediaUrl(bucket, storagePath)`.

- [ ] **Step 4: Create `src/app/api/telephony/media/route.ts`**

Implement `GET(req)`:
1. Authenticate via `getAuthenticatedSession(req)` or `verifyTelephonyDeviceAuth(req)` (return `401` if neither).
2. Validate `bucket` against `ALLOWED_MEDIA_BUCKETS` and `path` against path-traversal (`!/\.\.|\\|^\/|\0/.test(storagePath)`).
3. For `SALES`/`USER` web sessions, verify the requested `storagePath` belongs to a `TelephonyCallSession`, `LeadAttachment`, or `EnquiryFile` on a record assigned to `session.employeeId` (or `403`).
4. Call `createSignedStorageUrl(bucket, storagePath, 300)` and return `NextResponse.redirect(signedUrl, 302)` with `Cache-Control: private, max-age=240` (preserving HTTP `Range` seeking for `<audio>`).

- [ ] **Step 5: Apply `toSecureMediaUrl` on read in APIs**

Apply `toSecureMediaUrl` when returning `recordingUrl` and `photos[].url` in `src/app/api/lead-engine/leads/[id]/route.ts`, `src/app/api/telephony/leads/[id]/route.ts`, and `src/app/api/lead-engine/analyst-metrics/route.ts` (and verify `recording/route.ts` & `site-photos/route.ts` persist `upload.proxyUrl`).

- [ ] **Step 6: Run tests and verify pass**

Run: `node --test tests/compliance-media-proxy.test.js`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/lib/telephony/supabase-storage.ts src/app/api/telephony/media/route.ts src/app/api/telephony/recording/route.ts src/app/api/telephony/site-photos/route.ts src/app/api/lead-engine/leads/[id]/route.ts src/app/api/telephony/leads/[id]/route.ts src/app/api/lead-engine/analyst-metrics/route.ts tests/compliance-media-proxy.test.js
git commit -m "fix(security): serve call recordings and site photos via authenticated media proxy"
```

---

### Task 2: Git Hygiene & PII Artifact Exclusion

**Files:**
- Modify: `.gitignore`
- Modify: `scripts/lead-engine/export-pending-for-ai.ts:30-50`
- Modify: `scripts/lead-engine/exporter.js:26-35`

- [ ] **Step 1: Update `.gitignore`**

Append rules ignoring `scripts/lead-engine/pending-leads-dossier.json`, `scripts/lead-engine/ai-optimized-results.json`, and `scripts/lead-engine/output/`.

- [ ] **Step 2: Untrack existing PII JSON/CSV files from Git index (keeping local files intact)**

Run:
```bash
git rm --cached scripts/lead-engine/pending-leads-dossier.json scripts/lead-engine/ai-optimized-results.json scripts/lead-engine/output/*
```
Verify with `git ls-files scripts/lead-engine/` that none of those data files remain tracked.

- [ ] **Step 3: Add non-Indian personal phone filtering note in `export-pending-for-ai.ts`**

Update `scripts/lead-engine/export-pending-for-ai.ts` so foreign numbers (`+1`, `+44`, etc.) are flagged as `non_indian_number_excluded` rather than queued for personal outreach enrichment unless `ALLOW_INTERNATIONAL_LEADS === 'true'`.

- [ ] **Step 4: Commit**

```bash
git add .gitignore scripts/lead-engine/export-pending-for-ai.ts
git commit -m "chore(compliance): gitignore lead PII dossiers and restrict foreign personal contacts"
```

---

### Task 3: Prisma Schema - DNC Suppression, Retention & Call Notice Metadata

**Files:**
- Modify: `prisma/schema.prisma:670-747,879-933`

**Interfaces:**
- Adds `DncSuppression` model (`id`, `phoneHash String @unique`, `normalizedCompany String?`, `reason String`, `sourceLeadCode String?`, `createdById String?`, `createdAt DateTime @default(now())`, `@@index([normalizedCompany])`).
- Adds on `LeadEngineItem`: `officeSqFt Int?`, `sourceCollectedAt DateTime @default(now())`, `doNotCallReason String?`, `doNotCallAt DateTime?`, `erasedAt DateTime?`, `retentionExpiresAt DateTime?`.
- Adds on `TelephonyCallSession`: `recordingNoticeGiven Boolean @default(false)`.

- [ ] **Step 1: Update `prisma/schema.prisma`**

Add the fields on `LeadEngineItem`, `TelephonyCallSession`, and the new `DncSuppression` model.

- [ ] **Step 2: Validate schema and push/generate**

Run: `npx prisma validate` and `npx prisma generate` (and `npx prisma db push` when connected to target DB).
Expected: Exit code 0.

- [ ] **Step 3: Commit**

```bash
git add prisma/schema.prisma
git commit -m "feat(db): add DncSuppression table, retention timestamps, and call notice fields"
```

---

### Task 4: Compliance Core Helpers & DNC / Outreach / Disposition Enforcement

**Files:**
- Create: `src/lib/lead-engine/compliance.ts`
- Modify: `src/app/api/lead-engine/toggle-dnc/route.ts:1-44`
- Modify: `src/app/api/telephony/message-log/route.ts:34-60`
- Modify: `src/lib/telephony/disposition-mapper.ts:13-123`
- Modify: `src/app/api/telephony/disposition/route.ts:72-92`
- Modify: `src/lib/lead-engine/scout-runner.ts:53-115,175-230`
- Modify: `src/app/api/lead-engine/leads/route.ts:51-73`
- Test: `tests/compliance-dnc-enforcement.test.js`

**Interfaces:**
- Produces in `src/lib/lead-engine/compliance.ts`:
  - `hashPhoneForSuppression(rawPhone: string): string | null` (deterministic SHA-256 over last 10 digits with optional `DNC_HASH_PEPPER` env var)
  - `isForeignPersonalPhone(rawPhone?: string | null): boolean`
  - `redactSensitiveTranscriptText(text: string): string` (masks PAN/Aadhaar/16-digit card patterns before DB write)
  - `checkTraiDndStatus(rawPhone: string): Promise<{ isDnd: boolean; source: string }>` (checks local `DncSuppression` / corporate vs personal heuristic cleanly at zero cost, without paid external APIs)

- [ ] **Step 1: Write failing tests in `tests/compliance-dnc-enforcement.test.js`**

Test:
1. `hashPhoneForSuppression('+91 98250 12345') === hashPhoneForSuppression('9825012345')` and returns `null` for `< 7` digits.
2. `isForeignPersonalPhone('+44 7700 900077') === true` and `isForeignPersonalPhone('+91 98250 12345') === false`.
3. `redactSensitiveTranscriptText` redacts Aadhaar (`1234 5678 9012`), PAN (`ABCDE1234F`), and 16-digit card numbers while preserving normal conversation and phone numbers.
4. `resolveDispositionLeadUpdate` with `outcome: 'DO_NOT_CALL'` or `'WRONG_NUMBER'` returns `doNotCall: true`, `doNotCallReason`, and `doNotCallAt`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/compliance-dnc-enforcement.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/lead-engine/compliance.ts` and update `src/lib/telephony/disposition-mapper.ts`**

Add `DO_NOT_CALL: 'Do Not Call / Opt-Out Requested'` to `OUTCOME_LABELS` and map `DO_NOT_CALL -> DISQUALIFIED`, returning `doNotCall: true`, `doNotCallReason: outcome`, and `doNotCallAt: new Date()` for both `DO_NOT_CALL` and `WRONG_NUMBER` in `resolveDispositionLeadUpdate`.

- [ ] **Step 4: Wire suppression & DNC enforcement in APIs & Scout Runner**

- `src/app/api/lead-engine/toggle-dnc/route.ts`: Accept optional `reason`, update `doNotCall`, `doNotCallReason`, `doNotCallAt`, and upsert/delete in `prisma.dncSuppression` using `hashPhoneForSuppression`.
- `src/app/api/telephony/message-log/route.ts`: If `lead.doNotCall` is `true`, return `403` (`{ error: 'Outreach blocked: Lead is marked Do Not Call / Opt-Out.' }`).
- `src/app/api/telephony/disposition/route.ts`: When `leadUpdate.doNotCall` is `true` and `callSession.lead.phone` exists, upsert `prisma.dncSuppression`.
- `src/lib/lead-engine/scout-runner.ts` & `src/app/api/lead-engine/leads/route.ts`: Load `DncSuppression` phone hashes and company keys at sweep start; skip suppressed entities (`knownSuppressionSet`) and drop foreign personal phones unless `ALLOW_INTERNATIONAL_LEADS === 'true'`; set `sourceCollectedAt` and `retentionExpiresAt` (+180 days).

- [ ] **Step 5: Run tests to verify pass**

Run: `node --test tests/compliance-dnc-enforcement.test.js`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/lead-engine/compliance.ts src/app/api/lead-engine/toggle-dnc/route.ts src/app/api/telephony/message-log/route.ts src/lib/telephony/disposition-mapper.ts src/app/api/telephony/disposition/route.ts src/lib/lead-engine/scout-runner.ts src/app/api/lead-engine/leads/route.ts tests/compliance-dnc-enforcement.test.js
git commit -m "feat(compliance): enforce DNC suppression, outreach blocking, and transcript redaction"
```

---

### Task 5: DPDP Section 12 PII Erasure Endpoint & UI Controls

**Files:**
- Create: `src/app/api/lead-engine/leads/[id]/erase/route.ts`
- Modify: `src/lib/rbac/permissions.ts:425-435`
- Modify: `src/app/(dashboard)/lead-engine/components/leadHelpers.ts:145-160`
- Modify: `src/app/(dashboard)/lead-engine/components/LeadIntelDossierModal.tsx:222-367`
- Modify: `src/app/(dashboard)/lead-engine/components/CallerCardModal.tsx:140-260`
- Modify: `src/app/(dashboard)/lead-engine/LeadEngineClient.tsx:580-620,2310-2345`

**Interfaces:**
- `POST /api/lead-engine/leads/[id]/erase`: Requires `leads.edit` (or `leads.delete`) for manager/admin (`SUPER_ADMIN`, `ADMIN`, `SALES_MANAGER` / `isManagerOrAdminRole`). Scrubs personal PII (`contactPerson`, `phone`, `whatsappPhone`, `email`, `primaryDecisionMaker`, personal entries in `socialLinks`, `callSessions.recordingUrl` + `transcription`, `outreachLogs.messageContent`), writes hashed phone to `DncSuppression` with `reason: 'DPDP_ERASURE'`, sets `doNotCall: true`, `erasedAt: new Date()`, `status: 'DISQUALIFIED'` (if unconverted), and preserves `convertedEnquiryId` / company-level accounting linkage if already converted.

- [ ] **Step 1: Add RBAC route mapping in `src/lib/rbac/permissions.ts`**

Map `POST /api/lead-engine/leads/*/erase` to `['leads.edit']`.

- [ ] **Step 2: Implement `src/app/api/lead-engine/leads/[id]/erase/route.ts`**

Execute inside `prisma.$transaction`: upsert `DncSuppression` for `lead.phone` and `lead.whatsappPhone` (if present), scrub `LeadEngineItem` personal fields, clear `TelephonyCallSession.recordingUrl` and `transcription` (`'[Erased per DPDP request]'`), scrub `LeadOutreachLog.messageContent` (`'[Erased per DPDP request]'`), append an `auditLog` entry (`action: 'DPDP_PII_ERASED'`), and call `invalidateLeadKpiCache()`.

- [ ] **Step 3: Wire DNC toggle & DPDP Erase controls in Lead Engine UI**

- Add `doNotCallReason?: string | null; erasedAt?: string | null;` to `LeadItem` in `leadHelpers.ts`.
- In `LeadEngineClient.tsx`: add `handleToggleDnc(leadId, nextDoNotCall)` (calling `POST /api/lead-engine/toggle-dnc`) and `handleEraseLeadPii(leadId)` (calling `POST /api/lead-engine/leads/${leadId}/erase`), updating local state and showing Sonner toasts (zero em dashes).
- In `LeadIntelDossierModal.tsx` & `CallerCardModal.tsx`:
  - Show a crisp Red `DNC` badge when `lead.doNotCall` is true and disable direct Call / `wa.me` buttons on DNC leads.
  - Add a `DNC` toggle button (`Black` when active? Wait: DNC is an error/hold/block state so Red pill when DNC is active, neutral `#FAF8F5` when inactive) and a manager-only `Erase PII` button with confirmation banner.

- [ ] **Step 4: Verify TypeScript & Lint**

Run: `npx tsc --noEmit`
Expected: 0 errors.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/lead-engine/leads/[id]/erase/route.ts src/lib/rbac/permissions.ts src/app/(dashboard)/lead-engine/components/leadHelpers.ts src/app/(dashboard)/lead-engine/components/LeadIntelDossierModal.tsx src/app/(dashboard)/lead-engine/components/CallerCardModal.tsx src/app/(dashboard)/lead-engine/LeadEngineClient.tsx
git commit -m "feat(dpdp): add PII erasure endpoint and DNC/opt-out controls in lead modals"
```

---

### Task 6: Remove `li_at` Scraping, Call Notice, Transcript Redaction & Retention Purge (Lead-Gen Crawlers Untouched)

**Files:**
- Create: `scripts/lead-engine/purge-expired-leads.ts`
- Modify: `scripts/lead-engine/agentic-qualifier.ts:421-455`
- Modify: `src/app/api/telephony/recording/route.ts:55-80,175-215`
- Modify: `src/lib/telephony/ai-disposition.ts:140-155`

- [ ] **Step 1: Remove `li_at` scraping in `agentic-qualifier.ts`, add call notice & transcript redaction, and add `purge-expired-leads.ts`**

- Remove `process.env.LINKEDIN_SESSION_COOKIE` (`li_at=...`) scraping from `scripts/lead-engine/agentic-qualifier.ts` (keeping `extractEmployeeCount()` and all website/Maps/MCA crawlers untouched).
- Capture `recordingNoticeGiven` in `src/app/api/telephony/recording/route.ts` and apply `redactSensitiveTranscriptText()` inside `src/lib/telephony/ai-disposition.ts` before saving `transcription`.
- Create `scripts/lead-engine/purge-expired-leads.ts` to scrub `RejectedLead` rows older than 180 days (clearing `phone`, `rawAddress`, `rawIntelligence`, retaining `normalizedName` + `rejectionReason` deduplication tombstone) and scrub uncontacted `NEW` leads past `retentionExpiresAt`.

- [ ] **Step 2: Commit**

```bash
git add scripts/lead-engine/agentic-qualifier.ts scripts/lead-engine/purge-expired-leads.ts src/app/api/telephony/recording/route.ts src/lib/telephony/ai-disposition.ts
git commit -m "feat(compliance): remove li_at cookie scraping, add transcript redaction and retention purge"
```

---

### Task 7: Android App (`dfurn-telephony-android`) Compliance Parity

**Files:**
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/SupabaseCloudClient.kt:200-226,530-600,795-824,890-975,1065-1150,1535-1592,1801-1823`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/ProductImageLoader.kt:40-75`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/GeminiTranscriber.kt:155-180`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadDetailBottomSheet.kt:113-140,503-647,1148-1223`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/MainActivity.kt:1044-1126`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadItem.kt:35-70`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadAdapter.kt:60-184`
- Modify: `dfurn-telephony-android/app/src/main/res/layout/item_lead_card.xml`
- Modify: `dfurn-telephony-android/app/src/main/res/layout/dialog_lead_detail.xml`
- Test: `dfurn-telephony-android/app/src/test/java/com/dfurn/telephony/LeadSyncParityTest.kt`

- [ ] **Step 1: Private storage signed-URL resolution in `SupabaseCloudClient.kt` & `ProductImageLoader.kt`**

Add `resolvePlayableMediaUrl(rawUrl)` in `SupabaseCloudClient.kt`: parses `bucket` + `storagePath` from either `.../storage/v1/object/public/<bucket>/<path>` or `/api/telephony/media?bucket=...&path=...` and calls Supabase `POST /storage/v1/object/sign/<bucket>/<path>` (`{"expiresIn": 3600}`) using `BuildConfig.SUPABASE_KEY` so audio playback (`MediaPlayer`) and site photo thumbnails work cleanly once buckets are Private. Store canonical `storage://<bucket>/<path>` or proxy path instead of public URLs.

- [ ] **Step 2: DNC, suppression & DPDP Erase parity in `SupabaseCloudClient.kt`, `MainActivity.kt`, `LeadDetailBottomSheet.kt`**

- Block `logOutreach`, `dialLead`, and `openWhatsAppLead` when `lead.doNotCall == true`.
- Add `toggleDoNotCall()` and `eraseLeadPii()` in `SupabaseCloudClient.kt` (updating `LeadEngineItem`, `TelephonyCallSession`, `LeadOutreachLog`, and upserting SHA-256 `phoneHash` into `DncSuppression`).
- Auto-flag `doNotCall = true` in `markLeadContactedInCloud()` on `WRONG_NUMBER` / `DO_NOT_CALL`.
- Wire DNC badge + toggle and Manager `Erase PII` button in `LeadDetailBottomSheet.kt` / `dialog_lead_detail.xml`.

- [ ] **Step 3: Transcript redaction & call notice parity in `GeminiTranscriber.kt` & `SupabaseCloudClient.kt`**

Redact PAN (`[A-Z]{5}[0-9]{4}[A-Z]`), Aadhaar (`\b\d{4}\s?\d{4}\s?\d{4}\b`), and 16-digit card numbers before saving `transcription`, and pass `recordingNoticeGiven` on `TelephonyCallSession`.

- [ ] **Step 4: Build & unit test Android app**

Run: `.\gradlew testDebugUnitTest assembleDebug` inside `dfurn-telephony-android/` (if Gradle/Android SDK is available) and verify `LeadSyncParityTest.kt` passes.

---

### Task 8: Verified Office `Sq.Ft` Extraction & Lead Card Display (ERP + Sweeper + AI Enricher + Android App)

**Files:**
- Create: `src/lib/lead-engine/sqft-extractor.ts`
- Modify: `src/lib/lead-engine/agentic-analyzer.ts:20-40,654-704`
- Modify: `src/lib/lead-engine/scout-runner.ts:190-228`
- Modify: `scripts/lead-engine/agentic-qualifier.ts:257-270,571-590`
- Modify: `scripts/lead-engine/export-pending-for-ai.ts:20-50`
- Modify: `scripts/lead-engine/commit-ai-optimization.ts:7-32,106-135`
- Modify: `src/lib/lead-engine/lead-service.ts:215-260`
- Modify: `src/app/(dashboard)/lead-engine/components/leadHelpers.ts:125-160`
- Modify: `src/app/(dashboard)/lead-engine/LeadEngineClient.tsx:1805-1822`
- Modify: `src/app/(dashboard)/lead-engine/components/LeadIntelDossierModal.tsx:565-583`
- Modify: `src/app/(dashboard)/lead-engine/components/CallerCardModal.tsx:198-212`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadItem.kt`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/SupabaseCloudClient.kt:210-218,350-391,710-732`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadAdapter.kt:87-105`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadDetailBottomSheet.kt:114-130`
- Test: `tests/compliance-sqft-extractor.test.js`

**Interfaces:**
- Produces in `src/lib/lead-engine/sqft-extractor.ts`:
  - `extractVerifiedOfficeSqFt(text: string): number | null` (matches explicit office/premises/facility/campus/floor/workspace/plant/center/studio `sq.ft` / `sqft` / `square feet` mentions between `300` and `5,000,000`; ignores small room/furniture dimensions or unverified guesses; returns `null` when not explicitly stated)
  - `formatOfficeSqFt(sqft?: number | null): string | null` (e.g. `12,000 sq.ft` or `null`)

- [ ] **Step 1: Write failing tests in `tests/compliance-sqft-extractor.test.js`**

Test:
1. `"Our 15,000 sq.ft corporate office on SG Highway"` -> `15000`
2. `"50,000 sqft manufacturing plant in Sanand GIDC"` -> `50000`
3. `"120 sq.ft cabin desk"` or `"No area mentioned"` -> `null` (zero prediction / guessing).

- [ ] **Step 2: Implement `sqft-extractor.ts` and integrate into Sweeper, AI Enricher/Qualifier, ERP Lead Card & Modals, and Android Lead Card & Detail Sheet**

- Populate `officeSqFt` (nullable `Int?`) only when explicitly verified; never predict or fabricate.
- Show formatted `12,000 sq.ft` on ERP lead row (`LeadEngineClient.tsx`), `CallerCardModal`, `LeadIntelDossierModal`, and Android `LeadAdapter` / `item_lead_card.xml` / `LeadDetailBottomSheet` **only when `officeSqFt != null`**.
- Display `leadCode` (`DF-LEAD-...`) **only inside detail cards/modals** (`LeadIntelDossierModal`, `CallerCardModal`, `LeadDetailBottomSheet`), removing it from the lead list row sub-line (`LeadEngineClient.tsx` & Android `LeadAdapter.kt`).

- [ ] **Step 3: Run full verification**

Run:
```bash
node --test tests/compliance-media-proxy.test.js tests/compliance-dnc-enforcement.test.js tests/compliance-robots-guard.test.js tests/compliance-sqft-extractor.test.js
npx prisma validate
npx tsc --noEmit
npm test
npm run build
```

---

## Manual Operational Step (Outside Git, 2 Minutes)

After deploying **Task 1**:
1. In your **Supabase Dashboard -> Storage -> `call-recordings` (and `site-photos` if separate)**, toggle the bucket from **Public** to **Private**.
2. Existing rows in `TelephonyCallSession`, `LeadAttachment`, and `EnquiryFile` will automatically resolve through `/api/telephony/media` without any data migration.
