# AnchoText

An **offline-first PWA for reading foreign-language texts** — read with parallel
transcription and translation, listen with sentence-by-sentence (karaoke)
voiceover, tap any word to look it up in your favourite translator app, and keep
new vocabulary in a built-in spaced-repetition trainer. Everything runs locally
in your browser; after the first visit it works fully offline.

## Key Features

- **Library** — hierarchical catalog grouped by source language, sorting by
  title / last read / language, language filter, per-text JSON export.
- **Reader** — vertical sentence feed with original text, transcription
  (IPA / Pinyin / Kana / Romaji …) and translation layers; per-layer visibility
  toggles; saved scroll position and reading progress; word tap = dictionary
  sheet, unknown word = quick action bar; drag-select word fragments.
- **Karaoke TTS** — sentence-by-sentence speech synthesis with word
  highlighting, playback speed control, automatic voice selection.
- **Quiz (SRS)** — SM-2 spaced repetition with flashcard and typed-answer
  modes, spaced-repetition or loop evaluation, material / order / face
  configuration.
- **Study languages & translators** — per-language configuration of external
  translation apps (Google Translate, Yandex, DeepL, Microsoft Translator,
  Naver Papago) and web translators, including custom URL templates.
- **Typography** — font family, per-layer sizes, line and paragraph spacing,
  text alignment, with a live preview; settings apply to the reader only.
- **Data ownership** — everything in IndexedDB, automatic local backups,
  full JSON export/import, zero network calls, zero tracking.
- **Installable PWA** — service worker with a precached app shell, offline
  navigation fallback and stale-while-revalidate asset updates.
- **Predictable Back button** — the History API is integrated so the
  hardware/browser Back button always closes the topmost sheet, modal, reader
  or sub-view before leaving the app.

## Tech Stack

- **Vanilla JavaScript (ES2020+)** — no frameworks, no build step, no runtime
  dependencies.
- **IndexedDB** for texts, study cards, settings and automatic backups.
- **Web Speech API** (`speechSynthesis`) for the karaoke voiceover.
- **`Intl.Segmenter` / `Intl.DisplayNames` / `Intl.PluralRules`** for
  tokenization, language names and plurals (with graceful fallbacks).
- **Zero-dependency XLSX/CSV engine** (`js/sheetio.js`) that builds and parses
  real Excel files offline for the TXT → spreadsheet → JSON import wizard.
- **Service Worker + Web App Manifest** for the installable offline shell.
- **Embedded Twemoji flags (CC-BY 4.0)** for offline language badges.

## Offline PWA Architecture

| Piece | File | Role |
| --- | --- | --- |
| App shell | `index.html`, `style.css`, `app.js`, `js/*.js` | Fully precached on install |
| Service worker | `sw.js` | Cache version `anchotext-v9`: per-asset precaching (a missing file can never abort installation), cache-first navigation with an offline fallback to `index.html`, stale-while-revalidate for assets, old-cache purge on activate |
| Manifest | `manifest.json` | Standalone display, light theme colors, `./`-relative scope so it works at a root domain **and** under a GitHub Pages subdirectory |
| Icons | `icons/` | 192 / 512 / maskable-512 PNG |

All asset paths are `./`-relative, so the app can be hosted in any
subdirectory (e.g. `https://user.github.io/anchotext/`).

## Installation & Local Development

No toolchain is required — any static file server will do.

```bash
# 1. Clone
git clone https://github.com/<your-user>/anchotext.git
cd anchotext

# 2. Serve (service workers require http:// or https://)
python3 -m http.server 8080
# or: npx serve .

# 3. Open
# http://localhost:8080
```

To test the installed PWA, open Chrome → DevTools → *Application* →
*Service Workers*. Use *Update on reload* while developing; bump
`CACHE_NAME` in `sw.js` when shipping a release so clients purge their old
caches.

### Deploying to GitHub Pages

1. Push the repository to GitHub.
2. *Settings → Pages → Deploy from branch* → select `main`, `/ (root)`.
3. Open `https://<your-user>.github.io/anchotext/` — the relative paths and
   the service worker scope handle the subdirectory automatically.

## Project Structure

```
AnchoText/
├── index.html            App shell: screens, reader overlay, sheets, modals
├── style.css             Complete design system (themes, components, responsive)
├── app.js                Bootstrap: module wiring, service worker registration
├── sw.js                 Service worker (precache, SWR, offline fallback)
├── manifest.json         PWA manifest
├── icons/                Generated PWA icons (192 / 512 / maskable)
└── js/
    ├── i18n.js           Base UI translations (en, zh, hi, es, ar, fr, ja, de, ru)
    ├── i18n-ext.js       Extended keys + plural helper
    ├── flags.js          Offline flag icons (Twemoji, CC-BY 4.0)
    ├── core.js           State, DB, SM-2, speech, settings, backup,
    │                     navigation (AppHistory back-button stack),
    │                     modal, translator registry & link resolver
    ├── sheetio.js        Offline XLSX/CSV generation & parsing
    ├── library.js        Library tab (catalog, sort/filter, word decks)
    ├── read.js           Reader, corner hub, typography sheet, word sheet,
    │                     unknown-word bar, New Word modal, import wizard
    ├── quiz.js           Quiz tab (SRS / loop sessions)
    └── settings.js       Settings tab + study-language translator configurator
```

## Configuring Translators

Open **Settings → Study languages → (+)**. Each study language stores a
translation app and a web translator. The registry lives in `js/core.js`:

- `EXTERNAL_APPS` — native apps, launched via Android `intent://` deep links
  or iOS URL schemes (`googletranslate://`, `yandextranslate://`, `deepl://`,
  `ms-translator://`, `papago://`).
- `WEB_TRANSLATORS` — browser fallbacks (Google, Yandex, DeepL, Bing, Papago).

Both use the same placeholders, resolved by `DictLinks.resolveTemplate`:

| Placeholder | Replaced with |
| --- | --- |
| `{text}` / `{word}` | The selected word/phrase (URL-encoded) |
| `{from}` / `{src}` | Source language code (e.g. `en`) |
| `{to}` / `{tgt}` | Target language code (e.g. `ru`) |

Custom templates can be entered per language directly in the editor; the
bundled service templates embed `{from}` right after a bare domain
(e.g. `google.com{from}&tl=…`), and the resolver inserts the correct
query/path opener for each service automatically.

## Default Settings (first launch)

| Setting | Default |
| --- | --- |
| Startup tab / sort / language filter | Library · Title · All languages |
| Theme / accent | Light · Blue |
| Font family | Serif |
| Original / transcription / translation size | 19px / 15px / 15px |
| Line spacing / paragraph spacing | 1.2 / 8px |

Back-button behaviour: every tab switch, the reader, and each sheet or modal
pushes a navigation entry; Back closes them one by one, and the app can only
be left from the root Library screen.

## Data Format

Texts are stored in a canonical JSON shape (also the import/export format):

```json
{
  "title": "Example",
  "src": "en",
  "tgt": "ru",
  "tr": ["ipa", "pinyin"],
  "s": [["Source sentence", ["səntəns", "…"], "Translation"], …],
  "w": [["word", ["wɜːd"], "translation"], …]
}
```

## License

Released under the **MIT License** — see [LICENSE](LICENSE). Embedded flag
graphics are [Twemoji](https://twemoji.twitter.com/) (Twitter and other
contributors), licensed under
[CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Contributing

Contributions are welcome.

1. Fork the repository and create a feature branch
   (`git checkout -b feature/my-feature`).
2. Keep the vanilla-JS, no-build architecture — no frameworks or bundlers.
3. Keep all user-facing strings inside the i18n dictionaries
   (`js/i18n.js` / `js/i18n-ext.js`); never hardcode UI text.
4. Comment in English, and keep comments explaining *why*, not *what*.
5. Test on a mobile viewport (from 320px) and in offline mode
   (DevTools → Offline) before opening a pull request.
6. Open a pull request describing the change and how you verified it.
