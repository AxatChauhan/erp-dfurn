# Complete ERP, Lead Engine & Android Compliance + Security Hardening Plan

**Goal:** Eliminate every identified legal, DPDP, Aadhaar, TRAI, GST, RBAC, and secret-exposure vulnerability across the D'furn ERP (`optimistic-carson`, hosted 24/7 at `https://optimistic-carson-one.vercel.app`) and the Android Field CRM app (`dfurn-telephony-android`) at ₹0.00 software cost, while preserving every ERP, Lead Gen, and field calling workflow.

**Confirmed Owner Decisions:**
1. **Zero-Secret APK -> Vercel Backend:** Use live 24/7 Vercel ERP (`https://optimistic-carson-one.vercel.app`) for Android API & server-side Gemini transcription so neither `SUPABASE_SERVICE_ROLE_KEY` nor `GEMINI_API_KEY` sits inside the APK.
2. **Gemini Company API Key:** Use `GEMINI_API_KEY` (`AQ.Ab8...al3YQ`) exclusively on the server (`.env` + Vercel Production env) and verify zero `GEMINI_API_KEY` remains in Android APK.
3. **Missed-Call Auto-SMS:** Keep enabled by default (`auto_sms_enabled = true`), but enforce a strict **DNC check** (`doNotCall` + server `DncSuppression` check) before sending any SMS.
4. **Manual On/Off Duty Button + Admin Logging:** Add an explicit **On Duty / Off Duty** toggle in Android `MainActivity` that gates GPS tracking (`LocationTracker`), logs clock-in/out (`DUTY_STARTED` / `DUTY_ENDED`) with timestamps & shift durations, and displays duty status + login/logout times in both Android **Team & Monitor** and ERP **Team Calling & Visit Activity**.
5. **Quotation PDF Legal/Tax Fixes:** Unify legal entity & GSTIN (`D'FURN MODULAR SYSTEMS`, `GSTIN: 24AADCD4139R1ZB`) across `quotePdfGenerator.ts` and `enquiryPdfGenerator.ts`, remove fake dummy bank details (`50200012345678 / HDFC0001234`), and add automatic Intra-State (`CGST + SGST`) vs Inter-State (`IGST`) GST logic.
6. **DPDP Notice & Grievance Officer Page:** Publish `/privacy` linked from ERP login, mobile download, and Android app.

---

## Phase 1: ERP Quick Wins (Unauthenticated Endpoints, HRM PII, RBAC, QR & Webroot Cleanup)

1. **Lock `/agent-monitor` & Webroot Leaks:**
   - Remove unauthenticated bypasses for `/agent-monitor` and `/api/agent-monitor` in `src/middleware.ts`.
   - Enforce `SUPER_ADMIN` session check inside `src/app/api/agent-monitor/route.ts` and `src/app/api/agent-monitor/status/route.ts`, and disable `execPromise("python ...")` when `process.env.NODE_ENV === 'production'`.
   - Tighten static extension bypass in `src/middleware.ts` so `/uploads/*` and `/data/*.json` require authentication (`public/downloads/*`, icons, `_next/*`, and `favicon.ico` stay public).
   - Remove unused stale legacy files in `public/uploads/` (`0` DB rows reference `/uploads/`) and `public/data/agent-conversations.json`.

2. **HRM Aadhaar Act / SPDI Protection:**
   - Replace open `prisma.employee.findMany` + raw `...emp` spread in `src/app/api/hrm/attendance/route.ts` with explicit safe `select` (`id`, `employeeCode`, `name`, `phone`, `designation`, `payType`, `department`).
   - Apply the same non-`SUPER_ADMIN` masking (`aadhaarNumber`, `panNumber`, `accountNumber`, `bankName`, `ifscCode`, `baseRate`) to `PUT /api/hrm/employees/[id]/route.ts`.
   - Mask Aadhaar numbers on input/display to last-4 digits (`XXXX XXXX 1234`) unless explicitly viewed/edited by `SUPER_ADMIN`.

3. **Handler-Level RBAC / IDOR Enforcement:**
   - Add `requirePermissionApi(req, 'clients.view')` + `SALES` scoping to `src/app/api/clients/[id]/activity/route.ts`.
   - Add `requirePermissionApi` / `requireAnyPermissionApi` guards on `src/app/api/products/standard-catalogues/route.ts` (`GET`: authenticated catalogue view; `POST`: `MANAGER`/`SUPER_ADMIN`), `src/app/api/products/master-products/[id]/route.ts` (`GET`), and secondary enquiry sub-routes (`details`, `files`, `logs`, `qualification`).

4. **Offline Local QR Rendering:**
   - Replace `https://api.qrserver.com/v1/create-qr-code/...` in `src/app/(dashboard)/Sidebar.tsx` with a local zero-network SVG QR component so internal/prod URLs are not leaked externally.

---

## Phase 2: Quotation PDF GST/Legal Fixes & `/privacy` Page

1. **Quotation PDF (`src/lib/quotations/quotePdfGenerator.ts`):**
   - Replace `D. F. FURNITURE DESIGN & MANUFACTURING`, dummy `GSTIN: 24AAAAA0000A1Z5`, and dummy HDFC A/C `50200012345678` / `HDFC0001234` with unified company header matching `enquiryPdfGenerator.ts` (`D'FURN MODULAR SYSTEMS`, `GSTIN: 24AADCD4139R1ZB`, Plot 14, GIDC Industrial Estate, Ahmedabad, Gujarat - 382445) and neutral remittance note (`"Bank RTGS/NEFT remittance details are issued on the official Tax Invoice / Proforma Invoice upon Purchase Order confirmation."` unless configured via env).
   - Implement automatic intra-state vs inter-state GST logic: if client state is `Gujarat` (or GSTIN starts with `24`, or unspecified), show `CGST` + `SGST`; if outside Gujarat, show `IGST` at `gstRatePct%`.

2. **Public DPDP Privacy & Grievance Notice (`src/app/privacy/page.tsx`):**
   - Add public page `/privacy` covering in plain English:
     - What data D'furn processes (B2B company/decision-maker contacts, field calls/transcripts, site photos, and employee attendance + work-shift GPS).
     - Automated AI transcription disclosure (audio transcribed via Google Gemini using company API with PAN/Aadhaar/card redaction).
     - Retention rules (180 days for unengaged lead prospects; 6 to 8 years statutory tax retention for B2B Invoices/JobOrders; 60 days for field GPS pings).
     - Rights to opt-out (`Do Not Call`) and erase personal data (DPDP Sec. 12), plus **Grievance Officer** contact box (`privacy@dfurn.in` / Head of Operations, D'furn Modular Systems, Ahmedabad).
   - Add clean `/privacy` links to `src/app/(auth)/login/page.tsx`, `src/app/download-app/page.tsx`, and Android `LoginActivity.kt` / `dialog_permissions_sheet.xml`.

---

## Phase 3: Server API Expansion for Zero-Secret Android + Duty Tracking Schema

1. **Prisma Schema (`prisma/schema.prisma`) & Migration:**
   - Add duty state fields on `Employee`:
     - `isOnDuty Boolean @default(false)`
     - `dutyStartedAt DateTime?`
     - `dutyEndedAt DateTime?`
     - `lastDutyDurationMins Int?`
   - Run `npx prisma generate && npx prisma db push`.

2. **Bearer Token Auth (`src/lib/auth.ts`):**
   - Extend `getAuthenticatedSession(req)` to read `Authorization: Bearer <signedSessionToken>` cleanly in addition to `auth_token` cookie, so Android sends its `POST /api/auth/login` signed token over HTTPS.

3. **Missing / Enhanced Server Endpoints for Android & ERP Duty Tracking:**
   - `POST /api/telephony/duty` (authenticated): toggles employee `isOnDuty`, updates `dutyStartedAt` / `dutyEndedAt` / `lastActiveAt` / `lastKnownLat` / `lastKnownLng`, writes `AgentActivityLog` event (`DUTY_STARTED` or `DUTY_ENDED` with exact duration & optional check-in coordinates), returns updated duty state.
   - `POST /api/telephony/location` (authenticated): rejects pings if `!employee.isOnDuty`, otherwise updates `lastKnownLat`, `lastKnownLng`, `lastActiveAt` and inserts `AgentLocationPing`.
   - `GET /api/telephony/managers` + `POST /api/telephony/managers` + `DELETE /api/telephony/managers` (Manager/Super Admin RBAC): replaces direct PostgREST `User`/`Employee` reads & rep account creation in `SupabaseCloudClient.kt`, returning safe manager summaries (`isOnDuty`, `dutyStartedAt`, `dutyEndedAt`, `lastActiveAt`, `lastKnownLat`, `lastKnownLng`, `assignedCategories`) with **zero password hashes**.
   - `GET /api/telephony/activity` + `POST /api/telephony/activity` (authenticated, role-scoped): lists/logs `AgentActivityLog` events (`LOGIN`, `LOGOUT`, `DUTY_STARTED`, `DUTY_ENDED`, `CALL_*`, `DNC_BLOCKED_AUTO_SMS`, etc.).
   - `POST /api/telephony/leads/[id]/notes` & `POST /api/telephony/leads` (`DELETE`, `PATCH`, assign, star/priority, DNC toggle, PII erase) + `GET /api/telephony/batches`: complete HTTP parity so Android performs every action through Vercel ERP routes rather than Supabase PostgREST.
   - Enhance `POST /api/telephony/recording` so mobile sends audio (`multipart/form-data`) straight to Vercel, where `processCallAudioForDisposition()` runs server-side using company `GEMINI_API_KEY`, uploads audio to private `call-recordings`, runs `redactSensitiveTranscriptText`, and saves proxy URL + verbatim transcript cleanly.
   - Update `GET /api/lead-engine/analyst-metrics` & `AnalystActivityModal.tsx` (**Analyst Performance** tab): include each rep's live **On Duty / Off Duty** badge, last login/clock-in (`dutyStartedAt`), last logout/clock-out (`dutyEndedAt`), and recent Duty/Login activity log timeline.

4. **Retention Pruning (`scripts/lead-engine/purge-expired-leads.ts`):**
   - Extend daily purge script to delete `AgentLocationPing` rows older than 60 days.

---

## Phase 4: Zero-Secret Android Refactor, On/Off Duty UI & DNC Auto-SMS Guard (`v2.7.0`)

1. **Remove All Embedded Secrets from APK:**
   - Remove `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` from `dfurn-telephony-android/app/build.gradle.kts`.
   - Add `ERP_BASE_URL` build config pointing to `"https://optimistic-carson-one.vercel.app"`.
   - Move keystore passwords out of `build.gradle.kts` into untracked `dfurn-telephony-android/keystore.properties` (with `.gitignore` protection).

2. **Route `ApiClient.kt` & Auth Through Vercel ERP HTTPS APIs:**
   - Update `LoginActivity.kt` & `AuthSessionManager.kt` to store the signed Bearer `auth_token` returned by `POST /api/auth/login` (and clear it + post `LOGOUT` / `DUTY_ENDED` on Sign Out).
   - Migrate `ApiClient.kt` / `RecordingUploadWorker.kt` calls from direct PostgREST/`GeminiTranscriber` to authenticated HTTPS requests against `https://optimistic-carson-one.vercel.app/api/telephony/*`, with `/api/telephony/media?...` playback authenticated via Bearer header in ExoPlayer/MediaPlayer or ExoPlayer/Download helper.
   - Retire/disable direct `BuildConfig.GEMINI_API_KEY` transcription in `GeminiTranscriber.kt` (server `/api/telephony/recording` handles all AI transcription using the company key).

3. **Manual On/Off Duty Toggle & Work-Hours GPS Gate:**
   - Add an **On Duty / Off Duty** pill toggle in `MainActivity` (`activity_main.xml` + header status bar) showing current shift state + clock-in time.
   - Gate `LocationTracker.kt` & `TelephonyService.kt`: continuous GPS pings ONLY start/upload when `isOnDuty == true`; toggling Off Duty stops GPS updates immediately and calls `POST /api/telephony/duty` (`ON_DUTY` / `OFF_DUTY`).
   - Show rep **On Duty / Off Duty**, **Clock-in time**, **Last Clock-out time**, and **`DUTY_STARTED` / `DUTY_ENDED` / `LOGIN` / `LOGOUT`** badges in Android Admin **Team & Monitor** tab (`renderManagersList`, `ItemManagerRowBinding`, `renderActivityFeed`).

4. **Missed-Call Auto-SMS With Mandatory DNC Check:**
   - Keep `auto_sms_enabled` default `true`, and update `TelephonyService.handleCallEnded` -> `AutoSmsManager.sendMissedCallSms` to check `LocalLeadStore` AND server lookup (`/api/telephony/lead-lookup`): if `doNotCall == true`, cancel auto-SMS and log `DNC_BLOCKED_AUTO_SMS` in `AgentActivityLog`.

5. **Manifest Hardening:**
   - Set `android:allowBackup="false"`.
   - Replace global `android:usesCleartextTraffic="true"` with `res/xml/network_security_config.xml` (TLS HTTPS enforced globally; optional debug-only local testing exception).
   - Bump `versionCode = 16`, `versionName = "2.7.0"`.

---

## Phase 5: Strict Rollout & Secret Rotation Order (Zero Downtime)

1. Verify ERP build & compliance tests locally (`npx tsc --noEmit`, `npm run build`, `npx tsx --test ...`).
2. Update Vercel Production environment variable `GEMINI_API_KEY` to `AQ.Ab8...al3YQ` (company key) + verify `SESSION_SECRET` is configured on Vercel.
3. Deploy updated Next.js backend to `https://optimistic-carson-one.vercel.app` (push / trigger deploy) and verify `/api/telephony/*` & `/privacy` live on HTTPS.
4. Build & publish **APK `v2.7.0`** (`assembleRelease` -> `public/downloads/` & Supabase `app-releases`) — verify decompiled APK contains **zero** Supabase or Gemini keys.
5. Notify field team to update to APK `v2.7.0`, then enable strict Supabase Postgres RLS deny-all PostgREST policies and rotate any legacy personal `SUPABASE_SERVICE_ROLE_KEY` / old `GEMINI_API_KEY`.
