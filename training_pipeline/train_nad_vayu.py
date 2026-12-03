"""
NAD-VAYU: Acoustic Respiratory Screening & Triage Training Pipeline
======================================================================
Designed for Google Colab / Python 3.10+ with the ICBHI 2017 Respiratory Sound Database.

Guardrail Notice:
  This model strictly classifies objective acoustic airflow patterns (Normal Vesicular,
  Continuous Musical Turbulence / Wheeze, Discontinuous Explosive Turbulence / Crackle).
  It NEVER predicts or outputs clinical disease names.

Preprocessing (matched identically with /mobile_app/dsp.js):
  - Resample to 16,000 Hz mono
  - 5th-order Butterworth Bandpass Filter (100 Hz - 2000 Hz, zero-phase sosfiltfilt)
  - 4.0-second window (64,000 samples, padded or center-cropped)
  - STFT: Hann window, n_fft=512, hop_length=256, center=False -> 249 frames
  - 64-bin HTK Mel Filterbank (100 Hz - 2000 Hz)
  - Log-Mel: ln(power + 1e-6) + per-sample z-score standardization
  - Input Tensor Shape: (64, 249, 1)

Exports:
  - <output_dir>/nad_vayu_model.keras
  - <output_dir>/nad_vayu_model.tflite
  - <output_dir>/tfjs_model/model.json + weight shards (.bin)
  - <output_dir>/tfjs_model/metadata.json
  - <output_dir>/training_curves.png & confusion_matrix.png
"""

import argparse
import json
import math
import os
import subprocess
import sys
from typing import Dict, List, Tuple

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import soundfile as sf
from scipy import signal
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import StratifiedGroupKFold, StratifiedShuffleSplit
from sklearn.utils.class_weight import compute_class_weight
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers

# ---------------------------------------------------------------------------
# Canonical Constants (MUST remain identical to /mobile_app/dsp.js)
# ---------------------------------------------------------------------------
SAMPLE_RATE = 16000
WINDOW_SECONDS = 4.0
TARGET_SAMPLES = int(SAMPLE_RATE * WINDOW_SECONDS)  # 64,000 samples

FILTER_ORDER = 5
FILTER_LOW_HZ = 100.0
FILTER_HIGH_HZ = 2000.0

N_FFT = 512
HOP_LENGTH = 256
N_MELS = 64
F_MIN = 100.0
F_MAX = 2000.0
EXPECTED_FRAMES = (TARGET_SAMPLES - N_FFT) // HOP_LENGTH + 1  # 249

CLASS_LABELS = [
    "Normal Vesicular Airflow",
    "Continuous Musical Turbulence (Wheeze Signature)",
    "Discontinuous Explosive Turbulence (Crackle Signature)",
]

# Precompute filter & spectral matrices once
BANDPASS_SOS = signal.butter(
    FILTER_ORDER,
    [FILTER_LOW_HZ, FILTER_HIGH_HZ],
    btype="bandpass",
    fs=SAMPLE_RATE,
    output="sos",
)
HANN_WINDOW = np.hanning(N_FFT).astype(np.float32)


def hz_to_mel_htk(hz: np.ndarray) -> np.ndarray:
    return 2595.0 * np.log10(1.0 + hz / 700.0)


def mel_to_hz_htk(mel: np.ndarray) -> np.ndarray:
    return 700.0 * (np.power(10.0, mel / 2595.0) - 1.0)


def build_htk_mel_filterbank(
    sample_rate: int = SAMPLE_RATE,
    n_fft: int = N_FFT,
    n_mels: int = N_MELS,
    f_min: float = F_MIN,
    f_max: float = F_MAX,
) -> np.ndarray:
    """
    Constructs a (n_mels, n_fft // 2 + 1) HTK triangular Mel filterbank matrix
    identical to the implementation in /mobile_app/dsp.js.
    """
    n_bins = n_fft // 2 + 1
    fft_freqs = np.linspace(0.0, sample_rate / 2.0, n_bins, dtype=np.float64)

    mel_min = hz_to_mel_htk(np.array([f_min]))[0]
    mel_max = hz_to_mel_htk(np.array([f_max]))[0]
    mel_points = np.linspace(mel_min, mel_max, n_mels + 2)
    hz_points = mel_to_hz_htk(mel_points)

    fb = np.zeros((n_mels, n_bins), dtype=np.float32)
    for m in range(n_mels):
        f_left, f_center, f_right = hz_points[m], hz_points[m + 1], hz_points[m + 2]
        for k, f in enumerate(fft_freqs):
            if f_left < f < f_center:
                fb[m, k] = (f - f_left) / max(1e-9, f_center - f_left)
            elif f_center <= f < f_right:
                fb[m, k] = (f_right - f) / max(1e-9, f_right - f_center)

        # Safeguard in case narrow low-frequency mel band falls between discrete FFT bins
        if fb[m].sum() == 0.0:
            nearest_bin = int(np.argmin(np.abs(fft_freqs - f_center)))
            fb[m, nearest_bin] = 1.0

    return fb


MEL_FILTERBANK = build_htk_mel_filterbank()


# ---------------------------------------------------------------------------
# Signal Preprocessing
# ---------------------------------------------------------------------------
def resample_to_16k(audio: np.ndarray, orig_sr: int) -> np.ndarray:
    if audio.ndim > 1:
        audio = np.mean(audio, axis=1)
    audio = audio.astype(np.float32)
    if orig_sr == SAMPLE_RATE:
        return audio
    gcd = math.gcd(int(orig_sr), SAMPLE_RATE)
    up = SAMPLE_RATE // gcd
    down = int(orig_sr) // gcd
    return signal.resample_poly(audio, up, down).astype(np.float32)


def apply_bandpass_filter(audio: np.ndarray) -> np.ndarray:
    """Applies the 5th-order Butterworth 100 Hz - 2000 Hz zero-phase filter."""
    if len(audio) < 32:
        return audio
    return signal.sosfiltfilt(BANDPASS_SOS, audio).astype(np.float32)


def pad_or_crop_window(audio: np.ndarray, target_len: int = TARGET_SAMPLES) -> np.ndarray:
    """
    Normalizes an arbitrary respiratory cycle into an exact 4-second (64,000 sample) buffer.
    - Longer segments: center-cropped.
    - Shorter segments: symmetrically zero-padded (or smoothly tiled if < 1.5s) to 4.0s.
    """
    n = len(audio)
    if n == target_len:
        return audio
    if n > target_len:
        start = (n - target_len) // 2
        return audio[start : start + target_len]

    # Symmetric zero padding preserves transient and rhythmic timing
    pad_total = target_len - n
    pad_left = pad_total // 2
    pad_right = pad_total - pad_left
    return np.pad(audio, (pad_left, pad_right), mode="constant").astype(np.float32)


def extract_log_mel_spectrogram(audio_4s: np.ndarray, normalize: bool = True) -> np.ndarray:
    """
    Extracts a (64, 249, 1) Log-Mel Spectrogram from a 4-second 16 kHz filtered signal.
    Matches /mobile_app/dsp.js frame-for-frame.
    """
    audio_4s = pad_or_crop_window(audio_4s, TARGET_SAMPLES)

    # Frame into (249, 512) without center padding
    frames = np.lib.stride_tricks.sliding_window_view(audio_4s, N_FFT)[::HOP_LENGTH]
    frames = frames[:EXPECTED_FRAMES] * HANN_WINDOW[None, :]

    # Real FFT power spectrum -> (249, 257)
    spectrum = np.fft.rfft(frames, n=N_FFT, axis=1)
    power_spec = (spectrum.real ** 2 + spectrum.imag ** 2).astype(np.float32)

    # Project onto 64 Mel bins (100-2000 Hz) -> (64, 249)
    mel_power = MEL_FILTERBANK @ power_spec.T
    log_mel = np.log(mel_power + 1e-6).astype(np.float32)

    if normalize:
        mean = float(np.mean(log_mel))
        std = float(np.std(log_mel))
        log_mel = (log_mel - mean) / (std + 1e-6)

    return log_mel[..., np.newaxis]


# ---------------------------------------------------------------------------
# ICBHI 2017 Dataset Loader + Synthetic Fallback Generator
# ---------------------------------------------------------------------------
def load_icbhi_dataset(
    data_dir: str,
    mixed_policy: str = "skip",
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Parses ICBHI 2017 .wav + .txt respiratory cycle annotations.
    Annotation format per line: <start_sec> <end_sec> <crackles 0|1> <wheezes 0|1>
    Returns:
      X_audio: (N, 64000) bandpass-filtered 4s windows
      y:       (N,) int labels in {0, 1, 2}
      groups:  (N,) patient IDs for leak-free validation splitting
    """
    wav_files: List[str] = []
    for root, _, files in os.walk(data_dir):
        for fname in sorted(files):
            if fname.lower().endswith(".wav"):
                wav_files.append(os.path.join(root, fname))

    if not wav_files:
        return np.empty((0, TARGET_SAMPLES), dtype=np.float32), np.empty((0,), dtype=np.int32), np.empty((0,), dtype=object)

    windows: List[np.ndarray] = []
    labels: List[int] = []
    groups: List[str] = []

    skipped_mixed = 0
    for wav_path in wav_files:
        txt_path = os.path.splitext(wav_path)[0] + ".txt"
        if not os.path.exists(txt_path):
            continue

        base_name = os.path.basename(wav_path)
        patient_id = base_name.split("_")[0]

        try:
            audio_raw, orig_sr = sf.read(wav_path, dtype="float32")
        except Exception as exc:
            print(f"[WARN] Skipping unreadable audio {base_name}: {exc}")
            continue

        audio_16k = resample_to_16k(audio_raw, orig_sr)
        audio_bp = apply_bandpass_filter(audio_16k)

        with open(txt_path, "r", encoding="utf-8") as fh:
            for line in fh:
                parts = line.strip().split()
                if len(parts) < 4:
                    continue
                start_s, end_s = float(parts[0]), float(parts[1])
                has_crackle = int(float(parts[2]))
                has_wheeze = int(float(parts[3]))

                if has_crackle == 0 and has_wheeze == 0:
                    label = 0
                elif has_wheeze == 1 and has_crackle == 0:
                    label = 1
                elif has_crackle == 1 and has_wheeze == 0:
                    label = 2
                else:
                    if mixed_policy == "skip":
                        skipped_mixed += 1
                        continue
                    elif mixed_policy == "wheeze_priority":
                        label = 1
                    else:
                        label = 2

                i0 = max(0, int(start_s * SAMPLE_RATE))
                i1 = min(len(audio_bp), int(end_s * SAMPLE_RATE))
                if i1 - i0 < int(0.4 * SAMPLE_RATE):
                    continue

                cycle_audio = pad_or_crop_window(audio_bp[i0:i1], TARGET_SAMPLES)
                windows.append(cycle_audio)
                labels.append(label)
                groups.append(patient_id)

    if not windows:
        return np.empty((0, TARGET_SAMPLES), dtype=np.float32), np.empty((0,), dtype=np.int32), np.empty((0,), dtype=object)

    print(f"[ICBHI] Loaded {len(windows)} respiratory cycles from {len(wav_files)} files (skipped mixed: {skipped_mixed}).")
    return np.stack(windows), np.array(labels, dtype=np.int32), np.array(groups, dtype=object)


def generate_synthetic_training_dataset(
    samples_per_class: int = 180,
    seed: int = 42,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Generates a randomized synthetic respiratory cycle dataset so the Colab
    pipeline can be tested and exported even before ICBHI 2017 is downloaded.
    """
    rng = np.random.default_rng(seed)
    t = np.arange(TARGET_SAMPLES, dtype=np.float32) / SAMPLE_RATE
    sos_vesicular = signal.butter(2, [120.0, 460.0], btype="bandpass", fs=SAMPLE_RATE, output="sos")

    windows: List[np.ndarray] = []
    labels: List[int] = []
    groups: List[str] = []

    for cls_idx in range(3):
        for n in range(samples_per_class):
            patient_id = f"SYN_{n % 30:02d}"
            breath_freq = rng.uniform(0.22, 0.35)
            phase_offset = rng.uniform(0.0, 2.0 * np.pi)
            env = np.clip(np.sin(2.0 * np.pi * breath_freq * t + phase_offset), 0.0, 1.0) ** 1.2

            # Baseline vesicular breath airflow + low-freq cardiac thump
            white = rng.normal(0.0, 1.0, size=TARGET_SAMPLES).astype(np.float32)
            vesicular = signal.sosfilt(sos_vesicular, white).astype(np.float32)
            sig = vesicular * (0.05 + 0.70 * env) + rng.normal(0.0, 0.015, size=TARGET_SAMPLES).astype(np.float32)

            if cls_idx == 1:
                # Continuous musical turbulence (wheeze signature)
                f_base = rng.uniform(280.0, 780.0)
                glide = rng.uniform(15.0, 65.0)
                inst_freq = f_base + glide * np.sin(2.0 * np.pi * rng.uniform(0.4, 1.1) * t)
                phase = 2.0 * np.pi * np.cumsum(inst_freq) / SAMPLE_RATE
                w_env = np.clip(env - 0.15, 0.0, 1.0)
                amp1 = rng.uniform(0.25, 0.55)
                amp2 = rng.uniform(0.08, 0.25)
                sig += w_env * (amp1 * np.sin(phase) + amp2 * np.sin(2.0 * phase + 0.5))

            elif cls_idx == 2:
                # Discontinuous explosive turbulence (crackle signature)
                num_crackles = int(rng.integers(12, 30))
                burst_times = rng.uniform(0.15, WINDOW_SECONDS - 0.15, size=num_crackles)
                for t0 in burst_times:
                    idx0 = int(t0 * SAMPLE_RATE)
                    dur = int(0.026 * SAMPLE_RATE)
                    idx1 = min(TARGET_SAMPLES, idx0 + dur)
                    dt = np.arange(idx1 - idx0, dtype=np.float32) / SAMPLE_RATE
                    fc = rng.uniform(550.0, 1650.0)
                    tau = rng.uniform(0.0022, 0.0052)
                    amp = rng.uniform(0.35, 0.80)
                    sig[idx0:idx1] += amp * np.exp(-dt / tau) * np.sin(2.0 * np.pi * fc * dt)

            sig = apply_bandpass_filter(sig)
            peak = float(np.max(np.abs(sig)) + 1e-9)
            sig = (sig / peak * rng.uniform(0.65, 0.92)).astype(np.float32)
            windows.append(sig)
            labels.append(cls_idx)
            groups.append(patient_id)

    print(f"[SYNTHETIC] Generated {len(windows)} synthetic 4s windows ({samples_per_class}/class).")
    return np.stack(windows), np.array(labels, dtype=np.int32), np.array(groups, dtype=object)


# ---------------------------------------------------------------------------
# Augmentation & tf.data Pipeline
# ---------------------------------------------------------------------------
def augment_audio_window(audio: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    """Applies acoustic-safe waveform augmentations prior to Mel extraction."""
    # Random circular time shift up to +/- 0.4s
    shift = int(rng.integers(-int(0.4 * SAMPLE_RATE), int(0.4 * SAMPLE_RATE) + 1))
    aug = np.roll(audio, shift)
    # Mild sensor noise
    noise_std = rng.uniform(0.0, 0.012)
    if noise_std > 0:
        aug = aug + rng.normal(0.0, noise_std, size=aug.shape).astype(np.float32)
    return aug


def compute_spectrogram_dataset(
    audio_windows: np.ndarray,
    augment: bool = False,
    seed: int = 123,
) -> np.ndarray:
    rng = np.random.default_rng(seed)
    specs = np.empty((len(audio_windows), N_MELS, EXPECTED_FRAMES, 1), dtype=np.float32)
    for i, w in enumerate(audio_windows):
        sample = augment_audio_window(w, rng) if augment else w
        specs[i] = extract_log_mel_spectrogram(sample, normalize=True)
    return specs


# ---------------------------------------------------------------------------
# Lightweight 2D-CNN Architecture (TF.js & TFLite Friendly)
# ---------------------------------------------------------------------------
def build_nad_vayu_cnn(num_classes: int = 3) -> keras.Model:
    inputs = keras.Input(shape=(N_MELS, EXPECTED_FRAMES, 1), name="log_mel_input")

    x = layers.Conv2D(16, (3, 3), padding="same", use_bias=False)(inputs)
    x = layers.BatchNormalization()(x)
    x = layers.ReLU()(x)
    x = layers.MaxPooling2D((2, 2))(x)

    x = layers.Conv2D(32, (3, 3), padding="same", use_bias=False)(x)
    x = layers.BatchNormalization()(x)
    x = layers.ReLU()(x)
    x = layers.MaxPooling2D((2, 2))(x)
    x = layers.Dropout(0.15)(x)

    x = layers.Conv2D(48, (3, 3), padding="same", use_bias=False)(x)
    x = layers.BatchNormalization()(x)
    x = layers.ReLU()(x)
    x = layers.MaxPooling2D((2, 2))(x)
    x = layers.Dropout(0.20)(x)

    x = layers.Conv2D(64, (3, 3), padding="same", use_bias=False)(x)
    x = layers.BatchNormalization()(x)
    x = layers.ReLU()(x)
    x = layers.GlobalAveragePooling2D()(x)

    x = layers.Dropout(0.30)(x)
    x = layers.Dense(64, activation="relu")(x)
    outputs = layers.Dense(num_classes, activation="softmax", name="acoustic_class_probs")(x)

    model = keras.Model(inputs=inputs, outputs=outputs, name="nad_vayu_2dcnn")
    return model


# ---------------------------------------------------------------------------
# Export & Visualization Utilities
# ---------------------------------------------------------------------------
def export_artifacts(
    model: keras.Model,
    output_dir: str,
    val_metrics: Dict[str, float],
) -> None:
    os.makedirs(output_dir, exist_ok=True)

    # 1. Keras format
    keras_path = os.path.join(output_dir, "nad_vayu_model.keras")
    model.save(keras_path)
    print(f"[EXPORT] Saved Keras model -> {keras_path}")

    # 2. TFLite (dynamic-range quantized for mobile/edge)
    converter = tf.lite.TFLiteConverter.from_keras_model(model)
    converter.optimizations = [tf.lite.Optimize.DEFAULT]
    tflite_bytes = converter.convert()
    tflite_path = os.path.join(output_dir, "nad_vayu_model.tflite")
    with open(tflite_path, "wb") as fh:
        fh.write(tflite_bytes)
    print(f"[EXPORT] Saved TFLite model ({len(tflite_bytes) / 1024:.1f} KB) -> {tflite_path}")

    # 3. TensorFlow.js LayersModel (model.json + binary .bin shards)
    tfjs_dir = os.path.join(output_dir, "tfjs_model")
    os.makedirs(tfjs_dir, exist_ok=True)
    exported_tfjs = False
    try:
        import tensorflowjs as tfjs
        tfjs.converters.save_keras_model(model, tfjs_dir)
        exported_tfjs = True
    except Exception as exc:
        print(f"[WARN] Python tensorflowjs API failed ({exc}); trying CLI converter...")
        h5_temp = os.path.join(output_dir, "_temp_nad_vayu.h5")
        model.save(h5_temp)
        cmd = [
            sys.executable,
            "-m",
            "tensorflowjs.converters.converter",
            "--input_format=keras",
            h5_temp,
            tfjs_dir,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if os.path.exists(h5_temp):
            os.remove(h5_temp)
        if res.returncode == 0:
            exported_tfjs = True
        else:
            print(f"[ERROR] TF.js conversion failed: {res.stderr}")

    if exported_tfjs:
        print(f"[EXPORT] Saved TensorFlow.js model -> {tfjs_dir}")

    # 4. Metadata manifest consumed by /mobile_app/app.js
    metadata = {
        "model_name": "NAD-VAYU 2D-CNN",
        "version": "1.0.0",
        "sample_rate": SAMPLE_RATE,
        "window_seconds": WINDOW_SECONDS,
        "target_samples": TARGET_SAMPLES,
        "bandpass_hz": [FILTER_LOW_HZ, FILTER_HIGH_HZ],
        "bandpass_order": FILTER_ORDER,
        "n_fft": N_FFT,
        "hop_length": HOP_LENGTH,
        "n_mels": N_MELS,
        "mel_fmin_hz": F_MIN,
        "mel_fmax_hz": F_MAX,
        "expected_frames": EXPECTED_FRAMES,
        "input_shape": [None, N_MELS, EXPECTED_FRAMES, 1],
        "classes": CLASS_LABELS,
        "validation_metrics": val_metrics,
    }
    meta_path = os.path.join(tfjs_dir, "metadata.json")
    with open(meta_path, "w", encoding="utf-8") as fh:
        json.dump(metadata, fh, indent=2)
    print(f"[EXPORT] Saved preprocessing metadata -> {meta_path}")


def save_training_plots(
    history: keras.callbacks.History,
    y_true: np.ndarray,
    y_pred: np.ndarray,
    output_dir: str,
) -> None:
    fig, axes = plt.subplots(1, 2, figsize=(11, 4))
    axes[0].plot(history.history.get("accuracy", []), label="Train Acc")
    axes[0].plot(history.history.get("val_accuracy", []), label="Val Acc")
    axes[0].set_title("NAD-VAYU Accuracy")
    axes[0].set_xlabel("Epoch")
    axes[0].set_ylabel("Accuracy")
    axes[0].legend()
    axes[0].grid(alpha=0.3)

    axes[1].plot(history.history.get("loss", []), label="Train Loss")
    axes[1].plot(history.history.get("val_loss", []), label="Val Loss")
    axes[1].set_title("NAD-VAYU Loss")
    axes[1].set_xlabel("Epoch")
    axes[1].set_ylabel("Loss")
    axes[1].legend()
    axes[1].grid(alpha=0.3)

    plt.tight_layout()
    plt.savefig(os.path.join(output_dir, "training_curves.png"), dpi=150)
    plt.close(fig)

    cm = confusion_matrix(y_true, y_pred, labels=[0, 1, 2])
    fig_cm, ax = plt.subplots(figsize=(6.5, 5.5))
    im = ax.imshow(cm, cmap="Teal" if "Teal" in plt.colormaps() else "Blues")
    short_names = ["Normal\nVesicular", "Musical\n(Wheeze)", "Explosive\n(Crackle)"]
    ax.set_xticks([0, 1, 2])
    ax.set_xticklabels(short_names)
    ax.set_yticks([0, 1, 2])
    ax.set_yticklabels(short_names)
    ax.set_xlabel("Predicted Acoustic Pattern")
    ax.set_ylabel("Reference Annotation")
    ax.set_title("NAD-VAYU Validation Confusion Matrix")
    for i in range(3):
        for j in range(3):
            ax.text(j, i, str(cm[i, j]), ha="center", va="center", color="black", fontsize=12, fontweight="bold")
    fig_cm.colorbar(im, ax=ax)
    plt.tight_layout()
    plt.savefig(os.path.join(output_dir, "confusion_matrix.png"), dpi=150)
    plt.close(fig_cm)


# ---------------------------------------------------------------------------
# Main Training Orchestration
# ---------------------------------------------------------------------------
def split_train_val(
    X_audio: np.ndarray,
    y: np.ndarray,
    groups: np.ndarray,
) -> Tuple[np.ndarray, np.ndarray]:
    unique_groups = np.unique(groups)
    if len(unique_groups) >= 5:
        sgkf = StratifiedGroupKFold(n_splits=5)
        train_idx, val_idx = next(sgkf.split(X_audio, y, groups))
        return train_idx, val_idx
    sss = StratifiedShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_idx, val_idx = next(sss.split(X_audio, y))
    return train_idx, val_idx


def main() -> None:
    parser = argparse.ArgumentParser(description="Train NAD-VAYU 2D-CNN on ICBHI 2017 or synthetic data.")
    parser.add_argument("--data_dir", type=str, default="./ICBHI_final_database", help="Path to ICBHI 2017 .wav + .txt files.")
    parser.add_argument("--output_dir", type=str, default="./artifacts", help="Directory to export TFLite & TF.js models.")
    parser.add_argument("--epochs", type=int, default=35)
    parser.add_argument("--batch_size", type=int, default=32)
    parser.add_argument("--mixed_policy", type=str, default="skip", choices=["skip", "wheeze_priority", "crackle_priority"])
    parser.add_argument(
        "--synthetic_fallback",
        action="store_true",
        help="Generate synthetic respiratory cycles if --data_dir has no ICBHI files.",
    )
    parser.add_argument("--synthetic_per_class", type=int, default=180)
    args = parser.parse_args()

    tf.keras.utils.set_random_seed(42)

    X_audio, y, groups = load_icbhi_dataset(args.data_dir, mixed_policy=args.mixed_policy)
    if len(X_audio) == 0:
        if args.synthetic_fallback:
            print(f"[INFO] No ICBHI files found in '{args.data_dir}'. Using synthetic dataset fallback.")
            X_audio, y, groups = generate_synthetic_training_dataset(samples_per_class=args.synthetic_per_class)
        else:
            raise FileNotFoundError(
                f"No ICBHI .wav/.txt pairs found in '{args.data_dir}'. "
                "Download the ICBHI 2017 database or pass --synthetic_fallback to test the pipeline."
            )

    train_idx, val_idx = split_train_val(X_audio, y, groups)
    print(f"[SPLIT] Train cycles: {len(train_idx)} | Val cycles: {len(val_idx)}")

    # Compute spectrograms (augmented copy + clean copy for training)
    X_train_clean = compute_spectrogram_dataset(X_audio[train_idx], augment=False)
    X_train_aug = compute_spectrogram_dataset(X_audio[train_idx], augment=True, seed=99)
    X_train = np.concatenate([X_train_clean, X_train_aug], axis=0)
    y_train = np.concatenate([y[train_idx], y[train_idx]], axis=0)

    X_val = compute_spectrogram_dataset(X_audio[val_idx], augment=False)
    y_val = y[val_idx]

    classes_present = np.unique(y_train)
    weights = compute_class_weight(class_weight="balanced", classes=classes_present, y=y_train)
    class_weight_dict = {int(c): float(w) for c, w in zip(classes_present, weights)}
    print(f"[WEIGHTS] Balanced class weights: {class_weight_dict}")

    model = build_nad_vayu_cnn(num_classes=3)
    model.summary()

    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )

    callbacks = [
        keras.callbacks.ReduceLROnPlateau(monitor="val_loss", factor=0.5, patience=4, min_lr=1e-5, verbose=1),
        keras.callbacks.EarlyStopping(monitor="val_loss", patience=9, restore_best_weights=True, verbose=1),
    ]

    history = model.fit(
        X_train,
        y_train,
        validation_data=(X_val, y_val),
        epochs=args.epochs,
        batch_size=args.batch_size,
        class_weight=class_weight_dict,
        callbacks=callbacks,
        shuffle=True,
    )

    val_probs = model.predict(X_val, batch_size=args.batch_size)
    y_pred = np.argmax(val_probs, axis=1)
    val_loss, val_acc = model.evaluate(X_val, y_val, verbose=0)

    print("\n=== Validation Acoustic Classification Report ===")
    print(classification_report(y_val, y_pred, target_names=CLASS_LABELS, digits=4, zero_division=0))

    os.makedirs(args.output_dir, exist_ok=True)
    save_training_plots(history, y_val, y_pred, args.output_dir)
    export_artifacts(
        model,
        args.output_dir,
        val_metrics={"val_loss": float(val_loss), "val_accuracy": float(val_acc)},
    )
    print("\n[DONE] Copy '<output_dir>/tfjs_model/*' into '/mobile_app/model/' for offline mobile inference.")


if __name__ == "__main__":
    main()
