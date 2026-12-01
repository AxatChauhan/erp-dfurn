# D'furn Sales Telephony - D'furn Dialer & Sync Architecture Guide

**Document Version:** 2.0.0  
**Target Handsets:** Samsung Galaxy, OnePlus, Xiaomi, Vivo, Oppo, Realme (Android 8.0 - 15)  
**System:** D'furn Modular Systems ERP (Telephony Sync API)  
**Application:** D'furn Dialer & Sync Native Android Companion App (`dfurn-telephony-android`)  
**Standard:** Strictly zero em dashes and zero en dashes.

---

## 1. Overview: D'furn Dialer & Sync App

The D'furn Dialer & Sync app is a lightweight, background Android application built specifically for physical company handsets connecting to D'furn Modular Systems ERP (`optimistic-carson`).

It provides:
- **Instant Click-to-Dial:** D'furn ERP dispatches a call from the web browser; the phone dials the lead in under 10ms.
- **Exact Call Duration Tracking:** Automatically tracks connected/ended call states and syncs duration with `POST /api/telephony/call-log`.
- **Automatic Call Recording Cloud Sync:** Uses Android `FileObserver` to detect native `.m4a` recordings and streams them directly into D'furn storage (`POST /api/telephony/recording`).
- **Offline SMS Fallback:** Accepts emergency dial commands via SMS (`#DFURN#DIAL#<number>#<sessionId>`).
- **Zero Ongoing Cost:** Runs completely on local Wi-Fi / LAN, direct HTTP, and standard cellular minutes.

---

## 2. On-Device Setup (One-Time)

1. Build or install the APK from `dfurn-telephony-android/app/build/outputs/apk/debug/app-debug.apk`.
2. Open the app on the phone.
3. Tap **1. Grant Required Permissions**:
   - Phone Calls (`CALL_PHONE`)
   - Call Logs (`READ_CALL_LOG`)
   - Phone State (`READ_PHONE_STATE`)
   - All Files Access / Media (needed to read the phone native call recording folder)
   - Disable Battery Optimization (so Android does not kill the bridge service in sleep mode)
4. Enter your **D'furn ERP Server URL**:
   - Local Wi-Fi: `http://192.168.1.100:3000`
   - Production / Cloud: `https://your-erp.vercel.app`
5. Tap **2. Start Bridge Service**:
   - The status indicator turns **Green (Bridge Active)**.
   - The app displays your **Handset Webhook URL**:
     `http://192.168.1.125:8080/dial`

---

## 3. Pairing with D'furn ERP

1. Open D'furn ERP in your browser at `/lead-engine`.
2. Click **Pair Phone** (or configure in Telephony Settings).
3. Paste the Webhook URL:
   `http://192.168.1.125:8080/dial`
4. Tap **Test Ring** to verify immediate handset connectivity.
5. Save Configuration.

---

## 4. Architecture Summary Flow

```
[D'furn Web ERP]
      │
      │ 1. Push-to-dial HTTP request
      ▼
[D'furn Dialer & Sync App on Android] (Port 8080)
      │
      │ 2. Direct native Intent: android.intent.action.CALL (tel:[param:number])
      ▼
[Native Android Dialer] (Zero contact prompts, dials directly via SIM)
      │
      │ 3. Native hardware auto-records conversation (.m4a)
      ▼
[Call Ends]
      │
      ├─► 4. HTTP POST /api/telephony/call-log (Duration + Lead update)
      │
      └─► 5. Audio Uploaded: HTTP POST /api/telephony/recording (AI Transcription & Auto-Disposition)
```
