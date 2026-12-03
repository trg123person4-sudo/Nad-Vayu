# NAD-VAYU: Low-Cost Acoustic Respiratory Screening & Triage System

> **NCERT Science Exhibition Prototype** — Offline Android PWA + DIY Electret Stethoscope + On-Device 2D-CNN

---

## Core Guardrails & "Anti-Panic" Design

- **Zero Medical Diagnosis:** NAD-VAYU never outputs disease names. It classifies acoustic airflow patterns strictly into three objective categories:
  1. `Normal Vesicular Airflow` *(Low turbulence, baseline breathing)*
  2. `Continuous Musical Turbulence (Wheeze Signature)` *(Narrowed airway acoustic signature)*
  3. `Discontinuous Explosive Turbulence (Crackle Signature)` *(Fluid/secretion acoustic signature)*
- **Calm Triage Advisory:** For any elevated acoustic turbulence (`Wheeze` or `Crackle`), the app displays:
  > *"Elevated acoustic airflow turbulence noted. Please save this recording and share it with a qualified physician during your next routine visit."*

---

## Project Structure

```text
├── training_pipeline/
│   ├── requirements.txt            # Python / Google Colab dependencies
│   ├── train_nad_vayu.py         # ICBHI 2017 loader, DSP, 2D-CNN training, TFLite & TF.js export
│   ├── generate_demo_samples.py    # Generates 3 synthetic respiratory demo WAVs
│   └── demo_samples/               # Generated demo_normal.wav, demo_wheeze.wav, demo_crackle.wav
│
└── mobile_app/
    ├── index.html                  # Mobile-first clinical UI (Android portrait)
    ├── style.css                   # High-contrast slate/teal theme, >=48px touch targets
    ├── dsp.js                      # 16 kHz resampler, Biquad + 5th-order Butterworth BP (100-2000 Hz), 64-bin Log-Mel
    ├── app.js                      # Raw Web Audio mic capture, 60 FPS oscilloscope, Inferno spectrogram, TF.js + Heuristic
    ├── manifest.json               # Standalone Android PWA manifest
    ├── sw.js                       # Offline Service Worker (caches shell, demos, TF.js & model shards)
    ├── icons/                      # 192x192 and 512x512 PWA PNG icons
    ├── samples/                    # Built-in exhibition backup WAV demos
    └── model/                      # Paste exported tfjs_model/* files here
```

---

## Part 1: Training the Model in Google Colab (`training_pipeline/`)

### Step 1.1 — Upload & Install Dependencies in Colab
Upload the `training_pipeline/` folder to your Google Colab session (or Google Drive) and run:

```bash
pip install -r training_pipeline/requirements.txt
```

### Step 1.2 — Prepare the ICBHI 2017 Dataset
1. Download the **ICBHI 2017 Respiratory Sound Database** (`.wav` + `.txt` cycle annotation files) and extract it to `./ICBHI_final_database`.
2. Verify that `.wav` and matching `.txt` files sit inside `./ICBHI_final_database`.

### Step 1.3 — Train & Export (TFLite + TensorFlow.js)
Run the training script with patient-level stratified splitting (`StratifiedGroupKFold`):

```bash
python training_pipeline/train_nad_vayu.py \
  --data_dir ./ICBHI_final_database \
  --output_dir ./artifacts \
  --epochs 35 \
  --batch_size 32
```

> **Quick Pipeline Dry-Run (Without ICBHI Downloaded Yet):**
> You can test the full training + export pipeline immediately using synthetic respiratory cycles:
> ```bash
> python training_pipeline/train_nad_vayu.py --synthetic_fallback --output_dir ./artifacts --epochs 15
> ```

### Step 1.4 — Copy TensorFlow.js Weights into `/mobile_app/model/`
After training finishes, `./artifacts/tfjs_model/` will contain `model.json`, binary `.bin` weight shards, and `metadata.json` (alongside `./artifacts/nad_vayu_model.tflite`).

Copy **all files** from `./artifacts/tfjs_model/` into `/mobile_app/model/`:
```text
mobile_app/model/
├── model.json
├── group1-shard1of1.bin
└── metadata.json
```
Once `model.json` is in `/mobile_app/model/`, the mobile app automatically switches from **"Calibration / Heuristic Mode"** to **"On-Device Neural Model"**.

---

## Part 2: Hosting `/mobile_app/` on Android & Installing as an Offline PWA

### Why `localhost` or HTTPS Matters for Microphone Access
Android Chrome/Brave restricts `navigator.mediaDevices.getUserMedia` (and Service Workers) to **secure contexts**: `https://` or `http://localhost`.

### Option A — Run Directly on the Android Phone via Termux (100% Self-Contained, Recommended for Exhibitions)
1. Install **Termux** (from F-Droid) on your Android smartphone.
2. Copy the `mobile_app/` folder onto your phone's storage (e.g., `/sdcard/Download/nad_vayu/mobile_app`).
3. Inside Termux, grant storage permission and start Python's static HTTP server:
   ```bash
   termux-setup-storage
   cd /sdcard/Download/nad_vayu/mobile_app
   python -m http.server 8000
   ```
4. Open **Chrome** or **Brave** on the same Android phone and navigate to:
   ```text
   http://localhost:8000
   ```
5. Tap the browser menu (`⋮`) → **"Install app"** / **"Add to Home screen"** (or tap the `+ Install` pill in the app header).
6. Once installed and opened once, the Service Worker (`sw.js`) caches the entire app, demo `.wav` files, and model weights so it runs **100% offline** even in Airplane Mode.

### Option B — Host from a Laptop Over USB (`adb reverse`) or Local Wi-Fi
1. On your laptop, serve `/mobile_app/`:
   ```bash
   cd mobile_app
   python -m http.server 8000
   ```
2. Connect the Android phone via USB with USB Debugging enabled and forward port `8000`:
   ```bash
   adb reverse tcp:8000 tcp:8000
   ```
3. Open `http://localhost:8000` on the Android phone and install to Home Screen.

### Optional Air-Gapped TensorFlow.js Bundle
If you want the TF.js neural model to work even on a brand-new phone that has *never* touched the internet, download `tf.min.js` (`@tensorflow/tfjs@4.22.0`) once on your PC and place it at:
```text
mobile_app/vendor/tf.min.js
```
`index.html` automatically loads `./vendor/tf.min.js` first before attempting CDN fallback.

---

## Part 3: Testing Without Hardware (Exhibition Backup Mode)

1. Tap **"Load Sample / Demo Audio (.wav)"**.
2. Pick any of the 3 built-in calibrated acoustic samples (`Normal Vesicular`, `Musical Turbulence (Wheeze)`, `Explosive Turbulence (Crackle)`) or browse any `.wav` file from your phone.
3. Inspect the **100–2000 Hz** filtered waveform, **64-band Log-Mel Spectrogram (Inferno colormap)**, **Airflow Turbulence Index**, **Bilingual Voice Readout (English & Hindi)**, and **Download WAV + Report**.

---

## DSP & ML Parity Reference

| Parameter | `train_nad_vayu.py` | `mobile_app/dsp.js` |
|---|---|---|
| Target Sample Rate | `16,000 Hz` | `16,000 Hz` (anti-aliased downsample) |
| Bandpass Filter | 5th-order Butterworth (`100–2000 Hz`, `sosfiltfilt`) | 5th-order Butterworth SOS (`100–2000 Hz`, zero-phase) + live Biquad chain |
| Analysis Window | `4.0 s` (`64,000` samples) | `4.0 s` center-cropped from `5.0 s` capture |
| STFT Framing | Hann window, `n_fft=512`, `hop=256`, `center=False` | Hann window, `n_fft=512`, `hop=256` (`249` frames) |
| Mel Filterbank | `64` HTK Mel bands (`100–2000 Hz`) | `64` HTK Mel bands (`100–2000 Hz`) |
| Normalization | `ln(power + 1e-6)` + per-sample z-score | `ln(power + 1e-6)` + per-sample z-score |
| Tensor Shape | `(64, 249, 1)` | `[1, 64, 249, 1]` |
