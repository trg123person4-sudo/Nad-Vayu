/**
 * NAD-VAYU: Client-Side Doctor Referral Packet & Offline QR Engine
 * ================================================================
 * Generates a clinical-grade 1080 x 1520 px PNG summary card completely
 * offline in the browser, including:
 *   1. Header banner with timestamp, Screening ID, Age/Gender & Auscultation Zone
 *   2. Triage status pill, Airflow Turbulence Index & 3-class probabilities
 *   3. High-resolution embedded Log-Mel Spectrogram (100-2000 Hz, 0-5s ticks)
 *   4. Physics band energy breakdown (Vesicular / Harmonic / Transient)
 *   5. Zero-dependency pure-JS ISO/IEC 18004 QR code (240 x 240 px)
 *   6. Mandatory non-diagnostic clinical correlation disclaimer
 */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.NadVayuReferral = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const CARD_WIDTH = 1080;
  const CARD_HEIGHT = 1520;

  // ===========================================================================
  // 1. Pure-JS ISO/IEC 18004 QR Code Generator (EC Level M, Versions 1..15)
  // ===========================================================================
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const rootVal = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], rootVal);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeEC(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const buf = new Uint8Array(data.length + ecLen);
    buf.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const coef = buf[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          buf[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return buf.slice(data.length);
  }

  // [version, totalCW, g1Blocks, g1Data, g2Blocks, g2Data, ecPerBlock, alignCoords]
  const QR_M_SPECS = [
    null,
    [1, 26, 1, 16, 0, 0, 10, []],
    [2, 44, 1, 28, 0, 0, 16, [6, 18]],
    [3, 70, 1, 44, 0, 0, 26, [6, 22]],
    [4, 100, 2, 32, 0, 0, 18, [6, 26]],
    [5, 134, 2, 43, 0, 0, 24, [6, 30]],
    [6, 172, 4, 27, 0, 0, 16, [6, 34]],
    [7, 196, 4, 31, 0, 0, 18, [6, 22, 38]],
    [8, 242, 2, 38, 2, 39, 22, [6, 24, 42]],
    [9, 292, 3, 36, 2, 37, 22, [6, 26, 46]],
    [10, 346, 4, 43, 1, 44, 26, [6, 28, 50]],
    [11, 404, 1, 50, 4, 51, 30, [6, 30, 54]],
    [12, 466, 6, 36, 2, 37, 22, [6, 32, 58]],
    [13, 532, 8, 37, 1, 38, 22, [6, 34, 62]],
    [14, 581, 4, 40, 5, 41, 24, [6, 26, 46, 66]],
    [15, 655, 5, 41, 5, 42, 24, [6, 26, 48, 70]],
  ];

  function encodeUtf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      out.push(code & 0xff);
    }
    return out;
  }

  function bchFormatBits(ecBits2, mask3) {
    const data5 = (ecBits2 << 3) | mask3;
    let rem = data5 << 10;
    const poly = 0x537;
    for (let bit = 14; bit >= 10; bit--) {
      if ((rem >> bit) & 1) rem ^= poly << (bit - 10);
    }
    return ((data5 << 10) | rem) ^ 0x5412;
  }

  function bchVersionBits(version) {
    let rem = version << 12;
    const poly = 0x1f25;
    for (let bit = 17; bit >= 12; bit--) {
      if ((rem >> bit) & 1) rem ^= poly << (bit - 12);
    }
    return (version << 12) | rem;
  }

  function buildQrCodeMatrix(text) {
    const payloadBytes = encodeUtf8Bytes(text);

    // Select lowest QR version (1..15) at EC Level M that fits byte payload
    let chosen = null;
    for (let v = 1; v < QR_M_SPECS.length; v++) {
      const spec = QR_M_SPECS[v];
      const totalDataCW = spec[2] * spec[3] + spec[4] * spec[5];
      const countBits = v <= 9 ? 8 : 16;
      const neededBits = 4 + countBits + payloadBytes.length * 8;
      if (Math.ceil(neededBits / 8) <= totalDataCW) {
        chosen = spec;
        break;
      }
    }
    if (!chosen) {
      // Truncate cleanly if payload exceeds ~360 bytes so QR always encodes reliably
      return buildQrCodeMatrix(text.slice(0, 340));
    }

    const [version, , g1Blocks, g1Data, g2Blocks, g2Data, ecPerBlock, alignCoords] = chosen;
    const totalDataCW = g1Blocks * g1Data + g2Blocks * g2Data;

    // 1. Pack bit stream (Byte mode 0100 + length + UTF-8 bytes + terminator + pad)
    const bits = [];
    const pushBits = (val, len) => {
      for (let b = len - 1; b >= 0; b--) bits.push((val >> b) & 1);
    };
    pushBits(0b0100, 4);
    pushBits(payloadBytes.length, version <= 9 ? 8 : 16);
    for (const byte of payloadBytes) pushBits(byte, 8);
    const maxDataBits = totalDataCW * 8;
    const termLen = Math.min(4, maxDataBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCW = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i + b];
      dataCW.push(byte);
    }
    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (dataCW.length < totalDataCW) {
      dataCW.push(padBytes[padIdx % 2]);
      padIdx++;
    }

    // 2. Split into Reed-Solomon blocks & compute EC codewords
    const blocksData = [];
    const blocksEC = [];
    let cursor = 0;
    for (let b = 0; b < g1Blocks; b++) {
      const slice = dataCW.slice(cursor, cursor + g1Data);
      cursor += g1Data;
      blocksData.push(slice);
      blocksEC.push(rsComputeEC(slice, ecPerBlock));
    }
    for (let b = 0; b < g2Blocks; b++) {
      const slice = dataCW.slice(cursor, cursor + g2Data);
      cursor += g2Data;
      blocksData.push(slice);
      blocksEC.push(rsComputeEC(slice, ecPerBlock));
    }

    // 3. Interleave data & EC codewords into final bit sequence
    const interleavedCW = [];
    const maxBlockData = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxBlockData; i++) {
      for (let b = 0; b < blocksData.length; b++) {
        if (i < blocksData[b].length) interleavedCW.push(blocksData[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < blocksEC.length; b++) {
        interleavedCW.push(blocksEC[b][i]);
      }
    }

    const finalBits = [];
    for (const cw of interleavedCW) {
      for (let b = 7; b >= 0; b--) finalBits.push((cw >> b) & 1);
    }

    // 4. Construct QR module matrix
    const size = 17 + 4 * version;
    const mat = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, dark) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        mat[r][c] = dark ? 1 : 0;
        isFunc[r][c] = 1;
      }
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, inOuter && (onBorder || inCore));
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    for (let i = 0; i < alignCoords.length; i++) {
      for (let j = 0; j < alignCoords.length; j++) {
        if (
          (i === 0 && j === 0) ||
          (i === 0 && j === alignCoords.length - 1) ||
          (i === alignCoords.length - 1 && j === 0)
        ) {
          continue;
        }
        const cr = alignCoords[i];
        const cc = alignCoords[j];
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
            setFunc(cr + dr, cc + dc, dark);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const dark = i % 2 === 0;
      if (!isFunc[6][i]) setFunc(6, i, dark);
      if (!isFunc[i][6]) setFunc(i, 6, dark);
    }

    // Dark module + reserve Format Info cells
    setFunc(size - 8, 8, true);
    for (let i = 0; i <= 8; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = size - 8; i < size; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }

    // Version info (>= 7)
    if (version >= 7) {
      const vBits = bchVersionBits(version);
      for (let k = 0; k < 18; k++) {
        const bit = (vBits >> k) & 1;
        const a = Math.floor(k / 3);
        const b = size - 11 + (k % 3);
        setFunc(a, b, bit === 1);
        setFunc(b, a, bit === 1);
      }
    }

    // Zig-zag data module placement
    let bitIdx = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = right - dx;
          if (!isFunc[r][c]) {
            mat[r][c] = bitIdx < finalBits.length ? finalBits[bitIdx++] : 0;
          }
        }
      }
      upward = !upward;
    }

    // 5. Evaluate 8 standard masks & apply best mask
    const maskFn = [
      (r, c) => (r + c) % 2 === 0,
      (r, c) => r % 2 === 0,
      (r, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
    ];

    const applyMaskAndFormat = (maskId) => {
      const cloned = mat.map((row) => new Uint8Array(row));
      const fn = maskFn[maskId];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && fn(r, c)) cloned[r][c] ^= 1;
        }
      }
      // EC Level M = 0b00
      const fmt = bchFormatBits(0b00, maskId);
      for (let i = 0; i <= 5; i++) cloned[8][i] = (fmt >> (14 - i)) & 1;
      cloned[8][7] = (fmt >> 8) & 1;
      cloned[8][8] = (fmt >> 7) & 1;
      cloned[7][8] = (fmt >> 6) & 1;
      for (let i = 9; i <= 14; i++) cloned[14 - i][8] = (fmt >> (14 - i)) & 1;

      for (let i = 0; i <= 6; i++) cloned[size - 1 - i][8] = (fmt >> (14 - i)) & 1;
      for (let i = 7; i <= 14; i++) cloned[8][size - 15 + i] = (fmt >> (14 - i)) & 1;
      return cloned;
    };

    const scorePenalty = (grid) => {
      let penalty = 0;
      // Rule 1: Runs of >= 5 identical modules
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (grid[r][c] === grid[r][c - 1]) {
            run++;
          } else {
            if (run >= 5) penalty += 3 + (run - 5);
            run = 1;
          }
        }
        if (run >= 5) penalty += 3 + (run - 5);
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (grid[r][c] === grid[r - 1][c]) {
            run++;
          } else {
            if (run >= 5) penalty += 3 + (run - 5);
            run = 1;
          }
        }
        if (run >= 5) penalty += 3 + (run - 5);
      }
      // Rule 2: 2x2 blocks
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const v = grid[r][c];
          if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
            penalty += 3;
          }
        }
      }
      // Rule 4: Dark/light ratio
      let darkCount = 0;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) darkCount += grid[r][c];
      }
      const pct = (darkCount * 100) / (size * size);
      penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;
      return penalty;
    };

    let bestGrid = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const candidate = applyMaskAndFormat(m);
      const sc = scorePenalty(candidate);
      if (sc < bestScore) {
        bestScore = sc;
        bestGrid = candidate;
      }
    }

    return { size, version, matrix: bestGrid };
  }

  function drawQrToCanvas(ctx, text, x, y, boxSizePx) {
    const qr = buildQrCodeMatrix(text);
    const quiet = 3;
    const totalMods = qr.size + quiet * 2;
    const modPx = boxSizePx / totalMods;

    // Crisp white QR backing with border
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, boxSizePx, boxSizePx);

    ctx.fillStyle = "#09171e";
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.matrix[r][c]) {
          const rx = Math.floor(x + (c + quiet) * modPx);
          const ry = Math.floor(y + (r + quiet) * modPx);
          const rw = Math.ceil(x + (c + quiet + 1) * modPx) - rx;
          const rh = Math.ceil(y + (r + quiet + 1) * modPx) - ry;
          ctx.fillRect(rx, ry, rw, rh);
        }
      }
    }

    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, boxSizePx, boxSizePx);
    return qr;
  }

  // ===========================================================================
  // 2. Clinical Referral Summary Card Renderer (1080 x 1520 px)
  // ===========================================================================
  const INFERNO_LUT = (() => {
    const stops = [
      [0.0, 0, 0, 4],
      [0.14, 31, 12, 72],
      [0.28, 85, 15, 109],
      [0.42, 136, 34, 106],
      [0.57, 186, 54, 85],
      [0.71, 227, 89, 51],
      [0.85, 249, 140, 10],
      [1.0, 252, 255, 164],
    ];
    const lut = new Uint8ClampedArray(256 * 3);
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      let s0 = stops[0];
      let s1 = stops[stops.length - 1];
      for (let k = 0; k < stops.length - 1; k++) {
        if (t >= stops[k][0] && t <= stops[k + 1][0]) {
          s0 = stops[k];
          s1 = stops[k + 1];
          break;
        }
      }
      const f = s1[0] === s0[0] ? 0 : (t - s0[0]) / (s1[0] - s0[0]);
      lut[i * 3] = Math.round(s0[1] + f * (s1[1] - s0[1]));
      lut[i * 3 + 1] = Math.round(s0[2] + f * (s1[2] - s0[2]));
      lut[i * 3 + 2] = Math.round(s0[3] + f * (s1[3] - s0[3]));
    }
    return lut;
  })();

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = String(text).split(/\s+/);
    let line = "";
    let curY = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = words[i];
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
    }
    return curY;
  }

  function buildQrPayload(opts) {
    const { metadata, result, wavFilename } = opts;
    const { inference, processed, timestamp } = result;
    const shortPatterns = ["Normal Vesicular", "Wheeze Signature", "Crackle Signature"];
    const probs = inference.probabilities.map((p) => Math.round(p * 100));
    const be = processed.telemetry.bandEnergy || { vesicularPct: 34, harmonicPct: 33, transientPct: 33 };

    return JSON.stringify({
      sys: "NAD-VAYU",
      id: metadata.screeningId || "NV-DEMO-01",
      ts: timestamp.toISOString().slice(0, 19) + "Z",
      ageSex: metadata.ageGender || "--",
      zone: metadata.zone || "Single-Point Quick Scan",
      mode: inference.mode === "tfjs" ? "CNN-TFJS" : "Heuristic",
      pattern: shortPatterns[inference.predictedClass] || "Normal Vesicular",
      turb: inference.turbulenceIndex,
      p: probs,
      band: [be.vesicularPct, be.harmonicPct, be.transientPct],
      wav: wavFilename,
    });
  }

  /**
   * Renders the 1080 x 1520 px referral summary card onto an offscreen canvas
   * and returns { canvas, qrPayload, qrVersion }.
   */
  function renderReferralCard(opts) {
    const { result, metadata, spectrogramCanvas, wavFilename } = opts;
    const { timestamp, processed, inference, sourceLabel } = result;

    const canvas = document.createElement("canvas");
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    const ctx = canvas.getContext("2d");

    const classTitles = [
      "Normal Vesicular Airflow",
      "Continuous Musical Turbulence (Wheeze Signature)",
      "Discontinuous Explosive Turbulence (Crackle Signature)",
    ];
    const classSubs = [
      "Low turbulence, baseline breathing pattern",
      "Narrowed airway continuous harmonic acoustic signature (>80–100 ms)",
      "Sudden airway reopening / secretion explosive impulse signature (<20 ms)",
    ];
    const cls = inference.predictedClass;
    const elevated = cls !== 0;
    const probs = inference.probabilities.map((p) => Math.round(p * 100));
    const tele = processed.telemetry;
    const be = tele.bandEnergy || { vesicularPct: 34, harmonicPct: 33, transientPct: 33 };

    // Base page background
    ctx.fillStyle = "#f8fbfd";
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    // 1. Header Banner
    const hdrGrad = ctx.createLinearGradient(0, 0, CARD_WIDTH, 155);
    hdrGrad.addColorStop(0, "#0b2530");
    hdrGrad.addColorStop(1, "#134657");
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(0, 0, CARD_WIDTH, 152);

    ctx.fillStyle = "#5eead4";
    ctx.font = "700 19px system-ui, -apple-system, sans-serif";
    ctx.fillText("LOW-COST ACOUSTIC RESPIRATORY SCREENING", 48, 48);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 30px system-ui, -apple-system, sans-serif";
    ctx.fillText("NAD-VAYU | ACOUSTIC RESPIRATORY SCREENING & TRIAGE SUMMARY", 48, 92, CARD_WIDTH - 96);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 18px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Captured: ${timestamp.toISOString().replace("T", " ").slice(0, 19)} UTC   •   Source: ${sourceLabel}`,
      48,
      128,
      CARD_WIDTH - 96
    );

    // Metadata Strip
    ctx.fillStyle = "#e7f0f4";
    ctx.fillRect(0, 152, CARD_WIDTH, 76);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 228);
    ctx.lineTo(CARD_WIDTH, 228);
    ctx.stroke();

    const metaCols = [
      { label: "SCREENING ID", val: metadata.screeningId || "NV-DEMO-01", x: 48 },
      { label: "AGE / GENDER", val: metadata.ageGender || "Not Specified", x: 310 },
      { label: "AUSCULTATION ZONE", val: metadata.zone || "Single-Point Quick Scan", x: 560 },
      { label: "ENGINE MODE", val: inference.mode === "tfjs" ? "2D-CNN (TF.js)" : "Calibration Heuristic", x: 855 },
    ];
    for (const col of metaCols) {
      ctx.fillStyle = "#475569";
      ctx.font = "700 14px system-ui, sans-serif";
      ctx.fillText(col.label, col.x, 180);
      ctx.fillStyle = "#0f172a";
      ctx.font = "700 20px system-ui, sans-serif";
      ctx.fillText(col.val, col.x, 209, 230);
    }

    // 2. Triage Status Badge & Airflow Turbulence Index
    drawRoundedRect(ctx, 44, 250, CARD_WIDTH - 88, 260, 18);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = elevated ? "#f3cd82" : "#8ad3c3";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Status Pill
    drawRoundedRect(ctx, 70, 272, 290, 38, 19);
    ctx.fillStyle = elevated ? "#fef3c7" : "#dcfce7";
    ctx.fill();
    ctx.fillStyle = elevated ? "#b45309" : "#0f766e";
    ctx.font = "800 17px system-ui, sans-serif";
    ctx.fillText(elevated ? "● ELEVATED TURBULENCE" : "● BASELINE VESICULAR", 90, 297);

    // Predicted Pattern
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 26px system-ui, sans-serif";
    ctx.fillText(classTitles[cls], 70, 344, 670);

    ctx.fillStyle = "#475569";
    ctx.font = "500 18px system-ui, sans-serif";
    ctx.fillText(classSubs[cls], 70, 374, 670);

    // Turbulence Index Box on right
    drawRoundedRect(ctx, 770, 272, 238, 108, 14);
    ctx.fillStyle = elevated ? "#fffbeb" : "#f0fdfa";
    ctx.fill();
    ctx.strokeStyle = elevated ? "#f59e0b" : "#14b8a6";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#475569";
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("AIRFLOW TURBULENCE INDEX", 889, 302);
    ctx.fillStyle = elevated ? "#b45309" : "#0f766e";
    ctx.font = "800 48px system-ui, sans-serif";
    ctx.fillText(`${inference.turbulenceIndex}%`, 889, 358);
    ctx.textAlign = "left";

    // 3-Class Confidence Breakdown Bars
    const probItems = [
      { label: "Normal Vesicular Airflow", pct: probs[0], color: "#0f766e", x: 70 },
      { label: "Musical Turbulence (Wheeze)", pct: probs[1], color: "#d97706", x: 386 },
      { label: "Explosive Turbulence (Crackle)", pct: probs[2], color: "#0284c7", x: 702 },
    ];
    for (const item of probItems) {
      ctx.fillStyle = "#334155";
      ctx.font = "700 16px system-ui, sans-serif";
      ctx.fillText(`${item.label}: ${item.pct}%`, item.x, 424, 295);

      drawRoundedRect(ctx, item.x, 440, 292, 20, 10);
      ctx.fillStyle = "#e2e8f0";
      ctx.fill();

      const fillW = Math.max(12, Math.round((item.pct / 100) * 292));
      if (item.pct > 0) {
        drawRoundedRect(ctx, item.x, 440, fillW, 20, 10);
        ctx.fillStyle = item.color;
        ctx.fill();
      }
    }

    ctx.fillStyle = "#64748b";
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.fillText(
      `Spectral Centroid: ${tele.spectralCentroidHz} Hz   •   Peak Mel Freq: ${tele.peakFreqHz} Hz   •   Tonal Prominence: ${tele.avgTonalProminenceDb} dB   •   HF Bursts: ${tele.impulseBursts}`,
      70,
      490,
      940
    );

    // 3. Embedded High-Resolution Log-Mel Spectrogram (100 - 2000 Hz, 4.0s window)
    drawRoundedRect(ctx, 44, 526, CARD_WIDTH - 88, 398, 18);
    ctx.fillStyle = "#09171e";
    ctx.fill();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 19px system-ui, sans-serif";
    ctx.fillText("64-Band Log-Mel Spectrogram (100 Hz – 2000 Hz | Physics Band Overlay)", 70, 562);

    const specX = 126;
    const specY = 580;
    const specW = 740;
    const specH = 286;

    if (processed && processed.spectrogram) {
      const spec = processed.spectrogram;
      const off = document.createElement("canvas");
      off.width = spec.nFrames;
      off.height = spec.nMels;
      const octx = off.getContext("2d");
      const img = octx.createImageData(spec.nFrames, spec.nMels);
      const hi = spec.maxLog;
      const lo = Math.max(spec.minLog, hi - 9.2);
      const span = Math.max(1e-4, hi - lo);

      for (let m = 0; m < spec.nMels; m++) {
        const yRow = spec.nMels - 1 - m;
        for (let t = 0; t < spec.nFrames; t++) {
          const v = spec.rawLogMel[m * spec.nFrames + t];
          const norm = Math.max(0, Math.min(1, (v - lo) / span));
          const lutIdx = Math.round(norm * 255) * 3;
          const pIdx = (yRow * spec.nFrames + t) * 4;
          img.data[pIdx] = INFERNO_LUT[lutIdx];
          img.data[pIdx + 1] = INFERNO_LUT[lutIdx + 1];
          img.data[pIdx + 2] = INFERNO_LUT[lutIdx + 2];
          img.data[pIdx + 3] = 255;
        }
      }
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, specX, specY, specW, specH);
    } else if (spectrogramCanvas) {
      ctx.drawImage(spectrogramCanvas, specX, specY, specW, specH);
    }

    ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(specX, specY, specW, specH);

    // Y-axis Mel ticks & dashed Physics Zone dividers (100 - 2000 Hz)
    const melMin = 2595 * Math.log10(1 + 100 / 700);
    const melMax = 2595 * Math.log10(1 + 2000 / 700);
    const hzToCardY = (hz) => {
      const frac = (2595 * Math.log10(1 + hz / 700) - melMin) / (melMax - melMin);
      return specY + specH * (1 - frac);
    };

    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = "rgba(226, 232, 240, 0.42)";
    ctx.lineWidth = 1.2;
    for (const boundHz of [300, 400, 1000]) {
      const by = hzToCardY(boundHz);
      ctx.beginPath();
      ctx.moveTo(specX, by);
      ctx.lineTo(specX + specW, by);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = "#cde3eb";
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const hz of [100, 300, 400, 1000, 2000]) {
      const ty = hzToCardY(hz);
      ctx.fillText(`${hz} Hz`, specX - 10, ty);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.beginPath();
      ctx.moveTo(specX - 6, ty);
      ctx.lineTo(specX, ty);
      ctx.stroke();
    }

    // X-axis 4.0s analysis window ticks
    const startSec = processed && typeof processed.windowStartSec === "number" ? processed.windowStartSec : 0;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let s = 0; s <= 4; s++) {
      const tx = specX + (s / 4) * specW;
      ctx.fillText(`${(startSec + s).toFixed(1)}s`, tx, specY + specH + 8);
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    // Inferno Colorbar on right of spectrogram
    const cbX = specX + specW + 14;
    const cbW = 14;
    for (let y = 0; y < specH; y++) {
      const norm = 1 - y / (specH - 1);
      const lutIdx = Math.round(norm * 255) * 3;
      ctx.fillStyle = `rgb(${INFERNO_LUT[lutIdx]},${INFERNO_LUT[lutIdx + 1]},${INFERNO_LUT[lutIdx + 2]})`;
      ctx.fillRect(cbX, specY + y, cbW, 1.5);
    }
    ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
    ctx.strokeRect(cbX, specY, cbW, specH);

    // Right-edge Frequency Zone Brackets on Referral Card
    const cardZones = [
      { lo: 100, hi: 300, label: "100–300 Hz", sub: "Vesicular", color: "#5eead4" },
      { lo: 400, hi: 1000, label: "400–1000 Hz", sub: "Harmonic", color: "#fbbf24" },
      { lo: 1000, hi: 2000, label: "1000–2000 Hz", sub: "Impulse", color: "#fb923c" },
    ];
    const brX = cbX + cbW + 10;
    for (const z of cardZones) {
      const yTop = hzToCardY(z.hi) + 2;
      const yBot = hzToCardY(z.lo) - 2;
      const yMid = (yTop + yBot) * 0.5;
      ctx.strokeStyle = z.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(brX, yTop);
      ctx.lineTo(brX + 6, yTop);
      ctx.lineTo(brX + 6, yBot);
      ctx.lineTo(brX, yBot);
      ctx.stroke();

      ctx.fillStyle = z.color;
      ctx.font = "700 13px system-ui, sans-serif";
      ctx.textBaseline = "middle";
      ctx.fillText(z.label, brX + 11, yMid - 8);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.fillText(z.sub, brX + 11, yMid + 8);
    }
    ctx.textBaseline = "alphabetic";

    // 4. Explainable Acoustics: Physics Band Energy Summary + Insight String
    drawRoundedRect(ctx, 44, 940, CARD_WIDTH - 88, 198, 18);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = "800 20px system-ui, sans-serif";
    ctx.fillText("Explainable Acoustics: Physics Band Energy Summary", 70, 976);

    const bands = [
      { title: "100–300 Hz (Vesicular)", pct: be.vesicularPct, color: "#0f766e", x: 70 },
      { title: "400–1000 Hz (Harmonic / Wheeze)", pct: be.harmonicPct, color: "#d97706", x: 392 },
      { title: "1000–2000 Hz (Impulse / Crackle)", pct: be.transientPct, color: "#ea580c", x: 714 },
    ];
    for (const b of bands) {
      drawRoundedRect(ctx, b.x, 992, 294, 88, 12);
      ctx.fillStyle = "#f4f8fa";
      ctx.fill();
      ctx.strokeStyle = "#dbe7ed";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#334155";
      ctx.font = "700 15px system-ui, sans-serif";
      ctx.fillText(b.title, b.x + 14, 1018, 266);

      ctx.fillStyle = b.color;
      ctx.font = "800 27px system-ui, sans-serif";
      ctx.fillText(`${b.pct}%`, b.x + 14, 1056);

      drawRoundedRect(ctx, b.x + 96, 1040, 182, 14, 7);
      ctx.fillStyle = "#dce6ec";
      ctx.fill();
      if (b.pct > 0) {
        drawRoundedRect(ctx, b.x + 96, 1040, Math.max(10, Math.round((b.pct / 100) * 182)), 14, 7);
        ctx.fillStyle = b.color;
        ctx.fill();
      }
    }

    // Spectral Dominance Insight String callout inside summary card
    const insightText =
      tele.bandInsight ||
      "Distributed acoustic energy across pulmonary frequency bands.";
    drawRoundedRect(ctx, 70, 1090, 938, 36, 9);
    ctx.fillStyle = "#eef6f8";
    ctx.fill();
    ctx.fillStyle = "#0f3a47";
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.fillText(`Physics Insight: ${insightText}`, 84, 1114, 910);

    // 5. Offline Scannable QR Code (240 x 240 px) + Physician Correlation Notes
    drawRoundedRect(ctx, 44, 1152, CARD_WIDTH - 88, 274, 18);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.stroke();

    const qrPayload = buildQrPayload({ metadata, result, wavFilename });
    const qrInfo = drawQrToCanvas(ctx, qrPayload, 70, 1169, 240);

    ctx.fillStyle = "#0f172a";
    ctx.font = "800 22px system-ui, sans-serif";
    ctx.fillText("Offline Scannable Triage QR Packet", 336, 1198);

    ctx.fillStyle = "#475569";
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillText(`QR v${qrInfo.version} (ECC-M) • Scan with any phone camera to read structured telemetry`, 336, 1226, 670);

    const advisoryText = elevated
      ? "Elevated acoustic airflow turbulence noted. Please review the attached .wav auscultation recording and correlate clinically during evaluation."
      : "Baseline vesicular airflow pattern observed within normal reference bounds. Correlate with attached .wav recording if clinically indicated.";

    drawRoundedRect(ctx, 336, 1244, 670, 92, 12);
    ctx.fillStyle = elevated ? "#fffbeb" : "#f0fdfa";
    ctx.fill();
    ctx.fillStyle = elevated ? "#78350f" : "#115e59";
    ctx.font = "600 17px system-ui, sans-serif";
    wrapCanvasText(ctx, advisoryText, 354, 1273, 636, 25);

    ctx.fillStyle = "#0f172a";
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.fillText(`Attached Audio File: ${wavFilename}`, 336, 1368, 670);
    ctx.fillStyle = "#64748b";
    ctx.font = "500 14px monospace";
    ctx.fillText(`Payload Preview: ${qrPayload.slice(0, 74)}...`, 336, 1396, 670);

    // 6. Mandatory Clinical Disclaimer Footer
    ctx.fillStyle = "#0b2530";
    ctx.fillRect(0, 1440, CARD_WIDTH, 80);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      "SCREENING SUPPORT ONLY — NOT A MEDICAL DIAGNOSIS. Generated by Nad-Vayu Acoustic Triage System.",
      CARD_WIDTH / 2,
      1474
    );
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 15px system-ui, sans-serif";
    ctx.fillText(
      "Please correlate clinically with attached .wav auscultation recording.",
      CARD_WIDTH / 2,
      1500
    );
    ctx.textAlign = "left";

    return {
      canvas,
      qrPayload,
      qrVersion: qrInfo.version,
    };
  }

  return {
    CARD_WIDTH,
    CARD_HEIGHT,
    buildQrCodeMatrix,
    buildQrPayload,
    drawQrToCanvas,
    renderReferralCard,
  };
});
