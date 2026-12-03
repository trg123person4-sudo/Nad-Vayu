# Nad-Vayu Standalone Offline Android APK

This folder is a **100% standalone native Android WebView APK project** (`org.ncert.nadvayu`).
Every HTML, CSS, JavaScript, icon, and demo `.wav` file from `mobile_app/` is bundled directly inside `app/src/main/assets/www/` and served locally via `WebViewAssetLoader` (`https://appassets.androidplatform.net/assets/index.html`) — **no Vercel, no remote server, and no internet required**.

## Native Capabilities Built In
- **Microphone Capture:** Requests Android `RECORD_AUDIO` permission at runtime and grants `RESOURCE_AUDIO_CAPTURE` so the Web Audio API captures raw 3.5mm TRRS / USB-C electret stethoscope audio.
- **Native File Export (`NadVayuAndroid.saveFile`):** Saves `.wav` recordings, `.png` Doctor Referral Cards, and `.txt` triage reports directly into `Downloads/NadVayu/` on Android.
- **Native Android Share (`NadVayuAndroid.shareFiles`):** Uses `FileProvider` + `Intent.ACTION_SEND_MULTIPLE` to share both the PNG referral card and `.wav` recording via WhatsApp, Bluetooth, Nearby Share, or Email.

## How to Get the `.apk`
1. **Download Pre-Built APK from GitHub Releases (Fastest):**
   - Check the **Actions** or **Releases** tab on `https://github.com/trg123person4-sudo/Nad-Vayu` for `Nad-Vayu-Offline.apk` (built automatically by `.github/workflows/build_apk.yml`).
2. **Or Build Locally in Android Studio:**
   - Open the `android_apk/` folder in **Android Studio** and click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
