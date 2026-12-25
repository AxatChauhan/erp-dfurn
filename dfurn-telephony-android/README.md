# d'furn Android App (`com.dfurn.app`)

Native Kotlin mobile client (`versionName "3.0.2"`, `versionCode 20`) for field sales and lead follow-ups in **D'furn Modular Systems ERP**. Distributed to staff via `/download-app` (`dfurn-field-crm.apk`).

---

## Capabilities

- **ERP Session Authentication:** Signs in directly against `POST /api/auth/login` with role-aware access (`SUPER_ADMIN`, `LEAD_ANALYST`, `SALES`, `MANAGER`). Zero database or AI provider secrets are shipped in the APK.
- **Assigned Leads & Outreach Tracking:** Syncs assigned leads, follow-up queues, manager notes, `By Call` / `By Text` outreach badges, DNC state, and forward-only stage updates.
- **Call & Recording Sync:** Captures call state/duration via `POST /api/telephony/call-log` and uploads call recordings via `POST /api/telephony/recording` with server-side AI transcription and disposition mapping.
- **Field Visits & WhatsApp Sync:** Captures shift duty state, GPS location telemetry, site visit photos, catalog product selections (`L × B × H mm`), WhatsApp outreach logging, and conversion into ERP Enquiries.
- **Offline-First Sync Queue:** Buffers offline lead updates in Room (`DfurnDatabase`) and flushes via WorkManager (`MutationSyncWorker`, `RecordingUploadWorker`).

---

## Build Instructions

### Android Studio
1. Open the `dfurn-telephony-android` folder in Android Studio.
2. Provide local signing properties (`keystore.properties`, gitignored) if building a release APK.
3. Run Gradle sync and build/run the `prod`, `staging`, or `dev` flavor.

### Command Line
```powershell
cd dfurn-telephony-android
.\gradlew.bat assembleDebug
```

Override backend URL at build time if needed:
```powershell
$env:ERP_BASE_URL="https://optimistic-carson-one.vercel.app"
.\gradlew.bat assembleProdRelease
```
