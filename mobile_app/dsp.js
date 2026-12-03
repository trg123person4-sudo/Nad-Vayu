/**
 * NAD-VAYU: Client-Side Digital Signal Processing (DSP) Engine
 * ============================================================
 * Implements exact browser-side preprocessing matching /training_pipeline/train_nad_vayu.py:
 *   1. WAV file parsing & 16-bit PCM WAV encoding
 *   2. Anti-aliased downsampling to 16,000 Hz
 *   3. Real-time Biquad Bandpass Filter (100 Hz - 2000 Hz) + 5th-order Butterworth SOS filtfilt
 *   4. Radix-2 512-point FFT + 64-bin HTK Log-Mel Spectrogram (100 - 2000 Hz, hop 256)
 *   5. Acoustic Telemetry & Calibration / Heuristic Spectral Classifier
 */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.NadVayuDSP = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const CONFIG = Object.freeze({
    SAMPLE_RATE: 16000,
    RECORD_SECONDS: 10.0,
    WINDOW_SECONDS: 4.0,
    TARGET_SAMPLES: 64000,
    FILTER_ORDER: 5,
    FILTER_LOW_HZ: 100.0,
    FILTER_HIGH_HZ: 2000.0,
    N_FFT: 512,
    HOP_LENGTH: 256,
    N_MELS: 64,
    F_MIN: 100.0,
    F_MAX: 2000.0,
    EXPECTED_FRAMES: 249, // (64000 - 512) / 256 + 1
    CLASS_LABELS: [
      "Normal Vesicular Airflow",
      "Continuous Musical Turbulence (Wheeze Signature)",
      "Discontinuous Explosive Turbulence (Crackle Signature)",
    ],
  });

  // ---------------------------------------------------------------------------
  // 1. Real-Time Biquad Filter (Audio EQ Cookbook)
  // ---------------------------------------------------------------------------
  class BiquadFilter {
    constructor(b0, b1, b2, a1, a2) {
      this.b0 = b0;
      this.b1 = b1;
      this.b2 = b2;
      this.a1 = a1;
      this.a2 = a2;
      this.z1 = 0.0;
      this.z2 = 0.0;
    }

    reset() {
      this.z1 = 0.0;
      this.z2 = 0.0;
    }

    processSample(x) {
      const y = this.b0 * x + this.z1;
      this.z1 = this.b1 * x - this.a1 * y + this.z2;
      this.z2 = this.b2 * x - this.a2 * y;
      return y;
    }

    processBuffer(input, output) {
      const out = output || new Float32Array(input.length);
      for (let i = 0; i < input.length; i++) {
        out[i] = this.processSample(input[i]);
      }
      return out;
    }

    static createLowpass(freqHz, sampleRate, q = Math.SQRT1_2) {
      const w0 = (2.0 * Math.PI * freqHz) / sampleRate;
      const cosW0 = Math.cos(w0);
      const alpha = Math.sin(w0) / (2.0 * q);
      const a0 = 1.0 + alpha;
      return new BiquadFilter(
        ((1.0 - cosW0) / 2.0) / a0,
        (1.0 - cosW0) / a0,
        ((1.0 - cosW0) / 2.0) / a0,
        (-2.0 * cosW0) / a0,
        (1.0 - alpha) / a0
      );
    }

    static createHighpass(freqHz, sampleRate, q = Math.SQRT1_2) {
      const w0 = (2.0 * Math.PI * freqHz) / sampleRate;
      const cosW0 = Math.cos(w0);
      const alpha = Math.sin(w0) / (2.0 * q);
      const a0 = 1.0 + alpha;
      return new BiquadFilter(
        ((1.0 + cosW0) / 2.0) / a0,
        -(1.0 + cosW0) / a0,
        ((1.0 + cosW0) / 2.0) / a0,
        (-2.0 * cosW0) / a0,
        (1.0 - alpha) / a0
      );
    }
  }

  /**
   * Real-time cascaded Biquad Bandpass Filter (100 Hz - 2000 Hz) for live
   * microphone oscilloscope visualization at any device sampleRate (44.1k / 48k / 16k).
   */
  class BandpassBiquadChain {
    constructor(sampleRate, lowHz = CONFIG.FILTER_LOW_HZ, highHz = CONFIG.FILTER_HIGH_HZ) {
      // 4th-order Linkwitz-Riley / Butterworth-Q cascade (2 HPF + 2 LPF biquads)
      const q1 = 0.5411961;
      const q2 = 1.3065630;
      const clampedHigh = Math.min(highHz, sampleRate * 0.45);
      this.stages = [
        BiquadFilter.createHighpass(lowHz, sampleRate, q1),
        BiquadFilter.createHighpass(lowHz, sampleRate, q2),
        BiquadFilter.createLowpass(clampedHigh, sampleRate, q1),
        BiquadFilter.createLowpass(clampedHigh, sampleRate, q2),
      ];
    }

    reset() {
      for (const st of this.stages) st.reset();
    }

    processBlock(input) {
      let buf = new Float32Array(input);
      for (const st of this.stages) {
        st.processBuffer(buf, buf);
      }
      return buf;
    }
  }

  // ---------------------------------------------------------------------------
  // 2. Exact 5th-Order Butterworth Bandpass SOS (100 Hz - 2000 Hz @ 16 kHz)
  // ---------------------------------------------------------------------------
  function complexMul(a, b) {
    return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
  }

  function complexDiv(a, b) {
    const denom = b.re * b.re + b.im * b.im;
    return {
      re: (a.re * b.re + a.im * b.im) / denom,
      im: (a.im * b.re - a.re * b.im) / denom,
    };
  }

  function complexSqrt(z) {
    const r = Math.hypot(z.re, z.im);
    const theta = Math.atan2(z.im, z.re) * 0.5;
    const sr = Math.sqrt(r);
    return { re: sr * Math.cos(theta), im: sr * Math.sin(theta) };
  }

  /**
   * Designs Nth-order Butterworth digital bandpass Second-Order Sections (SOS)
   * using bilinear transform of analog LP->BP pole mapping.
   */
  function designButterworthBandpassSOS(order, lowHz, highHz, sampleRate) {
    const fs2 = 2.0 * sampleRate;
    const waLow = fs2 * Math.tan((Math.PI * lowHz) / sampleRate);
    const waHigh = fs2 * Math.tan((Math.PI * highHz) / sampleRate);
    const w0Sq = waLow * waHigh;
    const bw = waHigh - waLow;

    // Analog LP prototype poles: p_k = exp(j * pi * (2k + order + 1) / (2 * order))
    const zPoles = [];
    for (let k = 0; k < order; k++) {
      const angle = (Math.PI * (2 * k + order + 1)) / (2 * order);
      const pLp = { re: Math.cos(angle), im: Math.sin(angle) };
      // Transform to BP poles: s = 0.5 * (bw * pLp +/- sqrt((bw*pLp)^2 - 4*w0Sq))
      const bP = { re: bw * pLp.re, im: bw * pLp.im };
      const bP2 = complexMul(bP, bP);
      const disc = complexSqrt({ re: bP2.re - 4.0 * w0Sq, im: bP2.im });
      const s1 = { re: 0.5 * (bP.re + disc.re), im: 0.5 * (bP.im + disc.im) };
      const s2 = { re: 0.5 * (bP.re - disc.re), im: 0.5 * (bP.im - disc.im) };

      for (const s of [s1, s2]) {
        // Bilinear transform: z = (2*fs + s) / (2*fs - s)
        const num = { re: fs2 + s.re, im: s.im };
        const den = { re: fs2 - s.re, im: -s.im };
        zPoles.push(complexDiv(num, den));
      }
    }

    // Group poles: complex poles with im > 1e-6 each represent one conjugate pair
    // (since the analog Butterworth prototype is strictly conjugate-symmetric).
    const sections = [];
    const realPoles = [];

    for (let i = 0; i < zPoles.length; i++) {
      const p = zPoles[i];
      if (Math.abs(p.im) <= 1e-6) {
        realPoles.push(p.re);
      } else if (p.im > 1e-6) {
        // Zeros at z = +1 and z = -1 -> (1 - z^-2)
        sections.push(new BiquadFilter(1.0, 0.0, -1.0, -2.0 * p.re, p.re * p.re + p.im * p.im));
      }
    }

    // Pair real poles into second-order sections
    for (let i = 0; i < realPoles.length; i += 2) {
      const p1 = realPoles[i];
      if (i + 1 < realPoles.length) {
        const p2 = realPoles[i + 1];
        sections.push(new BiquadFilter(1.0, 0.0, -1.0, -(p1 + p2), p1 * p2));
      } else {
        sections.push(new BiquadFilter(1.0, 0.0, -1.0, -p1, 0.0));
      }
    }

    // Normalize overall passband gain at geometric center frequency w_center
    const fCenter = Math.sqrt(lowHz * highHz);
    const wCenter = (2.0 * Math.PI * fCenter) / sampleRate;
    const zc = { re: Math.cos(wCenter), im: Math.sin(wCenter) };
    const zcInv = { re: zc.re, im: -zc.im };
    const zcInv2 = complexMul(zcInv, zcInv);

    let totalMag = 1.0;
    for (const sec of sections) {
      // H(z) = (1 - z^-2) / (1 + a1*z^-1 + a2*z^-2)
      const num = { re: 1.0 - zcInv2.re, im: -zcInv2.im };
      const den = {
        re: 1.0 + sec.a1 * zcInv.re + sec.a2 * zcInv2.re,
        im: sec.a1 * zcInv.im + sec.a2 * zcInv2.im,
      };
      const mag = Math.hypot(num.re, num.im) / Math.hypot(den.re, den.im);
      totalMag *= mag;
    }

    // Distribute normalization gain evenly across all sections for numerical stability
    const perStageGain = Math.pow(1.0 / totalMag, 1.0 / sections.length);
    for (const sec of sections) {
      sec.b0 *= perStageGain;
      sec.b1 *= perStageGain;
      sec.b2 *= perStageGain;
    }
    return sections;
  }

  /**
   * Zero-phase forward-backward 5th-order Butterworth Bandpass Filter (100 - 2000 Hz).
   */
  function applyButterworthBandpass(samples, sampleRate = CONFIG.SAMPLE_RATE) {
    const n = samples.length;
    if (n < 32) return new Float32Array(samples);

    const sosForward = designButterworthBandpassSOS(
      CONFIG.FILTER_ORDER,
      CONFIG.FILTER_LOW_HZ,
      Math.min(CONFIG.FILTER_HIGH_HZ, sampleRate * 0.45),
      sampleRate
    );
    const sosBackward = designButterworthBandpassSOS(
      CONFIG.FILTER_ORDER,
      CONFIG.FILTER_LOW_HZ,
      Math.min(CONFIG.FILTER_HIGH_HZ, sampleRate * 0.45),
      sampleRate
    );

    const buf = new Float32Array(samples);
    // Forward pass
    for (const sec of sosForward) {
      sec.processBuffer(buf, buf);
    }
    // Reverse buffer
    buf.reverse();
    // Backward pass (zero phase)
    for (const sec of sosBackward) {
      sec.processBuffer(buf, buf);
    }
    buf.reverse();
    return buf;
  }

  // ---------------------------------------------------------------------------
  // 3. Downsampling to 16,000 Hz with Anti-Aliasing Lowpass
  // ---------------------------------------------------------------------------
  function downsampleTo16k(samples, sourceSampleRate) {
    const targetRate = CONFIG.SAMPLE_RATE;
    if (!sourceSampleRate || sourceSampleRate === targetRate) {
      return new Float32Array(samples);
    }

    let src = new Float32Array(samples);
    if (sourceSampleRate > targetRate) {
      // Anti-aliasing lowpass at 7000 Hz (Nyquist at 16 kHz is 8000 Hz)
      const lpf1 = BiquadFilter.createLowpass(7000.0, sourceSampleRate, 0.5411961);
      const lpf2 = BiquadFilter.createLowpass(7000.0, sourceSampleRate, 1.3065630);
      lpf1.processBuffer(src, src);
      lpf2.processBuffer(src, src);
    }

    const ratio = sourceSampleRate / targetRate;
    const outLen = Math.max(1, Math.floor(src.length / ratio));
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = src[idx];
      const s1 = idx + 1 < src.length ? src[idx + 1] : s0;
      out[i] = s0 + frac * (s1 - s0);
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // 4. Radix-2 Cooley-Tukey 512-Point FFT & HTK Mel Filterbank
  // ---------------------------------------------------------------------------
  const HANN_WINDOW = (() => {
    const w = new Float32Array(CONFIG.N_FFT);
    for (let n = 0; n < CONFIG.N_FFT; n++) {
      w[n] = 0.5 * (1.0 - Math.cos((2.0 * Math.PI * n) / (CONFIG.N_FFT - 1)));
    }
    return w;
  })();

  const FFT_BITREV = (() => {
    const N = CONFIG.N_FFT;
    const bits = Math.log2(N) | 0;
    const rev = new Uint16Array(N);
    for (let i = 0; i < N; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) {
        if ((i >> b) & 1) r |= 1 << (bits - 1 - b);
      }
      rev[i] = r;
    }
    return rev;
  })();

  function computePowerSpectrum512(frame, realBuf, imagBuf, powerOut) {
    const N = CONFIG.N_FFT;
    for (let i = 0; i < N; i++) {
      const j = FFT_BITREV[i];
      realBuf[i] = frame[j] * HANN_WINDOW[j];
      imagBuf[i] = 0.0;
    }

    for (let size = 2; size <= N; size <<= 1) {
      const half = size >> 1;
      const angleStep = (-2.0 * Math.PI) / size;
      const wStepRe = Math.cos(angleStep);
      const wStepIm = Math.sin(angleStep);

      for (let start = 0; start < N; start += size) {
        let wRe = 1.0;
        let wIm = 0.0;
        for (let k = 0; k < half; k++) {
          const i0 = start + k;
          const i1 = i0 + half;
          const tRe = wRe * realBuf[i1] - wIm * imagBuf[i1];
          const tIm = wRe * imagBuf[i1] + wIm * realBuf[i1];
          realBuf[i1] = realBuf[i0] - tRe;
          imagBuf[i1] = imagBuf[i0] - tIm;
          realBuf[i0] += tRe;
          imagBuf[i0] += tIm;
          const nextWRe = wRe * wStepRe - wIm * wStepIm;
          wIm = wRe * wStepIm + wIm * wStepRe;
          wRe = nextWRe;
        }
      }
    }

    const nBins = (N >> 1) + 1;
    for (let k = 0; k < nBins; k++) {
      const re = realBuf[k];
      const im = imagBuf[k];
      powerOut[k] = re * re + im * im;
    }
  }

  function hzToMelHtk(hz) {
    return 2595.0 * Math.log10(1.0 + hz / 700.0);
  }

  function melToHzHtk(mel) {
    return 700.0 * (Math.pow(10.0, mel / 2595.0) - 1.0);
  }

  const MEL_FILTERBANK = (() => {
    const nBins = (CONFIG.N_FFT >> 1) + 1; // 257
    const fftFreqs = new Float64Array(nBins);
    for (let k = 0; k < nBins; k++) {
      fftFreqs[k] = (k * (CONFIG.SAMPLE_RATE / 2.0)) / (nBins - 1);
    }

    const melMin = hzToMelHtk(CONFIG.F_MIN);
    const melMax = hzToMelHtk(CONFIG.F_MAX);
    const hzPoints = new Float64Array(CONFIG.N_MELS + 2);
    for (let i = 0; i < CONFIG.N_MELS + 2; i++) {
      const mel = melMin + ((melMax - melMin) * i) / (CONFIG.N_MELS + 1);
      hzPoints[i] = melToHzHtk(mel);
    }

    const filters = [];
    for (let m = 0; m < CONFIG.N_MELS; m++) {
      const fLeft = hzPoints[m];
      const fCenter = hzPoints[m + 1];
      const fRight = hzPoints[m + 2];
      const row = new Float32Array(nBins);
      let rowSum = 0.0;
      for (let k = 0; k < nBins; k++) {
        const f = fftFreqs[k];
        if (f > fLeft && f < fCenter) {
          row[k] = (f - fLeft) / Math.max(1e-9, fCenter - fLeft);
        } else if (f >= fCenter && f < fRight) {
          row[k] = (fRight - f) / Math.max(1e-9, fRight - fCenter);
        }
        rowSum += row[k];
      }
      if (rowSum === 0.0) {
        let bestK = 0;
        let bestDiff = Infinity;
        for (let k = 0; k < nBins; k++) {
          const d = Math.abs(fftFreqs[k] - fCenter);
          if (d < bestDiff) {
            bestDiff = d;
            bestK = k;
          }
        }
        row[bestK] = 1.0;
      }
      filters.push({ row, hzCenter: fCenter });
    }
    return filters;
  })();

  /**
   * Selects the highest-energy 4.0s (64,000-sample) respiratory window from longer
   * recordings (e.g., 10s-15s) while ignoring 0.4s start/stop tap edges, or
   * symmetrically zero-pads shorter inputs to 4.0s.
   */
  function findPeakWindow4s(samples16k) {
    const target = CONFIG.TARGET_SAMPLES;
    const n = samples16k.length;
    if (n === target) {
      return { window4s: new Float32Array(samples16k), startSample: 0, startSec: 0 };
    }
    if (n < target) {
      const padded = new Float32Array(target);
      const padLeft = Math.floor((target - n) / 2);
      padded.set(samples16k, padLeft);
      return { window4s: padded, startSample: 0, startSec: 0 };
    }

    // Ignore 0.4s tap transients at start/end when recording >= 5.0s
    const margin = n >= CONFIG.SAMPLE_RATE * 5.0 ? Math.floor(CONFIG.SAMPLE_RATE * 0.4) : 0;
    const searchStart = margin;
    const searchEnd = Math.max(searchStart + target, n - margin);
    if (searchEnd - searchStart <= target) {
      const start = Math.floor((n - target) / 2);
      return {
        window4s: samples16k.slice(start, start + target),
        startSample: start,
        startSec: Number((start / CONFIG.SAMPLE_RATE).toFixed(2)),
      };
    }

    // Prefix sum of squared amplitudes for O(N) sliding 4.0s energy search
    const prefixSq = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) {
      const v = samples16k[i];
      prefixSq[i + 1] = prefixSq[i] + v * v;
    }

    const step = Math.floor(CONFIG.SAMPLE_RATE * 0.25); // 0.25s stride
    let bestStart = searchStart;
    let bestEnergy = -1;
    for (let s = searchStart; s + target <= searchEnd; s += step) {
      const energy = prefixSq[s + target] - prefixSq[s];
      if (energy > bestEnergy) {
        bestEnergy = energy;
        bestStart = s;
      }
    }

    return {
      window4s: samples16k.slice(bestStart, bestStart + target),
      startSample: bestStart,
      startSec: Number((bestStart / CONFIG.SAMPLE_RATE).toFixed(2)),
    };
  }

  function extractAnalysisWindow4s(samples16k) {
    return findPeakWindow4s(samples16k).window4s;
  }

  /**
   * Computes the 64x249 Log-Mel Spectrogram and normalized tensor matching Python.
   */
  function computeLogMelSpectrogram(filtered4s) {
    const window4s = extractAnalysisWindow4s(filtered4s);
    const nMels = CONFIG.N_MELS;
    const nFrames = CONFIG.EXPECTED_FRAMES;
    const nBins = (CONFIG.N_FFT >> 1) + 1;

    const realBuf = new Float32Array(CONFIG.N_FFT);
    const imagBuf = new Float32Array(CONFIG.N_FFT);
    const powerBuf = new Float32Array(nBins);

    // Row-major [nMels, nFrames]
    const rawLogMel = new Float32Array(nMels * nFrames);
    const melPowerMatrix = new Float32Array(nMels * nFrames);
    const framePowerSpectra = [];

    let minLog = Infinity;
    let maxLog = -Infinity;
    let sum = 0.0;

    for (let t = 0; t < nFrames; t++) {
      const offset = t * CONFIG.HOP_LENGTH;
      const frameView = window4s.subarray(offset, offset + CONFIG.N_FFT);
      computePowerSpectrum512(frameView, realBuf, imagBuf, powerBuf);

      // Keep compact copy of power spectrum bins 3..64 (93.75 - 2000 Hz) for telemetry
      framePowerSpectra.push(new Float32Array(powerBuf.subarray(0, 68)));

      for (let m = 0; m < nMels; m++) {
        const filter = MEL_FILTERBANK[m].row;
        let energy = 0.0;
        for (let k = 0; k < nBins; k++) {
          if (filter[k] > 0.0) energy += filter[k] * powerBuf[k];
        }
        const logVal = Math.log(energy + 1e-6);
        const idx = m * nFrames + t;
        melPowerMatrix[idx] = energy;
        rawLogMel[idx] = logVal;
        sum += logVal;
        if (logVal < minLog) minLog = logVal;
        if (logVal > maxLog) maxLog = logVal;
      }
    }

    const total = rawLogMel.length;
    const mean = sum / total;
    let varSum = 0.0;
    for (let i = 0; i < total; i++) {
      const d = rawLogMel[i] - mean;
      varSum += d * d;
    }
    const std = Math.sqrt(varSum / total);

    const normalizedTensor = new Float32Array(total);
    const invStd = 1.0 / (std + 1e-6);
    for (let i = 0; i < total; i++) {
      normalizedTensor[i] = (rawLogMel[i] - mean) * invStd;
    }

    return {
      nMels,
      nFrames,
      rawLogMel,
      melPowerMatrix,
      normalizedTensor,
      framePowerSpectra,
      minLog,
      maxLog,
      meanLog: mean,
      stdLog: std,
    };
  }

  // ---------------------------------------------------------------------------
  // 5. Acoustic Telemetry & Calibration / Heuristic Fallback Classifier
  // ---------------------------------------------------------------------------
  function medianOfArray(arr) {
    const sorted = Array.from(arr).sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
  }

  function extractAcousticTelemetry(filtered4s, spec) {
    const n = filtered4s.length;
    let sumSq = 0.0;
    for (let i = 0; i < n; i++) sumSq += filtered4s[i] * filtered4s[i];
    const rms = Math.sqrt(sumSq / n);
    const rmsDb = 20.0 * Math.log10(rms + 1e-9);

    // 1. Spectral Centroid & Peak Frequency over 100 - 2000 Hz
    const nFrames = spec.nFrames;
    const nMels = spec.nMels;
    const frameEnergies = new Float32Array(nFrames);
    const melAvgPower = new Float32Array(nMels);

    for (let t = 0; t < nFrames; t++) {
      let fSum = 0.0;
      for (let m = 0; m < nMels; m++) {
        const p = spec.melPowerMatrix[m * nFrames + t];
        fSum += p;
        melAvgPower[m] += p;
      }
      frameEnergies[t] = fSum;
    }

    let maxFrameE = 0.0;
    for (let t = 0; t < nFrames; t++) {
      if (frameEnergies[t] > maxFrameE) maxFrameE = frameEnergies[t];
    }

    let weightedHz = 0.0;
    let totalP = 0.0;
    let peakMelIdx = 0;
    let peakMelP = -1.0;
    for (let m = 0; m < nMels; m++) {
      const p = melAvgPower[m];
      weightedHz += MEL_FILTERBANK[m].hzCenter * p;
      totalP += p;
      if (p > peakMelP) {
        peakMelP = p;
        peakMelIdx = m;
      }
    }
    const spectralCentroidHz = totalP > 1e-12 ? weightedHz / totalP : 0.0;
    const peakFreqHz = MEL_FILTERBANK[peakMelIdx].hzCenter;

    // 2. Continuous Musical Turbulence (Wheeze Signature) Analysis
    // Measure local narrowband tonal prominence (detrended against +/- 5 Mel bins)
    // in 220 Hz - 1350 Hz (Mel bins ~10..52) so smooth 1/f breath tilt is ignored.
    const activeThreshold = maxFrameE * 0.04;
    let activeCount = 0;
    let tonalFrames = 0;
    let maxRunLength = 0;
    let currentRun = 0;
    let tonalProminenceSum = 0.0;

    for (let t = 0; t < nFrames; t++) {
      if (frameEnergies[t] < activeThreshold) {
        currentRun = 0;
        continue;
      }
      activeCount++;
      let maxLocalPromDb = 0.0;
      for (let m = 10; m <= 52; m++) {
        const centerVal = spec.rawLogMel[m * nFrames + t];
        let neighSum = 0.0;
        let neighCount = 0;
        for (let offset = 3; offset <= 7; offset++) {
          if (m - offset >= 0) {
            neighSum += spec.rawLogMel[(m - offset) * nFrames + t];
            neighCount++;
          }
          if (m + offset < nMels) {
            neighSum += spec.rawLogMel[(m + offset) * nFrames + t];
            neighCount++;
          }
        }
        const localFloor = neighCount > 0 ? neighSum / neighCount : centerVal;
        const promDb = 4.3429448 * (centerVal - localFloor);
        if (promDb > maxLocalPromDb) maxLocalPromDb = promDb;
      }
      tonalProminenceSum += maxLocalPromDb;

      if (maxLocalPromDb >= 13.0) {
        tonalFrames++;
        currentRun++;
        if (currentRun > maxRunLength) maxRunLength = currentRun;
      } else {
        currentRun = 0;
      }
    }

    const wheezeFrameRatio = activeCount > 0 ? tonalFrames / activeCount : 0.0;
    const avgTonalProminenceDb = activeCount > 0 ? tonalProminenceSum / activeCount : 0.0;
    const sustainedRunMs = maxRunLength * ((CONFIG.HOP_LENGTH / CONFIG.SAMPLE_RATE) * 1000.0);

    // 3. Discontinuous Explosive Turbulence (Crackle Signature) Analysis
    // High-pass @ 500 Hz to isolate short crackle transients from smooth vesicular flow
    const hf1 = BiquadFilter.createHighpass(520.0, CONFIG.SAMPLE_RATE, 0.5411961);
    const hf2 = BiquadFilter.createHighpass(520.0, CONFIG.SAMPLE_RATE, 1.3065630);
    const hfSig = new Float32Array(filtered4s);
    hf1.processBuffer(hfSig, hfSig);
    hf2.processBuffer(hfSig, hfSig);

    // Compute excess kurtosis and isolated impulse burst count
    let hfMean = 0.0;
    for (let i = 0; i < hfSig.length; i++) hfMean += hfSig[i];
    hfMean /= hfSig.length;

    let m2 = 0.0;
    let m4 = 0.0;
    const absEnv = new Float32Array(hfSig.length);
    for (let i = 0; i < hfSig.length; i++) {
      const d = hfSig[i] - hfMean;
      const d2 = d * d;
      m2 += d2;
      m4 += d2 * d2;
      absEnv[i] = Math.abs(hfSig[i]);
    }
    const variance = m2 / hfSig.length;
    const excessKurtosis = variance > 1e-12 ? m4 / hfSig.length / (variance * variance) - 3.0 : 0.0;

    // Count impulsive peaks above 5.5x RMS in 520-2000 Hz separated by >= 18 ms
    const hfRms = Math.sqrt(variance);
    const burstThresh = Math.max(1e-5, hfRms * 5.2);
    const refractorySamples = Math.floor(0.018 * CONFIG.SAMPLE_RATE);
    let impulseBursts = 0;
    let lastBurstIdx = -refractorySamples;
    for (let i = 0; i < absEnv.length; i++) {
      if (absEnv[i] > burstThresh && i - lastBurstIdx >= refractorySamples) {
        impulseBursts++;
        lastBurstIdx = i;
      }
    }

    // Also compute high-frequency energy fraction (>550 Hz vs total)
    let hfEnergy = 0.0;
    for (let m = 25; m < nMels; m++) hfEnergy += melAvgPower[m];
    const hfEnergyRatio = totalP > 1e-12 ? hfEnergy / totalP : 0.0;

    // 4. Physics Band Energy Distribution (FFT bin spacing = 16000/512 = 31.25 Hz)
    //    100-300 Hz (Vesicular: bins 3..10), 400-1000 Hz (Harmonic: bins 13..32),
    //    1000-2000 Hz (Transient Impulse: bins 33..64)
    let eVesicular = 0.0;
    let eHarmonic = 0.0;
    let eTransient = 0.0;
    for (let t = 0; t < spec.framePowerSpectra.length; t++) {
      const ps = spec.framePowerSpectra[t];
      for (let k = 3; k <= 10; k++) eVesicular += ps[k];
      for (let k = 13; k <= 32; k++) eHarmonic += ps[k];
      for (let k = 33; k <= 64; k++) eTransient += ps[k];
    }
    const bandEnergy = normalizePhysicsBands(eVesicular, eHarmonic, eTransient);
    const partialTelemetry = {
      rmsDb: Number(rmsDb.toFixed(1)),
      spectralCentroidHz: Math.round(spectralCentroidHz),
      peakFreqHz: Math.round(peakFreqHz),
      avgTonalProminenceDb: Number(avgTonalProminenceDb.toFixed(1)),
      wheezeFrameRatio: Number(wheezeFrameRatio.toFixed(3)),
      sustainedRunMs: Math.round(sustainedRunMs),
      hfExcessKurtosis: Number(excessKurtosis.toFixed(2)),
      impulseBursts,
      hfEnergyRatio: Number(hfEnergyRatio.toFixed(3)),
      bandEnergy,
      isLowSignal: rms < 0.0025,
    };
    partialTelemetry.bandInsight = buildSpectralDominanceInsight(bandEnergy, partialTelemetry);
    return partialTelemetry;
  }

  function normalizePhysicsBands(eVesicular, eHarmonic, eTransient) {
    const eTotal = eVesicular + eHarmonic + eTransient;
    if (eTotal <= 1e-12) {
      return { vesicularPct: 34, harmonicPct: 33, transientPct: 33 };
    }
    const vesicularPct = Math.round((eVesicular / eTotal) * 100.0);
    const harmonicPct = Math.round((eHarmonic / eTotal) * 100.0);
    const transientPct = Math.max(0, 100 - vesicularPct - harmonicPct);
    return { vesicularPct, harmonicPct, transientPct };
  }

  function buildSpectralDominanceInsight(bandEnergy, telemetry) {
    if (telemetry && telemetry.isLowSignal) {
      return "Acoustic input is very quiet; maintain gentle, steady stethoscope contact against the chest wall.";
    }
    const { vesicularPct, harmonicPct, transientPct } = bandEnergy;
    if (transientPct >= 10 && (!telemetry || telemetry.impulseBursts >= 15 || transientPct >= 20)) {
      return "Elevated high-frequency impulse energy in 1000–2000 Hz band, consistent with rapid explosive transients.";
    }
    if (harmonicPct >= 52) {
      return "Elevated harmonic energy in 400–1000 Hz band, matching continuous sinusoidal airway turbulence.";
    }
    if (vesicularPct >= 50) {
      return "Energy concentrated in 100–300 Hz vesicular band, consistent with smooth low-frequency airflow.";
    }
    return "Distributed acoustic energy across 100–1000 Hz bands with moderate mid-band activity.";
  }

  // Reusable scratch buffers for real-time ~20 FPS live band analysis
  const _liveFrame512 = new Float32Array(CONFIG.N_FFT);
  const _liveRe = new Float32Array(CONFIG.N_FFT);
  const _liveIm = new Float32Array(CONFIG.N_FFT);
  const _livePow = new Float32Array((CONFIG.N_FFT >> 1) + 1);

  /**
   * Computes live physics band energy percentages from the latest ~32 ms of
   * filtered audio at arbitrary device sampleRate (48k / 44.1k / 16k).
   */
  function computeLiveBandEnergy(ringBuffer, ringPos, sampleRate) {
    const len = ringBuffer.length;
    const neededSrc = Math.max(CONFIG.N_FFT, Math.round(0.032 * (sampleRate || CONFIG.SAMPLE_RATE)));
    const span = Math.min(len, neededSrc);
    const startOffset = (ringPos - span + len) % len;

    let sumSq = 0.0;
    for (let i = 0; i < CONFIG.N_FFT; i++) {
      const srcFloatIdx = (i / CONFIG.N_FFT) * span;
      const i0 = Math.floor(srcFloatIdx);
      const frac = srcFloatIdx - i0;
      const s0 = ringBuffer[(startOffset + i0) % len];
      const s1 = ringBuffer[(startOffset + Math.min(span - 1, i0 + 1)) % len];
      const val = s0 + frac * (s1 - s0);
      _liveFrame512[i] = val;
      sumSq += val * val;
    }

    const rms = Math.sqrt(sumSq / CONFIG.N_FFT);
    if (rms < 0.0012) {
      const neutral = { vesicularPct: 34, harmonicPct: 33, transientPct: 33 };
      return {
        ...neutral,
        insight: "Listening for breath sounds... Keep stethoscope steady on chest wall.",
        isLowSignal: true,
      };
    }

    computePowerSpectrum512(_liveFrame512, _liveRe, _liveIm, _livePow);
    let eVesicular = 0.0;
    let eHarmonic = 0.0;
    let eTransient = 0.0;
    for (let k = 3; k <= 10; k++) eVesicular += _livePow[k];
    for (let k = 13; k <= 32; k++) eHarmonic += _livePow[k];
    for (let k = 33; k <= 64; k++) eTransient += _livePow[k];

    const bandEnergy = normalizePhysicsBands(eVesicular, eHarmonic, eTransient);
    return {
      ...bandEnergy,
      insight: buildSpectralDominanceInsight(bandEnergy, { impulseBursts: 0, isLowSignal: false }),
      isLowSignal: false,
    };
  }

  /**
   * Heuristic / Calibration classifier using objective spectral & temporal features.
   * Returns probabilities [P(Normal), P(Wheeze), P(Crackle)] + turbulenceIndex (0-100).
   */
  function classifyHeuristic(telemetry) {
    if (telemetry.isLowSignal) {
      return {
        probabilities: [0.82, 0.09, 0.09],
        predictedClass: 0,
        turbulenceIndex: 12,
        mode: "heuristic",
      };
    }

    // Score musical wheeze features: sustained local narrowband tonal ridge
    // (CORSA defines wheezes >= 100 ms; 180-200 ms ramp rejects brief breath noise peaks)
    const wheezeEvidence =
      Math.max(0.0, (telemetry.avgTonalProminenceDb - 12.2) * 0.60) +
      Math.max(0.0, telemetry.wheezeFrameRatio - 0.18) * 5.0 +
      Math.min(3.2, Math.max(0, telemetry.sustainedRunMs - 200) / 150.0);

    // Score explosive crackle features: high kurtosis + discrete HF bursts + HF ratio
    const crackleEvidence =
      Math.max(0.0, (telemetry.hfExcessKurtosis - 5.5) * 0.38) +
      Math.min(3.5, Math.max(0, telemetry.impulseBursts - 14) * 0.28) +
      Math.max(0.0, (telemetry.hfEnergyRatio - 0.20) * 6.5) -
      Math.min(1.8, Math.max(0.0, telemetry.wheezeFrameRatio - 0.35) * 3.0);

    // Baseline normal score stays dominant when neither turbulence signature spikes
    const normalEvidence =
      3.4 -
      Math.max(0.0, wheezeEvidence - 1.2) * 0.70 -
      Math.max(0.0, crackleEvidence - 1.2) * 0.70;

    const logits = [normalEvidence, wheezeEvidence, crackleEvidence];
    const maxLogit = Math.max(...logits);
    const exps = logits.map((v) => Math.exp(v - maxLogit));
    const sumExp = exps.reduce((a, b) => a + b, 0);
    const probabilities = exps.map((e) => e / sumExp);

    let predictedClass = 0;
    if (probabilities[1] > probabilities[predictedClass]) predictedClass = 1;
    if (probabilities[2] > probabilities[predictedClass]) predictedClass = 2;

    const rawTurbulence = (1.0 - probabilities[0]) * 100.0;
    const turbulenceIndex = Math.max(0, Math.min(100, Math.round(rawTurbulence)));

    return {
      probabilities,
      predictedClass,
      turbulenceIndex,
      mode: "heuristic",
    };
  }

  // ---------------------------------------------------------------------------
  // 6. WAV File Parser & 16-bit PCM WAV Encoder
  // ---------------------------------------------------------------------------
  function parseWav(arrayBuffer) {
    const view = new DataView(arrayBuffer);
    if (view.byteLength < 44) {
      throw new Error("Invalid WAV file: header too short.");
    }

    const readStr = (offset, len) => {
      let s = "";
      for (let i = 0; i < len; i++) s += String.fromCharCode(view.getUint8(offset + i));
      return s;
    };

    if (readStr(0, 4) !== "RIFF" || readStr(8, 4) !== "WAVE") {
      throw new Error("Unsupported file format: expected RIFF/WAVE.");
    }

    let offset = 12;
    let audioFormat = 1;
    let numChannels = 1;
    let sampleRate = 16000;
    let bitsPerSample = 16;
    let dataOffset = -1;
    let dataSize = 0;

    while (offset + 8 <= view.byteLength) {
      const chunkId = readStr(offset, 4);
      const chunkSize = view.getUint32(offset + 4, true);
      if (chunkId === "fmt ") {
        audioFormat = view.getUint16(offset + 8, true);
        numChannels = view.getUint16(offset + 10, true);
        sampleRate = view.getUint32(offset + 12, true);
        bitsPerSample = view.getUint16(offset + 22, true);
      } else if (chunkId === "data") {
        dataOffset = offset + 8;
        dataSize = Math.min(chunkSize, view.byteLength - dataOffset);
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }

    if (dataOffset < 0) {
      throw new Error("Invalid WAV file: missing 'data' chunk.");
    }

    const bytesPerSample = bitsPerSample / 8;
    const totalFrames = Math.floor(dataSize / (bytesPerSample * numChannels));
    const mono = new Float32Array(totalFrames);

    for (let i = 0; i < totalFrames; i++) {
      let sum = 0.0;
      for (let ch = 0; ch < numChannels; ch++) {
        const pos = dataOffset + (i * numChannels + ch) * bytesPerSample;
        let val = 0.0;
        if (audioFormat === 3 && bitsPerSample === 32) {
          val = view.getFloat32(pos, true);
        } else if (bitsPerSample === 16) {
          val = view.getInt16(pos, true) / 32768.0;
        } else if (bitsPerSample === 8) {
          val = (view.getUint8(pos) - 128) / 128.0;
        } else if (bitsPerSample === 24) {
          const b0 = view.getUint8(pos);
          const b1 = view.getUint8(pos + 1);
          const b2 = view.getUint8(pos + 2);
          let signed = (b2 << 16) | (b1 << 8) | b0;
          if (signed & 0x800000) signed |= ~0xffffff;
          val = signed / 8388608.0;
        } else if (bitsPerSample === 32) {
          val = view.getInt32(pos, true) / 2147483648.0;
        }
        sum += val;
      }
      mono[i] = sum / numChannels;
    }

    return { samples: mono, sampleRate };
  }

  function encodeWav(samples, sampleRate = CONFIG.SAMPLE_RATE) {
    const numSamples = samples.length;
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, "RIFF");
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true);  // PCM format
    view.setUint16(22, 1, true);  // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);  // Block align
    view.setUint16(34, 16, true); // Bits per sample
    writeStr(36, "data");
    view.setUint32(40, numSamples * 2, true);

    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      const clamped = Math.max(-1.0, Math.min(1.0, samples[i]));
      view.setInt16(offset, Math.round(clamped * 32767), true);
      offset += 2;
    }

    return new Uint8Array(buffer);
  }

  /**
   * Full end-to-end preprocessing pipeline from raw PCM at arbitrary sampleRate
   * -> 16 kHz -> 100-2000 Hz Butterworth bandpass -> 4s Log-Mel Spectrogram + Telemetry.
   */
  function processRawAudio(rawSamples, sourceSampleRate) {
    const audio16k = downsampleTo16k(rawSamples, sourceSampleRate);
    const filtered16k = applyButterworthBandpass(audio16k, CONFIG.SAMPLE_RATE);
    const peakWin = findPeakWindow4s(filtered16k);
    const spectrogram = computeLogMelSpectrogram(peakWin.window4s);
    const telemetry = extractAcousticTelemetry(peakWin.window4s, spectrogram);

    return {
      audio16k,
      filtered16k,
      window4s: peakWin.window4s,
      windowStartSec: peakWin.startSec,
      spectrogram,
      telemetry,
      melFilterCentersHz: MEL_FILTERBANK.map((f) => f.hzCenter),
    };
  }

  return {
    CONFIG,
    BiquadFilter,
    BandpassBiquadChain,
    designButterworthBandpassSOS,
    applyButterworthBandpass,
    downsampleTo16k,
    findPeakWindow4s,
    extractAnalysisWindow4s,
    computeLogMelSpectrogram,
    extractAcousticTelemetry,
    computeLiveBandEnergy,
    buildSpectralDominanceInsight,
    classifyHeuristic,
    parseWav,
    encodeWav,
    processRawAudio,
  };
});
