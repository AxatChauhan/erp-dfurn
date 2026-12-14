# d'furn Mobile App & Backend Production Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebrand the Android app to `d'furn` (`com.dfurn.app`), integrate Firebase Crashlytics & FCM push notifications, fix every audited logical/code/UI defect, and harden the app and Next.js/Supabase backend to production scale at ₹0 cost.

**Architecture:** Keep PostgreSQL (Supabase + Prisma) and Supabase Storage as the single source of truth for all ERP/CRM data and media; use Firebase strictly for Crashlytics and FCM push delivery. Refactor the Android client incrementally from monolithic Activity/Dialog classes into MVVM (`ViewModel` + `StateFlow` + `Room` + `Paging 3` + `WorkManager`), paired with cursor-paginated, rate-limited Next.js API routes.

**Tech Stack:** Kotlin (Android `minSdk 26`, `targetSdk 34`), Jetpack (ViewModel, Room, Paging 3, WorkManager, Security Crypto), Google Play Services Location (`FusedLocationProviderClient`), Firebase BoM (`firebase-crashlytics`, `firebase-messaging`), Next.js 16, Prisma 5, PostgreSQL (Supabase).

## Global Constraints

- **₹0 Cost Stack:** Only free-tier / open-source Android Jetpack, Firebase Spark plan (Crashlytics + FCM), and existing Vercel + Supabase Postgres/Storage.
- **D'furn Design Palette:** Brand Orange (`#FF7700`) for primary CTAs, Active Black (`#000000`) for selected tabs/chips/toggles, Deep Graphite (`#333333`) body text, Warm Moonshell (`#FAF8F5` / `#F4F1EC`) surfaces, Clean White (`#FFFFFF`) cards.
- **Formatting Rules:** Zero em-dashes (`—`) in user-facing copy (use `–` or `·`); dimensions strictly `L ... × B ... × H ...` (`B` for Breadth, never `W`).
- **Secrets Hygiene:** Never commit `private_key` / service account JSON or `keystore.properties` to Git; store server secrets in `.env.local` and Vercel Environment Variables. *(Rotate the service-account key shared in chat before production rollout.)*
- **Package ID:** `applicationId` changes from `com.dfurn.fieldcrm` to `com.dfurn.app` to match `dfurn-app` `google-services.json`.

## Review Focus

1. **Duplicate / stale click or lifecycle races:** Rapid-tapping buttons, screen rotation mid-network call, or Sign Out → Sign In transitions must never stack dialogs, lose state, or kill `TelephonyService`.
2. **Site Visit geofence boundary & offline completion:** Unscheduled visits, >200m check-ins, and already-`COMPLETED` visits must behave deterministically without overwriting historical visits or losing checklist items.
3. **Auth expiry across all endpoints:** Any `401` on any endpoint (not just `/api/telephony/leads`) must trigger clean session invalidation and redirect to `LoginActivity` without leaking previous user cache.
4. **RBAC parity across roles (`SUPER_ADMIN`, `MANAGER`, `LEAD_ANALYST`, `SALES`):** UI controls must reflect actual server permissions (`leads.edit`, `leads.todayActivity`, `leads.teamActivity`, `leads.convert`) so users don't tap buttons that 403.
5. **High-DPI & narrow-screen rendering (`360dp`):** No raw `px` sizing, clipped horizontal button rows, or uncropped oversized uploads saturating mobile data.

---

### Phase 1: Rebranding (`d'furn` / `com.dfurn.app`) & Firebase Setup (Crashlytics + FCM)

#### Task 1: Configure `google-services.json`, Package ID, Env Vars & `d'furn` Rebrand
**Files:**
- Create: `dfurn-telephony-android/app/google-services.json`
- Modify: `dfurn-telephony-android/gradle/libs.versions.toml`
- Modify: `dfurn-telephony-android/build.gradle.kts`
- Modify: `dfurn-telephony-android/app/build.gradle.kts`
- Modify: `dfurn-telephony-android/app/src/main/res/values/strings.xml`
- Modify: `dfurn-telephony-android/app/src/main/res/layout/activity_main.xml`
- Modify: `dfurn-telephony-android/app/src/main/res/layout/activity_login.xml`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/TelephonyService.kt`
- Modify: `.gitignore`

- [ ] **Step 1:** Rotate the Firebase service-account key in Firebase Console (since it was shared in chat), place `google-services.json` (`com.dfurn.app`) at `dfurn-telephony-android/app/google-services.json`, and add `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` to `.env.local` + Vercel env vars (ensure `*.json` service-account key filenames remain ignored in `.gitignore`).
- [ ] **Step 2:** Update `applicationId = "com.dfurn.app"` in `dfurn-telephony-android/app/build.gradle.kts`, bump `versionCode` / `versionName`, and add Firebase BoM + `com.google.gms.google-services` + `com.google.firebase.crashlytics` plugins.
- [ ] **Step 3:** Rename visible app branding to `d'furn` / `D'furn` in `strings.xml`, `activity_main.xml` (`d'furn Leads` → `d'furn`), `activity_login.xml`, `TelephonyService.kt` notification titles, and `MainActivity.kt` dialogs.
- [ ] **Step 4:** Verify Gradle build & unit tests compile: `cd dfurn-telephony-android && .\gradlew.bat testDebugUnitTest`.

#### Task 2: Wire Firebase Crashlytics + FCM Backend & Android Client
**Files:**
- Modify: `prisma/schema.prisma` (add `DeviceToken` model or `fcmTokens` relation on `User`)
- Create: `src/lib/telephony/fcm.ts` (lightweight FCM HTTP v1 sender using Node `crypto` RS256 JWT + Google OAuth2 token exchange, zero heavy Admin SDK)
- Create: `src/app/api/telephony/device-token/route.ts` (`POST` register/update token, `DELETE` unregister on logout)
- Modify: `src/app/api/telephony/managers/route.ts` & `src/app/api/lead-engine/leads/route.ts` (trigger FCM push on lead/batch assignment or high-priority boss directive)
- Create: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/DfurnApp.kt` (init Crashlytics user/role tags, notification channels)
- Create: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/DfurnFirebaseMessagingService.kt` (`onNewToken`, `onMessageReceived` displaying notification + deep-linking to lead)
- Modify: `dfurn-telephony-android/app/src/main/AndroidManifest.xml` (register `DfurnApp` and `DfurnFirebaseMessagingService`)
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/SupabaseCloudClient.kt`, `MainActivity.kt` (sync FCM token on login/startup, unregister on logout, log caught non-fatal API/worker exceptions to Crashlytics)
- Test: `tests/fcm-device-token.test.ts`

- [ ] **Step 1:** Write failing backend unit tests for FCM JWT payload generation and `/api/telephony/device-token` auth/validation.
- [ ] **Step 2:** Add `DeviceToken` model to `prisma/schema.prisma`, run `npx prisma db push` / `prisma generate`, and implement `src/lib/telephony/fcm.ts` + `/api/telephony/device-token/route.ts`.
- [ ] **Step 3:** Implement `DfurnApp` (Crashlytics metadata + exception logging helper) and `DfurnFirebaseMessagingService` on Android; hook token registration after login and token deletion on logout.
- [ ] **Step 4:** Run backend tests (`npm run verify`) and Android unit tests (`.\gradlew.bat testDebugUnitTest`).

---

### Phase 2: Fix All Remaining Logical & Code Bugs

#### Task 3: Fix Site Visit Check-In, Completed-Visit Reuse & Checklist Parity
**Files:**
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/SupabaseCloudClient.kt`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/SiteVisitBottomSheet.kt`
- Modify: `dfurn-telephony-android/app/src/main/res/layout/dialog_site_visit.xml`
- Modify: `src/app/api/telephony/site-visits/route.ts`
- Test: `tests/telephony-site-visits-contract.test.ts`, `dfurn-telephony-android/app/src/test/java/com/dfurn/telephony/LeadSyncParityTest.kt`

- [ ] **Step 1:** Write unit tests pinning the `CHECK_IN` response contract (`visit.id`, `isGeofenceVerified`, `distanceMeters`) and `COMPLETE` `siteChecklist` payload (`liftAvailable`, `loadingBayAccess`, `powerReady`, `floorPlanAvailable`).
- [ ] **Step 2:** Fix `SupabaseCloudClient.checkInSiteVisit()` to return a typed `CheckInResult(visitId, isGeofenceVerified, distanceMeters)` parsed cleanly from outer `json` + `json.optJSONObject("visit")`.
- [ ] **Step 3:** Fix `SiteVisitBottomSheet`: only reuse `lead.latestVisit` if its `status` is `"SCHEDULED"` or `"IN_PROGRESS"` (never reuse `"COMPLETED"`); add UI toggles in `dialog_site_visit.xml` for Lift, Loading Bay, Power, Floor Plan, Contact Met, and Visit Notes; send `siteChecklist` in `completeSiteVisit()`.
- [ ] **Step 4:** Fix `src/app/api/telephony/site-visits/route.ts` so out-of-range check-ins (>200m) do NOT mark `status = 'IN_PROGRESS'` when blocked (or return `blocked: true` consistently without mutating status).

#### Task 4: Fix Post-Call HUD / Auto-SMS Outreach 404 & Audio Playback Auth
**Files:**
- Modify: `src/app/api/telephony/message-log/route.ts`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/OverlayManager.kt`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/AutoSmsManager.kt`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadDetailBottomSheet.kt`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/SupabaseCloudClient.kt`
- Test: `tests/telephony-outreach-phone-lookup.test.ts`

- [ ] **Step 1:** Write test confirming `/api/telephony/message-log` resolves `"PHONE-<digits>"` (or `recipientPhone`) to the matching `LeadEngineItem` when no UUID `leadId` is known, and logs cleanly without 404.
- [ ] **Step 2:** Update `message-log/route.ts` to fall back to last-10-digit phone lookup (`phone` / `whatsappPhone`) if `leadId` starts with `PHONE-` or is omitted, while still honoring `doNotCall` checks.
- [ ] **Step 3:** Update `LeadDetailBottomSheet.playAudioRecording()` to resolve a fresh signed URL (or stream with `Authorization: Bearer` headers via `setDataSource(context, uri, headers)`) and reset any previously playing row's `"⏹ Stop"` button back to `"▶ Play Audio"`.
- [ ] **Step 4:** Guard `LeadDetailBottomSheet` async callbacks (`isDialogShowing` flag cleared on dismiss) so closed-sheet callbacks never mutate detached views.

#### Task 5: Fix RBAC Parity, Tab 2 Team Metrics, Manager Password Trim & Background Reliability
**Files:**
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadRules.kt`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/AuthSessionManager.kt`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadDetailBottomSheet.kt`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/MainActivity.kt`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/RecordingObserver.kt`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/RecordingUploadWorker.kt`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LocalLeadStore.kt`
- Modify: `src/app/api/telephony/managers/route.ts`
- Create: `src/app/api/telephony/team-metrics/route.ts`
- Test: `dfurn-telephony-android/app/src/test/java/com/dfurn/telephony/LeadSyncParityTest.kt`

- [ ] **Step 1:** Add `"leads.edit"` to `LeadRules.ALL_PERMISSION_KEYS`, align `defaultRolePermissions("SALES")` with `src/lib/rbac/permissions.ts`, gate stage transitions/notes/DNC buttons in `LeadDetailBottomSheet` on `leads.edit`, and gate `fetchLeadManagers()` / `fetchLeadBatches()` on `session.isAdmin` (so `LEAD_ANALYST` doesn't trigger 403s).
- [ ] **Step 2:** Create `/api/telephony/team-metrics` (returning today's team calls, connected count, talk seconds, and transcripts count) so Tab 2 `"Team Calling Metrics"` renders real server data for Admins/Analysts instead of local `dfurn_daily_stats`; scope `dfurn_daily_stats` by `userId` and clear on logout; remove the duplicate Refresh button in Tab 2.
- [ ] **Step 3:** Trim passwords consistently in `MainActivity.showAddManagerDialog()` and `src/app/api/telephony/managers/route.ts` to match `/api/auth/login`.
- [ ] **Step 4:** Fix `RecordingObserver` thread-safety (`Collections.synchronizedSet` + reading `activeScanResolved` inside `resolutionLock`), delete temporary `cacheDir` audio files (`picked_rec_*`, `shared_call_*`, `dfurn_memo_*`, `ms_*`) after staging/upload, keep failed `RecordingUploadWorker` files on final failure (`Result.failure()`) instead of deleting un-uploaded audio, and update `btnAdminForceStopApp` to stop background tracking without wiping queued `WorkManager` uploads or calling `exitProcess(0)`.
- [ ] **Step 5:** Persist `counts`, `rawContactChannels`, `lastCall`, and `lastOutreach` in `LocalLeadStore` so offline-cached cards retain pills and counts.

---

### Phase 3: Fix All UI & Design System Inconsistencies

#### Task 6: Unify Theme, Colors, Typography, Bottom Sheets & Icons
**Files:**
- Modify: `dfurn-telephony-android/app/src/main/res/values/colors.xml`
- Modify: `dfurn-telephony-android/app/src/main/res/values/themes.xml`
- Create: `dfurn-telephony-android/app/src/main/res/drawable/bg_bottom_sheet.xml`, `bg_grab_handle.xml`, `bg_spinner_outline.xml`, `bg_input_outline.xml`
- Modify: `dfurn-telephony-android/app/src/main/res/layout/dialog_*.xml` and `item_*.xml`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/LeadDetailBottomSheet.kt`
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/ProductPickerBottomSheet.kt`

- [ ] **Step 1:** Add rounded top corners (`16dp`) to `Widget.Dfurn.BottomSheet.Modal`, switch `statusBarColor` to match light surface (`windowLightStatusBar = true` on API 23+), and replace all hardcoded `#DC2626` / `#F3F4F6` / `#E5E7EB` / `#6B7280` / `#D1D5DB` colors across XML & Kotlin with `colors.xml` D'furn palette tokens.
- [ ] **Step 2:** Standardize all CTA buttons to Title Case (`Save Lead`, `Save Site Inspection Report`, `Create Sales Account`, `Save Assignment`) using Brand Orange (`#FF7700`) for primary submits and Active Black (`#000000`) for active tabs/chips; replace inline colored emojis with crisp monochrome vector drawables.
- [ ] **Step 3:** Convert `dialog_add_manager.xml` fields and `etAccountNote` to rounded Material `OutlinedBox` inputs, style all `<Spinner>`s with `bg_spinner_outline`, and add the top grab handle + `16dp` horizontal padding to `dialog_permissions_sheet.xml`.
- [ ] **Step 4:** Add `dp(Float)` helper to `LeadDetailBottomSheet.kt` (eliminating all raw `px` padding/sizes/radii), rearrange the 4 Manager Action buttons into a clean 2×2 grid for `360dp` screens, enforce `48dp` minimum touch targets + `?attr/selectableItemBackground` ripples on clickable `TextView`s/chips, and upgrade `ProductPickerBottomSheet` to `OnCheckedStateChangeListener` + `ListAdapter` (`DiffUtil`).
- [ ] **Step 5:** Update preview placeholder text in `item_selected_product_row.xml` and `item_product_select.xml` to `L 2400 × B 1200 × H 750 mm` per D'furn dimension mandate.

---

### Phase 4: Production-Scale Architecture, Security, Scalability & Reliability

#### Task 7: Security Hardening, Encrypted Storage, Global Auth Interceptor & Build Flavors
**Files:**
- Modify: `dfurn-telephony-android/gradle/libs.versions.toml` & `app/build.gradle.kts` (`androidx.security:security-crypto`, `productFlavors` `dev`/`staging`/`prod`, `isMinifyEnabled = true` + `isShrinkResources = true` on `release`, `proguard-rules.pro`)
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/AuthSessionManager.kt` (migrate prefs to `EncryptedSharedPreferences` with safe migration fallback)
- Modify: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/SupabaseCloudClient.kt` (add OkHttp `AuthInterceptor` handling `401` globally across every endpoint + debug-only `HttpLoggingInterceptor`)
- Modify: `src/app/api/auth/login/route.ts` (add in-memory/DB-backed per-IP/username brute-force rate limiting + failed-login audit log)

- [ ] **Step 1:** Add `EncryptedSharedPreferences` for `dfurn_auth_session` (one-time migration from legacy plain prefs) so `auth_token` is encrypted by Android Keystore.
- [ ] **Step 2:** Add a global `401` OkHttp interceptor + SessionExpired broadcast/flow so expired tokens on *any* API call cleanly sign out and route to `LoginActivity`.
- [ ] **Step 3:** Configure `dev` / `staging` / `prod` build flavors in `app/build.gradle.kts`, enable R8 minification + resource shrinking for `release`, and add rate limiting on `/api/auth/login`.

#### Task 8: Server-Side Cursor Pagination & Room Offline-First Outbox
**Files:**
- Modify: `src/app/api/telephony/leads/route.ts` (cursor pagination `?cursor=<id>&limit=30`, omit full `transcription` text from list response)
- Modify: `dfurn-telephony-android/app/build.gradle.kts` (`room-runtime`, `room-ktx`, `room-compiler`/KSP, `paging-runtime-ktx`)
- Create: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/data/local/` (`DfurnDatabase.kt`, `LeadEntity.kt`, `PendingMutationEntity.kt`, DAOs)
- Create: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/data/sync/MutationSyncWorker.kt`
- Modify: `LeadAdapter.kt` → `PagingDataAdapter`

- [ ] **Step 1:** Implement cursor pagination (`?cursor=...&limit=30`, `nextCursor`, `totalCount`) in `/api/telephony/leads` and strip `transcription` from list payload (kept on `/api/telephony/leads/[id]`), with API unit tests.
- [ ] **Step 2:** Replace `LocalLeadStore` `SharedPreferences` JSON blob with Room (`LeadEntity` + `PendingMutationEntity`) and `Paging 3` `RemoteMediator` / `PagingSource` so 2,000+ leads scroll smoothly at 60fps.
- [ ] **Step 3:** Route offline status changes, notes, and DNC toggles through `PendingMutationEntity` + `MutationSyncWorker` (`NetworkType.CONNECTED`) so field work in zero-signal areas never loses data.

#### Task 9: MVVM Refactor, Fused Location, Boot Receiver, Photo Compression & App Versioning
**Files:**
- Create: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/ui/MainViewModel.kt` (StateFlow UI state surviving rotation & process death)
- Create: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/BootCompletedReceiver.kt` (restores On-Duty `TelephonyService` after phone reboot)
- Create: `dfurn-telephony-android/app/src/main/java/com/dfurn/telephony/ImageCompressor.kt` (resize max 1600px, JPEG 80% before `site-photos` upload)
- Modify: `LocationTracker.kt` (use `FusedLocationProviderClient` + two-step `ACCESS_BACKGROUND_LOCATION` prompt)
- Create: `src/app/api/telephony/app-version/route.ts` (returns `latestVersionCode`, `minSupportedVersionCode`, `apkUrl`, `releaseNotes`)
- Modify: `dialog_permissions_sheet.xml` & `MainActivity.kt` (upgrade into Diagnostics & Settings sheet: app version, pending sync count, Auto-SMS template editor, recording notice toggle, update check prompt)

- [ ] **Step 1:** Extract leads, filters, duty, and team monitor state out of `MainActivity.kt` into `MainViewModel` (`StateFlow`).
- [ ] **Step 2:** Upgrade `LocationTracker` to `FusedLocationProviderClient`, add `BootCompletedReceiver` in `AndroidManifest.xml`, and compress camera photos in `ImageCompressor` before upload.
- [ ] **Step 3:** Add `/api/telephony/app-version` + startup soft/force update dialog, and upgrade the settings sheet with Diagnostics, pending upload count, and Auto-SMS template editing.

#### Task 10: Automated Tests, Web Mobile Test Fixes & CI/CD
**Files:**
- Modify: `tests/mobile-app.test.js`, `tests/heisenbyte-deep-mobile-and-mainsite.test.js` (fix the 4 failing checks: `MOB-10`, `MAIN-02`, `APP-06`, `APP-10`)
- Create: `dfurn-telephony-android/app/src/test/java/com/dfurn/telephony/NetworkAndViewModelTest.kt` (`MockWebServer` tests for auth expiry, pagination, and check-in parsing)
- Modify: `.github/workflows/ci.yml` (run Android `./gradlew testDebugUnitTest lintDebug` alongside Next.js `npm run verify`)

- [ ] **Step 1:** Fix the 4 failing checks in `npm run test:mobile` and verify `npm run verify && npm run test:mobile` passes 100%.
- [ ] **Step 2:** Add `MockWebServer` tests covering 401 handling, cursor pagination, and site-visit check-in/outreach contracts.
- [ ] **Step 3:** Add Android unit tests + lint checks to `.github/workflows/ci.yml` and verify full local test suites pass.
