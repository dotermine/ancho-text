/* ============================================================
   AnchoText v6 — core module
   Constants, state, DB, SRS engine, speech, settings, backup,
   navigation (with History API back-button support), modal,
   external translator deep links, SearchSelect.
   Loaded after js/i18n.js and js/flags.js, before tab modules.

   v6 changes:
   - Light theme + new typography defaults (19/15/15px, 1.2, 8px)
   - Study-language translator presets replaced with the
     EXTERNAL_APPS / WEB_TRANSLATORS registry
   - AppHistory: predictable hardware/browser Back handling for
     tabs, the reader, sheets and modals
   ============================================================ */

/* ---------- Supported text (content) languages ----------
   Kept alphabetically sorted by English name; UI pickers also
   re-sort by the localized display name (sortedTextLanguages). */
const TEXT_LANGUAGES = [
  ["az", "Azerbaijani"], ["sq", "Albanian"], ["en", "English"], ["ar", "Arabic"], ["hy", "Armenian"], ["as", "Assamese"],
  ["be", "Belarusian"], ["bn", "Bengali"], ["my", "Burmese"], ["bg", "Bulgarian"], ["bs", "Bosnian"], ["bho", "Bhojpuri"],
  ["hu", "Hungarian"], ["vi", "Vietnamese"], ["el", "Greek"], ["ka", "Georgian"], ["gu", "Gujarati"], ["da", "Danish"],
  ["dv", "Divehi"], ["id", "Indonesian"], ["es", "Spanish"], ["it", "Italian"], ["kn", "Kannada"], ["ca", "Catalan"],
  ["ky", "Kyrgyz"], ["zh", "Chinese (Mandarin)"], ["ko", "Korean"], ["km", "Khmer"], ["lo", "Lao"], ["lv", "Latvian"],
  ["lt", "Lithuanian"], ["mk", "Macedonian"], ["mg", "Malagasy"], ["ml", "Malayalam"], ["mr", "Marathi"], ["mn", "Mongolian"],
  ["de", "German"], ["ne", "Nepali"], ["nl", "Dutch"], ["nb", "Norwegian"], ["or", "Odia"], ["fa", "Persian"],
  ["pl", "Polish"], ["pt", "Portuguese"], ["ps", "Pashto"], ["ro", "Romanian"], ["ru", "Russian"], ["sh", "Serbo-Croatian"],
  ["si", "Sinhala"], ["sk", "Slovak"], ["sl", "Slovenian"], ["sw", "Swahili"], ["tg", "Tajik"], ["th", "Thai"],
  ["ta", "Tamil"], ["te", "Telugu"], ["tr", "Turkish"], ["uz", "Uzbek"], ["uk", "Ukrainian"], ["ur", "Urdu"],
  ["fi", "Finnish"], ["fr", "French"], ["ha", "Hausa"], ["hi", "Hindi"], ["hr", "Croatian"], ["cs", "Czech"],
  ["sv", "Swedish"], ["et", "Estonian"]
].sort((a, b) => a[1].localeCompare(b[1], "en"));
const TEXT_LANG_SET = new Set(TEXT_LANGUAGES.map(l => l[0]));

/* ---------- Supported interface languages ---------- */
const UI_LANGS = ["en", "zh", "hi", "es", "ar", "fr", "ja", "de", "ru"];
const UI_LANG_NAMES = { en: "English", zh: "中文", hi: "हिन्दी", es: "Español", ar: "العربية", fr: "Français", ja: "日本語", de: "Deutsch", ru: "Русский" };

/* ============================================================
   Unified Language Registry — single source of truth.
   Every language picker (Interface, Native, Study, Library,
   Read, Quiz, Import Wizard) reads from LANGUAGES so the code,
   English name, native name and flag badge stay in sync.
   Entries for UI-only languages (without a content-language
   row in TEXT_LANGUAGES) are merged in below.
   ============================================================ */
const LANG_NATIVE_NAMES = {
  az: "Azərbaycanca", sq: "Shqip", en: "English", ar: "العربية", hy: "Հայերեն", as: "অসমীয়া",
  be: "Беларуская", bn: "বাংলা", my: "မြန်မာ", bg: "Български", bs: "Bosanski", bho: "भोजपुरी",
  hu: "Magyar", vi: "Tiếng Việt", el: "Ελληνικά", ka: "ქართული", gu: "ગુજરાતી", da: "Dansk",
  dv: "ދިވެހި", id: "Bahasa Indonesia", es: "Español", it: "Italiano", kn: "ಕನ್ನಡ", ca: "Català",
  ky: "Кыргызча", zh: "中文", ko: "한국어", km: "ខ្មែរ", lo: "ລາວ", lv: "Latviešu",
  lt: "Lietuvių", mk: "Македонски", mg: "Malagasy", ml: "മലയാളം", mr: "मराठी", mn: "Монгол",
  de: "Deutsch", ne: "नेपाली", nl: "Nederlands", nb: "Norsk", or: "ଓଡ଼ିଆ", fa: "فارسی",
  pl: "Polski", pt: "Português", ps: "پښتو", ro: "Română", ru: "Русский", sh: "Srpskohrvatski",
  si: "සිංහල", sk: "Slovenčina", sl: "Slovenščina", sw: "Kiswahili", tg: "Тоҷикӣ", th: "ไทย",
  ta: "தமிழ்", te: "తెలుగు", tr: "Türkçe", uz: "Oʻzbekcha", uk: "Українська", ur: "اردو",
  fi: "Suomi", fr: "Français", ha: "Hausa", hi: "हिन्दी", hr: "Hrvatski", cs: "Čeština",
  sv: "Svenska", et: "Eesti", ja: "日本語"
};

/* One entry per supported language (UI + content). Built from
   TEXT_LANGUAGES, then UI_LANGS is merged in so interface-only
   codes are still selectable. */
const LANGUAGES = (function buildLangRegistry() {
  const map = new Map();
  for (const [code, enName] of TEXT_LANGUAGES) {
    map.set(code, { code, en: enName, native: LANG_NATIVE_NAMES[code] || enName });
  }
  for (const code of UI_LANGS) {
    if (!map.has(code)) {
      const enName = UI_LANG_NAMES[code] || code;
      map.set(code, { code, en: enName, native: LANG_NATIVE_NAMES[code] || enName });
    } else {
      const row = map.get(code);
      row.native = row.native || LANG_NATIVE_NAMES[code] || row.en;
    }
  }
  return [...map.values()].sort((a, b) =>
    a.en.localeCompare(b.en, "en", { sensitivity: "base" }));
})();

/* Look up a single registry entry by code. */
function langEntry(code) {
  const c = String(code || "").split("-")[0].toLowerCase();
  return LANGUAGES.find(l => l.code === c) || null;
}

/* Inline flag + localized name, used by every language picker,
   tag and list item so flags appear consistently everywhere. */
function langFlagBadge(code, extra = "") {
  return flagBadge(code, extra);
}

/* ============================================================
   External translator registry (single source of truth).
   ============================================================
   EXTERNAL_APPS — installed translation apps, launched through
   native deep links (Android intent:// with the target package,
   iOS custom scheme).

   WEB_TRANSLATORS — browser-based fallback services.

   Placeholders (interpolated by DictLinks.resolveTemplate):
   {from} source language, {to} target language, {text} the
   selected word/phrase (URL-encoded). */
const EXTERNAL_APPS = [
  {
    id: 'google',
    name: 'Google Translate',
    android: 'intent://google.com{from}&tl={to}&text={text}&op=translate#Intent;scheme=https;package=com.google.android.apps.translate;end',
    ios: 'googletranslate://?sl={from}&tl={to}&text={text}'
  },
  {
    id: 'yandex',
    name: 'Yandex Translate',
    android: 'intent://translate.yandex.ru/?lang={from}-{to}&text={text}#Intent;scheme=https;package=ru.yandex.translate;end',
    ios: 'yandextranslate://translate?lang={from}-{to}&text={text}'
  },
  {
    id: 'deepl',
    name: 'DeepL',
    android: 'intent://deepl.com{from}/{to}/{text}#Intent;scheme=https;package=com.deepl.mobiletranslator;end',
    ios: 'deepl://translate?source={from}&target={to}&text={text}'
  },
  {
    id: 'microsoft',
    name: 'Microsoft Translator',
    android: 'ms-translator://translate?from={from}&to={to}&text={text}',
    ios: 'ms-translator://translate?from={from}&to={to}&text={text}'
  },
  {
    id: 'papago',
    name: 'Naver Papago',
    android: 'papago://translate?source={from}&target={to}&text={text}',
    ios: 'papago://translate?source={from}&target={to}&text={text}'
  }
];

const WEB_TRANSLATORS = [
  {
    id: 'web_google',
    name: 'Google Translate (Web)',
    url: 'https://google.com{from}&tl={to}&text={text}&op=translate'
  },
  {
    id: 'web_yandex',
    name: 'Яндекс Переводчик (Web)',
    url: 'https://yandex.ru{from}&target_lang={to}&text={text}'
  },
  {
    id: 'web_deepl',
    name: 'DeepL (Web)',
    url: 'https://deepl.com{from}/{to}/{text}'
  },
  {
    id: 'web_bing',
    name: 'Bing Translator (Web)',
    url: 'https://bing.com{from}&to={to}&text={text}'
  },
  {
    id: 'web_papago',
    name: 'Naver Papago (Web)',
    url: 'https://naver.com{from}&tk={to}&st={text}'
  }
];

/* ---------- Defaults for per-section reset ----------
   These are also the first-launch defaults for the whole app. */
const DEFAULTS = {
  general: { theme: "light", accent: "#3B82F6", uiLang: "en", nativeLang: "" },
  text: {
    fontSize: 19, transcriptionFontSize: 15, translationFontSize: 15,
    fontFamily: "serif", lineHeight: 1.2, paraSpacing: 8, textAlign: "left",
    showTranslation: true, highlightVocabulary: true, trActive: [0, 1]
  },
  dict: { studyLangs: [] },
  speech: { ttsVoiceURI: "", speed: 1 }
};

/* ---------- DB ---------- */
class DB {
  constructor() { this.db = null; this.DB_NAME = "AnchoTextDB"; this.VERSION = 2; this.STORES = ["texts", "cards", "backups", "settings"]; }
  open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.DB_NAME, this.VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        this.STORES.forEach((name) => {
          if (!db.objectStoreNames.contains(name)) {
            if (name === "settings") db.createObjectStore(name, { keyPath: "key" });
            else db.createObjectStore(name, { keyPath: "id" });
          }
        });
      };
      req.onsuccess = (e) => { this.db = e.target.result; resolve(this.db); };
      req.onerror = () => reject(req.error);
    });
  }
  _tx(name, mode = "readonly") { return this.db.transaction(name, mode).objectStore(name); }
  getAll(name) { return new Promise((res, rej) => { const r = this._tx(name).getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => rej(r.error); }); }
  get(name, key) { return new Promise((res, rej) => { const r = this._tx(name).get(key); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  put(name, value) { return new Promise((res, rej) => { const r = this._tx(name, "readwrite").put(value); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  delete(name, key) { return new Promise((res, rej) => { const r = this._tx(name, "readwrite").delete(key); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); }
  clear(name) { return new Promise((res, rej) => { const r = this._tx(name, "readwrite").clear(); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); }
}

/* ---------- SRS (SM-2) ---------- */
const SM2 = {
  review(card, quality) {
    let { interval, easeFactor, repetitions } = card;
    const now = Date.now();
    const DAY = 24 * 60 * 60 * 1000;
    const MIN = 60 * 1000;
    let nextReview;
    if (quality === 0) { repetitions = 0; interval = 0; nextReview = now + MIN; }
    else if (quality === 3) { if (repetitions === 0) interval = 1; else interval = Math.max(1, Math.round(interval * 1.2)); repetitions += 1; nextReview = now + interval * DAY; }
    else if (quality === 4) { if (repetitions === 0) interval = 1; else if (repetitions === 1) interval = 3; else interval = Math.round(interval * 2.5); repetitions += 1; nextReview = now + interval * DAY; }
    else { if (repetitions === 0) interval = 4; else interval = Math.round(interval * 3.5); repetitions += 1; nextReview = now + interval * DAY; }
    easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (easeFactor < 1.3) easeFactor = 1.3;
    return { ...card, interval, easeFactor: Math.round(easeFactor * 100) / 100, repetitions, nextReview };
  }
};

/* ---------- Global state ---------- */
const state = {
  db: new DB(),
  texts: [],
  cards: [],
  settings: {
    /* First-launch defaults — mirror DEFAULTS (core.js) */
    theme: "light",
    accent: "#3B82F6",
    fontSize: 19,
    transcriptionFontSize: 15,
    translationFontSize: 15,
    fontFamily: "serif",
    lineHeight: 1.2,
    paraSpacing: 8,
    textAlign: "left",
    showTranslation: true,
    /* Active transcription indices into the text's "tr" array */
    trActive: [0, 1],
    highlightVocabulary: true,
    uiLang: "en",
    nativeLang: "",
    speed: 1,
    ttsVoiceURI: "",
    frontFields: ["word"],
    backFields: ["wordTranslation", "sentence", "sentenceTranslation"],
    /* Quiz study-material selection: { all: true } → every saved word;
       { all: false, ids: [...] } → the explicit word card ids. */
    quizCardSel: { all: true, ids: [] },
    /* Training modes: ['flashcards','typed'] */
    quizModes: ["flashcards"],
    /* Quiz evaluation mode: 'srs' (4-button Anki rating) | 'loop' (2-button loop) */
    quizEval: "srs",
    /* Quiz display order: 'added' | 'alpha' | 'random' */
    quizOrder: "added",
    /* Direction for the display order: 'asc' | 'desc' */
    quizOrderDir: "asc",
    /* Quiz study material: 'all' or a specific text id */
    quizMaterial: "all",
    /* Per-language study config: [{ code, appPreset, appUri,
       webPreset, dictUrl }] — see SettingsUI / DictLinks. */
    studyLangs: []
  },
  currentReader: null,
  quiz: { state: "setup", queue: [], current: null, revealed: false, filterLang: null, reviewedCount: 0 },
  speech: { synth: window.speechSynthesis, voices: [], speaking: false }
};

/* ---------- Helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const esc = (str) => String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function langName(code) {
  if (!code) return "Unknown";
  const c = String(code).split("-")[0].toLowerCase();
  const entry = langEntry(c);
  /* Prefer the localized DisplayNames; fall back to the registry's
     English name, then the raw code. */
  try {
    const dn = new Intl.DisplayNames([state?.settings?.uiLang || "en"], { type: "language" });
    const name = dn.of(c);
    if (name && name.toLowerCase() !== c) return name;
  } catch { /* fall through */ }
  if (entry) return entry.en;
  return code.toUpperCase();
}

/* Language list sorted alphabetically by the LOCALIZED display
   name — used by every language picker in the app (import wizard,
   settings, study-language editor), so lists stay alphabetical in
   any UI language. Now backed by the unified LANGUAGES registry. */
function sortedTextLanguages() {
  return LANGUAGES
    .map(l => ({ code: l.code, name: l.en, label: langName(l.code), native: l.native, flag: l.code }))
    .sort((a, b) => a.label.localeCompare(b.label, state?.settings?.uiLang || "en", { sensitivity: "base" }));
}

/* ---------- Transcription type labels (root "tr" values) ---------- */
const TR_TYPE_LABELS = {
  ipa: "IPA (МФА)",
  pinyin: "Pinyin",
  kana: "Hiragana",
  romaji: "Romaji",
  romaja: "Romaja",
  cyrillic: "Cyrillic",
  default: "Transcription"
};

function trTypeLabel(type) {
  const k = String(type || "").trim().toLowerCase();
  if (TR_TYPE_LABELS[k]) return TR_TYPE_LABELS[k];
  const s = String(type || "").trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "Transcription";
}

/* ---------- Punctuation stripping for tapped words ---------- */
function stripWordPunct(s) {
  const out = String(s || "").replace(/^[\s\p{P}\p{S}\p{Cf}]+|[\s\p{P}\p{S}\p{Cf}]+$/gu, "");
  return out.trim();
}

/* ============================================================
   normalizeTextJSON — canonical v4.3 multi-transcription format
   { tr: string[], s: [[src, tr[], tgt]], w: [[word, tr[], tgt]] }

   Backward compatibility (legacy v4.2 data):
   - "tr" missing                → tr = ["default"]
   - w item[1] is a string       → converted to [item[1]]
   - s pair[1] is a string       → legacy [sentence, translation]:
                                   transcription becomes [] and the
                                   string moves to the translation slot
   ============================================================ */
function normalizeTextJSON(data) {
  const out = { tr: [], s: [], w: [] };
  if (!data || typeof data !== "object") return out;

  if (Array.isArray(data.tr)) {
    out.tr = data.tr.map(x => String(x ?? "").trim()).filter(Boolean);
  } else {
    out.tr = ["default"]; /* legacy data without the root "tr" array */
  }

  if (Array.isArray(data.s)) {
    out.s = data.s.map(pair => {
      if (!Array.isArray(pair)) return ["", [], ""];
      const main = String(pair[0] ?? "");
      if (Array.isArray(pair[1])) {
        return [main, pair[1].map(x => String(x ?? "")), String(pair[2] ?? "")];
      }
      if (typeof pair[1] === "string") {
        /* legacy [sentence, translation] pair */
        return [main, [], pair[1]];
      }
      return [main, [], String(pair[2] ?? "")];
    });
  }

  if (Array.isArray(data.w)) {
    out.w = data.w.map(item => {
      if (!Array.isArray(item)) return ["", [], ""];
      const word = String(item[0] ?? "");
      let trs;
      if (Array.isArray(item[1])) trs = item[1].map(x => String(x ?? ""));
      else if (typeof item[1] === "string" && item[1] !== "") trs = [item[1]]; /* legacy transcription string → array */
      else trs = [];
      return [word, trs, String(item[2] ?? "")];
    });
  }

  return out;
}

const fmtDate = (ts) => ts ? new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "";

/* ---------- Text ↔ card helpers ---------- */

/* Approximate creation timestamp encoded in a uid() — uid() starts
   with Date.now().toString(36), so the leading 8 base-36 digits are
   the ms timestamp. Used as a fallback for legacy cards that were
   saved before cards carried an explicit createdAt. */
function uidTs(id) {
  const ts = parseInt(String(id || "").slice(0, 8), 36);
  return Number.isFinite(ts) && ts > 1e12 ? ts : 0;
}

function cardTs(card) { return card.createdAt || uidTs(card.id) || 0; }

/* Does this dictionary word belong to the given text? */
function wordInText(text, word) {
  const k = String(word || "").toLowerCase();
  if (!k) return false;
  return (text.w || []).some(item => String(item?.[0] || "").toLowerCase() === k);
}

/* Every study card that belongs to a text: by explicit textId, or
   (legacy cards without textId) by matching the word against the
   text's JSON dictionary. */
function cardsForText(text, cards) {
  if (!text) return [];
  return (cards || []).filter(c =>
    (c.textId && c.textId === text.id) ||
    (!c.textId && wordInText(text, c.word)));
}

function toast(msg, duration = 2400) {
  const el = $("#toast"); el.textContent = msg; el.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { el.hidden = true; }, duration);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* Open an external target: http(s) in a new tab, native schemes (deep links) in place. */
function openExternal(url) {
  if (!url) return;
  if (/^https?:\/\//i.test(url)) { window.open(url, "_blank", "noopener"); return; }
  // Native URI scheme (dict://, googletranslate://, microsofttranslator://, custom…) —
  // navigated in-place so the OS can hand it to the installed app.
  try { window.location.href = url; }
  catch { try { window.open(url, "_blank"); } catch { /* ignore */ } }
}

/* ---------- Speech ---------- */
const Speech = {
  loadVoices() { state.speech.voices = state.speech.synth.getVoices() || []; },
  pickVoice(langCode) {
    const voices = state.speech.voices; if (!voices.length) return null;
    if (state.settings.ttsVoiceURI) {
      const selected = voices.find(v => v.voiceURI === state.settings.ttsVoiceURI);
      if (selected) { const prefix = langCode.split("-")[0].toLowerCase(); if (selected.lang.toLowerCase().startsWith(prefix)) return selected; }
    }
    const exact = voices.find(v => v.lang.toLowerCase() === langCode.toLowerCase()); if (exact) return exact;
    const prefix = langCode.split("-")[0].toLowerCase();
    return voices.find(v => v.lang.toLowerCase().startsWith(prefix)) || null;
  },
  hasVoice(langCode) { return !!this.pickVoice(langCode); },
  speak(text, langCode, { rate = 1, onEnd, onBoundary, onError } = {}) {
    this.cancel();
    if (!("speechSynthesis" in window)) { onError?.(new Error("no synth")); return; }
    const voice = this.pickVoice(langCode); if (!voice) { onError?.(new Error("no voice")); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = rate;
    /* Some engines fire both onend and onerror for the same utterance —
       settle once so the reader's state machine stays consistent. */
    let settled = false;
    const settle = (cb, e) => { if (settled) return; settled = true; state.speech.speaking = false; cb?.(e); };
    if (onEnd) u.onend = (e) => settle(onEnd, e);
    if (onError) u.onerror = (e) => settle(onError, e);
    if (onBoundary) u.onboundary = onBoundary;
    state.speech.speaking = true;
    try { state.speech.synth.speak(u); }
    catch (err) { settled = true; state.speech.speaking = false; onError?.(err); }
  },
  /* Cancel unconditionally: a conditional cancel can leave stale
     utterances in the queue and corrupt the next speak() call. */
  cancel() {
    try { if (state.speech.synth) state.speech.synth.cancel(); } catch { /* ignore */ }
    state.speech.speaking = false;
  }
};

/* ---------- TTS cross-platform system settings ---------- */
const TTS = {
  openSystemSettings() {
    const ua = navigator.userAgent || "";
    const platform = navigator.platform || "";
    const isAndroid = /Android/i.test(ua);
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isMac = /Mac/.test(platform) && !isIOS;
    const isWindows = /Win/.test(platform);
    const isLinux = /Linux/.test(platform) && !isAndroid;

    const instructions = {
      android: "Settings → System → Languages & input → Text-to-speech output",
      ios: "Settings → Accessibility → Spoken Content → Voices",
      mac: "System Settings → Accessibility → Spoken Content → System Voice",
      windows: "Settings → Time & Language → Speech → Manage voices",
      linux: "Install speech-dispatcher and voices via your package manager (e.g. espeak-ng, speech-dispatcher)"
    };

    let deepLink = null;
    if (isAndroid) deepLink = "intent:#Intent;action=com.android.settings.TTS_SETTINGS;end";
    if (isIOS) deepLink = "App-Prefs:TextToSpeech";

    if (deepLink) {
      try { window.location.href = deepLink; }
      catch { try { window.open(deepLink, "_blank"); } catch { /* ignore */ } }
    }

    let msg = "";
    if (isAndroid) msg = instructions.android;
    else if (isIOS) msg = instructions.ios;
    else if (isMac) msg = instructions.mac;
    else if (isWindows) msg = instructions.windows;
    else if (isLinux) msg = instructions.linux;
    else msg = instructions.android + " / " + instructions.ios;
    toast(msg, 6000);
  }
};

/* ---------- Tokenizer / sentence splitter / language detection ---------- */
function tokenize(text, langCode) {
  const tokens = [];
  try {
    const seg = new Intl.Segmenter(langCode, { granularity: "word" });
    for (const part of seg.segment(text)) tokens.push({ text: part.segment, isWord: part.isWordLike });
  } catch {
    text.split(/(\s+)/).forEach(part => { if (part.trim()) tokens.push({ text: part, isWord: true }); else if (part) tokens.push({ text: part, isWord: false }); });
  }
  return tokens;
}

function splitSentences(text, langCode) {
  const clean = String(text || "").replace(/\r\n?/g, "\n").trim();
  if (!clean) return [];
  try {
    const seg = new Intl.Segmenter(langCode, { granularity: "sentence" });
    return Array.from(seg.segment(clean), s => s.segment.replace(/\s+/g, " ").trim()).filter(Boolean);
  } catch {
    const parts = clean.match(/[^.!?。！？…؟।۔\n]+(?:[.!?。！？…؟।۔]+|$)/g) || [];
    return parts.map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  }
}

/* Rough script-based language guess — only a default for the import wizard. */
function detectLang(text) {
  const s = String(text || "");
  const has = (re) => re.test(s);
  if (has(/[\u3040-\u30ff]/)) return "ja";
  if (has(/[\uac00-\ud7af]/)) return "ko";
  if (has(/[\u4e00-\u9fff]/)) return "zh";
  if (has(/[\u0600-\u06ff]/)) return "ar";
  if (has(/[\u0900-\u097f]/)) return "hi";
  if (has(/[\u0980-\u09ff]/)) return "bn";
  if (has(/[\u0b80-\u0bff]/)) return "ta";
  if (has(/[\u0e80-\u0eff]/)) return "lo";
  if (has(/[\u0e00-\u0e7f]/)) return "th";
  if (has(/[\u10a0-\u10ff]/)) return "ka";
  if (has(/[\u0530-\u058f]/)) return "hy";
  if (has(/[\u0400-\u04ff]/)) return "ru";
  return "en";
}

/* ---------- Settings store ---------- */
const Settings = {
  async load() {
    const rows = await state.db.getAll("settings");
    rows.forEach(r => { if (r.key in state.settings) state.settings[r.key] = r.value; });
    this.apply();
  },
  async save(key, value) { state.settings[key] = value; await state.db.put("settings", { key, value }); this.apply(); },
    apply() {
    document.body.dataset.theme = state.settings.theme;
    const root = document.documentElement.style;
    root.setProperty("--accent-color", state.settings.accent);
    // Reader-scoped typography ? never affects UI
    root.setProperty("--reader-font-size", state.settings.fontSize + "px");
    root.setProperty("--reader-transcription-size", (state.settings.transcriptionFontSize || 14) + "px");
    root.setProperty("--reader-translation-size", (state.settings.translationFontSize || 15) + "px");
    root.setProperty("--line-height", state.settings.lineHeight);
    root.setProperty("--para-spacing", state.settings.paraSpacing + "px");
    root.setProperty("--text-align", state.settings.textAlign);
    const families = {
      sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      serif: 'Georgia, "Times New Roman", serif',
      mono: '"SF Mono", Menlo, Consolas, monospace'
    };
    root.setProperty("--reader-font-family", families[state.settings.fontFamily] || families.serif);
    applyI18n();
  },
  async resetSection(section) {
    const defs = DEFAULTS[section];
    if (!defs) return;
    for (const [k, v] of Object.entries(defs)) {
      state.settings[k] = v;
      await state.db.put("settings", { key: k, value: v });
    }
    this.apply();
  }
};

/* ---------- Backup ---------- */
const Backup = {
  MAX_BACKUPS: 10, _timer: null,
  async _hashSnapshot(snap) {
    const s = JSON.stringify(snap.delta); let h = 0;
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return String(h);
  },
  async snapshot(reason = "auto", { force = false } = {}) {
    if (this._timer && !force) clearTimeout(this._timer);
    return new Promise((resolve) => {
      const run = async () => {
        try {
          const allTexts = await state.db.getAll("texts");
          const allCards = await state.db.getAll("cards");
          const allSettings = await state.db.getAll("settings");
          const delta = { texts: allTexts, cards: allCards, settings: allSettings };
          const backupList = await state.db.getAll("backups");
          const hash = await this._hashSnapshot({ delta });
          if (!force) {
            const lastSame = backupList.filter(b => b.reason === reason).sort((a, b) => b.timestamp - a.timestamp)[0];
            if (lastSame) { const lastHash = await this._hashSnapshot(lastSame); if (lastHash === hash) { resolve(); return; } }
          }
          const snap = { id: uid(), timestamp: Date.now(), version: 3, reason, delta };
          await state.db.put("backups", snap);
          if (backupList.length + 1 > this.MAX_BACKUPS) {
            const sorted = [...backupList, snap].sort((a, b) => a.timestamp - b.timestamp);
            for (const b of sorted.slice(0, sorted.length - this.MAX_BACKUPS)) await state.db.delete("backups", b.id);
          }
          resolve();
        } catch (e) { console.warn("Backup failed:", e); resolve(); }
      };
      if (force) run(); else this._timer = setTimeout(run, 800);
    });
  },
  async list() {
    const backups = await state.db.getAll("backups");
    const seen = new Set(); const result = [];
    for (const b of backups.sort((a, b) => b.timestamp - a.timestamp)) {
      const h = await this._hashSnapshot(b); if (seen.has(h)) continue; seen.add(h); result.push(b);
    }
    return result;
  },
  async restore(id) {
    const snap = await state.db.get("backups", id); if (!snap) throw new Error("Backup not found");
    await state.db.clear("texts"); await state.db.clear("cards"); await state.db.clear("settings");
    for (const t of snap.delta.texts || []) await state.db.put("texts", t);
    for (const c of snap.delta.cards || []) await state.db.put("cards", c);
    for (const s of snap.delta.settings || []) await state.db.put("settings", s);
  },
  async exportAll() {
    const texts = await state.db.getAll("texts");
    const cards = await state.db.getAll("cards");
    const settings = await state.db.getAll("settings");
    const data = { version: 3, exportedAt: new Date().toISOString(), texts, cards, settings };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    downloadBlob(blob, `anchotext-backup-${Date.now()}.json`);
  },
  async importAll(file) {
    const text = await file.text(); const data = JSON.parse(text);
    if (!data || typeof data !== "object") throw new Error("Invalid backup file");
    if (!Array.isArray(data.texts) || !Array.isArray(data.cards)) throw new Error("Backup missing texts/cards arrays");
    for (const t of data.texts) { if (!t.id || !t.src || !t.s) continue; if (!await state.db.get("texts", t.id)) await state.db.put("texts", t); }
    for (const c of data.cards) { if (!c.id || !c.word) continue; if (!await state.db.get("cards", c.id)) await state.db.put("cards", c); }
    if (Array.isArray(data.settings)) for (const s of data.settings) if (s.key) await state.db.put("settings", s);
    await this.snapshot("post-import", { force: true });
  }
};

/* ============================================================
   AppHistory — predictable Back-button navigation
   ------------------------------------------------------------
   Every user navigation (tab switch, reader, sheet, modal, sub-view)
   pushes one entry on a stack synchronized with the browser History
   API. The hardware/browser Back button pops the top entry and
   closes it; closing a view from the UI consumes its own history
   entry. When the stack is empty (root Library screen) Back leaves
   the PWA, matching the standard Android behaviour.
   ============================================================ */
const AppHistory = {
  stack: [],
  /* Counter for popstate events we triggered ourselves via
     history.back() when a view was closed from the UI. */
  _suppress: 0,

  init() {
    window.addEventListener("popstate", () => {
      if (this._suppress > 0) {
        /* UI-initiated close: the entry was already removed from the
           stack; just consume the event. */
        this._suppress--;
        return;
      }
      const top = this.stack.pop();
      if (top) {
        try { top.close(); } catch (err) { console.warn("[AppHistory] close failed:", err); }
      }
      /* Empty stack → root screen: do nothing so the browser is free
         to leave the app (exit the PWA). */
    });
  },

  /* Register a newly opened view. Re-opening an already-registered
     view (e.g. another word in the same sheet) never stacks up. */
  push(id, close) {
    if (this.stack.some((e) => e.id === id)) return;
    this.stack.push({ id, close });
    history.pushState({ anchotextView: id }, "", location.href);
  },

  /* Called by a view's own close routine (X button, backdrop tap,
     Escape, save/cancel…). Consumes exactly one history entry. */
  close(id) {
    const idx = this.stack.findIndex((e) => e.id === id);
    if (idx === -1) return;
    if (idx === this.stack.length - 1) {
      this.stack.pop();
      this._suppress++;
      history.back();
    } else {
      /* Implicitly dismissed view (not on top) — dropping it from
         the stack is enough; closing it again is a no-op. */
      this.stack.splice(idx, 1);
    }
  }
};

/* ============================================================
   Navigation
   ============================================================ */
const Nav = {
  currentTab: "library",
  /* Tab the user was on before opening the Read tab (no list screen
     there — the reader overlay opens instead). */
  _preReadTab: "library",

  /* UI entry point (tab bar taps). Pushes a history entry so the
     Back button returns to the previous tab. */
  switch(tab) {
    if (tab === "read") {
      /* Re-tapping Read while the reader is open does nothing. */
      if (this.currentTab === "read" && typeof Reader !== "undefined" && Reader.isVisible()) return;
      if (this.currentTab !== "read") {
        this._preReadTab = this.currentTab;
        AppHistory.push("tab:read", () => this.switchInternal(this._preReadTab || "library"));
      }
      this.switchInternal("read");
      return;
    }
    if (tab === this.currentTab) { this.switchInternal(tab); return; }
    const prev = this.currentTab;
    AppHistory.push("tab:" + tab, () => this.switchInternal(prev));
    this.switchInternal(tab);
  },

  /* Restore navigation (back button / programmatic): never pushes
     history entries, so the stack stays in sync. */
  switchInternal(tab) {
    /* Leaving the Read context hides the reader overlay; the
     reader's own history entry is consumed inside hideView(). */
    if (tab !== "read" && typeof Reader !== "undefined" && Reader.isVisible()) Reader.hideView();
    $$(".screen").forEach(s => s.classList.remove("active"));
    const screen = $(`#screen-${tab}`); if (screen) screen.classList.add("active");
    $$(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === tab));
    /* FAB (+ Add text): importing texts lives exclusively in the Library tab */
    $("#fab-add").hidden = tab !== "library";
    this.currentTab = tab;
    if (tab === "library") Library.render();
    /* The Read tab opens the reader directly (most recent text at
       its saved scroll position) — there is no list screen anymore. */
    if (tab === "read") ReadTab.open();
    if (tab === "quiz") Quiz.render();
    if (tab === "settings") SettingsUI.render();
  }
};

/* ---------- Overlay focus management ----------
   Centralised helper for every modal/sheet/reader container that
   can grab focus. Before hiding we blur the active descendant (or
   move focus to a safe trigger) so the browser never complains
   about an aria-hidden element retaining focus, and we toggle the
   `inert` attribute alongside `hidden`/`aria-hidden` so descendants
   are also removed from the tab order and accessibility tree. */
function hideOverlay(el, { returnFocus } = {}) {
  if (!el) return;
  if (el.contains(document.activeElement) && document.activeElement && document.activeElement.blur) {
    document.activeElement.blur();
  }
  if (returnFocus && returnFocus.focus) { try { returnFocus.focus(); } catch { /* ignore */ } }
  el.setAttribute("aria-hidden", "true");
  try { el.inert = true; } catch { /* older browsers */ }
  el.hidden = true;
}
function showOverlay(el) {
  if (!el) return;
  el.hidden = false;
  el.setAttribute("aria-hidden", "false");
  try { el.inert = false; } catch { /* older browsers */ }
}

/* ---------- Modal ---------- */
const UI = {
  _lastFocus: null,
  openModal() {
    this._lastFocus = document.activeElement;
    AppHistory.push("modal", () => UI.closeModal());
    $("#modal-backdrop").hidden = false;
    showOverlay($("#modal"));
  },
  closeModal() {
    AppHistory.close("modal");
    hideOverlay($("#modal"), { returnFocus: this._lastFocus });
    this._lastFocus = null;
    $("#modal-backdrop").hidden = true;
  }
};

/* ============================================================
   DictLinks — external translator resolver
   ------------------------------------------------------------
   Per-language configuration comes from state.settings.studyLangs:
     { code, appPreset, appUri, webPreset, dictUrl }
   - appPreset: EXTERNAL_APPS id ("google", "deepl", …)
   - appUri:    custom template overriding the preset
   - webPreset: WEB_TRANSLATORS id ("web_google", …)
   - dictUrl:   custom template overriding the preset
   ============================================================ */
const DictLinks = {
  /* Each bundled template embeds {from} right after a bare domain
     (e.g. "google.com{from}&tl=…"), so every service supplies its own
     query/path opener. When {from} appears inside an existing query
     (after "?", "&", "=", "-" or "/"), the plain language code is
     used instead — see resolveTemplate(). */
  _FROM_CONNECTORS: {
    google: (src) => "?sl=" + src,
    web_google: (src) => "?sl=" + src,
    web_yandex: (src) => "?source_lang=" + src,
    deepl: (src) => "/translator#" + src,
    web_deepl: (src) => "/translator#" + src,
    web_bing: (src) => "/translator?from=" + src,
    web_papago: (src) => "?sk=" + src
  },

  appEntry(id) { return EXTERNAL_APPS.find(a => a.id === id) || null; },
  webEntry(id) { return WEB_TRANSLATORS.find(w => w.id === id) || null; },

  isAndroid() { return /Android/i.test(navigator.userAgent || ""); },

  langCfg(langCode) {
    const code = String(langCode || "").split("-")[0].toLowerCase();
    return (state.settings.studyLangs || []).find(l => String(l.code || "").toLowerCase() === code) || null;
  },

  /* Android uses the intent:// deep link, iOS the custom scheme. */
  appTemplate(langCode) {
    const fallback = this.appEntry("google");
    const base = fallback && (this.isAndroid() ? fallback.android : fallback.ios);
    const cfg = this.langCfg(langCode);
    if (cfg) {
      if (cfg.appUri) return { id: cfg.appPreset, template: cfg.appUri };
      const entry = this.appEntry(cfg.appPreset) || fallback;
      if (entry) return { id: entry.id, template: this.isAndroid() ? entry.android : entry.ios };
    }
    return { id: fallback ? fallback.id : null, template: base || "" };
  },

  webTemplate(langCode) {
    const fallback = this.webEntry("web_google");
    const cfg = this.langCfg(langCode);
    if (cfg) {
      if (cfg.dictUrl) return { id: cfg.webPreset, template: cfg.dictUrl };
      const entry = this.webEntry(cfg.webPreset) || fallback;
      if (entry) return { id: entry.id, template: entry.url };
    }
    return { id: fallback ? fallback.id : null, template: fallback ? fallback.url : "" };
  },

  /* Interpolate {word}/{text}/{from}/{to}/{src}/{tgt}/{lang} into a
     template. {text} is URL-encoded; language codes stay readable
     so they can be used both as plain codes and inside connector
     fragments. Unsupported placeholders are left untouched. */
  resolveTemplate(template, id, word, src, tgt) {
    const from = String(src || "auto").split("-")[0];
    const to = String(tgt || "en").split("-")[0];
    const connector = this._FROM_CONNECTORS[id];
    const encoded = encodeURIComponent(String(word || ""));
    return String(template || "")
      .replace(/\{word\}/g, encoded)
      .replace(/\{text\}/g, encoded)
      .replace(/\{src\}/g, from)
      .replace(/\{from\}/g, (match, offset, str) => {
        /* Embedded in an existing query/path ("?…={from}", "{from}-{to}")
           → plain code; glued to a bare domain → service connector. */
        const prev = offset > 0 ? str[offset - 1] : "";
        const embedded = /[?&=\-/]/.test(prev);
        if (embedded || !connector) return from;
        return connector(from);
      })
      .replace(/\{tgt\}/g, to)
      .replace(/\{to\}/g, to)
      .replace(/\{lang\}/g, to || from);
  },

  openApp(word, src, tgt) {
    const { id, template } = this.appTemplate(src);
    openExternal(this.resolveTemplate(template, id, word, src, tgt));
  },
  openWeb(word, src, tgt) {
    const { id, template } = this.webTemplate(src);
    openExternal(this.resolveTemplate(template, id, word, src, tgt));
  }
};

/* ============================================================
   SearchSelect — compact searchable dropdown (single / multi)
   Used by: Quiz deck source, import wizard language pickers.
   ============================================================ */
let _sselectOpenInstance = null;

class SearchSelect {
  constructor({ mode = "single", placeholder = "", searchPlaceholder = "", options = [], value = null, actions = [], onChange = null } = {}) {
    this.mode = mode;
    this.placeholder = placeholder;
    this.searchPlaceholder = searchPlaceholder;
    this.actions = actions || [];
    this.onChange = onChange;
    this.options = options || [];
    this.selectedSingle = mode === "single" ? (value ?? null) : null;
    this.selectedMulti = mode === "multi" ? new Set(value || []) : null;

    this.el = document.createElement("div");
    this.el.className = "sselect" + (mode === "multi" ? " multi" : "");
    this.el.innerHTML = `
      <button type="button" class="sselect-btn">
        <span class="sselect-value"></span>
        <svg class="chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
      </button>
      <div class="sselect-pop" hidden>
        <input type="text" class="sselect-search" autocomplete="off" placeholder="${esc(searchPlaceholder || t("search"))}" />
        <div class="sselect-list"></div>
        <div class="sselect-actions" hidden></div>
      </div>`;
    this.btn = $(".sselect-btn", this.el);
    this.pop = $(".sselect-pop", this.el);
    this._search = $(".sselect-search", this.el);
    this._list = $(".sselect-list", this.el);
    this._actionsBox = $(".sselect-actions", this.el);

    this.btn.addEventListener("click", (e) => { e.stopPropagation(); this.isOpen() ? this.close() : this.open(); });
    this._search.addEventListener("input", () => this._renderList(this._search.value));
    this._search.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); this.close(); } });

    if (this.actions.length) {
      this._actionsBox.hidden = false;
      this._actionsBox.innerHTML = this.actions.map((a, i) =>
        `<button type="button" class="sselect-action" data-act="${i}">${esc(a.label)}</button>`).join("");
      $$("[data-act]", this._actionsBox).forEach(b =>
        b.addEventListener("click", (e) => { e.stopPropagation(); this.actions[+b.dataset.act]?.onClick?.(this); }));
    }

    document.addEventListener("pointerdown", (e) => {
      if (this.isOpen() && !this.el.contains(e.target)) this.close();
    });

    this._renderList("");
    this._updateBtn();
  }

  isOpen() { return !this.pop.hidden; }
  open() {
    if (_sselectOpenInstance && _sselectOpenInstance !== this) _sselectOpenInstance.close();
    this.pop.hidden = false;
    this.el.classList.add("open");
    _sselectOpenInstance = this;
    this._search.value = "";
    this._renderList("");
    setTimeout(() => this._search.focus(), 30);
  }
  close() {
    this.pop.hidden = true;
    this.el.classList.remove("open");
    if (_sselectOpenInstance === this) _sselectOpenInstance = null;
  }

  get value() { return this.mode === "single" ? this.selectedSingle : [...this.selectedMulti]; }
  setValue(v) {
    if (this.mode === "single") this.selectedSingle = v ?? null;
    else this.selectedMulti = new Set(v || []);
    this._renderList(this._search ? this._search.value : "");
    this._updateBtn();
  }
  setOptions(options) { this.options = options || []; this._renderList(this._search ? this._search.value : ""); this._updateBtn(); }

  _renderList(query) {
    const q = String(query || "").trim().toLowerCase();
    const items = this.options.filter(o =>
      !q || String(o.label).toLowerCase().includes(q) ||
      String(o.sub || "").toLowerCase().includes(q) ||
      String(o.value).toLowerCase().includes(q));
    if (!items.length) {
      this._list.innerHTML = `<div class="sselect-empty">${esc(t("no_results"))}</div>`;
      return;
    }
    if (this.mode === "single") {
      this._list.innerHTML = items.map(o => `
        <button type="button" class="sselect-opt ${this.selectedSingle === o.value ? "active" : ""}" data-value="${esc(o.value)}">
          ${o.flag ? flagBadge(o.flag, "sm") : ""}
          <span class="sselect-opt-label">${esc(o.label)}</span>
          ${o.sub ? `<span class="sselect-opt-sub">${esc(o.sub)}</span>` : ""}
        </button>`).join("");
      $$(".sselect-opt", this._list).forEach(b => {
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          this.selectedSingle = b.dataset.value;
          this._updateBtn();
          this.onChange?.(this.selectedSingle);
          this.close();
        });
      });
    } else {
      this._list.innerHTML = items.map(o => {
        const on = this.selectedMulti.has(o.value);
        return `
        <label class="sselect-opt ${on ? "active" : ""}" data-value="${esc(o.value)}">
          <input type="checkbox" value="${esc(o.value)}" ${on ? "checked" : ""} />
          ${o.flag ? flagBadge(o.flag, "sm") : ""}
          <span class="sselect-opt-label">${esc(o.label)}</span>
          ${o.sub ? `<span class="sselect-opt-sub">${esc(o.sub)}</span>` : ""}
        </label>`;
      }).join("");
      $$("input[type=checkbox]", this._list).forEach(cb => {
        cb.addEventListener("change", () => {
          if (cb.checked) this.selectedMulti.add(cb.value);
          else this.selectedMulti.delete(cb.value);
          cb.closest(".sselect-opt").classList.toggle("active", cb.checked);
          this._updateBtn();
          this.onChange?.([...this.selectedMulti]);
        });
      });
    }
  }

  _updateBtn() {
    const label = $(".sselect-value", this.el);
    if (this.mode === "single") {
      const opt = this.options.find(o => o.value === this.selectedSingle);
      label.textContent = opt ? opt.label : (this.placeholder || "—");
      return;
    }
    const n = this.selectedMulti.size;
    if (!n) label.textContent = this.placeholder || "—";
    else if (n === 1) {
      const opt = this.options.find(o => this.selectedMulti.has(o.value));
      label.textContent = opt ? opt.label : t("selected").replace("{n}", 1);
    } else label.textContent = t("selected").replace("{n}", n);
  }
}

/* ============================================================
   CustomDropdown — shared custom <select> renderer + binder.
   Reuses the .custom-select CSS system (trigger button, animated
   chevron, absolute menu) and is used by the Library sort/filter
   bar, the Quiz material / order pickers and the Reader
   typography sheet.

   Options: { value, label, icon (svg string), html (trusted inner
   HTML such as flag badges), bare (render only icon/html, no
   <span class="cs-opt-label">) } — the chosen option's content is
   mirrored into the trigger, opening one dropdown closes all
   others and any outside click dismisses the open menu.
   ============================================================ */
const CustomDropdown = {
  html(id, options, value, { cls = "" } = {}) {
    const opts = options || [];
    const cur = opts.find(o => o.value === value) || opts[0] || { value: "", label: "—" };
    const chev = '<svg class="chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
    const optInner = (o) => {
      let inner = o.icon || "";
      if (o.html) inner += o.html;
      if (!o.bare) inner += `<span class="cs-opt-label">${esc(o.label)}</span>`;
      return inner;
    };
    return `
      <div class="custom-select ${cls}" id="${esc(id)}" data-value="${esc(cur.value != null ? cur.value : "")}">
        <button type="button" class="custom-select-btn set-select" id="${esc(id)}-btn" aria-haspopup="listbox" aria-expanded="false">
          <span class="custom-select-value" id="${esc(id)}-value">${optInner(cur)}</span>
          ${chev}
        </button>
        <div class="custom-select-menu" id="${esc(id)}-menu" role="listbox">
          ${opts.map(o => `<button type="button" class="custom-select-opt" data-value="${esc(o.value != null ? o.value : "")}" role="option">${optInner(o)}</button>`).join("")}
        </div>
      </div>`;
  },

  bind(id, onChange) {
    const root = $("#" + id);
    if (!root) return;
    const btn = $("#" + id + "-btn");
    const menu = $("#" + id + "-menu");
    if (!btn || !menu) return;
    const setValueUI = (v) => {
      const opt = [...menu.querySelectorAll(".custom-select-opt")].find(o => o.dataset.value === v);
      const valBox = $("#" + id + "-value");
      if (opt && valBox) valBox.innerHTML = opt.innerHTML;
      menu.querySelectorAll(".custom-select-opt").forEach(o => o.classList.toggle("selected", o.dataset.value === v));
      root.setAttribute("data-value", v);
    };
    setValueUI(root.dataset.value);
    btn.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      const open = menu.classList.toggle("open");
      root.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) this.closeAll(root);
    });
    menu.querySelectorAll(".custom-select-opt").forEach(opt => opt.addEventListener("click", async () => {
      const v = opt.dataset.value;
      setValueUI(v);
      this.close(root);
      if (onChange) await onChange(v);
    }));
  },

  close(root) {
    root?.querySelector(".custom-select-menu")?.classList.remove("open");
    root?.querySelector(".custom-select-btn")?.setAttribute("aria-expanded", "false");
    root?.classList.remove("open");
  },

  closeAll(except) {
    $$(".custom-select.open").forEach(r => { if (r !== except) this.close(r); });
  }
};

/* A single delegated listener dismisses every open custom dropdown
   (both CustomDropdown and the SettingsUI variants) on outside
   clicks. */
document.addEventListener("click", (e) => {
  if (!e.target.closest || !e.target.closest(".custom-select")) CustomDropdown.closeAll();
}, { capture: true });
