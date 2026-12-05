# Leads Module Production Hardening & Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Leads module (`/lead-engine`, `/leads`, `/api/lead-engine/*`, `/api/telephony/*`, `/lib/lead-engine/*`) production-ready by eliminating all security holes, conversion/filter/telephony bugs, incomplete-workflow gaps requested by the owner, owner-mandate violations, and dead/bloated code.

**Architecture:** Collapse all duplicate Lead UIs into a single Server-Component-first `/lead-engine` route (with `/leads` performing a clean server-side redirect), backed by hardened Prisma API routes (`src/app/api/lead-engine/*` and `src/app/api/telephony/*`), a 30-second KPI micro-cache, lazy-loaded detail dossiers (`next/dynamic`), and strict transaction-safe conversion (`CONTACTED` -> `INTERESTED` gate). Legacy `lead_engine.candidates` raw-SQL endpoints, hardcoded credentials, and unsigned token fallbacks are removed.

**Tech Stack:** Next.js 16 (App Router, React 19), TypeScript 5, Prisma 5.20 + PostgreSQL (Supabase), Supabase Storage, `node:test` + `tsx`.

---

## Global Constraints

- **Zero em dashes (`—` / `\u2014` / `\u2015`)** in all user-facing strings, placeholders, tooltips, error messages, and comments. Use en dash (`–`) for empty/uncomputed values and middle dot (`·`) as inline separator.
- **Active state color is strictly Black (`#000000`)**, never Orange (`#FF7700`). Orange is reserved exclusively for primary CTAs, links, focus rings, and brand marks. Tri-state status: Green (`#27AE60`), Orange (`#FF7700`), Red (`#E74C3C`).
- **Never fabricate insights:** show `–` when MCA/DIN/scale data is missing; never synthesize `"Verified"`, `"Active"`, `"RoC Ahmedabad"`, or `"MCA21 Registered"` without backing data.
- **Zero unsolicited outreach pitch scripts:** adhere to `config.ts` (`getWhatsAppBrandIntroMessage` returns `''`); display factual company overview, scale, and product-fit tags instead of fabricated pitch scripts.
- **Every save blocks the screen:** show a global blocking overlay during `POST`, `PATCH`, `DELETE` mutations to prevent duplicate clicks and race conditions.
- **SSR + Performance (< 400ms):** Server Component fetches initial page-1 rows, tallies, and 30s-cached KPIs via `Promise.all`; heavy modals load lazily via `next/dynamic({ ssr: false })`; list rows use `_count` and fetch full call transcripts/site visits on demand.
- **Explicit Scope Boundary (Incomplete Workflows):**
  - **IN SCOPE (requested):** (1) Non-admin callers can add persistent notes to a lead; (2) Admin/Manager can unassign leads (`assignedToId: null`); (3) Admin/Manager can delete leads (guarded against converted leads); (4) Lead-to-Enquiry conversion allowed ONLY after lead has been contacted AND is in `INTERESTED` (or `QUALIFIED`) state, with the Enquiry button greyed out until then.
  - **OUT OF SCOPE (excluded per user):** Do NOT build DNC toggle UI, AI Qualifier backend execution, caller callback date/time picker, caller site-visit scheduler, or new `sortBy=score` / `selectedCategory` filter UIs.
- **Local only:** Do NOT run `git push`. Verify with `npx prisma validate`, `npx tsc --noEmit`, `npm run build`, and `npx tsx --test`.

## Review Focus

- **Unauthenticated / forged session access:** `middleware.ts`, `session.ts`, and `telephony/*` routes must reject missing/invalid tokens or unsigned `token-*` strings with `401`, while preserving Android handset webhook auth via `X-Telephony-Secret` HMAC/shared secret.
- **Double-click / race conditions on conversion & deletion:** Concurrent `POST /api/lead-engine/convert` or `DELETE /api/lead-engine/leads` requests must be serialized inside `prisma.$transaction` with atomic `DF/C/B2B/XXXXX` and `DF_ENQ_DDMMYYYY_NN` generators and a `409 Conflict` guard on already-converted leads.
- **Status-gate bypass on conversion:** Direct API calls to `POST /api/lead-engine/convert` for `NEW`, `CONTACTED`, `FOLLOW_UP`, `DISQUALIFIED`, or uncontacted `INTERESTED` leads must return `400` even if triggered outside the UI.
- **Filter + Search `where.OR` clobbering:** Combining `bossPriorityOnly=true` with `search=...` or `zone=...` + `corpItOnly=true` must compose via `where.AND` without dropping any active constraint.
- **Serverless compatibility:** Zero local `public/uploads/*` disk dependencies for `site-photos` or `recording`, zero `@playwright/test` imports in Next.js API routes, and automatic stale-job recovery in `isJobLocked()`.

---

## File Map (Target Architecture)

### Delete (Dead / Redundant / Insecure)
- `src/app/(dashboard)/leads/components/LeadDetailModal.tsx` (1,052-line unused modal)
- `src/app/leads-explorer/page.tsx` & `src/app/api/leads-explorer/route.ts` (unauthenticated raw-SQL prototype + hardcoded DB password & Windows path)
- `src/app/api/lead-engine/hygiene-report/route.ts` (raw-SQL prototype + hardcoded DB password)
- `src/app/api/lead-engine/start-job/route.ts`, `src/app/api/lead-engine/abort-job/route.ts`, `src/app/api/lead-engine/job-status/route.ts` (redundant job route wrappers)
- `src/app/api/lead-engine/team-activity/route.ts` (unused endpoint)
- `src/lib/lead-engine/crawler.ts` (superseded v1 crawler importing `@playwright/test`)
- Empty dirs: `src/app/api/leads/[id]/events`, `src/app/api/lead-engine/ingest`, `src/app/api/lead-engine/run`

### Modify (Backend & Auth)
- `prisma/schema.prisma`: Document all 7 pipeline statuses (`NEW`, `CONTACTED`, `INTERESTED`, `FOLLOW_UP`, `QUALIFIED`, `CONVERTED`, `DISQUALIFIED`); add composite/missing indexes (`[createdAt(sort: Desc)]`, `[assignedToId, status]`, `[city]`).
- `src/lib/session.ts` & `src/app/api/auth/login/route.ts` & `src/app/(auth)/login/page.tsx`: Remove unsigned `token-*` bypass, remove hardcoded `DEFAULT_SECRET` fallback in production, remove `BUILTIN_FALLBACKS` and quick-fill credentials from UI/API (seed test users via Prisma seed/test helper).
- `src/middleware.ts`: Remove blanket `/api/telephony`, `/leads-explorer`, `/api/leads-explorer` bypasses; keep only `/api/telephony/call-log`, `/api/telephony/recording`, `/api/telephony/site-photos` on device-secret auth while gating all other `/api/telephony/*` routes with `verifySessionToken`; align `POST /api/lead-engine/jobs` RBAC to allow `SUPER_ADMIN` and `MANAGER`.
- `src/app/api/salespersons/route.ts`: Require `getAuthenticatedSession(req)` (`401` if unauthenticated).
- `src/lib/lead-engine/lead-service.ts` *(New shared SSR/API helper)*: Centralizes `fetchLeadsData(...)`, 30s KPI micro-cache (`invalidateLeadKpiCache()`), `canConvertToEnquiry(lead)`, and atomic `generateNextLeadCode(tx)`.
- `src/app/api/lead-engine/leads/route.ts`: Fix `zone`/`area`, `assignedTo`/`assignedToId`, `where.AND` composition for `bossPriorityOnly` + `search`, `status` filtering, `_count` relation scoping (removing heavy 10-row eager `callSessions`/`siteVisits` joins from list payload), RBAC on `GET` & `PATCH` (`SUPER_ADMIN`/`MANAGER` for assignment/priority, allow `assignedToId: null` unassign), and add `DELETE` (bulk or single, guarded against `convertedEnquiryId !== null`).
- `src/app/api/lead-engine/leads/[id]/route.ts` *(New)*: Single-lead dossier endpoint returning full `callSessions`, `siteVisits`, `photos`, `attachments`, `outreachLogs`, and `auditLog` on demand; plus `DELETE` by ID with `409 Conflict` guard.
- `src/app/api/lead-engine/notes/route.ts` *(New)*: `POST` endpoint allowing authenticated non-admin callers (`SALES`, `LEAD_ANALYST*`, `USER` on accessible leads) as well as `SUPER_ADMIN`/`MANAGER` to add persistent notes to `auditLog` + `enrichmentLog`.
- `src/app/api/lead-engine/status/route.ts`: Sync `nextFollowUpAt` onto `LeadEngineItem.nextFollowUpAt` column (not just `rawIntelligence`), record `contactedAt` / `interestedAt` / `qualifiedAt` in `rawIntelligence.leadStageDates`, and invalidate KPI cache.
- `src/app/api/lead-engine/convert/route.ts`: Enforce `CONTACTED` + `INTERESTED`/`QUALIFIED` gate (`400` if unmet), wrap in `prisma.$transaction`, reuse `generateNextClientCode('B2B', tx)` and daily `DF_ENQ_DDMMYYYY_NN` generator, return `{ success: true, enquiry: { id, enquiryNumber, stage }, enquiryId, enquiryNumber, clientName }`, and invalidate KPI cache.
- `src/app/api/lead-engine/jobs/route.ts`, `src/lib/lead-engine/mutex.ts`, `src/lib/lead-engine/scout-runner.ts`, `src/lib/lead-engine/maps-harvester.ts`: Align RBAC (`SUPER_ADMIN` | `MANAGER`), recover stale `PROCESSING` jobs (> 15m old) in `isJobLocked()` via `cleanupZombieJobs()`, fix `leadCode` atomic generation and `city` derivation, and decouple `@playwright/test` from Next.js serverless bundle (require `LEAD_DISCOVERY_WORKER_URL` or explicit local worker mode returning clear `503` in serverless if unconfigured).
- `src/lib/lead-engine/sync-candidates.ts`: Remove hardcoded Postgres password; fail fast if `DIRECT_URL` is unset.
- `src/lib/telephony/supabase-storage.ts` & `src/lib/telephony/webhook-security.ts` *(New)*: Generalize Supabase Storage upload for both `call-recordings` and `site-photos` buckets; add SSRF validator (`assertSafeWebhookUrl`) and `verifyTelephonyDeviceSecret(req)`.
- `src/app/api/telephony/*`:
  - `leads/route.ts`, `leads/[id]/route.ts`, `auto-disposition/route.ts`, `lead-lookup/route.ts`, `products/route.ts`, `site-visits/route.ts`, `message-log/route.ts`: Enforce `getAuthenticatedSession(req)` (`401` if null); fix `FOLLOW_UP` filter (remove invalid `'IN_DISCUSSION'`).
  - `call-log/route.ts`, `recording/route.ts`, `site-photos/route.ts`: Enforce `verifyTelephonyDeviceSecret(req) || getAuthenticatedSession(req)`; upload `site-photos` to Supabase Storage (no local `public/uploads` writes).
  - `rep-config/route.ts` & `dispatch-call/route.ts`: Enforce `assertSafeWebhookUrl`; mark `TelephonyCallSession` `FAILED` if webhook delivery fails.
  - `disposition/route.ts`: Unify lead status transitions (`INTERESTED_CATALOG` -> `INTERESTED`, `QUOTE_REQUESTED` -> `QUALIFIED`, `FOLLOW_UP`/`BUSY_CALLBACK` -> `FOLLOW_UP` + `LeadEngineItem.nextFollowUpAt`, `NOT_ICP`/`WRONG_NUMBER` -> `DISQUALIFIED`), stamp `leadStageDates` & `auditLog`, and remove `status === 'ENDED' ? 'ENDED' : 'ENDED'` tautology.

### Modify / Create (Frontend Modularization)
- `src/app/(dashboard)/leads/page.tsx`: Replace 613-line dead page with a 5-line Server Component `redirect('/lead-engine')`.
- `src/app/(dashboard)/lead-engine/page.tsx`: Convert to Next.js Server Component (`await connection()`, `Promise.all` initial load via `lead-service.ts`, renders `<LeadEngineClient />` with `Suspense`).
- `src/app/(dashboard)/lead-engine/LeadEngineClient.tsx` *(New)*: Main interactive client leaf (KPI insight strip, filters bar with `UNASSIGNED` + server-backed `status` + pagination, table with floating-island rows, bulk action bar with Unassign & Delete, global saving overlay, and dynamic modal imports).
- `src/app/(dashboard)/lead-engine/components/` *(New lazy-loaded modals & row partials)*:
  - `CallerCardModal.tsx` (includes persistent Caller Note form + gated Convert to Enquiry button + fixes `hudAutoAdvance`)
  - `LeadIntelDossierModal.tsx` (lazy-loads `/api/lead-engine/leads/[id]`, removes fabricated MCA defaults, adds Admin Delete + gated Convert to Enquiry)
  - `AnalystActivityModal.tsx` (black active tab styling)
  - `LeadGeneratorModal.tsx`
  - `HandsetConfigModal.tsx`
  - `AdminNoteModal.tsx`
  - `PostCallHudModal.tsx`
  - `LeadCallHistory.tsx` & `LeadSiteVisitsSection.tsx` (shared sub-components)
- `src/app/(dashboard)/lead-engine/lead-engine.css`: Keep `.le-insights-grid` for the 4 KPI cards, add `.le-saving-overlay`, remove dead classes if unused.

---

### Task 1: Schema Indexes, Dead Code Removal & Credential Purge

**Files:**
- Delete: `src/app/(dashboard)/leads/components/LeadDetailModal.tsx`, `src/app/leads-explorer/page.tsx`, `src/app/api/leads-explorer/route.ts`, `src/app/api/lead-engine/hygiene-report/route.ts`, `src/app/api/lead-engine/start-job/route.ts`, `src/app/api/lead-engine/abort-job/route.ts`, `src/app/api/lead-engine/job-status/route.ts`, `src/app/api/lead-engine/team-activity/route.ts`, `src/lib/lead-engine/crawler.ts`, empty dirs (`src/app/api/leads/[id]/events`, `src/app/api/lead-engine/ingest`, `src/app/api/lead-engine/run`)
- Modify: `prisma/schema.prisma:707-736`, `src/app/(dashboard)/leads/page.tsx:1-613`, `src/lib/lead-engine/sync-candidates.ts:28-38`, `tests/lead-engine-rbac.test.js:90-100`

**Interfaces:**
- Produces: Clean `prisma/schema.prisma` with updated status comments and indexes (`@@index([createdAt(sort: Desc)])`, `@@index([assignedToId, status])`, `@@index([city])`), and server-redirecting `/leads` route.

- [ ] **Step 1: Update `prisma/schema.prisma` status documentation and performance indexes on `LeadEngineItem`**

In `prisma/schema.prisma:707-736`, update the `status` comment to `// NEW, CONTACTED, INTERESTED, FOLLOW_UP, QUALIFIED, CONVERTED, DISQUALIFIED` and add `@@index([createdAt(sort: Desc)])`, `@@index([assignedToId, status])`, and `@@index([city])`.

- [ ] **Step 2: Validate Prisma schema**

Run: `npx prisma validate`
Expected: `The schema at prisma/schema.prisma is valid` (exit code 0).

- [ ] **Step 3: Remove hardcoded Postgres credentials in `src/lib/lead-engine/sync-candidates.ts`**

In `src/lib/lead-engine/sync-candidates.ts:33-38`, require `process.env.DIRECT_URL` (throw an explicit `Error('DIRECT_URL environment variable is required')` if missing) and replace the `maxSeq` scan with a `prisma.$transaction` sequential generator.

- [ ] **Step 4: Replace `src/app/(dashboard)/leads/page.tsx` with clean Server Component redirect**

Replace all 613 lines of `src/app/(dashboard)/leads/page.tsx` with `import { redirect } from 'next/navigation'; export default function LeadsRedirectPage() { redirect('/lead-engine'); }`.

- [ ] **Step 5: Delete all dead/duplicate Lead files and empty folders, and update `tests/lead-engine-rbac.test.js`**

Delete the files listed in `Files -> Delete` above and remove `'src/lib/lead-engine/crawler.ts'` from the file list in `tests/lead-engine-rbac.test.js:94` (while keeping `config.ts`, `enricher.ts`, `scorer.ts` intact).

- [ ] **Step 6: Verify no broken imports remain**

Run: `npx tsc --noEmit`
Expected: Exit code 0 with 0 errors.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore(leads): purge dead routes, hardcoded secrets, and add LeadEngineItem indexes"
```

---

### Task 2: Auth, Session Integrity & Middleware RBAC Hardening

**Files:**
- Modify: `src/lib/session.ts:10-133`, `src/app/api/auth/login/route.ts:35-123`, `src/app/(auth)/login/page.tsx:162-193`, `src/middleware.ts:9-139`, `src/app/api/salespersons/route.ts:1-29`
- Create: `src/lib/telephony/webhook-security.ts`
- Test: `tests/lead-security-hardening.test.ts`

**Interfaces:**
- Produces:
  - `verifySessionToken(token: string | null | undefined): Promise<SessionPayload | null>` (cryptographic HMAC-SHA256 only; zero `token-*` bypass)
  - `assertSafeWebhookUrl(rawUrl: string): URL` in `src/lib/telephony/webhook-security.ts`
  - `verifyTelephonyDeviceAuth(req: Request): Promise<SessionPayload | 'DEVICE' | null>` in `src/lib/telephony/webhook-security.ts`

- [ ] **Step 1: Write failing security tests in `tests/lead-security-hardening.test.ts`**

Add tests asserting:
1. `verifySessionToken('token-admin')` and `verifySessionToken('token-lead_analyst_1')` return `null`.
2. `assertSafeWebhookUrl('http://169.254.169.254/latest/meta-data')` and `assertSafeWebhookUrl('http://127.0.0.1:8080/dial')` throw an error, while `assertSafeWebhookUrl('https://relay.dfurn.example/dial')` (or explicitly configured `ALLOW_LAN_TELEPHONY_WEBHOOK=true` local IP when enabled) succeeds as designed.
3. `verifyTelephonyDeviceAuth` rejects requests missing both valid `auth_token` cookie and valid `X-Telephony-Secret` header.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/lead-security-hardening.test.ts`
Expected: FAIL (legacy `token-admin` currently returns `SUPER_ADMIN`; `webhook-security.ts` does not exist).

- [ ] **Step 3: Harden `src/lib/session.ts` and `src/app/api/auth/login/route.ts` / `login/page.tsx`**

- In `src/lib/session.ts`: remove the `if (token.startsWith('token-'))` fallback block completely; require `process.env.SESSION_SECRET` in production (`NODE_ENV === 'production' && !process.env.VERCEL_ENV` check or throw when missing in production while keeping deterministic dev-only fallback).
- In `src/app/api/auth/login/route.ts` & `src/app/(auth)/login/page.tsx`: gate `BUILTIN_FALLBACKS` and Quick Fill buttons behind `process.env.NODE_ENV !== 'production'` (or remove `BUILTIN_FALLBACKS` from prod builds) so production exclusively authenticates salted PBKDF2 users in PostgreSQL.

- [ ] **Step 4: Implement `src/lib/telephony/webhook-security.ts`**

- Implement `assertSafeWebhookUrl(rawUrl: string): URL`: parse URL, allow only `http:` / `https:`, block loopback (`localhost`, `127.*`, `::1`), link-local/cloud metadata (`169.254.*`, `fe80:*`), and `0.0.0.0`; allow RFC1918 LAN IPs (`192.168.*`, `10.*`) ONLY if `process.env.ALLOW_LAN_TELEPHONY_WEBHOOK === 'true'` and `pathname` matches `/dial` or webhook path.
- Implement `verifyTelephonyDeviceAuth(req: Request)`: check `getAuthenticatedSession(req)` first; otherwise compare `req.headers.get('x-telephony-secret')` (or `Bearer` token) against `process.env.TELEPHONY_DEVICE_SECRET` using `crypto.timingSafeEqual`.

- [ ] **Step 5: Harden `src/middleware.ts` and `src/app/api/salespersons/route.ts`**

- In `src/middleware.ts`:
  - Remove `/leads-explorer`, `/api/leads-explorer`, and the blanket `/api/telephony` bypass.
  - Allow unauthenticated pass-through ONLY for `/api/telephony/call-log`, `/api/telephony/recording`, and `/api/telephony/site-photos` (which enforce `verifyTelephonyDeviceAuth` inside their handlers). All other `/api/telephony/*` routes require a valid `session`.
  - Allow `SUPER_ADMIN` and `MANAGER` on `POST /api/lead-engine/jobs`.
- In `src/app/api/salespersons/route.ts`: call `getAuthenticatedSession(req)` and return `401` if unauthenticated.

- [ ] **Step 6: Run tests and typecheck**

Run: `npx tsx --test tests/lead-security-hardening.test.ts && npx tsc --noEmit`
Expected: PASS and exit code 0.

- [ ] **Step 7: Commit**

```bash
git add src/lib/session.ts src/lib/telephony/webhook-security.ts src/middleware.ts src/app/api/auth/login/route.ts src/app/\(auth\)/login/page.tsx src/app/api/salespersons/route.ts tests/lead-security-hardening.test.ts
git commit -m "fix(security): enforce cryptographic sessions, remove public telephony/explorer bypasses, add SSRF guard"
```

---

### Task 3: Harden All `/api/telephony/*` Handlers & Storage

**Files:**
- Modify: `src/lib/telephony/supabase-storage.ts`, `src/app/api/telephony/leads/route.ts`, `src/app/api/telephony/leads/[id]/route.ts`, `src/app/api/telephony/auto-disposition/route.ts`, `src/app/api/telephony/lead-lookup/route.ts`, `src/app/api/telephony/products/route.ts`, `src/app/api/telephony/site-visits/route.ts`, `src/app/api/telephony/site-photos/route.ts`, `src/app/api/telephony/message-log/route.ts`, `src/app/api/telephony/call-log/route.ts`, `src/app/api/telephony/recording/route.ts`, `src/app/api/telephony/rep-config/route.ts`, `src/app/api/telephony/dispatch-call/route.ts`, `src/app/api/telephony/disposition/route.ts`
- Test: `tests/telephony-disposition-and-auth.test.ts`

**Interfaces:**
- Consumes: `assertSafeWebhookUrl`, `verifyTelephonyDeviceAuth` from `@/lib/telephony/webhook-security`
- Produces:
  - `uploadFileToSupabaseStorage({ bucket, buffer, fileName, contentTypeMap, todayDate })` in `src/lib/telephony/supabase-storage.ts`
  - Consistent `DISPOSITION_TO_LEAD_STATUS` mapping updating `LeadEngineItem.status`, `LeadEngineItem.nextFollowUpAt`, `rawIntelligence.leadStageDates`, and `auditLog`.

- [ ] **Step 1: Write failing tests in `tests/telephony-disposition-and-auth.test.ts`**

Test:
1. Disposition status mapping (`INTERESTED_CATALOG` -> `INTERESTED`, `QUOTE_REQUESTED` -> `QUALIFIED`, `FOLLOW_UP` / `BUSY_CALLBACK` -> `FOLLOW_UP`, `NOT_ICP` / `WRONG_NUMBER` -> `DISQUALIFIED`), setting `nextFollowUpAt` and `leadStageDates`.
2. `dispatch-call` failure leaves session status `FAILED` (never `DISPATCHED`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/telephony-disposition-and-auth.test.ts`
Expected: FAIL.

- [ ] **Step 3: Generalize Supabase Storage helper & migrate `site-photos` / `recording`**

- Refactor `src/lib/telephony/supabase-storage.ts` to export `uploadMediaToSupabase({ bucket, buffer, fileName, todayDate })` (preserving `uploadCallRecordingToSupabase` wrapper for callers). Do NOT fall back to writing to `public/uploads/*` in production when `SUPABASE_SERVICE_ROLE_KEY` is missing; return a clear `503` storage error instead.
- Update `src/app/api/telephony/site-photos/route.ts` and `src/app/api/telephony/recording/route.ts` to require `verifyTelephonyDeviceAuth(req)` (`401` on failure) and upload via `uploadMediaToSupabase`.

- [ ] **Step 4: Add `401` auth guards and fix queries across remaining `/api/telephony/*` routes**

- Require `getAuthenticatedSession(req)` (`401` if null) in `leads/route.ts`, `leads/[id]/route.ts`, `auto-disposition/route.ts` (`GET` & `POST`), `lead-lookup/route.ts`, `products/route.ts`, `site-visits/route.ts` (`GET` & `POST`), and `message-log/route.ts`. Enforce `SALES`/`LEAD_ANALYST` scoping on `leads/[id]/route.ts` (assigned leads only for `SALES`/`USER`).
- In `telephony/leads/route.ts:53`, fix `FOLLOW_UP` filter from `['IN_DISCUSSION', 'CONTACTED', 'FOLLOW_UP']` to `['CONTACTED', 'FOLLOW_UP']`.
- Require `verifyTelephonyDeviceAuth(req)` (`401` if null) on `call-log/route.ts` (`POST` and query-param `GET` logging; keep bare `GET` healthcheck without PII).

- [ ] **Step 5: Fix SSRF, ghost sessions, and disposition sync**

- In `rep-config/route.ts` and `dispatch-call/route.ts`: validate `telephonyWebhookUrl` via `assertSafeWebhookUrl(...)`, returning `400` on invalid/blocked URLs.
- In `dispatch-call/route.ts`: if `!webhookDelivered`, update the created `TelephonyCallSession` to `{ status: 'FAILED' }` before returning `400`, and stamp `LeadEngineItem.rawIntelligence.leadStageDates.contactedAt` (and transition `NEW -> CONTACTED`) when a call dispatches successfully.
- In `disposition/route.ts`: remove `callSession.status === 'ENDED' ? 'ENDED' : 'ENDED'`; map outcomes via a `DISPOSITION_TO_LEAD_STATUS` lookup table (`INTERESTED_CATALOG -> INTERESTED`, `QUOTE_REQUESTED -> QUALIFIED`, `FOLLOW_UP / BUSY_CALLBACK -> FOLLOW_UP`, `NOT_ICP / WRONG_NUMBER -> DISQUALIFIED`, `GATEKEEPER -> CONTACTED`), update `LeadEngineItem.nextFollowUpAt`, `rawIntelligence.leadStageDates`, and prepend an `auditLog` entry.

- [ ] **Step 6: Run tests and typecheck**

Run: `npx tsx --test tests/telephony-disposition-and-auth.test.ts && npx tsc --noEmit`
Expected: PASS and exit code 0.

- [ ] **Step 7: Commit**

```bash
git add src/lib/telephony/ src/app/api/telephony/ tests/telephony-disposition-and-auth.test.ts
git commit -m "fix(telephony): enforce auth, cloud storage, SSRF checks, failed-call cleanup, and disposition sync"
```

---

### Task 4: Core Lead Service, Query/Filter Fixes, Notes, Unassign, Delete & Gated Conversion

**Files:**
- Create: `src/lib/lead-engine/lead-service.ts`, `src/app/api/lead-engine/leads/[id]/route.ts`, `src/app/api/lead-engine/notes/route.ts`
- Modify: `src/app/api/lead-engine/leads/route.ts`, `src/app/api/lead-engine/status/route.ts`, `src/app/api/lead-engine/convert/route.ts`
- Test: `tests/lead-workflow-and-conversion.test.ts`

**Interfaces:**
- Produces:
  - `canConvertToEnquiry(lead: { status?: string | null; convertedEnquiryId?: string | null; convertedEnquiry?: { id: string } | null; rawIntelligence?: any; callSessions?: Array<unknown>; _count?: { callSessions?: number }; auditLog?: any }): { allowed: boolean; reason?: string }`
  - `fetchLeadsData(params: LeadQueryParams, session: SessionPayload)` + `invalidateLeadKpiCache()` in `src/lib/lead-engine/lead-service.ts`
  - `GET /api/lead-engine/leads/[id]` (single lead full dossier) & `DELETE /api/lead-engine/leads/[id]`
  - `POST /api/lead-engine/notes` (`{ leadId: string; note: string }`)
  - `DELETE /api/lead-engine/leads` (`{ id?: string; ids?: string[] }`)

- [ ] **Step 1: Write failing tests in `tests/lead-workflow-and-conversion.test.ts`**

Test:
1. `canConvertToEnquiry` returns `{ allowed: false }` for `NEW`, `CONTACTED`, `FOLLOW_UP`, `DISQUALIFIED`, already-converted leads, and `INTERESTED` leads with **zero** prior contact evidence (`!contactedAt && callSessions === 0`); returns `{ allowed: true }` when contacted AND `status === 'INTERESTED'` (or `'QUALIFIED'`).
2. `buildLeadWhereClause` preserves both `bossPriorityOnly` and `search` simultaneously via `where.AND`, and maps `zone` / `area` across `city`, `address`, and `job.zone`.
3. `PATCH /api/lead-engine/leads` rejects non-admin/non-manager roles (`403`) and accepts `assignedToId: null` for unassigning.
4. `DELETE /api/lead-engine/leads` rejects non-admin/non-manager roles (`403`) and returns `409 Conflict` when any targeted lead has `convertedEnquiryId`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/lead-workflow-and-conversion.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/lead-engine/lead-service.ts`**

- Implement `canConvertToEnquiry(lead)` enforcing both contact evidence (`rawIntelligence?.leadStageDates?.contactedAt`, `callSessions > 0`, or prior `CONTACTED` transition in `auditLog`) AND `status === 'INTERESTED' || status === 'QUALIFIED'` (and `!convertedEnquiryId`).
- Implement 30-second in-memory KPI micro-cache (`getOrComputeLeadKpis(assignedScopeWhere)` + `invalidateLeadKpiCache()`).
- Implement `buildLeadWhereClause` supporting `zone` & `area` (matching `city`, `address`, or `job.zone`), `assignedTo` & `assignedToId` (including `'UNASSIGNED'`), `status`, `segment`, `category`, `tier`, `corpItOnly`, `bossPriorityOnly`, and `search`, composed cleanly with `AND: [...]` so `OR` blocks never collide.
- Implement `fetchLeadsData(params, session)` using `Promise.all` (rows + `count` + `groupBy` tallies + cached KPIs + active `PROCESSING` job), selecting `_count: { select: { callSessions: true, siteVisits: true } }` instead of eager 10-row nested call transcripts/photos.
- Implement `generateNextLeadCode(tx?: any)` using indexed `findFirst({ orderBy: { leadCode: 'desc' } })` boundary seek.

- [ ] **Step 4: Update `src/app/api/lead-engine/leads/route.ts` and create `leads/[id]/route.ts` & `notes/route.ts`**

- `GET /api/lead-engine/leads`: delegate to `fetchLeadsData`.
- `PATCH /api/lead-engine/leads`: restrict to `SUPER_ADMIN` and `MANAGER` (`403` otherwise); support `assignedToId: null` (unassign) and `ids` bulk updates; call `invalidateLeadKpiCache()`.
- `DELETE /api/lead-engine/leads`: restrict to `SUPER_ADMIN` and `MANAGER` (`403` otherwise); support `{ id }` or `{ ids }`; return `409 Conflict` if any target lead has `convertedEnquiryId !== null`; delete inside `prisma.$transaction` and invalidate KPI cache.
- `GET / DELETE /api/lead-engine/leads/[id]`: `GET` returns full dossier (`callSessions` with transcripts/recordings, `siteVisits` with `photos`, `attachments`, `outreachLogs`, `auditLog`) with `SALES`/`USER` assignment check; `DELETE` shares the same `SUPER_ADMIN`/`MANAGER` guard + `409` converted-lead check.
- `POST /api/lead-engine/notes`: allow any authenticated user with access to that lead (non-admin callers for accessible/assigned leads, plus `SUPER_ADMIN`/`MANAGER`) to append `{ timestamp, action: 'CALLER_NOTE', note, changedBy, userRole }` to `auditLog` and `enrichmentLog`, returning the updated `auditLog` & `enrichmentLog`.

- [ ] **Step 5: Update `src/app/api/lead-engine/status/route.ts` & `convert/route.ts`**

- In `status/route.ts`: write `nextFollowUpAt` to both `LeadEngineItem.nextFollowUpAt` column and `rawIntelligence.nextFollowUpAt`; record stage timestamps in `rawIntelligence.leadStageDates` (and if moving directly to `INTERESTED`/`QUALIFIED` when `callSessions` exist, ensure `contactedAt` is preserved); call `invalidateLeadKpiCache()`.
- In `convert/route.ts`:
  - Check `canConvertToEnquiry(lead)` (including `_count: { select: { callSessions: true } }`); return `400` if not contacted + `INTERESTED`/`QUALIFIED`, and `409` if already converted.
  - Wrap Client lookup/creation, atomic `generateNextClientCode('B2B', tx)`, atomic `generateNextEnquiryCode(tx)` (`DF_ENQ_DDMMYYYY_NN`), Enquiry + items + files + CommunicationLog creation, and `LeadEngineItem` update (`status: 'CONVERTED'`, `convertedEnquiryId`) inside `prisma.$transaction`.
  - Return `{ success: true, enquiry: { id: enquiry.id, enquiryNumber: enquiry.enquiryNumber, stage: enquiry.stage }, enquiryId: enquiry.id, enquiryNumber: enquiry.enquiryNumber, clientName: client.name }` and invalidate KPI cache.

- [ ] **Step 6: Run tests and typecheck**

Run: `npx tsx --test tests/lead-workflow-and-conversion.test.ts && npx tsc --noEmit`
Expected: PASS and exit code 0.

- [ ] **Step 7: Commit**

```bash
git add src/lib/lead-engine/lead-service.ts src/app/api/lead-engine/ tests/lead-workflow-and-conversion.test.ts
git commit -m "feat(leads): add notes/unassign/delete APIs, fix filters, and enforce contacted+interested conversion gate"
```

---

### Task 5: Fix Discovery Runner, Mutex Recovery & Serverless Compatibility

**Files:**
- Modify: `src/lib/lead-engine/mutex.ts`, `src/lib/lead-engine/scout-runner.ts`, `src/lib/lead-engine/maps-harvester.ts`, `src/app/api/lead-engine/jobs/route.ts`

**Interfaces:**
- Consumes: `generateNextLeadCode`, `invalidateLeadKpiCache` from `@/lib/lead-engine/lead-service`
- Produces: Serverless-safe `POST /api/lead-engine/jobs` (delegates to `LEAD_DISCOVERY_WORKER_URL` in serverless or local runner in dev/VM), stale-lock recovery (`> 15` minutes), atomic `leadCode`, accurate `city`.

- [ ] **Step 1: Update `src/lib/lead-engine/mutex.ts` for automatic stale-job recovery**

In `isJobLocked()`, if a `PROCESSING`/`PENDING` job has `updatedAt` older than 15 minutes, invoke `cleanupZombieJobs()` (resetting stale jobs to `INTERRUPTED`) before returning `{ locked: false }`.

- [ ] **Step 2: Fix `src/lib/lead-engine/maps-harvester.ts` & `scout-runner.ts`**

- Replace `import { ... } from '@playwright/test'` in `maps-harvester.ts` with dynamic `import('playwright')` / runtime resolution so Next.js production builds do not bundle `@playwright/test` test-runner code.
- In `scout-runner.ts`: use `generateNextLeadCode()`, derive `city` from `area` (`Gandhinagar` when `/gift\s*city|infocity|gandhinagar/i.test(area)` else `'Ahmedabad'`), set `enrichmentLog`, `auditLog`, and `invalidateLeadKpiCache()` upon completion.

- [ ] **Step 3: Update `src/app/api/lead-engine/jobs/route.ts` RBAC and serverless worker dispatch**

- Restrict `POST` to `SUPER_ADMIN` and `MANAGER` (`403` otherwise), matching `middleware.ts`.
- If `process.env.LEAD_DISCOVERY_WORKER_URL` is set, dispatch the job payload via HTTP `POST` to the worker; if running in Vercel serverless (`Boolean(process.env.VERCEL)`) without `LEAD_DISCOVERY_WORKER_URL`, return `503` (`Autonomous browser discovery requires a dedicated worker or local runner`) instead of leaving an unawaited Promise that freezes and locks the mutex.

- [ ] **Step 4: Run typecheck**

Run: `npx tsc --noEmit`
Expected: Exit code 0.

- [ ] **Step 5: Commit**

```bash
git add src/lib/lead-engine/mutex.ts src/lib/lead-engine/maps-harvester.ts src/lib/lead-engine/scout-runner.ts src/app/api/lead-engine/jobs/route.ts
git commit -m "fix(lead-engine): recover stale job locks, fix atomic leadCode/city, and harden serverless job dispatch"
```

---

### Task 6: De-Bloat `/lead-engine` into SSR + Lazy Dynamic Modals & Apply UI/Workflow Fixes

**Files:**
- Modify: `src/app/(dashboard)/lead-engine/page.tsx` (rewrite as thin SSR Server Component), `src/app/(dashboard)/lead-engine/lead-engine.css`
- Create:
  - `src/app/(dashboard)/lead-engine/LeadEngineClient.tsx`
  - `src/app/(dashboard)/lead-engine/components/leadHelpers.ts` (shared `formatPhoneForDisplay`, `canConvertToEnquiry`, `buildLeadJourneySteps`, status badge/class helpers)
  - `src/app/(dashboard)/lead-engine/components/LeadCallHistory.tsx`
  - `src/app/(dashboard)/lead-engine/components/LeadSiteVisitsSection.tsx`
  - `src/app/(dashboard)/lead-engine/components/CallerCardModal.tsx`
  - `src/app/(dashboard)/lead-engine/components/LeadIntelDossierModal.tsx`
  - `src/app/(dashboard)/lead-engine/components/AnalystActivityModal.tsx`
  - `src/app/(dashboard)/lead-engine/components/LeadGeneratorModal.tsx`
  - `src/app/(dashboard)/lead-engine/components/HandsetConfigModal.tsx`
  - `src/app/(dashboard)/lead-engine/components/AdminNoteModal.tsx`
  - `src/app/(dashboard)/lead-engine/components/PostCallHudModal.tsx`

**Interfaces:**
- Consumes: `fetchLeadsData`, `canConvertToEnquiry` from `@/lib/lead-engine/lead-service`
- Produces: Modular SSR `/lead-engine` page with `< 400ms` initial paint, 0 dead state, full compliance with `dfurn-erp` / `dfurn-auditor` mandates, and all requested workflow controls.

- [ ] **Step 1: Convert `src/app/(dashboard)/lead-engine/page.tsx` to an SSR Server Component**

Use `await connection()`, `getAuthenticatedSession()`, and `fetchLeadsData({}, session)` (inside `<Suspense>`) to pass `initialLeads`, `initialPagination`, `initialStatusTallies`, `initialKpis`, `initialActiveJob`, `initialSalespersons` (only for `SUPER_ADMIN`/`MANAGER`), and `userRole` to `<LeadEngineClient />`.

- [ ] **Step 2: Create `leadHelpers.ts` and shared `LeadCallHistory.tsx` / `LeadSiteVisitsSection.tsx`**

Move `decodeHtmlEntities`, `formatPhoneForDisplay`, `getAllNumbersForLead`, `buildLeadJourneySteps`, `canConvertToEnquiry`, and the call-history / site-visit renderers out of the monolith into focused typed components.

- [ ] **Step 3: Build `LeadEngineClient.tsx` & lazy `next/dynamic({ ssr: false })` modals**

Ensure every fix and user requirement is wired cleanly:
1. **KPI Insight Strip:** Render the 4 KPI cards (`Total Leads`, `Tier A+ / A`, `Corp & IT Targets`, `Priority Starred`) using `.le-insights-grid` and server-cached `kpis`.
2. **Fixed Filters & Pagination:**
   - Send `zone`, `assignedTo` (including `'UNASSIGNED'`), `status`, `segment`, `tier`, `corpItOnly`, `bossPriorityOnly`, `search`, and `page` to `/api/lead-engine/leads` (only fetch leads on filter/page change; fetch `rep-config`, `active-session`, `salespersons` once on mount and only fetch `salespersons` when `isManagerOrAdmin`).
   - Add Next/Prev pagination footer using server `pagination.totalPages` and `statusTallies` from server response.
3. **Role Consistency:** `isManagerOrAdmin = userRole === 'SUPER_ADMIN' || userRole === 'MANAGER'` (never `'ADMIN'`).
4. **Requested Incomplete Workflows (and ONLY those):**
   - **Non-admin caller notes (`CallerCardModal.tsx`):** Add a `"Add Call / Account Note"` input + Save button in `CallerCardModal` calling `POST /api/lead-engine/notes`, showing the note immediately in the modal's Notes / Audit Trail and updating `leads` state.
   - **Unassign option (`LeadEngineClient.tsx`):** Add `<option value="__UNASSIGN__">Unassign (General Queue)</option>` in the bulk assignment bar sending `assignedToId: null` to `PATCH /api/lead-engine/leads`, plus a single-lead Assign/Unassign selector in `LeadIntelDossierModal.tsx`.
   - **Admin Lead Deletion (`LeadEngineClient.tsx` & `LeadIntelDossierModal.tsx`):** Add a Trash/Delete button in the admin table row / dossier modal and a `"Delete Selected"` button in the bulk bar (disabled/blocked if `convertedEnquiry` exists), opening a confirmation prompt and calling `DELETE /api/lead-engine/leads` under the global blocking overlay.
5. **Contacted + Interested Conversion Gate (Admin & Caller):**
   - Use `canConvertToEnquiry(lead)` across admin rows, caller rows, `CallerCardModal`, and `LeadIntelDossierModal`.
   - When ineligible (not yet contacted or not in `INTERESTED`/`QUALIFIED`), render the `Enquiry` button **greyed out (`disabled`)** with tooltip `"Contact lead and mark Interested before converting to Enquiry"`.
   - When eligible (`hasBeenContacted && (status === 'INTERESTED' || status === 'QUALIFIED')`), enable the Brand Orange `#FF7700` `Enquiry` button and read `data.enquiry.enquiryNumber` cleanly from the fixed API response.
6. **Clean De-Bloat & Owner Mandates:**
   - Lazy-load dossier details via `GET /api/lead-engine/leads/[id]` on row expand / modal open (with `onMouseEnter` hover-prefetch).
   - Add full-screen blocking overlay (`.le-saving-overlay`) during `POST`/`PATCH`/`DELETE` mutations.
   - Remove dead state (`isSyncing`, `testRingStatus`, `testRingMessage`, `callsTodayCount`, `topSectorInfo`, `selectedCategory`, `sortBy='score'`), remove unreachable non-admin accordion JSX, remove hardcoded pitch scripts, replace fabricated MCA defaults (`RoC Office`, `Company Age`, `Incorporation Date`, `Status`, `· MCA21 Registered`) with `–` when absent, and change all active tabs/badges/steppers to `#000000` (never `#FF7700`).
   - Fix `handleSelectAll` to select `displayedLeads`, fix `dialerFilterQueue` `TO_CALL` count, initialize `calledLeadsInSession` from `(lead._count?.callSessions ?? 0) > 0`, and fix `hudAutoAdvance` to advance `callerCardLead` for non-admins.

- [ ] **Step 4: Run full verification pipeline**

Run:
1. `npx prisma validate`
2. `npx tsc --noEmit`
3. `npx tsx --test tests/*.test.ts` (and `tests/lead-engine-rbac.test.js` via `npx tsx --test`)
4. `npm run build`
Expected: All exit with code 0 and zero TypeScript, build, or em-dash errors.

- [ ] **Step 5: Final Audit Check & Commit**

Verify `git status` and run em-dash scan across all `src/app/(dashboard)/lead-engine/**`, `src/app/api/lead-engine/**`, `src/app/api/telephony/**`, `src/lib/lead-engine/**`.
```bash
git add -A
git commit -m "refactor(lead-engine): modular SSR architecture, caller notes, unassign/delete, and conversion gate"
```
