# D'furn Telephony Bridge — Android Companion App

A lightweight, background Android application that connects physical company mobile phones with the **D'furn Modular Systems ERP** (`optimistic-carson`).

It provides:
- **Instant Click-to-Dial:** D'furn ERP dispatches a call from the web; the phone dials the lead in `< 10ms`.
- **Exact Call Duration Tracking:** Automatically tracks connected/ended call states and syncs duration with `POST /api/telephony/call-log`.
- **Automatic Call Recording Cloud Sync:** Uses Android `FileObserver` to detect native `.m4a` recordings and streams them directly into D'furn storage (`POST /api/telephony/recording`).
- **Offline SMS Fallback:** Accepts emergency dial commands via SMS (`#DFURN#DIAL#<number>#<sessionId>`).
- **₹0 Ongoing Cost:** Runs completely on local Wi-Fi / LAN, direct HTTP, and standard cellular minutes.

---

## 1. Quick Setup & Build

### Option A: Open in Android Studio
1. Open **Android Studio** (Hedgehog, Iguana, Koala, or Ladybug).
2. Click **Open** and select the folder:
   `c:\Users\DELL\Documents\antigravity\optimistic-carson\dfurn-telephony-android`
3. Wait for Gradle Sync to finish.
4. Plug in your Android phone via USB (with **USB Debugging** enabled).
5. Click **Run 'app'** (`Shift + F10`).

### Option B: Build APK from Command Line
```powershell
cd dfurn-telephony-android
.\gradlew.bat assembleDebug
```
The installable APK will be generated at:
`app\build\outputs\apk\debug\app-debug.apk`

---

## 2. On-Device Configuration (One-Time)

1. Open the app on the phone.
2. Tap **"1. Grant Required Permissions"**:
   - Allow **Phone Calls** (`CALL_PHONE`)
   - Allow **Call Logs** (`READ_CALL_LOG`)
   - Allow **Phone State** (`READ_PHONE_STATE`)
   - Allow **All Files Access / Media** (needed to read the phone's native call recording folder)
   - Allow **Disable Battery Optimization** (so Android doesn't kill the bridge service in sleep mode)
3. Enter your **D'furn ERP Server URL**:
   - If on the same office Wi-Fi: `http://192.168.1.100:3000` (replace with your PC's IP)
   - If deployed on Vercel: `https://your-erp.vercel.app`
4. Tap **"2. Start Bridge Service"**:
   - The status indicator turns **Green (Bridge Active)**.
   - The app displays your **Handset Webhook URL**:
     `http://192.168.1.125:8080/dial`

---

## 3. Linking to D'furn ERP

1. Open D'furn ERP in your browser.
2. Go to **Settings $\rightarrow$ Telephony** (or edit your Employee profile).
3. Paste the Webhook URL into **`telephonyWebhookUrl`**:
   `http://192.168.1.125:8080/dial`
4. Save.

---

## 4. How to Ensure Call Recording Works Automatically

Modern Android limits apps from recording the other party's voice directly. However, standard Android manufacturer dialers have **free built-in call recording**:

* **Samsung Galaxy:** Phone app $\rightarrow$ Settings $\rightarrow$ Record calls $\rightarrow$ Turn on **"Auto record calls"**.
* **Xiaomi / Redmi / Poco:** Phone app $\rightarrow$ Settings $\rightarrow$ Call recording $\rightarrow$ Turn on **"Record calls automatically"**.
* **OnePlus / Oppo / Realme:** Phone app $\rightarrow$ Settings $\rightarrow$ Call recording $\rightarrow$ Turn on **"Record all calls"**.
* **Vivo / iQOO:** Settings $\rightarrow$ Phone $\rightarrow$ Call settings $\rightarrow$ Record settings $\rightarrow$ **"Record all calls automatically"**.

The D'furn Telephony Bridge automatically scans these folders and uploads the resulting `.m4a` file directly into D'furn ERP within 3 seconds of the call ending.

---

## 5. Offline Emergency SMS Trigger

If the phone is outside the office and has no internet:
Send an SMS to the phone formatted as:
```text
#DFURN#DIAL#+919876543210#DF-CALL-2026-1049
```
The phone will automatically wake up and place the call immediately.
