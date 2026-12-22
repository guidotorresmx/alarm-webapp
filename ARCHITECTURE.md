# WakePulse Alarm — Advanced Features & Android Architecture Plan

This document outlines how **WakePulse** scales from the working Capacitor + React web app into a production-grade Android alarm app on Google Play with reliable lock-screen wakeups and advanced dismiss missions.

---

## 1. Current Implementation (Included in This Project)

| Feature | Status | Implementation |
| :--- | :--- | :--- |
| Alarms CRUD + Repeat Days + Snooze | Working | `src/App.tsx`, `src/components/AlarmModal.tsx`, `@capacitor/preferences` |
| Gradual Volume Alarm Audio + Haptics | Working | Web Audio API synthesizer (`src/services/audio.ts`) + `@capacitor/haptics` |
| Hold-to-Dismiss Mission | Working | `src/missions/StandardMission.tsx` |
| **Shake-to-Stop Mission** | Working | `@capacitor/motion` accelerometer + `DeviceMotionEvent` fallback + desktop simulator |
| **Math Mission** | Working | 3 difficulty tiers + configurable problem count (`src/missions/MathMission.tsx`) |
| **QR / Barcode Scan Mission** | Working (Web + Fallback) | Live camera feed + `BarcodeDetector` API + manual/simulated verification |
| **Photo Match Mission** | Working | `@capacitor/camera` + on-device perceptual image comparison (`src/services/imageMatch.ts`) |
| Android Notification Scheduling | Basic | `@capacitor/local-notifications` (`src/services/scheduler.ts`) |

---

## 2. Critical Android Architecture for Real Alarm Reliability

Web timers (`setInterval`) stop when Android puts the app to sleep or kills it, and standard local notifications only chime briefly instead of ringing continuously over the lock screen. For production on Android, add a small **custom Capacitor Native Plugin** (`NativeAlarmBridge`) in Kotlin:

### Required Android Components
1. **Exact Alarm Scheduling (`AlarmManager.setAlarmClock`)**
   - Fires reliably even in Android Doze mode and displays the native alarm icon in the status bar.
   - Manifest permission: `<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />` (or `USE_EXACT_ALARM` for dedicated alarm clock apps).
2. **Boot Rescheduling (`BroadcastReceiver` on `BOOT_COMPLETED`)**
   - Android clears scheduled alarms when a phone reboots. Store alarm schedules in Android `SharedPreferences`/SQLite and re-register them on boot.
3. **Foreground Service (`MediaPlayback` / `AlarmRingService`)**
   - Plays looping audio on `AudioAttributes.USAGE_ALARM` (bypasses silent/Do Not Disturb mode) and holds a `PARTIAL_WAKE_LOCK` until the mission completes.
4. **Full-Screen Intent Over Lock Screen**
   - Manifest permission: `<uses-permission android:name="android.permission.USE_FULL_SCREEN_INTENT" />`
   - Activity flags: `setShowWhenLocked(true)` and `setTurnScreenOn(true)` so the Capacitor WebView opens directly on the mission screen when the alarm fires.

---

## 3. Roadmap for Advanced Dismiss Missions

### A. Shake-to-Stop (Enhanced)
- **Current:** Accelerometer magnitude peak detection via `@capacitor/motion`.
- **Production Upgrade:** High-pass filter to isolate linear acceleration from gravity, anti-cheat cooldown (prevent rapid tapping), and customizable shake intensity profiles.

### B. QR / Barcode Scanner (Production Android)
- **Current:** Web `getUserMedia` + `BarcodeDetector` API.
- **Production Upgrade:** Install `@capacitor-mlkit/barcode-scanning` (Google ML Kit on-device).
  - Supports QR, EAN-13, UPC-A (e.g., scan your toothpaste or coffee bag barcode).
  - Works in low light via torch/flashlight toggle.
  - Add a "Scan to Register" flow inside `AlarmModal` so users never type the code manually.

### C. Photo Match (Upgraded Computer Vision)
- **Current:** 16×16 downsampled RGB cosine + pixel similarity (`src/services/imageMatch.ts`), fast and offline, sensitive to lighting changes.
- **Production Upgrade (Lighting-Invariant Matching):**
  - Run an on-device **MobileNetV3 / EfficientNet-Lite** embedding model via **ONNX Runtime Web (WASM)** or **TensorFlow Lite (Capacitor plugin)** to compare semantic cosine similarity of the scene (e.g., bathroom sink in morning vs. night lighting).
  - Show a translucent ghost overlay of the reference photo inside the live camera viewfinder to help sleepy users align the shot.

### D. Additional Planned Missions (Plugin-Ready)
Because missions follow a unified `MissionConfig` discriminated union (`src/types/alarm.ts`), you can drop in new missions cleanly:
- **NFC Tag Tap** (`@capawesome-team/capacitor-nfc`): Tap a cheap NFC sticker placed on your bathroom mirror or desk.
- **Step Counter / Walk** (Android `TYPE_STEP_COUNTER` sensor): Walk 20–50 steps to dismiss.
- **Memory Tiles / Typing Quote**: Short cognitive wake-up tasks.
- **Anti-Cheat Guard**: Optional volume-button lock, prevent power-off/force-stop workarounds, and "Wake-Up Check" notification 5 minutes after dismissal.

---

## 4. Building & Running on Android

```bash
# 1. Run in browser for fast UI & mission testing
npm run dev

# 2. Build web bundle and add Android platform (first time)
npm run build
npx cap add android

# 3. Sync web assets + plugins to Android project
npm run cap:sync

# 4. Open in Android Studio to run on device/emulator or build signed .aab
npm run cap:open
```

### Android Permissions to Add in `android/app/src/main/AndroidManifest.xml`
```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.VIBRATE" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />
<uses-permission android:name="android.permission.USE_FULL_SCREEN_INTENT" />
<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.WAKE_LOCK" />
```
