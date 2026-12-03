"""
NAD-VAYU: Synthetic Respiratory Acoustic Demo Generator
=======================================================
Generates three 5-second, 16 kHz, 16-bit mono PCM .wav files representing
objective acoustic airflow signatures (zero disease labels):
  1. demo_normal.wav  -> Normal Vesicular Airflow
  2. demo_wheeze.wav  -> Continuous Musical Turbulence (Wheeze Signature)
  3. demo_crackle.wav -> Discontinuous Explosive Turbulence (Crackle Signature)

Pure Python standard library implementation (no NumPy/SciPy required) so it
runs identically in Google Colab, desktop Python, or Android Termux.
"""

import argparse
import math
import os
import random
import struct
import wave

SAMPLE_RATE = 16000
DURATION_SEC = 5.0
NUM_SAMPLES = int(SAMPLE_RATE * DURATION_SEC)


def _clamp_int16(value: float) -> int:
    scaled = int(max(-1.0, min(1.0, value)) * 32767.0)
    return max(-32768, min(32767, scaled))


def _write_wav(filepath: str, samples: list[float], sample_rate: int = SAMPLE_RATE) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(filepath)), exist_ok=True)
    with wave.open(filepath, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray(len(samples) * 2)
        for idx, sample in enumerate(samples):
            struct.pack_into("<h", frames, idx * 2, _clamp_int16(sample))
        wf.writeframes(bytes(frames))


def _normalize_peak(samples: list[float], target_peak: float = 0.82) -> list[float]:
    peak = max((abs(s) for s in samples), default=1e-9)
    if peak < 1e-9:
        return samples
    gain = target_peak / peak
    return [s * gain for s in samples]


def _breath_envelope(t: float) -> tuple[float, float, float]:
    """
    Returns (total_env, insp_env, exp_env) for a ~3.6s breath cycle (16.7 BPM).
    Inspiration: 0.0..1.35s, Expiration: 1.35..3.15s, Pause: 3.15..3.6s.
    """
    cycle = 3.6
    phase = t % cycle
    insp = 0.0
    exp = 0.0
    if phase < 1.35:
        u = phase / 1.35
        insp = math.sin(math.pi * u) ** 1.3
    elif phase < 3.15:
        u = (phase - 1.35) / 1.80
        exp = 0.72 * (math.sin(math.pi * u) ** 1.6)
    total = max(insp, exp)
    return total, insp, exp


def _generate_vesicular_base(rng: random.Random) -> list[float]:
    """
    Synthesizes realistic baseline vesicular breath airflow (130-450 Hz)
    plus low-frequency cardiac lub-dub interference (<80 Hz) to verify
    the 100 Hz high-pass cutoff in the DSP pipeline.
    """
    samples = [0.0] * NUM_SAMPLES
    # Two cascaded 1-pole lowpass states + 1-pole highpass for shaped airflow noise
    lp1 = 0.0
    lp2 = 0.0
    hp_prev_x = 0.0
    hp_prev_y = 0.0
    alpha_lp = 0.14   # ~380 Hz rolloff at 16 kHz
    alpha_hp = 0.96   # ~100 Hz gentle rolloff

    # Subtle 72 BPM cardiac S1/S2 thumps (~60 Hz)
    beat_period = 60.0 / 72.0

    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        env, _, _ = _breath_envelope(t)

        white = rng.gauss(0.0, 1.0)
        lp1 = lp1 + alpha_lp * (white - lp1)
        lp2 = lp2 + alpha_lp * (lp1 - lp2)
        hp = alpha_hp * (hp_prev_y + lp2 - hp_prev_x)
        hp_prev_x = lp2
        hp_prev_y = hp

        # Modulated vesicular airflow + tiny ambient sensor floor
        airflow = hp * (0.04 + 0.65 * env) + rng.gauss(0.0, 0.004)

        # Low-frequency cardiac lub (t_b = 0.0) and dub (t_b = 0.28)
        tb = t % beat_period
        cardiac = 0.0
        if tb < 0.09:
            cardiac = 0.14 * math.exp(-tb / 0.025) * math.sin(2.0 * math.pi * 58.0 * tb)
        elif 0.28 <= tb < 0.36:
            dt = tb - 0.28
            cardiac = 0.10 * math.exp(-dt / 0.022) * math.sin(2.0 * math.pi * 68.0 * dt)

        samples[i] = airflow + cardiac

    return samples


def generate_normal(seed: int = 101) -> list[float]:
    rng = random.Random(seed)
    base = _generate_vesicular_base(rng)
    return _normalize_peak(base, target_peak=0.72)


def generate_wheeze(seed: int = 202) -> list[float]:
    """
    Continuous Musical Turbulence (Wheeze Signature):
    Sustained harmonic/sinusoidal oscillations (380-950 Hz) during expiratory
    phases (>400 ms duration) with realistic pitch glide and harmonic overtone.
    """
    rng = random.Random(seed)
    samples = _generate_vesicular_base(rng)

    phase_f1 = 0.0
    phase_f2 = 0.0
    phase_f3 = 0.0

    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        _, _, exp_env = _breath_envelope(t)

        # Active continuous wheeze during expiration when exp_env > 0.18
        wheeze_gate = max(0.0, (exp_env - 0.15) / 0.57)
        wheeze_env = wheeze_gate ** 0.85

        # Gentle physiological pitch glide as airway caliber varies over expiration
        f1 = 425.0 + 38.0 * math.sin(2.0 * math.pi * 0.85 * t)
        f2 = 2.0 * f1                    # Harmonic overtone (~850 Hz)
        f3 = 615.0 + 22.0 * math.cos(2.0 * math.pi * 0.65 * t)  # Polyphonic component

        phase_f1 += 2.0 * math.pi * f1 / SAMPLE_RATE
        phase_f2 += 2.0 * math.pi * f2 / SAMPLE_RATE
        phase_f3 += 2.0 * math.pi * f3 / SAMPLE_RATE

        musical = wheeze_env * (
            0.34 * math.sin(phase_f1)
            + 0.15 * math.sin(phase_f2 + 0.4)
            + 0.12 * math.sin(phase_f3 + 1.1)
        )
        samples[i] = samples[i] * 0.75 + musical

    return _normalize_peak(samples, target_peak=0.85)


def generate_crackle(seed: int = 303) -> list[float]:
    """
    Discontinuous Explosive Turbulence (Crackle Signature):
    Short damped-sinusoid acoustic bursts (2-10 ms decay, 650-1550 Hz)
    clustered during mid-to-late inspiration and early expiration.
    """
    rng = random.Random(seed)
    samples = _generate_vesicular_base(rng)

    # Place crackle impulse clusters inside inspiratory windows (0.35..1.25s and 3.90..4.80s)
    impulse_times: list[float] = []
    for window_start, window_end, count in [
        (0.32, 1.28, 12),
        (1.42, 2.05, 5),
        (3.88, 4.82, 11),
    ]:
        for _ in range(count):
            impulse_times.append(rng.uniform(window_start, window_end))
    impulse_times.sort()

    for t0 in impulse_times:
        start_idx = int(t0 * SAMPLE_RATE)
        freq = rng.uniform(680.0, 1520.0)
        tau = rng.uniform(0.0024, 0.0046)  # Explosive <15 ms duration
        amp = rng.uniform(0.32, 0.58)
        dur_samples = int(0.028 * SAMPLE_RATE)

        for k in range(dur_samples):
            idx = start_idx + k
            if idx >= NUM_SAMPLES:
                break
            dt = k / SAMPLE_RATE
            # Rapidly rising edge + exponential damped oscillation
            attack = 1.0 - math.exp(-dt / 0.00035)
            burst = amp * attack * math.exp(-dt / tau) * math.sin(2.0 * math.pi * freq * dt)
            samples[idx] += burst

    return _normalize_peak(samples, target_peak=0.88)


def generate_all(output_dirs: list[str]) -> list[str]:
    generators = {
        "demo_normal.wav": generate_normal,
        "demo_wheeze.wav": generate_wheeze,
        "demo_crackle.wav": generate_crackle,
    }
    written_files: list[str] = []
    for filename, fn in generators.items():
        audio = fn()
        for out_dir in output_dirs:
            path = os.path.join(out_dir, filename)
            _write_wav(path, audio, SAMPLE_RATE)
            written_files.append(path)
    return written_files


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Generate synthetic Nad-Vayu respiratory acoustic demo WAV files."
    )
    parser.add_argument(
        "--out_dir",
        type=str,
        default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "demo_samples"),
        help="Primary output directory for generated .wav files.",
    )
    parser.add_argument(
        "--sync_mobile",
        action="store_true",
        help="Also copy generated .wav files into ../mobile_app/samples/.",
    )
    args = parser.parse_args()

    out_dirs = [args.out_dir]
    if args.sync_mobile:
        mobile_samples = os.path.abspath(
            os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "mobile_app", "samples")
        )
        out_dirs.append(mobile_samples)

    paths = generate_all(out_dirs)
    print(f"Generated {len(paths)} demo WAV files ({DURATION_SEC:.1f}s @ {SAMPLE_RATE} Hz):")
    for p in paths:
        print(f"  - {p}")


if __name__ == "__main__":
    main()
