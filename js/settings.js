/* ============================================================
   Settings tab module (v6 — Translator Configurator)
   - "Add study language" now configures external translation
     apps (EXTERNAL_APPS deep links) and web translators
     (WEB_TRANSLATORS URLs), with per-language custom templates
     ({text} / {from} / {to} placeholders).
   - Collapsible <details> sections (General & Languages, Text
     settings open; Speech & TTS, Data & Backup collapsed; Local
     backups nested inside Data & Backup)
   - Compact 3-row Text settings layout (3-col font sizes, 2-col
     spacing, 1-row unified font + segmented align + icon toggles)
   - Inline SVG icons only, 320px+ mobile-first responsive grid
   ============================================================ */

const SettingsUI = {
  _editingLang: null, // code being edited, or '__new__'

  /* Unified option builder for language selectors.
     Strips any accidental "XX — " technical prefix if langName returns one,
     and resolves a clean display name + flag code. */
  _langOpt(code, extra = {}) {
    const cleanCode = String(code || "").trim().toLowerCase();
    let rawName = (typeof langName === "function" ? langName(cleanCode) : "") || extra.name || cleanCode;
    rawName = String(rawName).replace(/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]+)?\s*[—–-]\s*/u, "").trim();
    return {
      value: cleanCode,
      code: cleanCode,
      label: rawName || cleanCode,
      native: extra.native || "",
      flag: cleanCode
    };
  },

  async render() {
    /* A re-render (e.g. after a UI-language switch) rebuilds the
       section, implicitly discarding an open language editor. */
    const editorHost = $("#study-lang-editor-host");
    if (editorHost && editorHost.children.length) this.closeLangEditor();
    const container = $("#settings-content");
    const persistActive = await this.checkPersist();
    const usage = await this.getStorageUsage();
    const backups = await Backup.list();
    const s = state.settings;

    /* UI language options: [flag] [name in current UI language]. */
    const uiLangOptions = UI_LANGS
      .map(l => this._langOpt(l))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));

    const nativeLang = TEXT_LANG_SET.has(s.nativeLang) ? s.nativeLang
      : (TEXT_LANG_SET.has(s.uiLang) ? s.uiLang : "en");

    const studyLangs = Array.isArray(s.studyLangs) ? s.studyLangs : [];

    const icon = {
      edit: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
      plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
      trash: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
      close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
      check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
      upload: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
      download: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
      reset: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',
      tts: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
      /* Mini icons (12x12) for Text settings sliders */
      textOrig: '<svg class="ts-mini-ic" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>',
      textTr: '<svg class="ts-mini-ic" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4c-2.5 2.5-2.5 13.5 0 16"/><path d="M17 4c2.5 2.5 2.5 13.5 0 16"/><circle cx="12" cy="12" r="2.2"/></svg>',
      textTl: '<svg class="ts-mini-ic" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>',
      lineSpace: '<svg class="ts-mini-ic" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="11" y1="6" x2="21" y2="6"/><line x1="11" y1="12" x2="21" y2="12"/><line x1="11" y1="18" x2="21" y2="18"/><polyline points="3 8 6 5 9 8"/><polyline points="3 16 6 19 9 16"/><line x1="6" y1="5" x2="6" y2="19"/></svg>',
      paraSpace: '<svg class="ts-mini-ic" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="4" x2="21" y2="4"/><line x1="3" y1="20" x2="21" y2="20"/><polyline points="9 9 12 6 15 9"/><polyline points="9 15 12 18 15 15"/><line x1="12" y1="6" x2="12" y2="18"/></svg>',
      typeAa: '<svg class="ts-font-ic" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 19 8.5 5 14 19"/><path d="M5 14h7"/><path d="M17 13a3 3 0 1 1 6 0v6"/><path d="M23 16a3 3 0 1 1-6 0"/></svg>'
    };

    const accentOptions = ["#3B82F6","#10B981","#EF4444","#F59E0B","#8B5CF6","#EC4899"];
    const accentNames = { "#3B82F6":"Blue", "#10B981":"Green", "#EF4444":"Red", "#F59E0B":"Amber", "#8B5CF6":"Violet", "#EC4899":"Pink" };
    
    const themeOptions = [
      {
        value: "amoled",
        label: "AMOLED",
        bg: "#000000",
        fg: "#a1a7b3",
        border: "#333333",
        svg: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>'
      },
      {
        value: "dark",
        label: "Dark",
        bg: "#161b22",
        fg: "#c5cbd6",
        border: "#30363d",
        svg: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>'
      },
      {
        value: "sepia",
        label: "Sepia",
        bg: "#f4ecd8",
        fg: "#6b5335",
        border: "#d3c6a6",
        svg: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>'
      },
      {
        value: "light",
        label: "Light",
        bg: "#ffffff",
        fg: "#4b5563",
        border: "#d0d7de",
        svg: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-15.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m18 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>'
      }
    ];

    /* Options for the theme dropdown */
    const themeSelectOptions = themeOptions.map(th => ({
      value: th.value,
      label: th.label,
      badgeHtml: `<span class="cs-theme-badge" style="background:${th.bg};color:${th.fg};border-color:${th.border};">${th.svg}</span>`
    }));

    /* Options for the accent-color dropdown */
    const accentSelectOptions = accentOptions.map(c => ({
      value: c,
      label: accentNames[c] || c,
      swatch: c
    }));


    const fontOptions = [
      { value: "serif", label: "Serif", family: "Georgia, 'Times New Roman', serif" },
      { value: "sans", label: "Sans", family: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
      { value: "mono", label: "Mono", family: "'SF Mono', Menlo, Consolas, monospace" }
    ];

    /* Native language options: unified [flag] [name] format. */
    const nativeLangOptions = sortedTextLanguages().map(l => this._langOpt(l.code, { native: l.native || "" }));
    const voiceOptions = [{ value: "", label: "Auto" }].concat(
      (state.speech.voices || []).slice(0, 60).map(v => ({ value: v.voiceURI, label: `${v.name} (${v.lang})` }))
    );

    const alignOptions = [
      { value: "left",    label: t("left") || "Left",       svg: '<line x1="17" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="17" y1="18" x2="3" y2="18"/>' },
      { value: "center",  label: t("center") || "Center",   svg: '<line x1="18" y1="10" x2="6" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="18" y1="18" x2="6" y2="18"/>' },
      { value: "right",   label: t("right") || "Right",     svg: '<line x1="21" y1="10" x2="7" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="21" y1="18" x2="7" y2="18"/>' },
      { value: "justify", label: t("justify") || "Justify", svg: '<line x1="21" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="21" y1="18" x2="3" y2="18"/>' }
    ];

    const labelOrFallback = (key, fallbackKey, hardFallback) => {
      const v1 = typeof t === "function" ? t(key) : "";
      if (v1 && v1 !== key) return v1;
      const v2 = fallbackKey && typeof t === "function" ? t(fallbackKey) : "";
      if (v2 && v2 !== fallbackKey) {
        return v2.replace(/\s*(size|размер)\s*/giu, "").trim() || v2;
      }
      return hardFallback;
    };

    const lblOrig = labelOrFallback("original_short", "original_text_size", "Original");
    const lblTr   = labelOrFallback("transcription_short", "transcription_size", "Transcription");
    const lblTl   = labelOrFallback("translation_short", "translation_size", "Translation");

    container.innerHTML = `
      <details class="set-details" open>
        <summary class="set-summary">
          <span class="set-summary-title">${esc(t("general_appearance") || "General & Languages")}</span>
          <span class="set-summary-right">
            <button class="icon-btn-sm set-reset" data-reset="general" type="button" title="${esc(t("reset_section"))}" aria-label="${esc(t("reset_section"))}">${icon.reset}</button>
            <svg class="set-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </summary>
        <div class="set-body">
          <div class="set-row">
            <label class="set-label" for="ui-lang-select-btn">${esc(t("interface_language"))}</label>
            ${this.customSelectHtml("ui-lang-select", s.uiLang, uiLangOptions, { showFlags: true })}
          </div>
          <div class="set-row">
            <label class="set-label" for="native-lang-select-btn">${esc(t("native_language"))}</label>
            ${this.customSelectHtml("native-lang-select", nativeLang, nativeLangOptions, { showFlags: true, showSub: true })}
          </div>
          <div class="set-row set-row-stack">
            <div class="set-label-row">
              <span class="set-label">${esc(t("study_languages") || "Study languages")}</span>
              <button class="icon-btn-sm" id="study-lang-add" type="button" title="${esc(t("add") || "Add")}" aria-label="${esc(t("add") || "Add")}">${icon.plus}</button>
            </div>
            <div class="study-lang-tags" id="study-lang-tags">
              ${studyLangs.length ? studyLangs.map(l => this.renderLangTag(l, icon)).join("") : `<span class="set-muted">${esc(t("no_study_langs") || "No study languages yet")}</span>`}
            </div>
            <div id="study-lang-editor-host"></div>
          </div>
          <div class="appearance-grid">
            <div class="set-row set-row-stack">
              <label class="set-label" for="theme-select-btn">${esc(t("theme"))}</label>
              ${this.customSelectHtml("theme-select", s.theme, themeSelectOptions)}
            </div>
            <div class="set-row set-row-stack">
              <label class="set-label" for="accent-select-btn">${esc(t("accent"))}</label>
              ${this.customSelectHtml("accent-select", String(s.accent).toUpperCase(), accentSelectOptions)}
            </div>
          </div>


      </details>

      <details class="set-details ts-card" open>
        <summary class="set-summary">
          <span class="set-summary-title">${esc(t("text_settings"))}</span>
          <span class="set-summary-right">
            <button class="icon-btn-sm set-reset" data-reset="text" type="button" title="${esc(t("reset_section"))}" aria-label="${esc(t("reset_section"))}">${icon.reset}</button>
            <svg class="set-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </summary>
        <div class="set-body ts-body">
          <div class="live-preview preview-box ts-preview" id="live-preview"></div>

          <!-- Row 1: Text sizes (3 equal columns) -->
          <div class="ts-grid-3">
            <div class="ts-slider-cell">
              <div class="ts-slider-head">
                <label class="ts-slider-lbl" for="font-size-range" title="${esc(t("original_text_size") || "Original")}">
                  ${icon.textOrig}
                  <span>${esc(t("original_short") || "Original")}</span>
                </label>
                <span class="ts-slider-val" id="sp-fs-val">${s.fontSize}px</span>
              </div>
              <input class="ts-range" type="range" min="14" max="32" step="1" value="${s.fontSize}" id="font-size-range" />
            </div>

            <div class="ts-slider-cell">
              <div class="ts-slider-head">
                <label class="ts-slider-lbl" for="tr-font-size-range" title="${esc(t("transcription_size") || "Transcription")}">
                  ${icon.textTr}
                  <span>${esc(t("transcription_short") || "Transcr.")}</span>
                </label>
                <span class="ts-slider-val" id="sp-tfs-val">${s.transcriptionFontSize||14}px</span>
              </div>
              <input class="ts-range" type="range" min="10" max="26" step="1" value="${s.transcriptionFontSize||14}" id="tr-font-size-range" />
            </div>

            <div class="ts-slider-cell">
              <div class="ts-slider-head">
                <label class="ts-slider-lbl" for="tl-font-size-range" title="${esc(t("translation_size") || "Translation")}">
                  ${icon.textTl}
                  <span>${esc(t("translation_short") || "Transl.")}</span>
                </label>
                <span class="ts-slider-val" id="sp-tls-val">${s.translationFontSize||15}px</span>
              </div>
              <input class="ts-range" type="range" min="10" max="26" step="1" value="${s.translationFontSize||15}" id="tl-font-size-range" />
            </div>
          </div>

          <!-- Row 2: Spacing (2 equal columns) -->
          <div class="ts-grid-2">
            <div class="ts-slider-cell">
              <div class="ts-slider-head">
                <label class="ts-slider-lbl" for="line-height-range" title="${esc(t("line_spacing") || "Line height")}">
                  ${icon.lineSpace}
                  <span>${esc(t("line_spacing") || "Line height")}</span>
                </label>
                <span class="ts-slider-val" id="sp-lh-val">${s.lineHeight}</span>
              </div>
              <input class="ts-range" type="range" min="1.2" max="2.4" step="0.1" value="${s.lineHeight}" id="line-height-range" />
            </div>

            <div class="ts-slider-cell">
              <div class="ts-slider-head">
                <label class="ts-slider-lbl" for="para-spacing-range" title="${esc(t("para_spacing") || "Paragraph spacing")}">
                  ${icon.paraSpace}
                  <span>${esc(t("para_spacing") || "Paragraph")}</span>
                </label>
                <span class="ts-slider-val" id="sp-ps-val">${s.paraSpacing}px</span>
              </div>
              <input class="ts-range" type="range" min="8" max="48" step="2" value="${s.paraSpacing}" id="para-spacing-range" />
            </div>
          </div>

          <!-- Row 3: Font family (left) + Segmented Alignment (center) + 3 Icon Toggles (right) -->
          <div class="ts-controls-bar">
            <div class="ts-font-wrap">
              ${this.customSelectHtml("font-family-select", s.fontFamily, fontOptions, {
                showFontPreview: true,
                leadingIcon: icon.typeAa,
                ariaLabel: t("font_family") || "Font family"
              })}
            </div>

            <div class="ts-align-seg" id="align-seg-group" role="radiogroup" aria-label="${esc(t("text_align") || "Text alignment")}">
              ${alignOptions.map(a => `
                <button type="button"
                  class="ts-seg-btn ${(s.textAlign || "left") === a.value ? "active" : ""}"
                  data-align="${a.value}"
                  title="${esc(a.label)}"
                  aria-label="${esc(a.label)}"
                  aria-checked="${(s.textAlign || "left") === a.value ? "true" : "false"}">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${a.svg}</svg>
                </button>
              `).join("")}
            </div>

            <div class="ts-toggles-group">
              <label class="ts-icon-toggle ${s.showTranslation?"active":""}" title="${esc(t("show_translation") || "Translation")}" aria-label="${esc(t("show_translation") || "Translation")}">
                <input type="checkbox" id="toggle-translation" ${s.showTranslation?"checked":""} />
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8l6 6"/><path d="M4 14l6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="M22 22l-5-10-5 10"/><path d="M14 18h6"/></svg>
              </label>

              <label class="ts-icon-toggle ${(s.trActive||[]).length?"active":""}" title="${esc(t("show_transcription") || "Transcription")}" aria-label="${esc(t("show_transcription") || "Transcription")}">
                <input type="checkbox" id="toggle-transcription" ${(s.trActive||[]).length?"checked":""} />
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>
              </label>

              <label class="ts-icon-toggle ${s.highlightVocabulary?"active":""}" title="${esc(t("highlight_vocab") || "Highlight")}" aria-label="${esc(t("highlight_vocab") || "Highlight")}">
                <input type="checkbox" id="toggle-vocab" ${s.highlightVocabulary?"checked":""} />
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>
              </label>
            </div>
          </div>
        </div>
      </details>

      <details class="set-details">
        <summary class="set-summary">
          <span class="set-summary-title">${esc(t("speech_data") || "Speech & TTS")}</span>
          <span class="set-summary-right">
            <button class="icon-btn-sm set-reset" data-reset="speech" type="button" title="${esc(t("reset_section"))}" aria-label="${esc(t("reset_section"))}">${icon.reset}</button>
            <svg class="set-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </summary>
        <div class="set-body">
          <div class="set-row">
            <label class="set-label" for="tts-voice-select-btn">${esc(t("tts_engine"))}</label>
            <div class="set-inline-actions">
              ${this.customSelectHtml("tts-voice-select", s.ttsVoiceURI || "", voiceOptions)}
              <button class="icon-btn-sm" id="tts-open-system" type="button" title="${esc(t("tts_open_settings"))}" aria-label="${esc(t("tts_open_settings"))}">${icon.tts}</button>
            </div>
          </div>
          ${!state.speech.voices.length ? `<div class="set-muted">${esc(t("no_voice"))}</div>` : ""}
        </div>
      </details>

      <details class="set-details">
        <summary class="set-summary">
          <span class="set-summary-title">${esc(t("data_backup") || "Data & Backup")}</span>
          <span class="set-summary-right">
            <svg class="set-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </summary>
        <div class="set-body">
          <div class="set-row set-row-stack">
            <div class="set-label">${esc(t("storage_status"))}</div>
            <div class="set-muted">Persistent: <strong style="color:${persistActive ? "#10B981" : "#F59E0B"}">${persistActive ? "Active" : "Inactive"}</strong> · ${usage.used} / ${usage.quota} (${usage.percent}%)</div>
            <div class="storage-bar"><div class="storage-fill" style="width:${usage.percent}%"></div></div>
          </div>
          <div class="set-row">
            <span class="set-label">${esc(t("export_data"))}</span>
            <button class="icon-btn-sm" id="btn-export" type="button" title="${esc(t("export_json"))}" aria-label="${esc(t("export_json"))}">${icon.download}</button>
          </div>
          <div class="set-row">
            <span class="set-label">${esc(t("import_backup"))}</span>
            <div>
              <button class="icon-btn-sm" id="btn-import" type="button" title="${esc(t("import_json"))}" aria-label="${esc(t("import_json"))}">${icon.upload}</button>
              <input type="file" id="import-file" accept=".json,application/json" hidden />
            </div>
          </div>
          <details class="set-nested-details">
            <summary class="set-nested-summary">
              <span>${esc(t("local_backups"))} (${backups.length})</span>
              <svg class="set-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
            </summary>
            <div class="set-nested-body">
              ${backups.length ? backups.map(b => `
                <div class="backup-item">
                  <div style="min-width:0;">
                    <div style="font-weight:500;">${esc(b.reason || "auto")}</div>
                    <div class="backup-time">${new Date(b.timestamp).toLocaleString()} · ${(b.delta.texts || []).length} texts, ${(b.delta.cards || []).length} cards</div>
                  </div>
                  <button class="icon-btn-sm" data-restore="${esc(b.id)}" type="button" title="${esc(t("restore"))}" aria-label="${esc(t("restore"))}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg></button>
                </div>
              `).join("") : `<div class="set-muted">${esc(t("no_backups"))}</div>`}
            </div>
          </details>
        </div>
      </details>

      <div class="set-footer-brand">AnchoText · Offline PWA</div>
    `;

    this.renderPreview();
    this.bind(icon);
  },

  /* ---------- Flag resolver with accurate country code mapping ---------- */
  _renderFlag(rawCode) {
    const code = String(rawCode || "").trim().toLowerCase().split(/[-_]/)[0];
    const langToCountry = {
      en: "gb",
      ja: "jp",
      ko: "kr",
      zh: "cn",
      uk: "ua",
      ar: "sa",
      hi: "in",
      vi: "vn",
      cs: "cz",
      da: "dk",
      el: "gr",
      he: "il",
      sv: "se",
      fa: "ir",
      ur: "pk",
      bn: "bd",
      ms: "my",
      fil: "ph",
      tl: "ph",
      sr: "rs",
      sl: "si",
      sq: "al",
      hy: "am",
      ka: "ge",
      kk: "kz",
      et: "ee",
      be: "by",
      sw: "ke",
      af: "za"
    };
    const emojiMap = {
      en: "🇬🇧",
      ru: "🇷🇺",
      it: "🇮🇹",
      es: "🇪🇸",
      de: "🇩🇪",
      fr: "🇫🇷",
      pt: "🇵🇹",
      ja: "🇯🇵",
      ko: "🇰🇷",
      zh: "🇨🇳",
      uk: "🇺🇦",
      ar: "🇸🇦",
      tr: "🇹🇷",
      pl: "🇵🇱",
      nl: "🇳🇱",
      sv: "🇸🇪",
      no: "🇳🇴",
      da: "🇩🇰",
      fi: "🇫🇮",
      cs: "🇨🇿",
      el: "🇬🇷",
      he: "🇮🇱",
      hi: "🇮🇳",
      vi: "🇻🇳",
      th: "🇹🇭",
      id: "🇮🇩",
      ro: "🇷🇴",
      hu: "🇭🇺",
      bg: "🇧🇬",
      hr: "🇭🇷",
      sk: "🇸🇰",
      sr: "🇷🇸",
      lt: "🇱🇹",
      lv: "🇱🇻",
      et: "🇪🇪"
    };

    const countryCode = langToCountry[code] || code;
    if (typeof flagBadge === "function") {
      const badge = flagBadge(countryCode, "sm");
      if (badge && badge.includes("has-flag")) {
        return badge;
      }
      const origBadge = flagBadge(code, "sm");
      if (origBadge && origBadge.includes("has-flag")) {
        return origBadge;
      }
    }
    const emoji = emojiMap[code] || "🌐";
    return `<span class="lang-flag sm lang-flag-emoji" aria-hidden="true">${emoji}</span>`;
  },

  /* ---------- Custom-styled dropdown (.custom-select) ---------- */
  customSelectHtml(id, value, options, { showFlags = false, showSub = false, showFontPreview = false, placeholder = "—", leadingIcon = "", ariaLabel = "" } = {}) {
    const opts = (options || []).map(o => ({
      value: o.value != null ? o.value : o.code,
      label: o.label != null ? o.label : (o.name || o.en || placeholder),
      native: o.native || "",
      flag: o.flag || o.code || "",
      swatch: o.swatch || "",
      badgeHtml: o.badgeHtml || "",
      family: o.family || ""
    }));
    const cur = opts.find(o => o.value === value) || (value === "" ? { value: "", label: placeholder } : (opts.find(o => o.value === "") || opts[0] || { value: "", label: placeholder }));
    const valueHtml = () => {
      let inner = "";
      if (showFlags && cur.flag) inner += this._renderFlag(cur.flag);
      if (cur.badgeHtml) inner += cur.badgeHtml;
      if (cur.swatch) inner += `<span class="cs-swatch" style="background:${cur.swatch}"></span>`;
      inner += `<span class="cs-label">${esc(cur.label || placeholder)}</span>`;
      if (showSub && cur.native && cur.native !== cur.label) inner += `<span class="cs-sub">${esc(cur.native)}</span>`;
      return inner;
    };
    const ariaAttr = ariaLabel ? ` aria-label="${esc(ariaLabel)}" title="${esc(ariaLabel)}"` : "";
    return `
      <div class="custom-select" id="${esc(id)}" data-value="${esc(cur.value!=null?cur.value:"")}">
        <button type="button" class="custom-select-btn set-select" id="${esc(id)}-btn" aria-haspopup="listbox" aria-expanded="false"${ariaAttr}>
          ${leadingIcon}
          <span class="custom-select-value" id="${esc(id)}-value"${showFontPreview && cur.family ? ` style="font-family:${esc(cur.family)}"` : ""}>${valueHtml()}</span>
          <svg class="chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="custom-select-menu" id="${esc(id)}-menu" role="listbox">
          ${opts.map(o => {
            const sub = (showSub && o.native && o.native !== o.label) ? `<span class="cs-opt-sub">${esc(o.native)}</span>` : "";
            const flag = (showFlags && o.flag) ? this._renderFlag(o.flag) : "";
            const badge = o.badgeHtml || "";
            const swatch = o.swatch ? `<span class="cs-swatch" style="background:${o.swatch}"></span>` : "";
            const fontAttr = showFontPreview && o.family ? ` style="font-family:${esc(o.family)}"` : "";
            return `<button type="button" class="custom-select-opt" data-value="${esc(o.value!=null?o.value:"")}" role="option"${fontAttr}>${flag}${badge}${swatch}<span class="cs-opt-label">${esc(o.label || "—")}</span>${sub}</button>`;
          }).join("")}
        </div>
      </div>`;
  },


  /* Wire a .custom-select created by customSelectHtml. */
  bindCustomSelect(id, onChange) {
    const root = $("#" + id);
    if (!root) return;
    const btn = $("#" + id + "-btn");
    const menu = $("#" + id + "-menu");
    if (!btn || !menu) return;
    const setValueUI = (v) => {
      const opt = menu.querySelector(`.custom-select-opt[data-value="${CSS.escape(v)}"]`);
      const valBox = $("#" + id + "-value");
      if (opt && valBox) {
        valBox.innerHTML = opt.innerHTML;
        const family = opt.getAttribute("style");
        if (family && family.includes("font-family")) valBox.setAttribute("style", family);
        else valBox.removeAttribute("style");
      }
      menu.querySelectorAll(".custom-select-opt").forEach(o => o.classList.toggle("selected", o.dataset.value === v));
      root.setAttribute("data-value", v);
    };
    setValueUI(root.dataset.value);
    btn.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      this._closeAllCustomSelects(menu);
      const open = menu.classList.toggle("open");
      root.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    menu.querySelectorAll(".custom-select-opt").forEach(opt => opt.addEventListener("click", async () => {
      const v = opt.dataset.value;
      setValueUI(v);
      menu.classList.remove("open");
      root.classList.remove("open");
      btn.setAttribute("aria-expanded", "false");
      if (onChange) await onChange(v);
    }));
  },
  _closeAllCustomSelects(except) {
    $$(".custom-select-menu.open").forEach(m => {
      if (m !== except) {
        m.classList.remove("open");
        m.closest(".custom-select")?.classList.remove("open");
      }
    });
    $$(".custom-select-btn[aria-expanded='true']").forEach(b => b.setAttribute("aria-expanded", "false"));
  },

  renderLangTag(l, icon) {
    const code = esc(l.code || "");
    const cleanName = String(langName(l.code) || l.code || "").replace(/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]+)?\s*[—–-]\s*/u, "").trim();
    const name = esc(cleanName);
    return `
      <span class="study-lang-tag" data-lang-code="${code}">
        <button class="study-lang-tag-btn" data-edit-lang="${code}" type="button" title="${name}">
          ${this._renderFlag(l.code)}
          <span class="study-lang-tag-name">${name}</span>
          <span class="study-lang-tag-edit" aria-hidden="true">${icon.edit}</span>
        </button>
      </span>`;
  },

  renderPreview() {
    const p = $("#live-preview"); if (!p) return;
    const s = state.settings;
    const uiLang = String(state.settings.uiLang || "en").split("-")[0];
    const sample1 = t("preview_text") || "The quick brown fox jumps over the lazy dog. Reading every day builds natural intuition for grammar.";
    const sample2 = t("preview_text_2") || "Context helps memory grow stronger over time. Short daily sessions bring steady and lasting progress.";
    const trans1 = t("preview_trans") || "/ðə kwɪk braʊn fɒks dʒʌmps oʊvər ðə leɪzi dɒɡ/";
    const trans2 = t("preview_trans_2") || "/ˈkɒntekst helps ˈmeməri ɡroʊ ˈstrɒŋɡər ˈoʊvər taɪm/";
    const tgt1 = t("preview_tgt") || "The quick brown fox jumps over the lazy dog.";
    const tgt2 = t("preview_tgt_2") || "Context makes memory grow stronger over time.";

    const fontMap = {
      serif: "Georgia, 'Times New Roman', serif",
      sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      mono: "'SF Mono', Menlo, Consolas, monospace"
    };
    const fontFamily = fontMap[s.fontFamily] || fontMap.serif;
    const lineHeight = s.lineHeight || 1.7;
    const paraSpacing = s.paraSpacing != null ? s.paraSpacing : 22;
    const textAlign = s.textAlign || "left";

    p.style.fontFamily = fontFamily;
    p.style.lineHeight = String(lineHeight);
    p.style.textAlign = textAlign;

    const renderOrig = (text) => {
      if (!s.highlightVocabulary) return esc(text);
      const toks = tokenize(text, uiLang);
      const wordIdxs = [];
      toks.forEach((tk, i) => { if (tk.isWord) wordIdxs.push(i); });
      const hlIdx = wordIdxs.length > 1 ? wordIdxs[1] : wordIdxs[0];
      let html = "";
      for (let i = 0; i < toks.length; i++) {
        if (i === hlIdx) html += `<span class="preview-word highlight">${esc(toks[i].text)}</span>`;
        else html += esc(toks[i].text);
      }
      return html;
    };

    const showTr = Array.isArray(s.trActive) ? s.trActive.length > 0 : true;
    const showTgt = !!s.showTranslation;

    const para = (orig, tr, tgt, isLast) => `
      <div class="preview-para" style="${!isLast ? `margin-bottom:${paraSpacing}px;` : ""}">
        <div class="preview-original" style="font-size:${s.fontSize}px;line-height:${lineHeight};font-family:${fontFamily};">${renderOrig(orig)}</div>
        ${showTr ? `<div class="preview-trans" style="font-size:${s.transcriptionFontSize||14}px;">${esc(tr)}</div>` : ""}
        ${showTgt ? `<div class="preview-tgt" style="font-size:${s.translationFontSize||15}px;">${esc(tgt)}</div>` : ""}
      </div>`;

    p.innerHTML = para(sample1, trans1, tgt1, false) + para(sample2, trans2, tgt2, true);
  },

  async checkPersist() { if (!navigator.storage || !navigator.storage.persisted) return false; try { return await navigator.storage.persisted(); } catch { return false; } },
  async getStorageUsage() {
    let used = 0, quota = 0;
    try { if (navigator.storage && navigator.storage.estimate) { const est = await navigator.storage.estimate(); used = est.usage || 0; quota = est.quota || 0; } } catch {}
    const fmt = (b) => b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB";
    return { used: fmt(used), quota: fmt(quota), percent: quota ? Math.min(100, Math.round((used / quota) * 100)) : 0 };
  },

  /* ---------- Study-language editor (v6 translator configurator) ----------
     Each study language stores:
       code      — language code ("en", "ja", …)
       appPreset — EXTERNAL_APPS id used for the "app" action
       appUri    — custom app deep-link template (overrides the preset)
       webPreset — WEB_TRANSLATORS id used for the "online" action
       dictUrl   — custom web translator URL template (overrides the preset)
     Templates may use {text}/{word}, {from}/{src} and {to}/{tgt}
     placeholders — see DictLinks.resolveTemplate in js/core.js. */

  /* Map any stored entry (including the legacy v5 dictionary-app
     shape) onto the current translator configuration. */
  _normalizeLangCfg(cfg) {
    const hasApp = EXTERNAL_APPS.some(a => a.id === cfg.appPreset);
    const hasWeb = WEB_TRANSLATORS.some(w => w.id === cfg.webPreset);
    if (hasApp || hasWeb || cfg.appUri || cfg.dictUrl) {
      return {
        code: cfg.code || "",
        appPreset: hasApp ? cfg.appPreset : "google",
        appUri: String(cfg.appUri || ""),
        webPreset: hasWeb ? cfg.webPreset : "web_google",
        dictUrl: String(cfg.dictUrl || "")
      };
    }
    /* Legacy v5 shape: dictionary-file + preset ids → closest match. */
    const legacyApp = { "apple-dict": "google", "google-translate-app": "google", "ms-translator-app": "microsoft" };
    const legacyWeb = { yandex: "web_yandex", google: "web_google", deepl: "web_deepl", reverso: "web_google", promt: "web_google" };
    return {
      code: cfg.code || "",
      appPreset: legacyApp[cfg.appUriPreset] || "google",
      appUri: cfg.appUriMode === "custom" ? String(cfg.appUri || "") : "",
      webPreset: legacyWeb[cfg.dictUrlPreset] || "web_google",
      dictUrl: cfg.dictUrlMode === "custom" ? String(cfg.dictUrl || "") : ""
    };
  },

  closeLangEditor() {
    AppHistory.close("lang-editor");
    const host = $("#study-lang-editor-host");
    if (host) host.innerHTML = "";
  },

  openLangEditor(code, icon) {
    const s = state.settings;
    const studyLangs = Array.isArray(s.studyLangs) ? s.studyLangs : [];
    const isNew = !code;
    const existing = !isNew ? studyLangs.find(l => l.code === code) : null;
    const cfg = existing ? this._normalizeLangCfg(existing) : {
      code: "", appPreset: "google", appUri: "", webPreset: "web_google", dictUrl: ""
    };
    const host = $("#study-lang-editor-host");
    if (!host) return;
    const langOptions = sortedTextLanguages().map(l => this._langOpt(l.code, { native: l.native || "" }));
    const customLabel = t("custom_template") || "Custom…";
    const appPresetOptions = EXTERNAL_APPS.map(a => ({ value: a.id, label: a.name }))
      .concat([{ value: "__custom__", label: customLabel }]);
    const webPresetOptions = WEB_TRANSLATORS.map(w => ({ value: w.id, label: w.name }))
      .concat([{ value: "__custom__", label: customLabel }]);
    const placeholderHint = "{text} {from} {to} {word} {src} {tgt}";

    host.innerHTML = `
      <div class="lang-editor" data-editing="${esc(isNew ? "__new__" : code)}">
        <div class="lang-editor-head">
          <div class="lang-editor-title">${esc(isNew ? (t("add_study_language") || "Add study language") : (t("edit_study_language") || "Edit study language"))}</div>
        </div>
        <div class="set-row set-row-stack">
          <label class="set-label" for="le-lang-btn">${esc(t("language") || "Language")}</label>
          ${this.customSelectHtml("le-lang", cfg.code || "", langOptions, { showFlags: true, showSub: true, placeholder: t("select_language") || "Select language…" })}
        </div>
        <div class="set-row set-row-stack">
          <span class="set-label">${esc(t("translation_app") || "Translation app")}</span>
          <div class="set-inline-actions">
            ${this.customSelectHtml("le-app-preset", cfg.appUri ? "__custom__" : cfg.appPreset, appPresetOptions)}
            <button class="icon-btn-sm" id="le-app-edit" type="button" title="${esc(t("edit") || "Edit")}" aria-label="${esc(t("edit") || "Edit")}">${icon.edit}</button>
          </div>
          <input type="text" id="le-app-custom" class="set-input ${cfg.appUri ? "" : "hidden"}" placeholder="intent://… or app://…{text}" value="${esc(cfg.appUri || "")}" />
          <div class="set-muted set-hint ${cfg.appUri ? "" : "hidden"}" id="le-app-hint">${esc(placeholderHint)}</div>
        </div>
        <div class="set-row set-row-stack">
          <span class="set-label">${esc(t("web_translator") || "Web translator")}</span>
          <div class="set-inline-actions">
            ${this.customSelectHtml("le-url-preset", cfg.dictUrl ? "__custom__" : cfg.webPreset, webPresetOptions)}
            <button class="icon-btn-sm" id="le-url-edit" type="button" title="${esc(t("edit") || "Edit")}" aria-label="${esc(t("edit") || "Edit")}">${icon.edit}</button>
          </div>
          <input type="text" id="le-url-custom" class="set-input ${cfg.dictUrl ? "" : "hidden"}" placeholder="https://…{text}…{from}…{to}" value="${esc(cfg.dictUrl || "")}" />
          <div class="set-muted set-hint ${cfg.dictUrl ? "" : "hidden"}" id="le-url-hint">${esc(placeholderHint)}</div>
        </div>
        <div class="lang-editor-actions">
          ${!isNew ? `<button class="icon-btn-sm danger" id="le-delete" type="button" title="${esc(t("delete") || "Delete")}" aria-label="${esc(t("delete") || "Delete")}">${icon.trash}</button>` : `<span></span>`}
          <div class="set-inline-actions">
            <button class="icon-btn-sm" id="le-cancel" type="button" title="${esc(t("cancel"))}" aria-label="${esc(t("cancel"))}">${icon.close}</button>
            <button class="icon-btn-sm primary" id="le-save" type="button" title="${esc(t("save"))}" aria-label="${esc(t("save"))}">${icon.check}</button>
          </div>
        </div>
      </div>`;

    /* Back button closes the inline editor. */
    AppHistory.push("lang-editor", () => SettingsUI.closeLangEditor());

    this.bindLangEditor(isNew ? null : code, cfg, icon, langOptions, appPresetOptions, webPresetOptions);
  },

  bindLangEditor(originalCode, cfg, icon, langOptions, appPresetOptions, webPresetOptions) {
    const host = $("#study-lang-editor-host");
    if (!host) return;

    this.bindCustomSelect("le-lang", () => { /* selection captured on save */ });

    let appVal = cfg.appUri ? "__custom__" : cfg.appPreset;
    let webVal = cfg.dictUrl ? "__custom__" : cfg.webPreset;
    const appCustom = $("#le-app-custom");
    const appHint = $("#le-app-hint");
    const urlCustom = $("#le-url-custom");
    const urlHint = $("#le-url-hint");
    const syncApp = (val, focus = false) => {
      appVal = val;
      const custom = val === "__custom__";
      appCustom.classList.toggle("hidden", !custom);
      appHint.classList.toggle("hidden", !custom);
      if (custom && focus) appCustom.focus();
    };
    const syncWeb = (val, focus = false) => {
      webVal = val;
      const custom = val === "__custom__";
      urlCustom.classList.toggle("hidden", !custom);
      urlHint.classList.toggle("hidden", !custom);
      if (custom && focus) urlCustom.focus();
    };
    this.bindCustomSelect("le-app-preset", (v) => syncApp(v));
    this.bindCustomSelect("le-url-preset", (v) => syncWeb(v));

    /* Pencil buttons jump straight into the custom-template field. */
    $("#le-app-edit")?.addEventListener("click", () => {
      const menu = $("#le-app-preset-menu");
      const opt = menu?.querySelector('.custom-select-opt[data-value="__custom__"]');
      if (opt) opt.click();
      else syncApp("__custom__", true);
      appCustom.focus();
    });
    $("#le-url-edit")?.addEventListener("click", () => {
      const menu = $("#le-url-preset-menu");
      const opt = menu?.querySelector('.custom-select-opt[data-value="__custom__"]');
      if (opt) opt.click();
      else syncWeb("__custom__", true);
      urlCustom.focus();
    });

    $("#le-cancel")?.addEventListener("click", () => { this.closeLangEditor(); });
    $("#le-delete")?.addEventListener("click", async () => {
      const code = originalCode;
      if (!code) return;
      const list = (state.settings.studyLangs || []).filter(l => l.code !== code);
      await Settings.save("studyLangs", list);
      this.closeLangEditor();
      this.render();
    });

    $("#le-save")?.addEventListener("click", async () => {
      const root = $("#le-lang");
      const code = String(root?.dataset?.value || originalCode || "").trim();
      if (!code) { toast(t("select_language") || "Select a language"); return; }
      const list = Array.isArray(state.settings.studyLangs) ? [...state.settings.studyLangs] : [];
      if (!originalCode && list.some(l => l.code === code)) { toast(t("language_exists") || "Language already added"); return; }
      const next = {
        code,
        appPreset: appVal === "__custom__" ? (cfg.appPreset || "google") : appVal,
        appUri: appVal === "__custom__" ? String(appCustom.value || "").trim() : "",
        webPreset: webVal === "__custom__" ? (cfg.webPreset || "web_google") : webVal,
        dictUrl: webVal === "__custom__" ? String(urlCustom.value || "").trim() : ""
      };
      const idx = list.findIndex(l => l.code === (originalCode || code));
      if (idx >= 0) list[idx] = { ...this._normalizeLangCfg({ ...list[idx], ...next }), code };
      else list.push(next);
      await Settings.save("studyLangs", list);
      this.closeLangEditor();
      this.render();
    });
  },

  bind(icon) {
    $$(".set-reset").forEach(btn => btn.addEventListener("click", async (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!confirm(t("confirm_reset"))) return;
      await Settings.resetSection(btn.dataset.reset);
      this.render();
    }));

    this.bindCustomSelect("ui-lang-select", async (v) => {
      await Settings.save("uiLang", v);
      this.render();
      Nav.switch(Nav.currentTab);
    });
    this.bindCustomSelect("native-lang-select", async (v) => { await Settings.save("nativeLang", v); });
    
    this.bindCustomSelect("theme-select", async (v) => {
      await Settings.save("theme", v);
    });

    this.bindCustomSelect("accent-select", async (v) => {
      await Settings.save("accent", v);
    });


    this.bindCustomSelect("font-family-select", async (v) => { await Settings.save("fontFamily", v); this.renderPreview(); if (Reader.text) Reader.render(); });
    this.bindCustomSelect("tts-voice-select", async (v) => { await Settings.save("ttsVoiceURI", v); });

    $$("#align-seg-group .ts-seg-btn").forEach(btn => btn.addEventListener("click", async () => {
      const v = btn.dataset.align;
      $$("#align-seg-group .ts-seg-btn").forEach(b => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-checked", active ? "true" : "false");
      });
      await Settings.save("textAlign", v);
      this.renderPreview();
      if (Reader.text) { Reader.render(); Reader.renderToolbar(); }
    }));

    if (!this._docClickBound) {
      document.addEventListener("click", (e) => {
        if (!e.target.closest || !e.target.closest(".custom-select")) this._closeAllCustomSelects();
      }, { capture: true });
      this._docClickBound = true;
    }

    $("#study-lang-add")?.addEventListener("click", () => this.openLangEditor(null, icon));
    $$("#study-lang-tags [data-edit-lang]").forEach(btn => btn.addEventListener("click", () => this.openLangEditor(btn.dataset.editLang, icon)));

    const syncPreview = () => { this.renderPreview(); if (Reader.text) Reader.render(); };
    $("#font-size-range")?.addEventListener("input", async (e) => { const v = parseInt(e.target.value, 10); $("#sp-fs-val").textContent = v + "px"; await Settings.save("fontSize", v); syncPreview(); });
    $("#tr-font-size-range")?.addEventListener("input", async (e) => { const v = parseInt(e.target.value, 10); $("#sp-tfs-val").textContent = v + "px"; await Settings.save("transcriptionFontSize", v); syncPreview(); });
    $("#tl-font-size-range")?.addEventListener("input", async (e) => { const v = parseInt(e.target.value, 10); $("#sp-tls-val").textContent = v + "px"; await Settings.save("translationFontSize", v); syncPreview(); });
    $("#line-height-range")?.addEventListener("input", async (e) => { const v = parseFloat(e.target.value); $("#sp-lh-val").textContent = v; await Settings.save("lineHeight", v); syncPreview(); });
    $("#para-spacing-range")?.addEventListener("input", async (e) => { const v = parseInt(e.target.value, 10); $("#sp-ps-val").textContent = v + "px"; await Settings.save("paraSpacing", v); syncPreview(); });

    const bindToggle = (id, key, onChange) => {
      const el = $(id); if (!el) return;
      el.addEventListener("change", async () => {
        const val = !!el.checked;
        await onChange(val);
        el.closest(".ts-icon-toggle")?.classList.toggle("active", val);
        this.renderPreview();
        if (Reader.text) { Reader.render(); Reader.renderToolbar(); }
      });
    };
    bindToggle("#toggle-translation", "showTranslation", async (v) => Settings.save("showTranslation", v));
    bindToggle("#toggle-transcription", "trActive", async (v) => Settings.save("trActive", v ? [0,1] : []));
    bindToggle("#toggle-vocab", "highlightVocabulary", async (v) => Settings.save("highlightVocabulary", v));

    $("#tts-open-system")?.addEventListener("click", () => TTS.openSystemSettings());

    $("#btn-export")?.addEventListener("click", async () => { await Backup.exportAll(); toast(t("export_done")); });
    $("#btn-import")?.addEventListener("click", () => $("#import-file").click());
    $("#import-file")?.addEventListener("change", async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try { await Backup.importAll(file); toast(t("import_done")); await Settings.load(); this.render(); }
      catch (err) { toast("Import failed: " + err.message); }
      e.target.value = "";
    });
    $$("[data-restore]").forEach(btn => btn.addEventListener("click", async () => {
      if (!confirm(t("restore_confirm"))) return;
      await Backup.restore(btn.dataset.restore);
      await Settings.load();
      toast(t("import_done"));
      this.render();
    }));
  }
};
