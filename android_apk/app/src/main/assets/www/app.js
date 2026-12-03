/**
 * NAD-VAYU: Mobile Application Controller
 * ========================================
 * Manages Web Audio capture (raw mic constraints), 10s/15s guided scan,
 * 60 FPS live oscilloscope, Inferno Log-Mel spectrogram rendering,
 * TensorFlow.js / Heuristic inference, multilingual SpeechSynthesis readout,
 * WAV + Report local export, and offline Service Worker lifecycle.
 */

(function () {
  "use strict";

  const DSP = window.NadVayuDSP;
  const I18N = window.NadVayuI18n;
  const REFERRAL = window.NadVayuReferral;
  const RING_CIRCUMFERENCE = 2 * Math.PI * 68; // matches r="68" in index.html
  const DEFAULT_DURATION_SEC = 10;
  const LANG_STORAGE_KEY = "nad_vayu_lang";
  const DURATION_STORAGE_KEY = "nad_vayu_duration_sec";

  const CLASS_ELEVATED = [false, true, true];

  // ---------------------------------------------------------------------------
  // Inferno Colormap LUT (256 RGB stops)
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // Application State
  // ---------------------------------------------------------------------------
  const state = {
    lang: "en",
    recordDurationSec: DEFAULT_DURATION_SEC,
    tfModel: null,
    modelMode: "heuristic", // "tfjs" | "heuristic"
    isRecording: false,
    audioCtx: null,
    mediaStream: null,
    scriptNode: null,
    silentGain: null,
    liveFilter: null,
    rawChunks: [],
    liveRingBuffer: new Float32Array(2048),
    liveRingPos: 0,
    recordStartTime: 0,
    lastLiveBandUpdateMs: 0,
    rafId: null,
    latestResult: null,
    playbackSource: null,
    deferredInstallPrompt: null,
  };

  // ---------------------------------------------------------------------------
  // DOM References
  // ---------------------------------------------------------------------------
  const el = {
    headerSubtitle: document.getElementById("headerSubtitle"),
    languageSelect: document.getElementById("languageSelect"),
    installAppBtn: document.getElementById("installAppBtn"),
    modelModeBadge: document.getElementById("modelModeBadge"),
    modelModeText: document.getElementById("modelModeText"),
    offlineBadge: document.getElementById("offlineBadge"),
    offlineText: document.getElementById("offlineText"),
    contextBanner: document.getElementById("contextBanner"),
    captureTitle: document.getElementById("captureTitle"),
    guidanceText: document.getElementById("guidanceText"),
    durationLabel: document.getElementById("durationLabel"),
    durationPills: Array.from(document.querySelectorAll(".dur-pill[data-duration]")),
    circularTimer: document.getElementById("circularTimer"),
    ringFill: document.getElementById("ringFill"),
    recordBtn: document.getElementById("recordBtn"),
    recordTimerText: document.getElementById("recordTimerText"),
    recordBtnLabel: document.getElementById("recordBtnLabel"),
    openDemoModalBtn: document.getElementById("openDemoModalBtn"),
    playbackBtn: document.getElementById("playbackBtn"),
    wavFileInput: document.getElementById("wavFileInput"),
    oscTitle: document.getElementById("oscTitle"),
    signalQualityBadge: document.getElementById("signalQualityBadge"),
    oscilloscopeCanvas: document.getElementById("oscilloscopeCanvas"),
    sourceInfoText: document.getElementById("sourceInfoText"),
    specTitle: document.getElementById("specTitle"),
    specWindowPill: document.getElementById("specWindowPill"),
    spectrogramCanvas: document.getElementById("spectrogramCanvas"),
    resultCard: document.getElementById("resultCard"),
    resultTitle: document.getElementById("resultTitle"),
    resultModePill: document.getElementById("resultModePill"),
    patternBanner: document.getElementById("patternBanner"),
    observedEyebrow: document.getElementById("observedEyebrow"),
    predictedClassTitle: document.getElementById("predictedClassTitle"),
    predictedClassSub: document.getElementById("predictedClassSub"),
    turbulenceLabel: document.getElementById("turbulenceLabel"),
    turbulenceValue: document.getElementById("turbulenceValue"),
    turbulenceBarWrap: document.getElementById("turbulenceBarWrap"),
    turbulenceBar: document.getElementById("turbulenceBar"),
    breakdownTitle: document.getElementById("breakdownTitle"),
    probNormalLabel: document.getElementById("probNormalLabel"),
    probNormalVal: document.getElementById("probNormalVal"),
    probNormalBar: document.getElementById("probNormalBar"),
    probWheezeLabel: document.getElementById("probWheezeLabel"),
    probWheezeVal: document.getElementById("probWheezeVal"),
    probWheezeBar: document.getElementById("probWheezeBar"),
    probCrackleLabel: document.getElementById("probCrackleLabel"),
    probCrackleVal: document.getElementById("probCrackleVal"),
    probCrackleBar: document.getElementById("probCrackleBar"),
    explainableAcousticsPanel: document.getElementById("explainableAcousticsPanel"),
    bandLiveBadge: document.getElementById("bandLiveBadge"),
    bandVesicularVal: document.getElementById("bandVesicularVal"),
    bandVesicularBar: document.getElementById("bandVesicularBar"),
    bandHarmonicVal: document.getElementById("bandHarmonicVal"),
    bandHarmonicBar: document.getElementById("bandHarmonicBar"),
    bandImpulseVal: document.getElementById("bandImpulseVal"),
    bandImpulseBar: document.getElementById("bandImpulseBar"),
    bandInsightText: document.getElementById("bandInsightText"),
    teleCentroidLabel: document.getElementById("teleCentroidLabel"),
    telePeakLabel: document.getElementById("telePeakLabel"),
    teleTonalLabel: document.getElementById("teleTonalLabel"),
    teleBurstsLabel: document.getElementById("teleBurstsLabel"),
    teleCentroid: document.getElementById("teleCentroid"),
    telePeak: document.getElementById("telePeak"),
    teleTonal: document.getElementById("teleTonal"),
    teleBursts: document.getElementById("teleBursts"),
    advisoryBox: document.getElementById("advisoryBox"),
    advisoryTitle: document.getElementById("advisoryTitle"),
    advisoryText: document.getElementById("advisoryText"),
    speakEnBtn: document.getElementById("speakEnBtn"),
    speakHiBtn: document.getElementById("speakHiBtn"),
    metaScreeningId: document.getElementById("metaScreeningId"),
    metaAgeGender: document.getElementById("metaAgeGender"),
    metaZone: document.getElementById("metaZone"),
    generateReferralBtn: document.getElementById("generateReferralBtn"),
    sharePacketBtn: document.getElementById("sharePacketBtn"),
    referralPacketStatus: document.getElementById("referralPacketStatus"),
    downloadBundleBtn: document.getElementById("downloadBundleBtn"),
    specialistSection: document.getElementById("specialistSection"),
    specialistTitle: document.getElementById("specialistTitle"),
    findSpecialistsBtn: document.getElementById("findSpecialistsBtn"),
    locationQueryInput: document.getElementById("locationQueryInput"),
    searchCityBtn: document.getElementById("searchCityBtn"),
    specialistResults: document.getElementById("specialistResults"),
    specialistStatus: document.getElementById("specialistStatus"),
    specialistMapLinks: document.getElementById("specialistMapLinks"),
    specialistList: document.getElementById("specialistList"),
    helplineNote: document.getElementById("helplineNote"),
    footerDisclaimer: document.getElementById("footerDisclaimer"),
    demoModal: document.getElementById("demoModal"),
    closeDemoModalBtn: document.getElementById("closeDemoModalBtn"),
    pickLocalWavBtn: document.getElementById("pickLocalWavBtn"),
  };

  // ---------------------------------------------------------------------------
  // Initialization & Offline Model Loading
  // ---------------------------------------------------------------------------
  async function init() {
    initLanguageSelector();
    updateNetworkStatus();
    window.addEventListener("online", updateNetworkStatus);
    window.addEventListener("offline", updateNetworkStatus);

    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      el.contextBanner.classList.remove("hidden");
    }

    drawIdleOscilloscope();
    drawIdleSpectrogram();
    bindEvents();
    applyTranslations();
    registerServiceWorker();
    await loadTfjsModelIfAvailable();
  }

  function initLanguageSelector() {
    if (!I18N || !el.languageSelect) return;
    el.languageSelect.innerHTML = "";
    for (const lang of I18N.LANGUAGES) {
      const opt = document.createElement("option");
      opt.value = lang.code;
      opt.textContent = lang.code === "en" ? "English" : `${lang.nativeName} (${lang.englishName})`;
      el.languageSelect.appendChild(opt);
    }
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && I18N.TRANSLATIONS[saved]) {
      state.lang = saved;
    }
    el.languageSelect.value = state.lang;

    const savedDur = Number(localStorage.getItem(DURATION_STORAGE_KEY));
    if ([5, 10, 15].includes(savedDur)) {
      state.recordDurationSec = savedDur;
    }
    syncDurationUI();
  }

  function syncDurationUI() {
    el.durationPills.forEach((btn) => {
      const dur = Number(btn.getAttribute("data-duration"));
      btn.classList.toggle("active", dur === state.recordDurationSec);
      btn.disabled = state.isRecording;
    });
    if (!state.isRecording) {
      el.recordTimerText.textContent = `${state.recordDurationSec.toFixed(1)}s`;
      if (!state.latestResult) {
        el.sourceInfoText.textContent = `Ready for ${state.recordDurationSec.toFixed(1)}s capture`;
      }
    }
  }

  function getActiveRegionalLangCode() {
    return state.lang === "en" ? "hi" : state.lang;
  }

  function applyTranslations() {
    if (!I18N) return;
    const t = I18N.getPack(state.lang);
    const regionalPack = I18N.getPack(getActiveRegionalLangCode());

    document.documentElement.lang = state.lang;
    el.headerSubtitle.textContent = t.subtitle;
    el.captureTitle.textContent = t.captureTitle;
    el.durationLabel.textContent = t.durationLabel;
    el.guidanceText.textContent = typeof t.guidance === "function" ? t.guidance(state.recordDurationSec) : t.guidance;
    el.recordBtnLabel.textContent = state.isRecording ? t.tapToStop : t.tapToScan;
    el.openDemoModalBtn.textContent = t.loadDemoBtn;
    el.playbackBtn.textContent = state.playbackSource ? t.stopPlaybackBtn : t.playAudioBtn;

    el.oscTitle.textContent = t.oscTitle;
    el.specTitle.textContent = t.specTitle;
    el.resultTitle.textContent = t.resultTitle;
    el.observedEyebrow.textContent = t.observedEyebrow;
    el.turbulenceLabel.textContent = t.turbulenceLabel;
    el.breakdownTitle.textContent = t.breakdownTitle;
    el.probNormalLabel.textContent = t.classes[0].short;
    el.probWheezeLabel.textContent = t.classes[1].short;
    el.probCrackleLabel.textContent = t.classes[2].short;
    el.teleCentroidLabel.textContent = t.teleCentroid;
    el.telePeakLabel.textContent = t.telePeak;
    el.teleTonalLabel.textContent = t.teleTonal;
    el.teleBurstsLabel.textContent = t.teleBursts;
    el.advisoryTitle.textContent = t.advisoryTitle;
    el.speakEnBtn.textContent = t.speakBtnLabel;
    el.speakHiBtn.textContent = regionalPack.speakNativeBtn;
    el.downloadBundleBtn.textContent = t.downloadBtn;

    const specPack = I18N.getSpecialistPack(state.lang);
    el.specialistTitle.textContent = specPack.sectionTitle;
    el.findSpecialistsBtn.textContent = specPack.findBtn;
    el.locationQueryInput.placeholder = specPack.cityPlaceholder;
    el.searchCityBtn.textContent = specPack.searchCityBtn;
    el.helplineNote.textContent = specPack.helplineNote;

    el.footerDisclaimer.textContent = t.footerDisclaimer;

    if (state.latestResult) {
      renderResultCard(state.latestResult, { skipScroll: true });
    }
  }

  function updateNetworkStatus() {
    if (window.NadVayuAndroid) {
      el.offlineBadge.className = "status-pill pill-offline";
      el.offlineText.textContent = "Standalone APK • 100% Offline";
      return;
    }
    if (navigator.onLine) {
      el.offlineBadge.className = "status-pill pill-online";
      el.offlineText.textContent = "Online • Cache Ready";
    } else {
      el.offlineBadge.className = "status-pill pill-offline";
      el.offlineText.textContent = "Offline Mode Active";
    }
  }

  async function loadTfjsModelIfAvailable() {
    const tfReady = await (window.__tfLoadPromise || Promise.resolve(false));
    if (!tfReady || typeof window.tf === "undefined") {
      setModelMode("heuristic", "Calibration / Heuristic Mode");
      return;
    }

    try {
      const resp = await fetch("./model/model.json", { cache: "no-cache" });
      if (!resp.ok) {
        setModelMode("heuristic", "Calibration / Heuristic Mode");
        return;
      }
      const model = await window.tf.loadLayersModel("./model/model.json");
      // Warm up graph for fast first inference
      window.tf.tidy(() => {
        const dummy = window.tf.zeros([1, DSP.CONFIG.N_MELS, DSP.CONFIG.EXPECTED_FRAMES, 1]);
        model.predict(dummy);
      });
      state.tfModel = model;
      setModelMode("tfjs", "On-Device Neural Model");
    } catch (_) {
      setModelMode("heuristic", "Calibration / Heuristic Mode");
    }
  }

  function setModelMode(mode, label) {
    state.modelMode = mode;
    el.modelModeText.textContent = label;
    if (mode === "tfjs") {
      el.modelModeBadge.classList.remove("pill-calibration");
      el.modelModeBadge.classList.add("pill-model");
    } else {
      el.modelModeBadge.classList.remove("pill-model");
      el.modelModeBadge.classList.add("pill-calibration");
    }
  }

  function registerServiceWorker() {
    if (window.NadVayuAndroid) {
      // Standalone APK serves all assets locally from embedded APK storage
      return;
    }
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      state.deferredInstallPrompt = event;
      el.installAppBtn.classList.remove("hidden");
    });
  }

  // ---------------------------------------------------------------------------
  // Event Wiring
  // ---------------------------------------------------------------------------
  function bindEvents() {
    el.installAppBtn.addEventListener("click", async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      el.installAppBtn.classList.add("hidden");
    });

    el.recordBtn.addEventListener("click", () => {
      if (state.isRecording) {
        stopRecording(true);
      } else {
        startRecording();
      }
    });

    el.openDemoModalBtn.addEventListener("click", () => {
      el.demoModal.classList.remove("hidden");
    });

    el.closeDemoModalBtn.addEventListener("click", closeDemoModal);
    el.demoModal.addEventListener("click", (evt) => {
      if (evt.target === el.demoModal) closeDemoModal();
    });

    el.pickLocalWavBtn.addEventListener("click", () => {
      closeDemoModal();
      el.wavFileInput.value = "";
      el.wavFileInput.click();
    });

    el.wavFileInput.addEventListener("change", async (evt) => {
      const file = evt.target.files && evt.target.files[0];
      if (file) await handleUploadedAudioFile(file);
    });

    document.querySelectorAll(".demo-option[data-sample]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const samplePath = btn.getAttribute("data-sample");
        const label = btn.getAttribute("data-label");
        closeDemoModal();
        await loadBuiltInDemo(samplePath, label);
      });
    });

    el.durationPills.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.isRecording) return;
        const dur = Number(btn.getAttribute("data-duration"));
        if ([5, 10, 15].includes(dur)) {
          state.recordDurationSec = dur;
          localStorage.setItem(DURATION_STORAGE_KEY, String(dur));
          syncDurationUI();
          applyTranslations();
        }
      });
    });

    el.languageSelect.addEventListener("change", (evt) => {
      state.lang = evt.target.value;
      localStorage.setItem(LANG_STORAGE_KEY, state.lang);
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      applyTranslations();
    });

    el.playbackBtn.addEventListener("click", togglePlayback);
    el.speakEnBtn.addEventListener("click", () => speakResult("en"));
    el.speakHiBtn.addEventListener("click", () => speakResult(getActiveRegionalLangCode()));
    el.generateReferralBtn.addEventListener("click", generateDoctorReferralPng);
    el.sharePacketBtn.addEventListener("click", shareAudioAndReferralPacket);
    el.downloadBundleBtn.addEventListener("click", downloadWavAndReport);
    el.findSpecialistsBtn.addEventListener("click", locateNearestSpecialistsByGPS);
    el.searchCityBtn.addEventListener("click", locateSpecialistsByCityQuery);
    el.locationQueryInput.addEventListener("keydown", (evt) => {
      if (evt.key === "Enter") {
        evt.preventDefault();
        locateSpecialistsByCityQuery();
      }
    });
  }

  function closeDemoModal() {
    el.demoModal.classList.add("hidden");
  }

  // ---------------------------------------------------------------------------
  // Web Audio API Raw Stethoscope Capture (5.0s Guided Cycle)
  // ---------------------------------------------------------------------------
  async function startRecording() {
    if (state.isRecording) return;
    stopPlayback();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      el.contextBanner.classList.remove("hidden");
      alert("Microphone capture requires localhost or HTTPS. Use 'Load Sample / Demo Audio (.wav)' to test offline.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      });

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") await audioCtx.resume();

      const source = audioCtx.createMediaStreamSource(stream);
      const bufferSize = 2048;
      const scriptNode = audioCtx.createScriptProcessor(bufferSize, 1, 1);
      const silentGain = audioCtx.createGain();
      silentGain.gain.value = 0.0;

      state.liveFilter = new DSP.BandpassBiquadChain(audioCtx.sampleRate);
      state.rawChunks = [];
      state.liveRingBuffer.fill(0);
      state.liveRingPos = 0;

      scriptNode.onaudioprocess = (event) => {
        if (!state.isRecording) return;
        const input = event.inputBuffer.getChannelData(0);
        state.rawChunks.push(new Float32Array(input));

        const filtered = state.liveFilter.processBlock(input);
        for (let i = 0; i < filtered.length; i++) {
          state.liveRingBuffer[state.liveRingPos] = filtered[i];
          state.liveRingPos = (state.liveRingPos + 1) % state.liveRingBuffer.length;
        }
      };

      source.connect(scriptNode);
      scriptNode.connect(silentGain);
      silentGain.connect(audioCtx.destination);

      state.audioCtx = audioCtx;
      state.mediaStream = stream;
      state.scriptNode = scriptNode;
      state.silentGain = silentGain;
      state.isRecording = true;
      state.recordStartTime = performance.now();
      state.lastLiveBandUpdateMs = 0;

      // Show live Physics Band Breakdown animating during capture
      el.resultCard.classList.remove("hidden");
      el.patternBanner.className = "pattern-banner pattern-normal";
      el.predictedClassTitle.textContent = "Live Acoustic Scan Active...";
      el.predictedClassSub.textContent = "Real-time physics band telemetry updating below";
      el.turbulenceValue.textContent = "--%";
      el.turbulenceBar.style.width = "0%";
      el.probNormalVal.textContent = "--%";
      el.probNormalBar.style.width = "0%";
      el.probWheezeVal.textContent = "--%";
      el.probWheezeBar.style.width = "0%";
      el.probCrackleVal.textContent = "--%";
      el.probCrackleBar.style.width = "0%";

      el.circularTimer.classList.add("recording");
      el.recordBtnLabel.textContent = I18N.getPack(state.lang).tapToStop;
      el.sourceInfoText.textContent = `Live Mic @ ${audioCtx.sampleRate} Hz (${state.recordDurationSec}s scan)`;
      el.openDemoModalBtn.disabled = true;
      el.playbackBtn.disabled = true;
      syncDurationUI();

      renderRecordingLoop();
    } catch (err) {
      alert("Unable to access microphone: " + err.message);
    }
  }

  function renderRecordingLoop() {
    if (!state.isRecording) return;
    const now = performance.now();
    const durationMs = state.recordDurationSec * 1000;
    const elapsed = now - state.recordStartTime;
    const remainingMs = Math.max(0, durationMs - elapsed);
    const progress = Math.min(1, elapsed / durationMs);

    el.recordTimerText.textContent = (remainingMs / 1000).toFixed(1) + "s";
    el.ringFill.style.strokeDashoffset = String(RING_CIRCUMFERENCE * progress);

    drawLiveOscilloscope();

    // Update live Explainable Acoustics physics bands at ~18 FPS (~55 ms)
    if (now - state.lastLiveBandUpdateMs >= 55 && state.audioCtx) {
      state.lastLiveBandUpdateMs = now;
      const liveBands = DSP.computeLiveBandEnergy(
        state.liveRingBuffer,
        state.liveRingPos,
        state.audioCtx.sampleRate
      );
      updateExplainableBands(liveBands, liveBands.insight, true);
    }

    if (elapsed >= durationMs) {
      stopRecording(false);
      return;
    }
    state.rafId = requestAnimationFrame(renderRecordingLoop);
  }

  async function stopRecording(cancelled) {
    if (!state.isRecording) return;
    state.isRecording = false;
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }

    const capturedSampleRate = state.audioCtx ? state.audioCtx.sampleRate : 16000;

    if (state.scriptNode) {
      state.scriptNode.disconnect();
      state.scriptNode.onaudioprocess = null;
    }
    if (state.silentGain) state.silentGain.disconnect();
    if (state.mediaStream) {
      state.mediaStream.getTracks().forEach((t) => t.stop());
    }
    if (state.audioCtx) {
      await state.audioCtx.close().catch(() => {});
    }

    state.scriptNode = null;
    state.silentGain = null;
    state.mediaStream = null;
    state.audioCtx = null;

    el.circularTimer.classList.remove("recording");
    el.ringFill.style.strokeDashoffset = "0";
    syncDurationUI();
    el.recordBtnLabel.textContent = I18N.getPack(state.lang).tapToScan;
    el.openDemoModalBtn.disabled = false;

    if (cancelled) {
      setSignalQuality("Cancelled", "");
      el.sourceInfoText.textContent = "Scan cancelled";
      drawIdleOscilloscope();
      return;
    }

    // Concatenate raw PCM chunks
    const totalLen = state.rawChunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const chunk of state.rawChunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    const actualSec = (totalLen / capturedSampleRate).toFixed(1);
    await runAnalysisPipeline(merged, capturedSampleRate, `Live Stethoscope Capture (${actualSec}s)`);
  }

  // ---------------------------------------------------------------------------
  // Sample / File Loader
  // ---------------------------------------------------------------------------
  async function loadBuiltInDemo(url, label) {
    try {
      el.sourceInfoText.textContent = `Loading ${label}...`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const buf = await resp.arrayBuffer();
      const wav = DSP.parseWav(buf);
      await runAnalysisPipeline(wav.samples, wav.sampleRate, label);
    } catch (err) {
      alert("Could not load built-in sample: " + err.message);
    }
  }

  async function handleUploadedAudioFile(file) {
    try {
      const buf = await file.arrayBuffer();
      let samples;
      let sampleRate;
      try {
        const parsed = DSP.parseWav(buf);
        samples = parsed.samples;
        sampleRate = parsed.sampleRate;
      } catch (_) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(buf.slice(0));
        sampleRate = decoded.sampleRate;
        samples = new Float32Array(decoded.getChannelData(0));
        await ctx.close().catch(() => {});
      }
      await runAnalysisPipeline(samples, sampleRate, `File: ${file.name}`);
    } catch (err) {
      alert("Unsupported or unreadable audio file: " + err.message);
    }
  }

  // ---------------------------------------------------------------------------
  // Core DSP -> Inference -> Visualization Pipeline
  // ---------------------------------------------------------------------------
  async function runAnalysisPipeline(rawSamples, sourceSampleRate, sourceLabel) {
    const processed = DSP.processRawAudio(rawSamples, sourceSampleRate);
    el.sourceInfoText.textContent = `${sourceLabel} (${(processed.filtered16k.length / 16000).toFixed(1)}s @ 16 kHz)`;

    // Update signal quality badge
    if (processed.telemetry.isLowSignal) {
      setSignalQuality("Low Signal", "quality-warn");
    } else {
      setSignalQuality("Optimal Signal", "quality-good");
    }

    // Draw full captured filtered waveform & peak 4.0s Log-Mel Spectrogram
    drawStaticOscilloscope(processed.filtered16k);
    drawSpectrogram(processed.spectrogram);

    if (el.specWindowPill) {
      const totalSec = processed.filtered16k.length / DSP.CONFIG.SAMPLE_RATE;
      if (totalSec > 4.6) {
        const s0 = processed.windowStartSec || 0;
        el.specWindowPill.textContent = `Peak 4.0s (${s0.toFixed(1)}–${(s0 + 4.0).toFixed(1)}s)`;
      } else {
        el.specWindowPill.textContent = "4.0s Analysis Window";
      }
    }

    // Run inference (TF.js model if present, else Calibration / Heuristic)
    const inference = await runInference(processed.spectrogram, processed.telemetry);

    state.latestResult = {
      timestamp: new Date(),
      sourceLabel,
      processed,
      inference,
    };

    el.playbackBtn.disabled = false;
    renderResultCard(state.latestResult);
  }

  async function runInference(spec, telemetry) {
    if (state.tfModel && typeof window.tf !== "undefined") {
      try {
        const probs = window.tf.tidy(() => {
          const inputShape = state.tfModel.inputs[0].shape;
          let tensor = window.tf.tensor4d(spec.normalizedTensor, [1, spec.nMels, spec.nFrames, 1]);
          // Support models expecting [batch, frames, mels, 1] if transposed externally
          if (inputShape && inputShape[1] === spec.nFrames && inputShape[2] === spec.nMels) {
            tensor = tensor.transpose([0, 2, 1, 3]);
          }
          const out = state.tfModel.predict(tensor);
          return Array.from(out.dataSync());
        });

        let predictedClass = 0;
        if (probs[1] > probs[predictedClass]) predictedClass = 1;
        if (probs[2] > probs[predictedClass]) predictedClass = 2;

        const turbulenceIndex = Math.max(0, Math.min(100, Math.round((1.0 - probs[0]) * 100)));
        return {
          probabilities: probs,
          predictedClass,
          turbulenceIndex,
          mode: "tfjs",
        };
      } catch (_) {
        // Safe fallback if model shape mismatches
      }
    }
    return DSP.classifyHeuristic(telemetry);
  }

  // ---------------------------------------------------------------------------
  // Canvas Visualizations (60 FPS Oscilloscope & Inferno Log-Mel Spectrogram)
  // ---------------------------------------------------------------------------
  function setSignalQuality(text, cls) {
    el.signalQualityBadge.textContent = text;
    el.signalQualityBadge.className = "quality-pill" + (cls ? " " + cls : "");
  }

  function drawIdleOscilloscope() {
    const canvas = el.oscilloscopeCanvas;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#09171e";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(94, 234, 212, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(183, 215, 226, 0.6)";
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Tap 'TAP TO SCAN' or load a .wav sample to visualize airflow", w / 2, h / 2 - 12);
  }

  function drawLiveOscilloscope() {
    const canvas = el.oscilloscopeCanvas;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const buf = state.liveRingBuffer;
    const len = buf.length;

    ctx.fillStyle = "#09171e";
    ctx.fillRect(0, 0, w, h);

    // Subtle gridlines
    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 1;
    for (let y = h * 0.25; y < h; y += h * 0.25) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Compute live RMS & peak for quality badge & dynamic auto-gain display
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < len; i++) {
      const a = Math.abs(buf[i]);
      sumSq += a * a;
      if (a > peak) peak = a;
    }
    const rms = Math.sqrt(sumSq / len);
    if (peak > 0.94) {
      setSignalQuality("Clipping Risk", "quality-warn");
    } else if (rms < 0.002) {
      setSignalQuality("Too Quiet", "quality-warn");
    } else {
      setSignalQuality("Optimal Signal", "quality-good");
    }

    const displayGain = Math.min(18, Math.max(1.2, 0.42 / Math.max(peak, 0.02)));
    ctx.strokeStyle = "#2dd4bf";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const idx = (state.liveRingPos + Math.floor((x / w) * len)) % len;
      const y = h / 2 - buf[idx] * displayGain * (h * 0.42);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function drawStaticOscilloscope(samples4s) {
    const canvas = el.oscilloscopeCanvas;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = "#09171e";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    let peak = 0;
    for (let i = 0; i < samples4s.length; i++) {
      const a = Math.abs(samples4s[i]);
      if (a > peak) peak = a;
    }
    const scale = (h * 0.44) / Math.max(peak, 0.01);

    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const step = Math.max(1, Math.floor(samples4s.length / w));
    for (let x = 0; x < w; x++) {
      const start = Math.floor((x / w) * samples4s.length);
      let minV = 1;
      let maxV = -1;
      for (let j = 0; j < step && start + j < samples4s.length; j++) {
        const v = samples4s[start + j];
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
      const yTop = h / 2 - maxV * scale;
      const yBot = h / 2 - minV * scale;
      ctx.moveTo(x, yTop);
      ctx.lineTo(x, yBot);
    }
    ctx.stroke();
  }

  function drawIdleSpectrogram() {
    const canvas = el.spectrogramCanvas;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#09171e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(183, 215, 226, 0.6)";
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("64-Band Log-Mel Spectrogram (100–2000 Hz) appears here", canvas.width / 2, canvas.height / 2);
  }

  function drawSpectrogram(spec) {
    const canvas = el.spectrogramCanvas;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;

    const padLeft = 56;
    const padRight = 114;
    const padTop = 14;
    const padBottom = 28;
    const plotW = W - padLeft - padRight;
    const plotH = H - padTop - padBottom;

    ctx.fillStyle = "#09171e";
    ctx.fillRect(0, 0, W, H);

    // Offscreen 249 x 64 image rendered smoothly into plot rectangle
    const offscreen = document.createElement("canvas");
    offscreen.width = spec.nFrames;
    offscreen.height = spec.nMels;
    const octx = offscreen.getContext("2d");
    const img = octx.createImageData(spec.nFrames, spec.nMels);

    // Use dynamic contrast window [maxLog - 9.0, maxLog] (~39 dB range) so breath detail shines
    const hi = spec.maxLog;
    const lo = Math.max(spec.minLog, hi - 9.2);
    const span = Math.max(1e-4, hi - lo);

    for (let m = 0; m < spec.nMels; m++) {
      // Invert Y so low frequencies (100 Hz) sit at bottom and 2000 Hz at top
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
    ctx.drawImage(offscreen, padLeft, padTop, plotW, plotH);

    // Border around spectrogram
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 1;
    ctx.strokeRect(padLeft, padTop, plotW, plotH);

    // Frequency Y-axis labels & Physics Zone Dashed Markers (100 - 2000 Hz)
    const melMin = 2595 * Math.log10(1 + 100 / 700);
    const melMax = 2595 * Math.log10(1 + 2000 / 700);
    const hzToPlotY = (hz) => {
      const mel = 2595 * Math.log10(1 + hz / 700);
      const frac = (mel - melMin) / (melMax - melMin);
      return padTop + plotH * (1 - frac);
    };

    // Subtle horizontal dashed reference markers at 300 Hz, 400 Hz, 1000 Hz
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = "rgba(226, 232, 240, 0.36)";
    ctx.lineWidth = 1;
    for (const boundHz of [300, 400, 1000]) {
      const by = hzToPlotY(boundHz);
      ctx.beginPath();
      ctx.moveTo(padLeft, by);
      ctx.lineTo(padLeft + plotW, by);
      ctx.stroke();
    }
    ctx.restore();

    const yTicks = [100, 300, 400, 1000, 2000];
    ctx.fillStyle = "#cde3eb";
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    for (const hz of yTicks) {
      const y = hzToPlotY(hz);
      ctx.fillText(hz + "Hz", padLeft - 6, y);
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.moveTo(padLeft - 4, y);
      ctx.lineTo(padLeft, y);
      ctx.stroke();
    }

    // Time X-axis labels (0s - 4s)
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let s = 0; s <= 4; s++) {
      const x = padLeft + (s / 4) * plotW;
      ctx.fillText(s + ".0s", x, padTop + plotH + 6);
    }

    // Inferno Colorbar on right
    const cbX = padLeft + plotW + 10;
    const cbW = 10;
    for (let y = 0; y < plotH; y++) {
      const norm = 1 - y / (plotH - 1);
      const lutIdx = Math.round(norm * 255) * 3;
      ctx.fillStyle = `rgb(${INFERNO_LUT[lutIdx]},${INFERNO_LUT[lutIdx + 1]},${INFERNO_LUT[lutIdx + 2]})`;
      ctx.fillRect(cbX, padTop + y, cbW, 1.5);
    }
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.strokeRect(cbX, padTop, cbW, plotH);
    ctx.fillStyle = "#cde3eb";
    ctx.font = "600 9px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Hi", cbX, padTop - 2);
    ctx.fillText("Lo", cbX, padTop + plotH + 4);

    // Right-edge Frequency Zone Brackets (100-300 Hz, 400-1000 Hz, 1000-2000 Hz)
    const zoneSpecs = [
      { lo: 100, hi: 300, label: "100–300 Hz", sub: "Vesicular", color: "#5eead4" },
      { lo: 400, hi: 1000, label: "400–1000 Hz", sub: "Harmonic", color: "#fbbf24" },
      { lo: 1000, hi: 2000, label: "1000–2000 Hz", sub: "Impulse", color: "#fb923c" },
    ];
    const brX = cbX + cbW + 8;
    for (const z of zoneSpecs) {
      const yTop = hzToPlotY(z.hi) + 2;
      const yBot = hzToPlotY(z.lo) - 2;
      const yMid = (yTop + yBot) * 0.5;
      ctx.strokeStyle = z.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(brX, yTop);
      ctx.lineTo(brX + 5, yTop);
      ctx.lineTo(brX + 5, yBot);
      ctx.lineTo(brX, yBot);
      ctx.stroke();

      ctx.fillStyle = z.color;
      ctx.font = "700 9.5px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(z.label, brX + 9, yMid - 5);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "600 8.5px system-ui, sans-serif";
      ctx.fillText(z.sub, brX + 9, yMid + 6);
    }
  }

  function updateExplainableBands(bandEnergy, insight, isLive) {
    if (!bandEnergy || !el.bandVesicularVal) return;
    const v = Math.max(0, Math.min(100, Math.round(bandEnergy.vesicularPct)));
    const h = Math.max(0, Math.min(100, Math.round(bandEnergy.harmonicPct)));
    const t = Math.max(0, Math.min(100, Math.round(bandEnergy.transientPct)));

    el.bandVesicularVal.textContent = `${v}%`;
    el.bandVesicularBar.style.width = `${v}%`;
    el.bandHarmonicVal.textContent = `${h}%`;
    el.bandHarmonicBar.style.width = `${h}%`;
    el.bandImpulseVal.textContent = `${t}%`;
    el.bandImpulseBar.style.width = `${t}%`;

    if (insight) {
      el.bandInsightText.textContent = insight;
    }

    if (el.explainableAcousticsPanel && el.bandLiveBadge) {
      el.explainableAcousticsPanel.classList.toggle("live-animating", Boolean(isLive));
      el.bandLiveBadge.textContent = isLive ? "Live ~18 FPS" : "Locked";
    }
  }

  // ---------------------------------------------------------------------------
  // Result & Triage UI Rendering
  // ---------------------------------------------------------------------------
  function renderResultCard(result, options = {}) {
    const { inference, processed } = result;
    const cls = inference.predictedClass;
    const elevated = CLASS_ELEVATED[cls];
    const t = I18N.getPack(state.lang);
    const clsText = t.classes[cls];
    const probsPct = inference.probabilities.map((p) => Math.round(p * 100));

    el.resultCard.classList.remove("hidden");
    el.resultModePill.textContent =
      inference.mode === "tfjs" ? "On-Device Neural Model" : "Calibration / Heuristic Mode";

    el.predictedClassTitle.textContent = clsText.title;
    el.predictedClassSub.textContent = clsText.subtitle;
    el.patternBanner.className = "pattern-banner " + (elevated ? "pattern-elevated" : "pattern-normal");

    el.turbulenceValue.textContent = `${inference.turbulenceIndex}%`;
    el.turbulenceBar.style.width = `${inference.turbulenceIndex}%`;
    el.turbulenceBarWrap.setAttribute("aria-valuenow", String(inference.turbulenceIndex));

    el.probNormalVal.textContent = `${probsPct[0]}%`;
    el.probNormalBar.style.width = `${probsPct[0]}%`;

    el.probWheezeVal.textContent = `${probsPct[1]}%`;
    el.probWheezeBar.style.width = `${probsPct[1]}%`;

    el.probCrackleVal.textContent = `${probsPct[2]}%`;
    el.probCrackleBar.style.width = `${probsPct[2]}%`;

    updateExplainableBands(
      processed.telemetry.bandEnergy,
      processed.telemetry.bandInsight,
      false
    );

    el.teleCentroid.textContent = `${processed.telemetry.spectralCentroidHz} Hz`;
    el.telePeak.textContent = `${processed.telemetry.peakFreqHz} Hz`;
    el.teleTonal.textContent = `${processed.telemetry.avgTonalProminenceDb} dB`;
    el.teleBursts.textContent = `${processed.telemetry.impulseBursts}`;

    if (elevated) {
      el.advisoryBox.className = "advisory-box advisory-elevated";
      el.advisoryText.textContent = t.advisoryElevated;
      el.specialistSection.classList.add("highlight-elevated");
    } else {
      el.advisoryBox.className = "advisory-box advisory-baseline";
      el.advisoryText.textContent = t.advisoryBaseline;
      el.specialistSection.classList.remove("highlight-elevated");
    }

    if (!options.skipScroll) {
      el.resultCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  // ---------------------------------------------------------------------------
  // Audio Playback of Filtered 16 kHz Lung Sound
  // ---------------------------------------------------------------------------
  function stopPlayback() {
    if (state.playbackSource) {
      try {
        state.playbackSource.stop();
      } catch (_) {}
      state.playbackSource = null;
    }
    el.playbackBtn.textContent = I18N.getPack(state.lang).playAudioBtn;
  }

  async function togglePlayback() {
    if (!state.latestResult) return;
    if (state.playbackSource) {
      stopPlayback();
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") await ctx.resume();

    const sig = state.latestResult.processed.filtered16k;
    const buffer = ctx.createBuffer(1, sig.length, DSP.CONFIG.SAMPLE_RATE);
    buffer.getChannelData(0).set(sig);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.onended = () => {
      state.playbackSource = null;
      el.playbackBtn.textContent = I18N.getPack(state.lang).playAudioBtn;
      ctx.close().catch(() => {});
    };

    state.playbackSource = src;
    el.playbackBtn.textContent = I18N.getPack(state.lang).stopPlaybackBtn;
    src.start();
  }

  // ---------------------------------------------------------------------------
  // Multilingual Indian Voice Readout (Web Speech API)
  // ---------------------------------------------------------------------------
  function speakResult(langCode) {
    if (!state.latestResult) return;
    if (!("speechSynthesis" in window)) {
      alert("Text-to-Speech (speechSynthesis) is not supported in this browser.");
      return;
    }

    window.speechSynthesis.cancel();

    const { inference } = state.latestResult;
    const cls = inference.predictedClass;
    const elevated = CLASS_ELEVATED[cls];
    const idx = inference.turbulenceIndex;

    const pack = I18N.getPack(langCode);
    const meta = I18N.getLanguageMeta(langCode);
    const clsTitle = pack.classes[cls].title;
    const text = elevated ? pack.speechElevated(clsTitle, idx) : pack.speechBaseline(clsTitle, idx);

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = meta.locale;
    utterance.rate = 0.94;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang && v.lang.toLowerCase() === meta.locale.toLowerCase()) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(meta.code));
    if (preferred) utterance.voice = preferred;

    window.speechSynthesis.speak(utterance);
  }

  // ---------------------------------------------------------------------------
  // Local WAV + Acoustic Report Export
  // ---------------------------------------------------------------------------
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || "");
        const commaIdx = res.indexOf(",");
        resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
      };
      reader.onerror = () => reject(new Error("Failed to encode file data."));
      reader.readAsDataURL(blob);
    });
  }

  async function triggerBlobDownload(blob, filename) {
    if (window.NadVayuAndroid && typeof window.NadVayuAndroid.saveFile === "function") {
      try {
        const b64 = await blobToBase64(blob);
        window.NadVayuAndroid.saveFile(filename, blob.type || "application/octet-stream", b64);
        return;
      } catch (_) {}
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function downloadWavAndReport() {
    if (!state.latestResult) return;
    const { timestamp, sourceLabel, processed, inference } = state.latestResult;
    const stamp = timestamp.toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const cls = inference.predictedClass;
    const elevated = CLASS_ELEVATED[cls];
    const enPack = I18N.getPack("en");
    const activePack = I18N.getPack(state.lang);
    const probs = inference.probabilities.map((p) => (p * 100).toFixed(1) + "%");
    const advisoryEn = elevated ? enPack.advisoryElevated : enPack.advisoryBaseline;
    const advisoryLocal = elevated ? activePack.advisoryElevated : activePack.advisoryBaseline;

    // 1. Export 16 kHz bandpass-filtered WAV recording
    const wavBytes = DSP.encodeWav(processed.filtered16k, DSP.CONFIG.SAMPLE_RATE);
    const wavBlob = new Blob([wavBytes], { type: "audio/wav" });
    triggerBlobDownload(wavBlob, `nad_vayu_recording_${stamp}.wav`);

    // 2. Export human-readable objective acoustic screening report
    const reportLines = [
      "============================================================",
      "NAD-VAYU: Acoustic Respiratory Screening & Triage Report",
      "============================================================",
      `Timestamp (UTC)      : ${timestamp.toISOString()}`,
      `Input Source         : ${sourceLabel}`,
      `UI Language          : ${I18N.getLanguageMeta(state.lang).englishName} (${state.lang})`,
      `Inference Mode       : ${inference.mode === "tfjs" ? "On-Device Neural Model (TF.js)" : "Calibration / Heuristic Mode"}`,
      `DSP Pipeline         : 16,000 Hz Mono | 100-2000 Hz Butterworth Bandpass | 64-bin Log-Mel`,
      "",
      "OBJECTIVE ACOUSTIC CLASSIFICATION (NON-DIAGNOSTIC)",
      `  Primary Pattern    : ${enPack.classes[cls].title}`,
      `  Acoustic Summary   : ${enPack.classes[cls].subtitle}`,
      `  Turbulence Index   : ${inference.turbulenceIndex}%`,
      "",
      "CLASS CONFIDENCE BREAKDOWN",
      `  Normal Vesicular Airflow                        : ${probs[0]}`,
      `  Continuous Musical Turbulence (Wheeze Signature): ${probs[1]}`,
      `  Discontinuous Explosive Turbulence (Crackle)    : ${probs[2]}`,
      "",
      "SPECTRAL TELEMETRY",
      `  Spectral Centroid  : ${processed.telemetry.spectralCentroidHz} Hz`,
      `  Peak Mel Frequency : ${processed.telemetry.peakFreqHz} Hz`,
      `  Tonal Prominence   : ${processed.telemetry.avgTonalProminenceDb} dB`,
      `  Sustained Ridge    : ${processed.telemetry.sustainedRunMs} ms`,
      `  HF Excess Kurtosis : ${processed.telemetry.hfExcessKurtosis}`,
      `  HF Impulse Bursts  : ${processed.telemetry.impulseBursts}`,
      "",
      "ACTIONABLE TRIAGE ADVISORY (EN)",
      `  ${advisoryEn}`,
      ...(state.lang !== "en"
        ? ["", `ACTIONABLE TRIAGE ADVISORY (${state.lang.toUpperCase()})`, `  ${activePack.classes[cls].title}`, `  ${advisoryLocal}`]
        : []),
      "",
      "GUARDRAIL DISCLAIMER",
      "  This report provides objective acoustic airflow pattern telemetry",
      "  for screening and educational purposes only. It is NOT a medical",
      "  diagnosis. Share saved recordings with a qualified physician.",
      "============================================================",
    ].join("\n");

    const reportBlob = new Blob([reportLines], { type: "text/plain;charset=utf-8" });
    setTimeout(() => {
      triggerBlobDownload(reportBlob, `nad_vayu_report_${stamp}.txt`);
    }, 350);
  }

  // ---------------------------------------------------------------------------
  // One-Tap Doctor Referral Packet (1080x1520 PNG + Offline QR + Share API)
  // ---------------------------------------------------------------------------
  function getPatientMetadata() {
    return {
      screeningId: (el.metaScreeningId && el.metaScreeningId.value.trim()) || "NV-DEMO-01",
      ageGender: (el.metaAgeGender && el.metaAgeGender.value.trim()) || "Not Specified",
      zone: (el.metaZone && el.metaZone.value) || "Single-Point Quick Scan",
    };
  }

  function canvasToPngBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to encode PNG referral card."));
      }, "image/png");
    });
  }

  async function buildReferralPacketAssets() {
    if (!state.latestResult || !REFERRAL) {
      throw new Error("No screening result available yet.");
    }
    const result = state.latestResult;
    const stamp = result.timestamp.toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const wavFilename = `nad_vayu_recording_${stamp}.wav`;
    const pngFilename = `nad_vayu_referral_${stamp}.png`;
    const metadata = getPatientMetadata();

    const rendered = REFERRAL.renderReferralCard({
      result,
      metadata,
      spectrogramCanvas: el.spectrogramCanvas,
      wavFilename,
    });

    const pngBlob = await canvasToPngBlob(rendered.canvas);
    const wavBytes = DSP.encodeWav(result.processed.filtered16k, DSP.CONFIG.SAMPLE_RATE);
    const wavBlob = new Blob([wavBytes], { type: "audio/wav" });

    return {
      pngBlob,
      wavBlob,
      pngFilename,
      wavFilename,
      qrVersion: rendered.qrVersion,
      metadata,
    };
  }

  function showReferralStatus(message) {
    if (!el.referralPacketStatus) return;
    el.referralPacketStatus.textContent = message;
    el.referralPacketStatus.classList.remove("hidden");
  }

  async function generateDoctorReferralPng() {
    if (!state.latestResult) return;
    try {
      el.generateReferralBtn.disabled = true;
      const packet = await buildReferralPacketAssets();
      triggerBlobDownload(packet.pngBlob, packet.pngFilename);
      showReferralStatus(
        `Saved ${packet.pngFilename} (1080×1520 px, Offline QR v${packet.qrVersion}).`
      );
    } catch (err) {
      alert("Unable to generate referral card: " + err.message);
    } finally {
      el.generateReferralBtn.disabled = false;
    }
  }

  async function shareAudioAndReferralPacket() {
    if (!state.latestResult) return;
    try {
      el.sharePacketBtn.disabled = true;
      const packet = await buildReferralPacketAssets();
      const pngFile = new File([packet.pngBlob], packet.pngFilename, { type: "image/png" });
      const wavFile = new File([packet.wavBlob], packet.wavFilename, { type: "audio/wav" });

      if (window.NadVayuAndroid && typeof window.NadVayuAndroid.shareFiles === "function") {
        const [pngB64, wavB64] = await Promise.all([
          blobToBase64(packet.pngBlob),
          blobToBase64(packet.wavBlob),
        ]);
        const payloadJson = JSON.stringify([
          { filename: packet.pngFilename, mimeType: "image/png", base64: pngB64 },
          { filename: packet.wavFilename, mimeType: "audio/wav", base64: wavB64 },
        ]);
        window.NadVayuAndroid.shareFiles(
          payloadJson,
          `Nad-Vayu Acoustic Screening (${packet.metadata.screeningId})`,
          `Nad-Vayu respiratory acoustic screening summary (${packet.metadata.zone}) with attached .wav auscultation recording.`
        );
        showReferralStatus("Opening Android share sheet with PNG card + .wav audio...");
      } else if (navigator.share && navigator.canShare && navigator.canShare({ files: [pngFile, wavFile] })) {
        await navigator.share({
          title: `Nad-Vayu Acoustic Screening (${packet.metadata.screeningId})`,
          text: `Nad-Vayu respiratory acoustic screening summary (${packet.metadata.zone}) with attached .wav auscultation recording.`,
          files: [pngFile, wavFile],
        });
        showReferralStatus("Referral card (PNG) and audio (.wav) shared via system sheet.");
      } else {
        // Automatic clean file download fallback on desktop / unsupported browsers
        triggerBlobDownload(packet.pngBlob, packet.pngFilename);
        setTimeout(() => triggerBlobDownload(packet.wavBlob, packet.wavFilename), 350);
        showReferralStatus(
          `Direct share unsupported in this browser — downloaded ${packet.pngFilename} + ${packet.wavFilename}.`
        );
      }
    } catch (err) {
      if (err && err.name === "AbortError") {
        showReferralStatus("Share cancelled.");
      } else {
        alert("Unable to share packet: " + err.message);
      }
    } finally {
      el.sharePacketBtn.disabled = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Nearest Lung & Respiratory Specialist Locator (GPS + City/PIN + OSM/Maps)
  // ---------------------------------------------------------------------------
  function haversineKm(lat1, lon1, lat2, lon2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function renderMapQuickLinks(lat, lon, queryText) {
    const specPack = I18N.getSpecialistPack(state.lang);
    el.specialistMapLinks.innerHTML = "";

    const mapsHref =
      typeof lat === "number" && typeof lon === "number"
        ? `https://www.google.com/maps/search/pulmonologist+chest+physician+respiratory+clinic/@${lat.toFixed(5)},${lon.toFixed(5)},14z`
        : `https://www.google.com/maps/search/${encodeURIComponent("pulmonologist chest physician respiratory clinic " + (queryText || ""))}`;

    const gmapsLink = document.createElement("a");
    gmapsLink.className = "map-link-btn";
    gmapsLink.href = mapsHref;
    gmapsLink.target = "_blank";
    gmapsLink.rel = "noopener noreferrer";
    gmapsLink.textContent = specPack.openMapsBtn;
    el.specialistMapLinks.appendChild(gmapsLink);

    if (typeof lat === "number" && typeof lon === "number") {
      const geoLink = document.createElement("a");
      geoLink.className = "map-link-btn";
      geoLink.href = `geo:${lat.toFixed(5)},${lon.toFixed(5)}?q=${encodeURIComponent("pulmonologist chest clinic")}`;
      geoLink.textContent = "Android Maps App";
      el.specialistMapLinks.appendChild(geoLink);
    }
  }

  function renderFacilityList(facilities) {
    const specPack = I18N.getSpecialistPack(state.lang);
    el.specialistList.innerHTML = "";

    for (const item of facilities) {
      const card = document.createElement("div");
      card.className = "facility-card";

      const info = document.createElement("div");
      info.className = "facility-info";

      const title = document.createElement("div");
      title.className = "facility-name";
      title.textContent = item.name;

      const meta = document.createElement("div");
      meta.className = "facility-meta";

      const badge = document.createElement("span");
      badge.className = "facility-badge";
      badge.textContent = item.isSpecialist ? "Respiratory / Chest" : item.category;

      const distSpan = document.createElement("span");
      distSpan.textContent = `${item.distanceKm.toFixed(1)} km`;

      meta.appendChild(badge);
      meta.appendChild(distSpan);
      info.appendChild(title);
      info.appendChild(meta);

      const dirBtn = document.createElement("a");
      dirBtn.className = "facility-dir-btn";
      dirBtn.href = `https://www.google.com/maps/dir/?api=1&destination=${item.lat.toFixed(6)},${item.lon.toFixed(6)}`;
      dirBtn.target = "_blank";
      dirBtn.rel = "noopener noreferrer";
      dirBtn.textContent = specPack.directionsBtn;

      card.appendChild(info);
      card.appendChild(dirBtn);
      el.specialistList.appendChild(card);
    }
  }

  async function queryNominatimFallback(lat, lon) {
    const dLat = 0.055; // ~6 km
    const dLon = 0.065;
    const viewbox = `${(lon - dLon).toFixed(4)},${(lat + dLat).toFixed(4)},${(lon + dLon).toFixed(4)},${(lat - dLat).toFixed(4)}`;
    const terms = ["chest hospital", "hospital", "clinic"];
    const seen = new Set();
    const results = [];

    for (const term of terms) {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&bounded=1&viewbox=${viewbox}&q=${encodeURIComponent(term)}`;
        const resp = await fetch(url);
        if (!resp.ok) continue;
        const rows = await resp.json();
        if (!Array.isArray(rows)) continue;
        for (const row of rows) {
          const rawName = (row.display_name || "").split(",")[0].trim();
          const fLat = Number(row.lat);
          const fLon = Number(row.lon);
          if (!rawName || !Number.isFinite(fLat) || !Number.isFinite(fLon)) continue;
          if (seen.has(rawName.toLowerCase())) continue;
          seen.add(rawName.toLowerCase());
          const isSpecialist = /(pulmo|chest|lung|respirat|thorac|breath)/.test((row.display_name || "").toLowerCase());
          results.push({
            name: rawName,
            lat: fLat,
            lon: fLon,
            isSpecialist,
            category: term === "clinic" ? "Clinic" : "Hospital",
            distanceKm: haversineKm(lat, lon, fLat, fLon),
          });
        }
      } catch (_) {}
    }

    results.sort((a, b) => {
      if (a.isSpecialist !== b.isSpecialist) return a.isSpecialist ? -1 : 1;
      return a.distanceKm - b.distanceKm;
    });
    return results.slice(0, 6);
  }

  async function queryNearbyRespiratoryFacilities(lat, lon) {
    renderMapQuickLinks(lat, lon, "");
    el.specialistList.innerHTML = "";

    if (!navigator.onLine) {
      el.specialistStatus.textContent = `GPS locked (${lat.toFixed(4)}, ${lon.toFixed(4)}). Offline mode: tap Maps button above to open offline maps.`;
      return;
    }

    el.specialistStatus.textContent = `Location (${lat.toFixed(4)}, ${lon.toFixed(4)}) — Searching nearby respiratory clinics & hospitals...`;

    const query = `
      [out:json][timeout:5];
      (
        node["amenity"~"hospital|clinic|doctors"](around:4000,${lat},${lon});
        node["healthcare"~"doctor|clinic|hospital|centre"](around:4000,${lat},${lon});
      );
      out 35;
    `;

    try {
      const controller = new AbortController();
      const timerId = setTimeout(() => controller.abort(), 5000);
      const resp = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: "data=" + encodeURIComponent(query),
        signal: controller.signal,
      });
      clearTimeout(timerId);

      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const elements = Array.isArray(data.elements) ? data.elements : [];

      const seen = new Set();
      const parsed = [];
      for (const node of elements) {
        const tags = node.tags || {};
        const name = (tags.name || tags["name:en"] || "").trim();
        if (!name || seen.has(name.toLowerCase())) continue;

        const fLat = typeof node.lat === "number" ? node.lat : node.center && node.center.lat;
        const fLon = typeof node.lon === "number" ? node.lon : node.center && node.center.lon;
        if (typeof fLat !== "number" || typeof fLon !== "number") continue;

        seen.add(name.toLowerCase());
        const combined = `${name} ${tags["healthcare:speciality"] || ""} ${tags.description || ""}`.toLowerCase();
        const isSpecialist = /(pulmo|chest|lung|respirat|thorac|breath)/.test(combined);
        const category =
          tags.amenity === "hospital" || tags.healthcare === "hospital"
            ? "Hospital"
            : tags.amenity === "doctors" || tags.healthcare === "doctor"
            ? "Physician"
            : "Clinic";

        parsed.push({
          name,
          lat: fLat,
          lon: fLon,
          isSpecialist,
          category,
          distanceKm: haversineKm(lat, lon, fLat, fLon),
        });
      }

      parsed.sort((a, b) => {
        if (a.isSpecialist !== b.isSpecialist) return a.isSpecialist ? -1 : 1;
        return a.distanceKm - b.distanceKm;
      });

      let top = parsed.slice(0, 6);
      if (top.length === 0) {
        top = await queryNominatimFallback(lat, lon);
      }

      if (top.length > 0) {
        el.specialistStatus.textContent = `Showing ${top.length} nearby care facilities (respiratory specialists prioritized):`;
        renderFacilityList(top);
      } else {
        el.specialistStatus.textContent = "No tagged clinics found nearby. Use the Maps buttons above for full specialist listings.";
      }
    } catch (_) {
      const fallback = await queryNominatimFallback(lat, lon);
      if (fallback.length > 0) {
        el.specialistStatus.textContent = `Showing ${fallback.length} nearby care facilities (respiratory specialists prioritized):`;
        renderFacilityList(fallback);
      } else {
        el.specialistStatus.textContent = "Live clinic directory unavailable right now. Use the Maps buttons above to view nearby pulmonologists & chest clinics.";
      }
    }
  }

  function locateNearestSpecialistsByGPS() {
    el.specialistResults.classList.remove("hidden");
    el.specialistList.innerHTML = "";

    if (!navigator.geolocation) {
      el.specialistStatus.textContent = "GPS not supported in this browser. Enter your City or PIN code above.";
      renderMapQuickLinks(null, null, el.locationQueryInput.value.trim());
      return;
    }

    el.specialistStatus.textContent = "Requesting device GPS location...";
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        queryNearbyRespiratoryFacilities(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        el.specialistStatus.textContent = `GPS unavailable (${err.message}). Enter your City or PIN code above, or open Maps directly:`;
        renderMapQuickLinks(null, null, el.locationQueryInput.value.trim() || "India");
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }

  async function locateSpecialistsByCityQuery() {
    const query = el.locationQueryInput.value.trim();
    if (!query) {
      el.locationQueryInput.focus();
      return;
    }

    el.specialistResults.classList.remove("hidden");
    el.specialistList.innerHTML = "";
    renderMapQuickLinks(null, null, query);

    if (!navigator.onLine) {
      el.specialistStatus.textContent = `Offline mode: tap 'Open Pulmonologists in Maps' for "${query}".`;
      return;
    }

    el.specialistStatus.textContent = `Locating "${query}"...`;
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`
      );
      if (!resp.ok) throw new Error("Geocode failed");
      const matches = await resp.json();
      if (Array.isArray(matches) && matches.length > 0) {
        const lat = Number(matches[0].lat);
        const lon = Number(matches[0].lon);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          await queryNearbyRespiratoryFacilities(lat, lon);
          return;
        }
      }
      el.specialistStatus.textContent = `Use the Maps button above to search pulmonologists near "${query}".`;
    } catch (_) {
      el.specialistStatus.textContent = `Use the Maps button above to search pulmonologists near "${query}".`;
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
