/**
 * Nad-Vayu: Multilingual Indian Localization & Voice Readout Pack
 * ================================================================
 * Supports 10 languages across India:
 *   en (English), hi (Hindi), bn (Bengali), mr (Marathi), ta (Tamil),
 *   te (Telugu), gu (Gujarati), kn (Kannada), ml (Malayalam), pa (Punjabi)
 *
 * Guardrail Notice:
 *   All translations strictly describe objective acoustic airflow patterns
 *   and non-alarmist triage advisories — ZERO disease names are used.
 */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.NadVayuI18n = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const LANGUAGES = [
    { code: "en", locale: "en-IN", nativeName: "English", englishName: "English" },
    { code: "hi", locale: "hi-IN", nativeName: "हिन्दी", englishName: "Hindi" },
    { code: "bn", locale: "bn-IN", nativeName: "বাংলা", englishName: "Bengali" },
    { code: "mr", locale: "mr-IN", nativeName: "मराठी", englishName: "Marathi" },
    { code: "ta", locale: "ta-IN", nativeName: "தமிழ்", englishName: "Tamil" },
    { code: "te", locale: "te-IN", nativeName: "తెలుగు", englishName: "Telugu" },
    { code: "gu", locale: "gu-IN", nativeName: "ગુજરાતી", englishName: "Gujarati" },
    { code: "kn", locale: "kn-IN", nativeName: "ಕನ್ನಡ", englishName: "Kannada" },
    { code: "ml", locale: "ml-IN", nativeName: "മലയാളം", englishName: "Malayalam" },
    { code: "pa", locale: "pa-IN", nativeName: "ਪੰਜਾਬੀ", englishName: "Punjabi" },
  ];

  const TRANSLATIONS = {
    en: {
      subtitle: "Acoustic Respiratory Screening & Triage",
      captureTitle: "1. Stethoscope Capture",
      durationLabel: "Scan Duration:",
      guidance: (sec) =>
        `Hold DIY electret stethoscope gently against chest wall. Stay still for a ${sec}-second breathing scan (2–4 breath cycles).`,
      tapToScan: "TAP TO SCAN",
      tapToStop: "TAP TO STOP",
      loadDemoBtn: "Load Sample / Demo Audio (.wav)",
      playAudioBtn: "Play Cleaned Audio",
      stopPlaybackBtn: "Stop Playback",
      oscTitle: "2. Time-Domain Oscilloscope",
      specTitle: "3. Log-Mel Spectrogram (64 Bands)",
      resultTitle: "4. Acoustic Airflow Pattern",
      observedEyebrow: "Observed Acoustic Signature",
      turbulenceLabel: "Airflow Turbulence Index",
      breakdownTitle: "Acoustic Class Confidence Breakdown",
      teleCentroid: "Centroid",
      telePeak: "Peak Freq",
      teleTonal: "Tonal Prom.",
      teleBursts: "HF Bursts",
      advisoryTitle: "Triage Advisory",
      downloadBtn: "Download WAV + Report",
      speakBtnLabel: "Speak (English)",
      speakNativeBtn: "Speak (English)",
      footerDisclaimer: "Nad-Vayu • NCERT Science Exhibition Prototype • Objective Acoustic Screening Only (Zero Medical Diagnosis).",
      classes: [
        {
          title: "Normal Vesicular Airflow",
          short: "Normal Vesicular Airflow",
          subtitle: "Low turbulence, baseline breathing",
        },
        {
          title: "Continuous Musical Turbulence (Wheeze Signature)",
          short: "Continuous Musical Turbulence (Wheeze)",
          subtitle: "Narrowed airway acoustic signature",
        },
        {
          title: "Discontinuous Explosive Turbulence (Crackle Signature)",
          short: "Discontinuous Explosive Turbulence (Crackle)",
          subtitle: "Airway reopening / secretion impulse signature (<20 ms)",
        },
      ],
      advisoryElevated:
        "Elevated acoustic airflow turbulence noted. Please save this recording and share it with a qualified physician during your next routine visit.",
      advisoryBaseline:
        "Baseline vesicular airflow pattern observed. Acoustic turbulence remains within normal reference bounds. Save this recording if you wish to keep a routine log.",
      speechElevated: (clsTitle, idx) =>
        `Nad-Vayu acoustic screening complete. Observed pattern: ${clsTitle}. Airflow turbulence index is ${idx} percent. Elevated acoustic airflow turbulence noted. Please save this recording and share it with a qualified physician during your next routine visit.`,
      speechBaseline: (clsTitle, idx) =>
        `Nad-Vayu acoustic screening complete. Observed pattern: ${clsTitle}. Airflow turbulence index is ${idx} percent. Baseline vesicular airflow pattern observed. This is an objective acoustic screening aid, not a medical diagnosis.`,
    },

    hi: {
      subtitle: "ध्वनि आधारित श्वसन स्क्रीनिंग एवं ट्रायेज",
      captureTitle: "1. स्टेथोस्कोप रिकॉर्डिंग",
      durationLabel: "स्कैन अवधि:",
      guidance: (sec) =>
        `DIY इलेक्ट्रेट स्टेथोस्कोप को छाती पर हल्के से रखें और ${sec} सेकंड की श्वसन रिकॉर्डिंग तक शांत रहें।`,
      tapToScan: "स्कैन शुरू करें",
      tapToStop: "रोकें",
      loadDemoBtn: "सैंपल / डेमो ऑडियो लोड करें (.wav)",
      playAudioBtn: "फ़िल्टर ऑडियो सुनें",
      stopPlaybackBtn: "ऑडियो रोकें",
      oscTitle: "2. टाइम-डोमेन ऑसिलोस्कोप",
      specTitle: "3. लॉग-मेल स्पेक्ट्रोग्राम (64 बैंड)",
      resultTitle: "4. वायु प्रवाह ध्वनि पैटर्न",
      observedEyebrow: "प्राप्त ध्वनि सिग्नेचर",
      turbulenceLabel: "वायु प्रवाह टर्बुलेंस इंडेक्स",
      breakdownTitle: "ध्वनि वर्ग विश्वास विवरण",
      teleCentroid: "सेंट्रॉइड",
      telePeak: "पीक आवृत्ति",
      teleTonal: "टोनल प्रमुखता",
      teleBursts: "HF बर्स्ट",
      advisoryTitle: "ट्रायेज सलाह",
      downloadBtn: "WAV और रिपोर्ट डाउनलोड करें",
      speakBtnLabel: "Speak (English)",
      speakNativeBtn: "सुनें (हिन्दी)",
      footerDisclaimer: "नाद-वायु • NCERT विज्ञान प्रदर्शनी प्रोटोटाइप • केवल वस्तुनिष्ठ ध्वनि स्क्रीनिंग (कोई चिकित्सीय निदान नहीं)।",
      classes: [
        {
          title: "सामान्य वेसिकुलर वायु प्रवाह",
          short: "सामान्य वेसिकुलर वायु प्रवाह",
          subtitle: "कम टर्बुलेंस, सामान्य आधारभूत श्वसन",
        },
        {
          title: "निरंतर संगीतमय टर्बुलेंस (व्हीज़ सिग्नेचर)",
          short: "निरंतर संगीतमय टर्बुलेंस (व्हीज़)",
          subtitle: "संकुचित वायुमार्ग ध्वनि सिग्नेचर",
        },
        {
          title: "विस्फोटक टर्बुलेंस (क्रैकल सिग्नेचर)",
          short: "विस्फोटक टर्बुलेंस (क्रैकल)",
          subtitle: "द्रव/स्राव संबंधी ध्वनि सिग्नेचर",
        },
      ],
      advisoryElevated:
        "वायु प्रवाह में बढ़ी हुई ध्वनि टर्बुलेंस दर्ज की गई है। कृपया इस रिकॉर्डिंग को सुरक्षित रखें और अपनी अगली नियमित जांच में योग्य चिकित्सक के साथ साझा करें।",
      advisoryBaseline:
        "सामान्य वेसिकुलर वायु प्रवाह पैटर्न देखा गया है। ध्वनि टर्बुलेंस सामान्य सीमा के भीतर है। यदि चाहें तो नियमित रिकॉर्ड के लिए इसे सहेजें।",
      speechElevated: (clsTitle, idx) =>
        `नाद वायु ध्वनि जांच पूर्ण हुई। ध्वनि पैटर्न: ${clsTitle}। वायु प्रवाह टर्बुलेंस इंडेक्स ${idx} प्रतिशत है। बढ़ी हुई ध्वनि टर्बुलेंस दर्ज की गई है। कृपया इस रिकॉर्डिंग को सुरक्षित रखें और अपनी अगली नियमित जांच में योग्य चिकित्सक के साथ साझा करें।`,
      speechBaseline: (clsTitle, idx) =>
        `नाद वायु ध्वनि जांच पूर्ण हुई। ध्वनि पैटर्न: ${clsTitle}। वायु प्रवाह टर्बुलेंस इंडेक्स ${idx} प्रतिशत है, जो सामान्य सीमा के भीतर है। यह केवल ध्वनि आधारित स्क्रीनिंग सहायता है, चिकित्सीय निदान नहीं।`,
    },

    bn: {
      subtitle: "শব্দ-ভিত্তিক শ্বাসযন্ত্রের স্ক্রিনিং ও ট্রায়াজ",
      captureTitle: "১. স্টেথোস্কোপ রেকর্ডিং",
      durationLabel: "স্ক্যানের সময়:",
      guidance: (sec) =>
        `DIY ইলেক্ট্রেট স্টেথোস্কোপটি বুকের দেয়ালে আলতো করে ধরে ${sec} সেকেন্ডের শ্বাসচক্রের জন্য স্থির থাকুন।`,
      tapToScan: "স্ক্যান শুরু করুন",
      tapToStop: "থামুন",
      loadDemoBtn: "স্যাম্পল / ডেমো অডিও লোড করুন (.wav)",
      playAudioBtn: "পরিষ্কার অডিও শুনুন",
      stopPlaybackBtn: "অডিও থামান",
      oscTitle: "২. টাইম-ডোমেন অসিলোস্কোপ",
      specTitle: "৩. লগ-মেল স্পেকট্রোগ্রাম (৬৪ ব্যান্ড)",
      resultTitle: "৪. বায়ুপ্রবাহের শব্দ প্যাটার্ন",
      observedEyebrow: "পর্যবেক্ষিত শব্দ সিগনেচার",
      turbulenceLabel: "বায়ুপ্রবাহ টার্বুলেন্স সূচক",
      breakdownTitle: "শব্দ শ্রেণীর আস্থা বিশ্লেষণ",
      teleCentroid: "সেন্ট্রয়েড",
      telePeak: "পিক ফ্রিকোয়েন্সি",
      teleTonal: "টোনাল প্রাধান্য",
      teleBursts: "HF বার্স্ট",
      advisoryTitle: "ট্রায়াজ পরামর্শ",
      downloadBtn: "WAV এবং রিপোর্ট ডাউনলোড করুন",
      speakBtnLabel: "Speak (English)",
      speakNativeBtn: "শুনুন (বাংলা)",
      footerDisclaimer: "নাদ-বায়ু • NCERT বিজ্ঞান প্রদর্শনী প্রোটোটাইপ • শুধুমাত্র বস্তুনিষ্ঠ শব্দ স্ক্রিনিং (চিকিৎসা নির্ণয় নয়)।",
      classes: [
        {
          title: "স্বাভাবিক ভেসিকুলার বায়ুপ্রবাহ",
          short: "স্বাভাবিক ভেসিকুলার বায়ুপ্রবাহ",
          subtitle: "কম টার্বুলেন্স, স্বাভাবিক শ্বাসপ্রশ্বাস",
        },
        {
          title: "নিরবচ্ছিন্ন সুরেলা টার্বুলেন্স (হুইজ সিগনেচার)",
          short: "নিরবচ্ছিন্ন সুরেলা টার্বুলেন্স (হুইজ)",
          subtitle: "সংকুচিত বায়ুপথের শব্দ সিগনেচার",
        },
        {
          title: "বিচ্ছিন্ন বিস্ফোরক টার্বুলেন্স (ক্র্যাকল সিগনেচার)",
          short: "বিচ্ছিন্ন বিস্ফোরক টার্বুলেন্স (ক্র্যাকল)",
          subtitle: "তরল বা নিঃসরণ-সংক্রান্ত শব্দ সিগনেচার",
        },
      ],
      advisoryElevated:
        "বায়ুপ্রবাহে বর্ধিত শব্দ টার্বুলেন্স লক্ষ্য করা গেছে। অনুগ্রহ করে এই রেকর্ডিংটি সংরক্ষণ করুন এবং পরবর্তী নিয়মিত সাক্ষাতে একজন যোগ্য চিকিৎসকের সাথে শেয়ার করুন।",
      advisoryBaseline:
        "স্বাভাবিক ভেসিকুলার বায়ুপ্রবাহের ধরণ লক্ষ্য করা গেছে। শব্দ টার্বুলেন্স স্বাভাবিক সীমার মধ্যে রয়েছে। নিয়মিত লগের জন্য চাইলে সংরক্ষণ করুন।",
      speechElevated: (clsTitle, idx) =>
        `নাদ-বায়ু শব্দ পরীক্ষা সম্পন্ন হয়েছে। পর্যবেক্ষিত প্যাটার্ন: ${clsTitle}। বায়ুপ্রবাহ টার্বুলেন্স সূচক ${idx} শতাংশ। বর্ধিত শব্দ টার্বুলেন্স লক্ষ্য করা গেছে। অনুগ্রহ করে এই রেকর্ডিংটি সংরক্ষণ করুন এবং পরবর্তী নিয়মিত সাক্ষাতে একজন যোগ্য চিকিৎসকের সাথে শেয়ার করুন।`,
      speechBaseline: (clsTitle, idx) =>
        `নাদ-বায়ু শব্দ পরীক্ষা সম্পন্ন হয়েছে। পর্যবেক্ষিত প্যাটার্ন: ${clsTitle}। বায়ুপ্রবাহ টার্বুলেন্স সূচক ${idx} শতাংশ, যা স্বাভাবিক সীমার মধ্যে রয়েছে। এটি শুধুমাত্র একটি শব্দ স্ক্রিনিং সহায়তা, চিকিৎসা নির্ণয় নয়।`,
    },

    mr: {
      subtitle: "ध्वनी आधारित श्वसन तपासणी आणि ट्रायज",
      captureTitle: "१. स्टेथोस्कोप रेकॉर्डिंग",
      durationLabel: "स्कॅन कालावधी:",
      guidance: (sec) =>
        `DIY इलेक्ट्रेट स्टेथोस्कोप छातीवर हलक्या हाताने ठेवा आणि ${sec} सेकंदांच्या श्वसन चक्रासाठी शांत राहा.`,
      tapToScan: "स्कॅन सुरू करा",
      tapToStop: "थांबवा",
      loadDemoBtn: "नमुना / डेमो ऑडिओ लोड करा (.wav)",
      playAudioBtn: "स्वच्छ ऑडिओ ऐका",
      stopPlaybackBtn: "ऑडिओ थांबवा",
      oscTitle: "२. टाइम-डोमेन ऑसिलोस्कोप",
      specTitle: "३. लॉग-मेल स्पेक्ट्रोग्राम (६४ बँड)",
      resultTitle: "४. वायुप्रवाहाचा ध्वनी नमुना",
      observedEyebrow: "नोंदवलेले ध्वनी सिग्नेचर",
      turbulenceLabel: "वायुप्रवाह टर्ब्युलन्स निर्देशांक",
      breakdownTitle: "ध्वनी वर्ग विश्वास तपशील",
      teleCentroid: "सेंट्रॉइड",
      telePeak: "पीक वारंवारता",
      teleTonal: "टोनल तीव्रता",
      teleBursts: "HF बर्स्ट",
      advisoryTitle: "ट्रायज सल्ला",
      downloadBtn: "WAV आणि अहवाल डाउनलोड करा",
      speakBtnLabel: "Speak (English)",
      speakNativeBtn: "ऐका (मराठी)",
      footerDisclaimer: "नाद-वायु • NCERT विज्ञान प्रदर्शन प्रोटोटाइप • केवळ वस्तुनिष्ठ ध्वनी तपासणी (वैद्यकीय निदान नाही).",
      classes: [
        {
          title: "सामान्य वेसिक्युलर वायुप्रवाह",
          short: "सामान्य वेसिक्युलर वायुप्रवाह",
          subtitle: "कमी टर्ब्युलन्स, सामान्य श्वसन",
        },
        {
          title: "सतत संगीतमय टर्ब्युलन्स (व्हीझ सिग्नेचर)",
          short: "सतत संगीतमय टर्ब्युलन्स (व्हीझ)",
          subtitle: "अरुंद वायुमार्गाचे ध्वनी सिग्नेचर",
        },
        {
          title: "तुटक स्फोटक टर्ब्युलन्स (क्रॅकल सिग्नेचर)",
          short: "तुटक स्फोटक टर्ब्युलन्स (क्रॅकल)",
          subtitle: "द्रव किंवा स्राव संबंधित ध्वनी सिग्नेचर",
        },
      ],
      advisoryElevated:
        "वायुप्रवाहात वाढलेली ध्वनी टर्ब्युलन्स आढळली आहे. कृपया ही रेकॉर्डिंग जतन करा आणि पुढील नियमित भेटीत पात्र डॉक्टरांना दाखवा.",
      advisoryBaseline:
        "सामान्य वेसिक्युलर वायुप्रवाहाचा नमुना आढळला आहे. ध्वनी टर्ब्युलन्स सामान्य मर्यादेत आहे. नियमित नोंदीसाठी ही रेकॉर्डिंग जतन करू शकता.",
      speechElevated: (clsTitle, idx) =>
        `नाद-वायु ध्वनी तपासणी पूर्ण झाली. नोंदवलेला नमुना: ${clsTitle}. वायुप्रवाह टर्ब्युलन्स निर्देशांक ${idx} टक्के आहे. वाढलेली ध्वनी टर्ब्युलन्स आढळली आहे. कृपया ही रेकॉर्डिंग जतन करा आणि पुढील नियमित भेटीत पात्र डॉक्टरांसोबत शेअर करा.`,
      speechBaseline: (clsTitle, idx) =>
        `नाद-वायु ध्वनी तपासणी पूर्ण झाली. नोंदवलेला नमुना: ${clsTitle}. वायुप्रवाह टर्ब्युलन्स निर्देशांक ${idx} टक्के आहे आणि तो सामान्य मर्यादेत आहे. ही केवळ ध्वनी तपासणी मदत आहे, वैद्यकीय निदान नाही.`,
    },

    ta: {
      subtitle: "ஒலி அடிப்படையிலான சுவாசப் பரிசோதனை",
      captureTitle: "1. ஸ்டெதாஸ்கோப் பதிவு",
      durationLabel: "பதிவு நேரம்:",
      guidance: (sec) =>
        `DIY ஸ்டெதாஸ்கோப்பை மார்பில் மெதுவாக வைத்து ${sec} வினாடி சுவாசப் பதிவு முடியும் வரை அசையாமல் இருக்கவும்.`,
      tapToScan: "ஸ்கேன் செய்க",
      tapToStop: "நிறுத்துக",
      loadDemoBtn: "மாதிரி / டெமோ ஒலியை ஏற்றவும் (.wav)",
      playAudioBtn: "வடிகட்டிய ஒலியைக் கேட்க",
      stopPlaybackBtn: "ஒலியை நிறுத்த",
      oscTitle: "2. நேர-கள அலைவரைபடம்",
      specTitle: "3. லாக்-மெல் ஸ்பெக்ட்ரோகிராம் (64 பட்டை)",
      resultTitle: "4. காற்றோட்ட ஒலி அமைப்பு",
      observedEyebrow: "கண்டறியப்பட்ட ஒலி அடையாளம்",
      turbulenceLabel: "காற்றோட்ட கொந்தளிப்பு குறியீடு",
      breakdownTitle: "ஒலி வகை நம்பகத்தன்மை விவரம்",
      teleCentroid: "மைய அதிர்வெண்",
      telePeak: "உச்ச அதிர்வெண்",
      teleTonal: "சுர வலிமை",
      teleBursts: "HF துடிப்புகள்",
      advisoryTitle: "வழிகாட்டுதல் ஆலோசனை",
      downloadBtn: "WAV + அறிக்கையைப் பதிவிறக்கவும்",
      speakBtnLabel: "Speak (English)",
      speakNativeBtn: "கேளுங்கள் (தமிழ்)",
      footerDisclaimer: "நாத்-வாயு • NCERT அறிவியல் கண்காட்சி மாதிரி • இது ஒலி பரிசோதனை மட்டுமே (மருத்துவ நோயறிதல் அல்ல).",
      classes: [
        {
          title: "சாதாரண வெசிகுலர் காற்றோட்டம்",
          short: "சாதாரண வெசிகுலர் காற்றோட்டம்",
          subtitle: "குறைந்த கொந்தளிப்பு, இயல்பான சுவாசம்",
        },
        {
          title: "தொடர்ச்சியான இசை போன்ற கொந்தளிப்பு (வீஸ்)",
          short: "தொடர்ச்சியான இசை கொந்தளிப்பு (வீஸ்)",
          subtitle: "குறுகிய காற்றுப்பாதை ஒலி அமைப்பு",
        },
        {
          title: "துண்டிக்கப்பட்ட வெடிப்பு கொந்தளிப்பு (கிராக்கிள்)",
          short: "வெடிப்பு கொந்தளிப்பு (கிராக்கிள்)",
          subtitle: "திரவ/சுரப்பு தொடர்பான ஒலி அமைப்பு",
        },
      ],
      advisoryElevated:
        "காற்றோட்ட ஒலி கொந்தளிப்பு சற்று அதிகமாகப் பதிவாகியுள்ளது. தயவுசெய்து இந்தப் பதிவைச் சேமித்து, உங்கள் அடுத்த வழக்கமான மருத்துவப் பார்வையில் தகுதியான மருத்துவரிடம் பகிரவும்.",
      advisoryBaseline:
        "இயல்பான வெசிகுலர் காற்றோட்ட அமைப்பு காணப்படுகிறது. ஒலி கொந்தளிப்பு சாதாரண வரம்பிற்குள் உள்ளது. தேவைப்பட்டால் பதிவைச் சேமிக்கவும்.",
      speechElevated: (clsTitle, idx) =>
        `நாத் வாயு ஒலி பரிசோதனை முடிந்தது. கண்டறியப்பட்ட அமைப்பு: ${clsTitle}. காற்றோட்ட கொந்தளிப்பு குறியீடு ${idx} சதவீதம். அதிக ஒலி கொந்தளிப்பு பதிவாகியுள்ளது. தயவுசெய்து இந்தப் பதிவைச் சேமித்து, அடுத்த வழக்கமான மருத்துவப் பார்வையில் மருத்துவரிடம் காட்டவும்.`,
      speechBaseline: (clsTitle, idx) =>
        `நாத் வாயு ஒலி பரிசோதனை முடிந்தது. கண்டறியப்பட்ட அமைப்பு: ${clsTitle}. காற்றோட்ட கொந்தளிப்பு குறியீடு ${idx} சதவீதம், இது சாதாரண வரம்பிற்குள் உள்ளது. இது ஒலி பரிசோதனை உதவி மட்டுமே, மருத்துவ நோயறிதல் அல்ல.`,
    },

    te: {
      subtitle: "శబ్ద ఆధారిత శ్వాసకోశ స్క్రీనింగ్ & ట్రయాజ్",
      captureTitle: "1. స్టెతస్కోప్ రికార్డింగ్",
      durationLabel: "స్కాన్ సమయం:",
      guidance: (sec) =>
        `DIY ఎలెక్ట్రెట్ స్టెతస్కోప్‌ను ఛాతీపై సున్నితంగా ఉంచి ${sec} సెకన్ల శ్వాస రికార్డింగ్ వరకు కదలకుండా ఉండండి.`,
      tapToScan: "స్కాన్ ప్రారంభించండి",
      tapToStop: "ఆపండి",
      loadDemoBtn: "నమూనా / డెమో ఆడియో లోడ్ చేయండి (.wav)",
      playAudioBtn: "శుభ్రమైన ఆడియో వినండి",
      stopPlaybackBtn: "ఆడియో ఆపండి",
      oscTitle: "2. టైమ్-డొమైన్ ఆసిలోస్కోప్",
      specTitle: "3. లాగ్-మెల్ స్పెక్ట్రోగ్రామ్ (64 బ్యాండ్లు)",
      resultTitle: "4. వాయు ప్రవాహ శబ్ద నమూనా",
      observedEyebrow: "గుర్తించిన శబ్ద సంకేతం",
      turbulenceLabel: "వాయు ప్రవాహ టర్బులెన్స్ సూచిక",
      breakdownTitle: "శబ్ద తరగతి విశ్వాస వివరాలు",
      teleCentroid: "సెంట్రాయిడ్",
      telePeak: "పీక్ ఫ్రీక్వెన్సీ",
      teleTonal: "టోనల్ స్థాయి",
      teleBursts: "HF బర్స్ట్‌లు",
      advisoryTitle: "ట్రయాజ్ సూచన",
      downloadBtn: "WAV + నివేదికను డౌన్‌లోడ్ చేయండి",
      speakBtnLabel: "Speak (English)",
      speakNativeBtn: "వినండి (తెలుగు)",
      footerDisclaimer: "నాద్-వాయు • NCERT సైన్స్ ఎగ్జిబిషన్ నమూనా • ఇది వస్తునిష్ఠ శబ్ద స్క్రీనింగ్ మాత్రమే (వైద్య నిర్ధారణ కాదు).",
      classes: [
        {
          title: "సాధారణ వెసిక్యులర్ వాయు ప్రవాహం",
          short: "సాధారణ వెసిక్యులర్ వాయు ప్రవాహం",
          subtitle: "తక్కువ టర్బులెన్స్, సాధారణ శ్వాస",
        },
        {
          title: "నిరంతర సంగీతమయ టర్బులెన్స్ (వీజ్ సిగ్నేచర్)",
          short: "నిరంతర సంగీత టర్బులెన్స్ (వీజ్)",
          subtitle: "ఇరుకైన వాయుమార్గ శబ్ద సంకేతం",
        },
        {
          title: "విచ్ఛిన్న విస్ఫోటన టర్బులెన్స్ (క్రాకిల్ సిగ్నేచర్)",
          short: "విస్ఫోటన టర్బులెన్స్ (క్రాకిల్)",
          subtitle: "ద్రవ/స్రావ సంబంధిత శబ్ద సంకేతం",
        },
      ],
      advisoryElevated:
        "వాయు ప్రవాహంలో అధిక శబ్ద టర్బులెన్స్ గుర్తించబడింది. దయచేసి ఈ రికార్డింగ్‌ను భద్రపరచి, మీ తదుపరి సాధారణ సందర్శనలో అర్హత కలిగిన వైద్యుడితో పంచుకోండి.",
      advisoryBaseline:
        "సాధారణ వెసిక్యులర్ వాయు ప్రవాహ నమూనా గమనించబడింది. శబ్ద టర్బులెన్స్ సాధారణ పరిమితుల్లో ఉంది. కావాలంటే రికార్డింగ్‌ను సేవ్ చేసుకోండి.",
      speechElevated: (clsTitle, idx) =>
        `నాద్ వాయు శబ్ద స్క్రీనింగ్ పూర్తయింది. గుర్తించిన నమూనా: ${clsTitle}. వాయు ప్రవాహ టర్బులెన్స్ సూచిక ${idx} శాతం. అధిక శబ్ద టర్బులెన్స్ గుర్తించబడింది. దయచేసి ఈ రికార్డింగ్‌ను సేవ్ చేసి తదుపరి సాధారణ పరీక్షలో డాక్టర్‌కు చూపించండి.`,
      speechBaseline: (clsTitle, idx) =>
        `నాద్ వాయు శబ్ద స్క్రీనింగ్ పూర్తయింది. గుర్తించిన నమూనా: ${clsTitle}. వాయు ప్రవాహ టర్బులెన్స్ సూచిక ${idx} శాతం, ఇది సాధారణ పరిమితుల్లో ఉంది. ఇది శబ్ద ఆధారిత స్క్రీనింగ్ సహాయం మాత్రమే, వైద్య నిర్ధారణ కాదు.`,
    },

    gu: {
      subtitle: "ધ્વનિ આધારિત શ્વસન સ્ક્રીનિંગ અને ટ્રાયેજ",
      captureTitle: "1. સ્ટેથોસ્કોપ રેકોર્ડિંગ",
      durationLabel: "સ્કેન સમય:",
      guidance: (sec) =>
        `DIY ઇલેક્ટ્રેટ સ્ટેથોસ્કોપ છાતી પર હળવેથી રાખો અને ${sec} સેકન્ડના શ્વાસ સ્કેન દરમિયાન સ્થિર રહો.`,
      tapToScan: "સ્કેન શરૂ કરો",
      tapToStop: "રોકો",
      loadDemoBtn: "નમૂનો / ડેમો ઓડિયો લોડ કરો (.wav)",
      playAudioBtn: "સ્વચ્છ ઓડિયો સાંભળો",
      stopPlaybackBtn: "ઓડિયો બંધ કરો",
      oscTitle: "2. ટાઇમ-ડોમેન ઓસિલોસ્કોપ",
      specTitle: "3. લોગ-મેલ સ્પેક્ટ્રોગ્રામ (64 બેન્ડ)",
      resultTitle: "4. હવા પ્રવાહ ધ્વનિ પેટર્ન",
      observedEyebrow: "નોંધાયેલ ધ્વનિ સિગ્નેચર",
      turbulenceLabel: "હવા પ્રવાહ ટર્બ્યુલન્સ ઇન્ડેક્સ",
      breakdownTitle: "ધ્વનિ વર્ગ વિશ્વાસ વિગત",
      teleCentroid: "સેન્ટ્રોઇડ",
      telePeak: "પીક આવૃત્તિ",
      teleTonal: "ટોનલ તીવ્રતા",
      teleBursts: "HF બર્સ્ટ",
      advisoryTitle: "ટ્રાયેજ સલાહ",
      downloadBtn: "WAV + રિપોર્ટ ડાઉનલોડ કરો",
      speakBtnLabel: "Speak (English)",
      speakNativeBtn: "સાંભળો (ગુજરાતી)",
      footerDisclaimer: "નાદ-વાયુ • NCERT વિજ્ઞાન પ્રદર્શન પ્રોટોટાઇપ • ફક્ત વસ્તુનિષ્ઠ ધ્વનિ સ્ક્રીનિંગ (તબીબી નિદાન નથી).",
      classes: [
        {
          title: "સામાન્ય વેસિક્યુલર હવા પ્રવાહ",
          short: "સામાન્ય વેસિક્યુલર હવા પ્રવાહ",
          subtitle: "ઓછું ટર્બ્યુલન્સ, સામાન્ય શ્વાસોચ્છ્વાસ",
        },
        {
          title: "સતત સંગીતમય ટર્બ્યુલન્સ (વ્હીઝ સિગ્નેચર)",
          short: "સતત સંગીતમય ટર્બ્યુલન્સ (વ્હીઝ)",
          subtitle: "સાંકડા શ્વાસમાર્ગનું ધ્વનિ સિગ્નેચર",
        },
        {
          title: "તૂટક વિસ્ફોટક ટર્બ્યુલન્સ (ક્રેકલ સિગ્નેચર)",
          short: "વિસ્ફોટક ટર્બ્યુલન્સ (ક્રેકલ)",
          subtitle: "પ્રવાહી/સ્ત્રાવ સંબંધિત ધ્વનિ સિગ્નેચર",
        },
      ],
      advisoryElevated:
        "હવાના પ્રવાહમાં વધેલું ધ્વનિ ટર્બ્યુલન્સ નોંધાયું છે. કૃપા કરીને આ રેકોર્ડિંગ સાચવો અને તમારી આગામી નિયમિત મુલાકાત દરમિયાન લાયક ડૉક્ટર સાથે શેર કરો.",
      advisoryBaseline:
        "સામાન્ય વેસિક્યુલર હવા પ્રવાહ પેટર્ન જોવા મળી છે. ધ્વનિ ટર્બ્યુલન્સ સામાન્ય મર્યાદામાં છે. નિયમિત નોંધ માટે આ રેકોર્ડિંગ સાચવી શકો છો.",
      speechElevated: (clsTitle, idx) =>
        `નાદ વાયુ ધ્વનિ તપાસ પૂર્ણ થઈ. નોંધાયેલ પેટર્ન: ${clsTitle}. હવા પ્રવાહ ટર્બ્યુલન્સ ઇન્ડેક્સ ${idx} ટકા છે. વધેલું ધ્વનિ ટર્બ્યુલન્સ નોંધાયું છે. કૃપા કરીને આ રેકોર્ડિંગ સાચવો અને આગામી નિયમિત મુલાકાતમાં ડૉક્ટરને બતાવો.`,
      speechBaseline: (clsTitle, idx) =>
        `નાદ વાયુ ધ્વનિ તપાસ પૂર્ણ થઈ. નોંધાયેલ પેટર્ન: ${clsTitle}. હવા પ્રવાહ ટર્બ્યુલન્સ ઇન્ડેક્સ ${idx} ટકા છે, જે સામાન્ય મર્યાદામાં છે. આ માત્ર ધ્વનિ સ્ક્રીનિંગ સહાય છે, તબીબી નિદાન નથી.`,
    },

    kn: {
      subtitle: "ಧ್ವನಿ ಆಧಾರಿತ ಉಸಿರಾಟ ಸ್ಕ್ರೀನಿಂಗ್ ಮತ್ತು ಟ್ರಯಾಜ್",
      captureTitle: "1. ಸ್ಟೆತೊಸ್ಕೋಪ್ ರೆಕಾರ್ಡಿಂಗ್",
      durationLabel: "ಸ್ಕ್ಯಾನ್ ಅವಧಿ:",
      guidance: (sec) =>
        `DIY ಎಲೆಕ್ಟ್ರೆಟ್ ಸ್ಟೆತೊಸ್ಕೋಪ್ ಅನ್ನು ಎದೆಯ ಮೇಲೆ ಮೃದುವಾಗಿ ಇರಿಸಿ ಮತ್ತು ${sec} ಸೆಕೆಂಡ್ ಉಸಿರಾಟದ ಸ್ಕ್ಯಾನ್ ಸಮಯದಲ್ಲಿ ಸ್ಥಿರವಾಗಿರಿ.`,
      tapToScan: "ಸ್ಕ್ಯಾನ್ ಆರಂಭಿಸಿ",
      tapToStop: "ನಿಲ್ಲಿಸಿ",
      loadDemoBtn: "ಮಾದರಿ / ಡೆಮೊ ಆಡಿಯೋ ಲೋಡ್ ಮಾಡಿ (.wav)",
      playAudioBtn: "ಶುದ್ಧ ಆಡಿಯೋ ಕೇಳಿ",
      stopPlaybackBtn: "ಆಡಿಯೋ ನಿಲ್ಲಿಸಿ",
      oscTitle: "2. ಟೈಮ್-ಡೊಮೇನ್ ಆಸಿಲೋಸ್ಕೋಪ್",
      specTitle: "3. ಲಾಗ್-ಮೆಲ್ ಸ್ಪೆಕ್ಟ್ರೋಗ್ರಾಮ್ (64 ಬ್ಯಾಂಡ್)",
      resultTitle: "4. ವಾಯುಪ್ರವಾಹ ಧ್ವನಿ ಮಾದರಿ",
      observedEyebrow: "ಗಮನಿಸಿದ ಧ್ವನಿ ಗುರುತು",
      turbulenceLabel: "ವಾಯುಪ್ರವಾಹ ಟರ್ಬ್ಯುಲೆನ್ಸ್ ಸೂಚ್ಯಂಕ",
      breakdownTitle: "ಧ್ವನಿ ವರ್ಗ ವಿಶ್ವಾಸ ವಿವರ",
      teleCentroid: "ಸೆಂಟ್ರಾಯ್ಡ್",
      telePeak: "ಗರಿಷ್ಠ ಆವರ್ತನ",
      teleTonal: "ಟೋನಲ್ ತೀವ್ರತೆ",
      teleBursts: "HF ಬರ್ಸ್ಟ್",
      advisoryTitle: "ಟ್ರಯಾಜ್ ಸಲಹೆ",
      downloadBtn: "WAV + ವರದಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ",
      speakBtnLabel: "Speak (English)",
      speakNativeBtn: "ಕೇಳಿ (ಕನ್ನಡ)",
      footerDisclaimer: "ನಾದ್-ವಾಯು • NCERT ವಿಜ್ಞಾನ ಪ್ರದರ್ಶನ ಮಾದರಿ • ಕೇವಲ ವಸ್ತುನಿಷ್ಠ ಧ್ವನಿ ಸ್ಕ್ರೀನಿಂಗ್ (ವೈದ್ಯಕೀಯ ರೋಗನಿರ್ಣಯವಲ್ಲ).",
      classes: [
        {
          title: "ಸಾಮಾನ್ಯ ವೆಸಿಕ್ಯುಲರ್ ವಾಯುಪ್ರವಾಹ",
          short: "ಸಾಮಾನ್ಯ ವೆಸಿಕ್ಯುಲರ್ ವಾಯುಪ್ರವಾಹ",
          subtitle: "ಕಡಿಮೆ ಟರ್ಬ್ಯುಲೆನ್ಸ್, ಸಹಜ ಉಸಿರಾಟ",
        },
        {
          title: "ನಿರಂತರ ಸಂಗೀತಮಯ ಟರ್ಬ್ಯುಲೆನ್ಸ್ (ವ್ಹೀಜ್ ಗುರುತು)",
          short: "ನಿರಂತರ ಸಂಗೀತ ಟರ್ಬ್ಯುಲೆನ್ಸ್ (ವ್ಹೀಜ್)",
          subtitle: "ಸಂಕೀರ್ಣ ವಾಯುಮಾರ್ಗದ ಧ್ವನಿ ಗುರುತು",
        },
        {
          title: "ತುಂಡಾದ ಸ್ಫೋಟಕ ಟರ್ಬ್ಯುಲೆನ್ಸ್ (ಕ್ರ್ಯಾಕಲ್ ಗುರುತು)",
          short: "ಸ್ಫೋಟಕ ಟರ್ಬ್ಯುಲೆನ್ಸ್ (ಕ್ರ್ಯಾಕಲ್)",
          subtitle: "ದ್ರವ/ಸ್ರಾವ ಸಂಬಂಧಿತ ಧ್ವನಿ ಗುರುತು",
        },
      ],
      advisoryElevated:
        "ವಾಯುಪ್ರವಾಹದಲ್ಲಿ ಹೆಚ್ಚಿದ ಧ್ವನಿ ಟರ್ಬ್ಯುಲೆನ್ಸ್ ಕಂಡುಬಂದಿದೆ. ದಯವಿಟ್ಟು ಈ ರೆಕಾರ್ಡಿಂಗ್ ಅನ್ನು ಉಳಿಸಿ ಮತ್ತು ನಿಮ್ಮ ಮುಂದಿನ ನಿಯಮಿತ ಭೇಟಿಯಲ್ಲಿ ಅರ್ಹ ವೈದ್ಯರೊಂದಿಗೆ ಹಂಚಿಕೊಳ್ಳಿ.",
      advisoryBaseline:
        "ಸಾಮಾನ್ಯ ವೆಸಿಕ್ಯುಲರ್ ವಾಯುಪ್ರವಾಹ ಮಾದರಿ ಕಂಡುಬಂದಿದೆ. ಧ್ವನಿ ಟರ್ಬ್ಯುಲೆನ್ಸ್ ಸಾಮಾನ್ಯ ಮಿತಿಯಲ್ಲಿದೆ. ಬೇಕಿದ್ದರೆ ರೆಕಾರ್ಡಿಂಗ್ ಉಳಿಸಿ.",
      speechElevated: (clsTitle, idx) =>
        `ನಾದ್ ವಾಯು ಧ್ವನಿ ಪರೀಕ್ಷೆ ಪೂರ್ಣಗೊಂಡಿದೆ. ಗಮನಿಸಿದ ಮಾದರಿ: ${clsTitle}. ವಾಯುಪ್ರವಾಹ ಟರ್ಬ್ಯುಲೆನ್ಸ್ ಸೂಚ್ಯಂಕ ಶೇಕಡಾ ${idx}. ಹೆಚ್ಚಿದ ಧ್ವನಿ ಟರ್ಬ್ಯುಲೆನ್ಸ್ ಕಂಡುಬಂದಿದೆ. ದಯವಿಟ್ಟು ಈ ರೆಕಾರ್ಡಿಂಗ್ ಅನ್ನು ಉಳಿಸಿ ಮತ್ತು ಮುಂದಿನ ನಿಯಮಿತ ಭೇಟಿಯಲ್ಲಿ ವೈದ್ಯರಿಗೆ ತೋರಿಸಿ.`,
      speechBaseline: (clsTitle, idx) =>
        `ನಾದ್ ವಾಯು ಧ್ವನಿ ಪರೀಕ್ಷೆ ಪೂರ್ಣಗೊಂಡಿದೆ. ಗಮನಿಸಿದ ಮಾದರಿ: ${clsTitle}. ವಾಯುಪ್ರವಾಹ ಟರ್ಬ್ಯುಲೆನ್ಸ್ ಸೂಚ್ಯಂಕ ಶೇಕಡಾ ${idx}, ಇದು ಸಾಮಾನ್ಯ ಮಿತಿಯಲ್ಲಿದೆ. ಇದು ಕೇವಲ ಧ್ವನಿ ಸ್ಕ್ರೀನಿಂಗ್ ಸಹಾಯ, ವೈದ್ಯಕೀಯ ರೋಗನಿರ್ಣಯವಲ್ಲ.`,
    },

    ml: {
      subtitle: "ശബ്ദാധിഷ്ഠിത ശ്വസന സ്ക്രീനിംഗും ട്രയാജും",
      captureTitle: "1. സ്റ്റെതസ്കോപ്പ് റെക്കോർഡിംഗ്",
      durationLabel: "സ്കാൻ സമയം:",
      guidance: (sec) =>
        `DIY ഇലക്ട്രെറ്റ് സ്റ്റെതസ്കോപ്പ് നെഞ്ചിൽ മൃദുവായി വച്ച് ${sec} സെക്കൻഡ് ശ്വാസസ്കാൻ സമയത്ത് അനങ്ങാതിരിക്കുക.`,
      tapToScan: "സ്കാൻ തുടങ്ങുക",
      tapToStop: "നിർത്തുക",
      loadDemoBtn: "സാമ്പിൾ / ഡെമോ ഓഡിയോ ലോഡ് ചെയ്യുക (.wav)",
      playAudioBtn: "ശുദ്ധമായ ഓഡിയോ കേൾക്കുക",
      stopPlaybackBtn: "ഓഡിയോ നിർത്തുക",
      oscTitle: "2. ടൈം-ഡൊമെയ്ൻ ഓസിലോസ്കോപ്പ്",
      specTitle: "3. ലോഗ്-മെൽ സ്പെക്ട്രോഗ്രാം (64 ബാൻഡ്)",
      resultTitle: "4. വായുപ്രവാഹ ശബ്ദ മാതൃക",
      observedEyebrow: "നിരീക്ഷിച്ച ശബ്ദ സിഗ്നേച്ചർ",
      turbulenceLabel: "വായുപ്രവാഹ ടർബുലൻസ് സൂചിക",
      breakdownTitle: "ശബ്ദ വിഭാഗ വിശ്വാസ്യത",
      teleCentroid: "സെൻട്രോയിഡ്",
      telePeak: "പീക്ക് ഫ്രീക്വൻസി",
      teleTonal: "ടോണൽ തീവ്രത",
      teleBursts: "HF ബർസ്റ്റുകൾ",
      advisoryTitle: "ട്രയാജ് നിർദ്ദേശം",
      downloadBtn: "WAV + റിപ്പോർട്ട് ഡൗൺലോഡ് ചെയ്യുക",
      speakBtnLabel: "Speak (English)",
      speakNativeBtn: "കേൾക്കുക (മലയാളം)",
      footerDisclaimer: "നാദ്-വായു • NCERT ശാസ്ത്ര പ്രദർശന മാതൃക • വസ്തുനിഷ്ഠ ശബ്ദ സ്ക്രീനിംഗ് മാത്രം (വൈദ്യനിർണ്ണയമല്ല).",
      classes: [
        {
          title: "സാധാരണ വെസിക്കുലാർ വായുപ്രവാഹം",
          short: "സാധാരണ വെസിക്കുലാർ വായുപ്രവാഹം",
          subtitle: "കുറഞ്ഞ ടർബുലൻസ്, സാധാരണ ശ്വസനം",
        },
        {
          title: "തുടർച്ചയായ സംഗീതമയ ടർബുലൻസ് (വീസ് സിഗ്നേച്ചർ)",
          short: "തുടർച്ചയായ സംഗീത ടർബുലൻസ് (വീസ്)",
          subtitle: "ഇടുങ്ങിയ ശ്വാസനാള ശബ്ദ സിഗ്നേച്ചർ",
        },
        {
          title: "വിഘടിത സ്ഫോടനാത്മക ടർബുലൻസ് (ക്രാക്കിൾ സിഗ്നേച്ചർ)",
          short: "സ്ഫോടനാത്മക ടർബുലൻസ് (ക്രാക്കിൾ)",
          subtitle: "ദ്രാവക/സ്രവ സംബന്ധമായ ശബ്ദ സിഗ്നേച്ചർ",
        },
      ],
      advisoryElevated:
        "വായുപ്രവാഹത്തിൽ ഉയർന്ന ശബ്ദ ടർബുലൻസ് രേഖപ്പെടുത്തിയിട്ടുണ്ട്. ദയവായി ഈ റെക്കോർഡിംഗ് സൂക്ഷിക്കുക, അടുത്ത പതിവ് സന്ദർശനത്തിൽ യോഗ്യനായ ഒരു ഡോക്ടറുമായി പങ്കിടുക.",
      advisoryBaseline:
        "സാധാരണ വെസിക്കുലാർ വായുപ്രവാഹ മാതൃക നിരീക്ഷിച്ചു. ശബ്ദ ടർബുലൻസ് സാധാരണ പരിധിക്കുള്ളിലാണ്. ആവശ്യമെങ്കിൽ റെക്കോർഡിംഗ് സൂക്ഷിക്കാം.",
      speechElevated: (clsTitle, idx) =>
        `നാദ് വായു ശബ്ദ പരിശോധന പൂർത്തിയായി. നിരീക്ഷിച്ച മാതൃക: ${clsTitle}. വായുപ്രവാഹ ടർബുലൻസ് സൂചിക ${idx} ശതമാനം. ഉയർന്ന ശബ്ദ ടർബുലൻസ് രേഖപ്പെടുത്തിയിട്ടുണ്ട്. ദയവായി ഈ റെക്കോർഡിംഗ് സൂക്ഷിച്ച് അടുത്ത പതിവ് സന്ദർശനത്തിൽ ഡോക്ടറെ കാണിക്കുക.`,
      speechBaseline: (clsTitle, idx) =>
        `നാദ് വായു ശബ്ദ പരിശോധന പൂർത്തിയായി. നിരീക്ഷിച്ച മാതൃക: ${clsTitle}. വായുപ്രവാഹ ടർബുലൻസ് സൂചിക ${idx} ശതമാനം, സാധാരണ പരിധിക്കുള്ളിലാണ്. ഇത് ശബ്ദ സ്ക്രീനിംഗ് സഹായം മാത്രമാണ്, വൈദ്യനിർണ്ണയമല്ല.`,
    },

    pa: {
      subtitle: "ਆਵਾਜ਼ ਆਧਾਰਿਤ ਸਾਹ ਸਕ੍ਰੀਨਿੰਗ ਅਤੇ ਟ੍ਰਾਇਜ",
      captureTitle: "1. ਸਟੈਥੋਸਕੋਪ ਰਿਕਾਰਡਿੰਗ",
      durationLabel: "ਸਕੈਨ ਸਮਾਂ:",
      guidance: (sec) =>
        `DIY ਇਲੈਕਟ੍ਰੇਟ ਸਟੈਥੋਸਕੋਪ ਨੂੰ ਛਾਤੀ 'ਤੇ ਹਲਕਾ ਜਿਹਾ ਰੱਖੋ ਅਤੇ ${sec} ਸਕਿੰਟ ਦੀ ਸਾਹ ਰਿਕਾਰਡਿੰਗ ਦੌਰਾਨ ਸ਼ਾਂਤ ਰਹੋ।`,
      tapToScan: "ਸਕੈਨ ਸ਼ੁਰੂ ਕਰੋ",
      tapToStop: "ਰੋਕੋ",
      loadDemoBtn: "ਨਮੂਨਾ / ਡੈਮੋ ਆਡੀਓ ਲੋਡ ਕਰੋ (.wav)",
      playAudioBtn: "ਸਾਫ਼ ਆਡੀਓ ਸੁਣੋ",
      stopPlaybackBtn: "ਆਡੀਓ ਰੋਕੋ",
      oscTitle: "2. ਟਾਈਮ-ਡੋਮੇਨ ਔਸਿਲੋਸਕੋਪ",
      specTitle: "3. ਲੌਗ-ਮੇਲ ਸਪੈਕਟ੍ਰੋਗ੍ਰਾਮ (64 ਬੈਂਡ)",
      resultTitle: "4. ਹਵਾ ਪ੍ਰਵਾਹ ਆਵਾਜ਼ ਪੈਟਰਨ",
      observedEyebrow: "ਦਰਜ ਆਵਾਜ਼ ਸਿਗਨੇਚਰ",
      turbulenceLabel: "ਹਵਾ ਪ੍ਰਵਾਹ ਟਰਬੂਲੈਂਸ ਸੂਚਕ",
      breakdownTitle: "ਆਵਾਜ਼ ਸ਼੍ਰੇਣੀ ਭਰੋਸਾ ਵੇਰਵਾ",
      teleCentroid: "ਸੈਂਟਰੌਇਡ",
      telePeak: "ਪੀਕ ਫ੍ਰੀਕੁਐਂਸੀ",
      teleTonal: "ਟੋਨਲ ਪ੍ਰਮੁੱਖਤਾ",
      teleBursts: "HF ਬਰਸਟ",
      advisoryTitle: "ਟ੍ਰਾਇਜ ਸਲਾਹ",
      downloadBtn: "WAV ਅਤੇ ਰਿਪੋਰਟ ਡਾਊਨਲੋਡ ਕਰੋ",
      speakBtnLabel: "Speak (English)",
      speakNativeBtn: "ਸੁਣੋ (ਪੰਜਾਬੀ)",
      footerDisclaimer: "ਨਾਦ-ਵਾਯੂ • NCERT ਵਿਗਿਆਨ ਪ੍ਰਦਰਸ਼ਨੀ ਪ੍ਰੋਟੋਟਾਈਪ • ਸਿਰਫ਼ ਆਵਾਜ਼ ਆਧਾਰਿਤ ਸਕ੍ਰੀਨਿੰਗ (ਡਾਕਟਰੀ ਜਾਂਚ ਨਹੀਂ)।",
      classes: [
        {
          title: "ਸਧਾਰਨ ਵੈਸੀਕੁਲਰ ਹਵਾ ਪ੍ਰਵਾਹ",
          short: "ਸਧਾਰਨ ਵੈਸੀਕੁਲਰ ਹਵਾ ਪ੍ਰਵਾਹ",
          subtitle: "ਘੱਟ ਟਰਬੂਲੈਂਸ, ਆਮ ਸਾਹ ਪ੍ਰਕਿਰਿਆ",
        },
        {
          title: "ਲਗਾਤਾਰ ਸੰਗੀਤਕ ਟਰਬੂਲੈਂਸ (ਵ੍ਹੀਜ਼ ਸਿਗਨੇਚਰ)",
          short: "ਲਗਾਤਾਰ ਸੰਗੀਤਕ ਟਰਬੂਲੈਂਸ (ਵ੍ਹੀਜ਼)",
          subtitle: "ਤੰਗ ਸਾਹ ਮਾਰਗ ਦਾ ਆਵਾਜ਼ ਸਿਗਨੇਚਰ",
        },
        {
          title: "ਟੁੱਟਵੀਂ ਧਮਾਕੇਦਾਰ ਟਰਬੂਲੈਂਸ (ਕ੍ਰੈਕਲ ਸਿਗਨੇਚਰ)",
          short: "ਧਮਾਕੇਦਾਰ ਟਰਬੂਲੈਂਸ (ਕ੍ਰੈਕਲ)",
          subtitle: "ਤਰਲ/ਰਿਸਾਅ ਸੰਬੰਧੀ ਆਵਾਜ਼ ਸਿਗਨੇਚਰ",
        },
      ],
      advisoryElevated:
        "ਹਵਾ ਦੇ ਪ੍ਰਵਾਹ ਵਿੱਚ ਵਧੀ ਹੋਈ ਆਵਾਜ਼ ਟਰਬੂਲੈਂਸ ਦਰਜ ਕੀਤੀ ਗਈ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਇਸ ਰਿਕਾਰਡਿੰਗ ਨੂੰ ਸੁਰੱਖਿਅਤ ਰੱਖੋ ਅਤੇ ਆਪਣੀ ਅਗਲੀ ਨਿਯਮਤ ਮੁਲਾਕਾਤ ਦੌਰਾਨ ਯੋਗ ਡਾਕਟਰ ਨਾਲ ਸਾਂਝਾ ਕਰੋ।",
      advisoryBaseline:
        "ਸਧਾਰਨ ਵੈਸੀਕੁਲਰ ਹਵਾ ਪ੍ਰਵਾਹ ਪੈਟਰਨ ਦੇਖਿਆ ਗਿਆ ਹੈ। ਆਵਾਜ਼ ਟਰਬੂਲੈਂਸ ਆਮ ਸੀਮਾ ਦੇ ਅੰਦਰ ਹੈ। ਨਿਯਮਤ ਰਿਕਾਰਡ ਲਈ ਇਸਨੂੰ ਸੁਰੱਖਿਅਤ ਕਰ ਸਕਦੇ ਹੋ।",
      speechElevated: (clsTitle, idx) =>
        `ਨਾਦ ਵਾਯੂ ਆਵਾਜ਼ ਜਾਂਚ ਪੂਰੀ ਹੋਈ। ਦਰਜ ਪੈਟਰਨ: ${clsTitle}। ਹਵਾ ਪ੍ਰਵਾਹ ਟਰਬੂਲੈਂਸ ਸੂਚਕ ${idx} ਪ੍ਰਤੀਸ਼ਤ ਹੈ। ਵਧੀ ਹੋਈ ਆਵਾਜ਼ ਟਰਬੂਲੈਂਸ ਦਰਜ ਕੀਤੀ ਗਈ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਇਸ ਰਿਕਾਰਡਿੰਗ ਨੂੰ ਸੁਰੱਖਿਅਤ ਰੱਖੋ ਅਤੇ ਅਗਲੀ ਨਿਯਮਤ ਜਾਂਚ ਵਿੱਚ ਡਾਕਟਰ ਨੂੰ ਦਿਖਾਓ।`,
      speechBaseline: (clsTitle, idx) =>
        `ਨਾਦ ਵਾਯੂ ਆਵਾਜ਼ ਜਾਂਚ ਪੂਰੀ ਹੋਈ। ਦਰਜ ਪੈਟਰਨ: ${clsTitle}। ਹਵਾ ਪ੍ਰਵਾਹ ਟਰਬੂਲੈਂਸ ਸੂਚਕ ${idx} ਪ੍ਰਤੀਸ਼ਤ ਹੈ, ਜੋ ਆਮ ਸੀਮਾ ਦੇ ਅੰਦਰ ਹੈ। ਇਹ ਸਿਰਫ਼ ਆਵਾਜ਼ ਸਕ੍ਰੀਨਿੰਗ ਸਹਾਇਤਾ ਹੈ, ਡਾਕਟਰੀ ਨਿਦਾਨ ਨਹੀਂ।`,
    },
  };

  const SPECIALIST_LOCATOR = {
    en: {
      sectionTitle: "Nearest Lung & Respiratory Care",
      findBtn: "Find Nearest Lung / Chest Specialist",
      cityPlaceholder: "Or enter City / PIN code (e.g. Delhi, 110001)",
      searchCityBtn: "Search",
      openMapsBtn: "Open Pulmonologists in Maps",
      directionsBtn: "Directions",
      helplineNote: "India Health Helpline: 104 (Routine Advice) • 108 / 112 (Urgent)",
    },
    hi: {
      sectionTitle: "निकटतम फेफड़े एवं श्वसन विशेषज्ञ",
      findBtn: "पास के फेफड़े / चेस्ट विशेषज्ञ खोजें",
      cityPlaceholder: "या शहर / पिन कोड दर्ज करें (जैसे दिल्ली, 110001)",
      searchCityBtn: "खोजें",
      openMapsBtn: "मैप्स में पल्मोनोलॉजिस्ट देखें",
      directionsBtn: "दिशा-निर्देश",
      helplineNote: "भारत स्वास्थ्य हेल्पलाइन: 104 (नियमित सलाह) • 108 / 112 (आपातकाल)",
    },
    bn: {
      sectionTitle: "নিকটস্থ ফুসফুস ও শ্বাসযন্ত্রের চিকিৎসক",
      findBtn: "নিকটতম ফুসফুস / বক্ষব্যাধি বিশেষজ্ঞ খুঁজুন",
      cityPlaceholder: "অথবা শহর / পিন কোড লিখুন (যেমন কলকাতা, 700001)",
      searchCityBtn: "খুঁজুন",
      openMapsBtn: "ম্যাপে বিশেষজ্ঞ দেখুন",
      directionsBtn: "দিকনির্দেশ",
      helplineNote: "ভারত স্বাস্থ্য হেল্পলাইন: 104 (নিয়মিত পরামর্শ) • 108 / 112 (জরুরি)",
    },
    mr: {
      sectionTitle: "जवळचे फुफ्फुस व श्वसन तज्ज्ञ",
      findBtn: "जवळचे फुफ्फुस / चेस्ट तज्ज्ञ शोधा",
      cityPlaceholder: "किंवा शहर / पिन कोड टाका (उदा. पुणे, 411001)",
      searchCityBtn: "शोधा",
      openMapsBtn: "मॅपवर पल्मोनोलॉजिस्ट पहा",
      directionsBtn: "मार्गदर्शन",
      helplineNote: "भारत आरोग्य हेल्पलाइन: 104 (नियमित सल्ला) • 108 / 112 (तातडीची मदत)",
    },
    ta: {
      sectionTitle: "அருகிலுள்ள நுரையீரல் மற்றும் சுவாச நிபுணர்கள்",
      findBtn: "அருகிலுள்ள நுரையீரல் / மார்பக மருத்துவரைத் தேடுங்கள்",
      cityPlaceholder: "அல்லது நகரம் / PIN குறியீடு (எ.கா. சென்னை, 600001)",
      searchCityBtn: "தேடு",
      openMapsBtn: "வரைபடத்தில் நிபுணர்களைக் காண்க",
      directionsBtn: "வழித்தடம்",
      helplineNote: "இந்தியா சுகாதார உதவி எண்: 104 (வழக்கமான ஆலோசனை) • 108 / 112 (அவசரம்)",
    },
    te: {
      sectionTitle: "సమీపంలోని ఊపిరితిత్తులు & శ్వాసకోశ నిపుణులు",
      findBtn: "సమీపంలోని ఊపిరితిత్తుల / చెస్ట్ వైద్యుడిని కనుగొనండి",
      cityPlaceholder: "లేదా నగరం / PIN కోడ్ నమోదు చేయండి (ఉదా. హైదరాబాద్, 500001)",
      searchCityBtn: "వెతకండి",
      openMapsBtn: "మ్యాప్స్‌లో నిపుణులను చూడండి",
      directionsBtn: "దిశలు",
      helplineNote: "భారత ఆరోగ్య హెల్ప్‌లైన్: 104 (సాధారణ సలహా) • 108 / 112 (అత్యవసర)",
    },
    gu: {
      sectionTitle: "નજીકના ફેફસાં અને શ્વસન નિષ્ણાત",
      findBtn: "નજીકના ફેફસાં / ચેસ્ટ નિષ્ણાત શોધો",
      cityPlaceholder: "અથવા શહેર / PIN કોડ લખો (દા.ત. અમદાવાદ, 380001)",
      searchCityBtn: "શોધો",
      openMapsBtn: "મેપ્સમાં પલ્મોનોલોજિસ્ટ જુઓ",
      directionsBtn: "દિશાઓ",
      helplineNote: "ભારત આરોગ્ય હેલ્પલાઇન: 104 (નિયમિત સલાહ) • 108 / 112 (તાત્કાલિક)",
    },
    kn: {
      sectionTitle: "ಹತ್ತಿರದ ಶ್ವಾಸಕೋಶ ಮತ್ತು ಉಸಿರಾಟ ತಜ್ಞರು",
      findBtn: "ಹತ್ತಿರದ ಶ್ವಾಸಕೋಶ / ಎದೆ ತಜ್ಞರನ್ನು ಹುಡುಕಿ",
      cityPlaceholder: "ಅಥವಾ ನಗರ / PIN ಕೋಡ್ ನಮೂದಿಸಿ (ಉದಾ. ಬೆಂಗಳೂರು, 560001)",
      searchCityBtn: "ಹುಡುಕಿ",
      openMapsBtn: "ನಕ್ಷೆಯಲ್ಲಿ ತಜ್ಞರನ್ನು ನೋಡಿ",
      directionsBtn: "ದಿಕ್ಕುಗಳು",
      helplineNote: "ಭಾರತ ಆರೋಗ್ಯ ಸಹಾಯವಾಣಿ: 104 (ಸಾಮಾನ್ಯ ಸಲಹೆ) • 108 / 112 (ತುರ್ತು)",
    },
    ml: {
      sectionTitle: "അടുത്തുള്ള ശ്വാസകോശ വിദഗ്ദ്ധർ",
      findBtn: "അടുത്തുള്ള ശ്വാസകോശ / ചെസ്റ്റ് ഡോക്ടറെ കണ്ടെത്തുക",
      cityPlaceholder: "അല്ലെങ്കിൽ നഗരം / PIN കോഡ് നൽകുക (ഉദാ. കൊച്ചി, 682001)",
      searchCityBtn: "തിരയുക",
      openMapsBtn: "മാപ്പിൽ വിദഗ്ദ്ധരെ കാണുക",
      directionsBtn: "വഴികാട്ടി",
      helplineNote: "ഇന്ത്യ ഹെൽത്ത് ഹെൽപ്പ്‌ലൈൻ: 104 (പതിവ് ഉപദേശം) • 108 / 112 (അടിയന്തരം)",
    },
    pa: {
      sectionTitle: "ਨੇੜਲੇ ਫੇਫੜੇ ਅਤੇ ਸਾਹ ਮਾਹਿਰ",
      findBtn: "ਨੇੜਲੇ ਫੇਫੜੇ / ਚੈਸਟ ਮਾਹਿਰ ਲੱਭੋ",
      cityPlaceholder: "ਜਾਂ ਸ਼ਹਿਰ / PIN ਕੋਡ ਲਿਖੋ (ਜਿਵੇਂ ਚੰਡੀਗੜ੍ਹ, 160001)",
      searchCityBtn: "ਲੱਭੋ",
      openMapsBtn: "ਨਕਸ਼ੇ ਵਿੱਚ ਮਾਹਿਰ ਵੇਖੋ",
      directionsBtn: "ਦਿਸ਼ਾ-ਨਿਰਦੇਸ਼",
      helplineNote: "ਭਾਰਤ ਸਿਹਤ ਹੈਲਪਲਾਈਨ: 104 (ਆਮ ਸਲਾਹ) • 108 / 112 (ਐਮਰਜੈਂਸੀ)",
    },
  };

  function getLanguageMeta(code) {
    return LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
  }

  function getPack(code) {
    return TRANSLATIONS[code] || TRANSLATIONS.en;
  }

  function getSpecialistPack(code) {
    return SPECIALIST_LOCATOR[code] || SPECIALIST_LOCATOR.en;
  }

  return {
    LANGUAGES,
    TRANSLATIONS,
    getLanguageMeta,
    getPack,
    getSpecialistPack,
  };
});
