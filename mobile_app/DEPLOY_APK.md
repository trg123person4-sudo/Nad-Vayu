# Packaging `mobile_app/` as a Signed Offline Android APK via PWABuilder

This guide explains how to deploy `/mobile_app/` to HTTPS hosting (**Vercel** or **GitHub Pages**) and package it into an offline-capable **Android `.apk`** (Trusted Web Activity / TWA) using **PWABuilder.com**.

---

## Step 1: Deploy `/mobile_app/` to HTTPS

PWABuilder and Android TWA require a live `https://` origin.

### Option A — Deploy with Vercel (Fastest)
1. Install the Vercel CLI (if not already installed):
   ```bash
   npm install -g vercel
   ```
2. Deploy directly from the `mobile_app/` folder:
   ```bash
   cd mobile_app
   vercel --prod
   ```
3. Note your production HTTPS URL (e.g., `https://nad-vayu.vercel.app`).

### Option B — Deploy with GitHub Pages
1. Push your repository to GitHub (e.g., `https://github.com/<user>/<repo>`).
2. In your repository on GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch** (or use a GitHub Action publishing the `/mobile_app/` directory).
   - *Tip:* If serving from a subfolder URL (`https://<user>.github.io/<repo>/mobile_app/`), all relative `./` paths in `manifest.json`, `index.html`, and `sw.js` resolve automatically.
4. Wait ~1–2 minutes for the live `https://...` URL.

---

## Step 2: Audit & Package on PWABuilder.com

1. Open **[https://www.pwabuilder.com](https://www.pwabuilder.com)** in your browser.
2. Paste your live `https://...` URL and click **Start**.
3. Confirm the PWABuilder checklist shows green readiness across:
   - **Manifest:** `Prana-Dhvani: Acoustic Airflow Triage`, `start_url: ./index.html`, `display: standalone`, `192x192` (`any`), `512x512` (`any`), and `512x512` (`maskable`).
   - **Service Worker:** Offline `sw.js` caching all core assets, icons, demo `.wav` files, and local `/model/` files.
4. Click **Package For Stores** → select **Android** → click **Generate Package**.
5. In **Android Package Options**:
   - **Package ID:** e.g. `org.ncert.pranadhvani` (unique reverse-domain ID)
   - **Signing Key:** Select **New** (PWABuilder generates a `.keystore` file and `assetlinks.json` inside the download zip — keep this `.keystore` safe if publishing updates!).
   - Click **Download Package** to save the `.zip` archive containing your signed `.apk`.

---

## Step 3: Install the `.apk` on Android & Grant Microphone Permission

1. Extract the downloaded `.zip` and copy the `.apk` file (`app-release-signed.apk`) to your Android phone (or install via USB with `adb install app-release-signed.apk`).
2. Tap the `.apk` on the phone (enable **"Install unknown apps"** for your file manager/browser if prompted) and tap **Install**.
3. **First Launch (While Online Once):**
   - Open the installed **Prana-Dhvani** app from your home screen.
   - This triggers `sw.js` to pre-cache all UI files, DSP engine, icons, demo `.wav` samples, and any local `/model/` weights.
4. **Grant Microphone Permission:**
   - Tap **TAP TO SCAN** and select **"While using the app"** when Android prompts for **Microphone** access (required for DIY 3.5mm TRRS / USB-C electret stethoscope input).
5. **Offline / Airplane Mode Verification:**
   - Turn on **Airplane Mode**, reopen the app, and verify both live stethoscope scanning and **Load Sample / Demo Audio (.wav)** + **Doctor Referral Card (PNG + QR)** work 100% offline.
