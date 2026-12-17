/* ============================================================
   Settings tab module (v4.4)
   - Collapsible <details> sections (General & Languages, Text
     settings open; Speech & TTS, Data & Backup collapsed; Local
     backups nested inside Data & Backup)
   - Icon-first compact actions
   - Custom-styled dropdowns (.custom-select) everywhere — no native
     <select> — so flags and font previews render consistently and
     every dropdown matches the flat minimalist UI.
   - Study languages with inline flag tags + scoped per-language
     editor (dictionary upload, online URL preset/custom, external
     app URI preset/custom)
   - Text settings: 2-paragraph 3-level live preview, 3 font-size
     sliders, font dropdown with real font preview, alignment icon
     dropdown, compact 3-toggle row that updates preview live
   ============================================================ */

const SettingsUI = {
  _editingLang: null, // code being edited, or '__new__'

  async render() {
    const container = $("#settings-content");
    const persistActive = await this.checkPersist();
    const usage = await this.getStorageUsage();
    const backups = await Backup.list();
    const s = state.settings;
    const uiLangOptions = UI_LANGS.map(l => ({
      value: l, label: UI_LANG_NAMES[l] || l, native: langEntry(l)?.native || "", flag: l
    })).sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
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
    };

    const accentOptions = ["#3B82F6","#10B981","#EF4444","#F59E0B","#8B5CF6","#EC4899"];
    const accentNames = { "#3B82F6":"Blue", "#10B981":"Green", "#EF4444":"Red", "#F59E0B":"Amber", "#8B5CF6":"Violet", "#EC4899":"Pink" };
    const themeOptions = [
      { value: "amoled", label: "AMOLED" },
      { value: "dark", label: "Dark" },
      { value: "sepia", label: "Sepia" },
      { value: "light", label: "Light" }
    ];
    const fontOptions = [
      { value: "serif", label: "Serif", family: "Georgia, 'Times New Roman', serif" },
      { value: "sans", label: "Sans", family: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
      { value: "mono", label: "Mono", family: "'SF Mono', Menlo, Consolas, monospace" }
    ];
    const nativeLangOptions = sortedTextLanguages();
    const voiceOptions = [{ value: "", label: "Auto" }].concat(
      (state.speech.voices || []).slice(0, 60).map(v => ({ value: v.voiceURI, label: `${v.name} (${v.lang})` }))
    );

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
          <div class="set-grid-2">
            <div class="set-row set-row-stack">
              <label class="set-label" for="theme-select-btn">${esc(t("theme"))}</label>
              ${this.customSelectHtml("theme-select", s.theme, themeOptions)}
            </div>
            <div class="set-row set-row-stack">
              <label class="set-label" for="accent-select-btn">${esc(t("accent"))}</label>
              ${this.customSelectHtml("accent-select", s.accent, accentOptions.map(c => ({ value: c, label: accentNames[c] || c, swatch: c })))}
            </div>
          </div>
        </div>
      </details>

      <details class="set-details" open>
        <summary class="set-summary">
          <span class="set-summary-title">${esc(t("text_settings"))}</span>
          <span class="set-summary-right">
            <button class="icon-btn-sm set-reset" data-reset="text" type="button" title="${esc(t("reset_section"))}" aria-label="${esc(t("reset_section"))}">${icon.reset}</button>
            <svg class="set-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </summary>
        <div class="set-body">
          <div class="live-preview" id="live-preview"></div>

          <div class="set-grid-2">
            <div class="set-row set-row-stack">
              <label class="set-label" for="font-size-range">${esc(t("original_text_size") || "Original text size")} <span class="set-val" id="sp-fs-val">${s.fontSize}px</span></label>
              <input type="range" min="14" max="32" step="1" value="${s.fontSize}" id="font-size-range" />
            </div>
            <div class="set-row set-row-stack">
              <label class="set-label" for="tr-font-size-range">${esc(t("transcription_size") || "Transcription size")} <span class="set-val" id="sp-tfs-val">${s.transcriptionFontSize||14}px</span></label>
              <input type="range" min="10" max="26" step="1" value="${s.transcriptionFontSize||14}" id="tr-font-size-range" />
            </div>
            <div class="set-row set-row-stack">
              <label class="set-label" for="tl-font-size-range">${esc(t("translation_size") || "Translation size")} <span class="set-val" id="sp-tls-val">${s.translationFontSize||15}px</span></label>
              <input type="range" min="10" max="26" step="1" value="${s.translationFontSize||15}" id="tl-font-size-range" />
            </div>
            <div class="set-row set-row-stack">
              <label class="set-label" for="line-height-range">${esc(t("line_spacing"))} <span class="set-val" id="sp-lh-val">${s.lineHeight}</span></label>
              <input type="range" min="1.2" max="2.4" step="0.1" value="${s.lineHeight}" id="line-height-range" />
            </div>
            <div class="set-row set-row-stack">
              <label class="set-label" for="para-spacing-range">${esc(t("para_spacing"))} <span class="set-val" id="sp-ps-val">${s.paraSpacing}px</span></label>
              <input type="range" min="8" max="48" step="2" value="${s.paraSpacing}" id="para-spacing-range" />
            </div>
            <div class="set-row set-row-stack">
              <label class="set-label" for="font-family-select-btn">${esc(t("font_family"))}</label>
              ${this.customSelectHtml("font-family-select", s.fontFamily, fontOptions, { showFontPreview: true })}
            </div>
          </div>

          <div class="set-row set-row-align">
            <span class="set-label">${esc(t("text_align"))}</span>
            ${this.alignSelectHtml(s.textAlign || "left")}
          </div>

          <div class="set-toggle-row">
            <label class="set-toggle-pill ${s.showTranslation?"active":""}" title="${esc(t("show_translation"))}">
              <input type="checkbox" id="toggle-translation" ${s.showTranslation?"checked":""} />
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 8l6 6"/><path d="M4 14l6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="M22 22l-5-10-5 10"/><path d="M14 18h6"/></svg>
              <span>${esc(t("translation") || "Translation")}</span>
            </label>
            <label class="set-toggle-pill ${(s.trActive||[]).length?"active":""}" title="${esc(t("show_transcription"))}">
              <input type="checkbox" id="toggle-transcription" ${(s.trActive||[]).length?"checked":""} />
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>
              <span>${esc(t("transcription") || "Transcription")}</span>
            </label>
            <label class="set-toggle-pill ${s.highlightVocabulary?"active":""}" title="${esc(t("highlight_vocab"))}">
              <input type="checkbox" id="toggle-vocab" ${s.highlightVocabulary?"checked":""} />
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>
              <span>${esc(t("highlight_short") || "Highlight")}</span>
            </label>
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
            <div class="set-inline-actions" style="flex:1;min-width:0;">
              ${this.customSelectHtml("tts-voice-select", s.ttsVoiceURI || "", voiceOptions)}
              <button class="icon-btn-sm" id="tts-open-system" type="button" title="${esc(t("tts_open_settings"))}" aria-label="${esc(t("tts_open_settings"))}">${icon.tts}</button>
            </div>
          </div>
          ${!state.speech.voices.length ? `<div class="set-muted" style="padding:0 2px 4px;">${esc(t("no_voice"))}</div>` : ""}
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

      <div style="text-align:center;color:var(--text-3);font-size:12px;padding:10px 0 30px;">AnchoText · Offline PWA</div>
    `;

    this.renderPreview();
    this.bind(icon);
  },

  /* ---------- Custom-styled dropdown (.custom-select) ----------
     Replaces every native <select> in Settings so flags and font
     previews render and the dropdown matches the flat UI. */
  customSelectHtml(id, value, options, { showFlags = false, showSub = false, showFontPreview = false } = {}) {
    /* Normalize option shape: accept both {value,label} (themes,
       fonts, presets, voices) and {code,name,label,native,flag}
       (sortedTextLanguages) so the same renderer serves every
       picker. */
    const opts = (options || []).map(o => ({
      value: o.value != null ? o.value : o.code,
      label: o.label != null ? o.label : (o.name || o.en || "—"),
      native: o.native || "",
      flag: o.flag || o.code || "",
      swatch: o.swatch || "",
      family: o.family || ""
    }));
    const cur = opts.find(o => o.value === value) || opts.find(o => o.value === "") || opts[0] || { value: "", label: "—" };
    const valueHtml = () => {
      let inner = "";
      if (showFlags && cur.flag) inner += flagBadge(cur.flag, "sm");
      if (cur.swatch) inner += `<span class="cs-swatch" style="background:${cur.swatch}"></span>`;
      inner += `<span class="cs-label">${esc(cur.label || "—")}</span>`;
      if (showSub && cur.native && cur.native !== cur.label) inner += `<span class="cs-sub">${esc(cur.native)}</span>`;
      return inner;
    };
    return `
      <div class="custom-select" id="${esc(id)}" data-value="${esc(cur.value!=null?cur.value:"")}">
        <button type="button" class="custom-select-btn set-select" id="${esc(id)}-btn" aria-haspopup="listbox" aria-expanded="false">
          <span class="custom-select-value" id="${esc(id)}-value"${showFontPreview && cur.family ? ` style="font-family:${esc(cur.family)}"` : ""}>${valueHtml()}</span>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="custom-select-menu" id="${esc(id)}-menu" role="listbox">
          ${opts.map(o => {
            const sub = (showSub && o.native && o.native !== o.label) ? `<span class="cs-opt-sub">${esc(o.native)}</span>` : "";
            const flag = (showFlags && o.flag) ? flagBadge(o.flag, "sm") : "";
            const swatch = o.swatch ? `<span class="cs-swatch" style="background:${o.swatch}"></span>` : "";
            const fontAttr = showFontPreview && o.family ? ` style="font-family:${esc(o.family)}"` : "";
            return `<button type="button" class="custom-select-opt" data-value="${esc(o.value!=null?o.value:"")}" role="option"${fontAttr}>${flag}${swatch}<span class="cs-opt-label">${esc(o.label || "—")}</span>${sub}</button>`;
          }).join("")}
        </div>
      </div>`;
  },

  alignSelectHtml(value) {
    const opts = [
      { value: "left", svg: '<line x1="17" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="17" y1="18" x2="3" y2="18"/>', label: t("left") },
      { value: "justify", svg: '<line x1="21" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="21" y1="18" x2="3" y2="18"/>', label: t("justify") },
      { value: "center", svg: '<line x1="18" y1="10" x2="6" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="18" y1="18" x2="6" y2="18"/>', label: t("center") },
      { value: "right", svg: '<line x1="21" y1="10" x2="7" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="21" y1="18" x2="7" y2="18"/>', label: t("right") || "Right" }
    ];
    const cur = opts.find(o => o.value === value) || opts[0];
    return `
      <div class="custom-select" id="align-select" data-value="${esc(cur.value)}">
        <button type="button" class="custom-select-btn set-select" id="align-select-btn" aria-haspopup="listbox" aria-expanded="false">
          <span class="custom-select-value" id="align-select-value"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">${cur.svg}</svg><span>${esc(cur.label)}</span></span>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="custom-select-menu" id="align-select-menu" role="listbox">
          ${opts.map(o => `<button type="button" class="custom-select-opt" data-value="${esc(o.value)}" role="option"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">${o.svg}</svg><span>${esc(o.label)}</span></button>`).join("")}
        </div>
      </div>`;
  },

  /* Wire a .custom-select created by customSelectHtml/alignSelectHtml. */
  bindCustomSelect(id, onChange) {
    const root = $("#" + id);
    if (!root) return;
    const btn = $("#" + id + "-btn");
    const menu = $("#" + id + "-menu");
    if (!btn || !menu) return;
    const setValueUI = (v) => {
      const opt = menu.querySelector(`.custom-select-opt[data-value="${CSS.escape(v)}"]`);
      /* Mirror the chosen option's inner markup into the button. */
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
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    menu.querySelectorAll(".custom-select-opt").forEach(opt => opt.addEventListener("click", async () => {
      const v = opt.dataset.value;
      setValueUI(v);
      menu.classList.remove("open");
      btn.setAttribute("aria-expanded", "false");
      if (onChange) await onChange(v);
    }));
  },
  _closeAllCustomSelects(except) {
    $$(".custom-select-menu.open").forEach(m => { if (m !== except) m.classList.remove("open"); });
    $$(".custom-select-btn[aria-expanded='true']").forEach(b => b.setAttribute("aria-expanded", "false"));
  },

  renderLangTag(l, icon) {
    const code = esc(l.code || "");
    const name = esc(langName(l.code));
    return `
      <span class="study-lang-tag" data-lang-code="${code}">
        <button class="study-lang-tag-btn" data-edit-lang="${code}" type="button" title="${name}">
          ${flagBadge(l.code, "sm")}
          <span class="study-lang-tag-code">${code.toUpperCase()}</span>
          <span class="study-lang-tag-name">${name}</span>
          <span class="study-lang-tag-edit" aria-hidden="true">${icon.edit}</span>
        </button>
      </span>`;
  },

  renderPreview() {
    const p = $("#live-preview"); if (!p) return;
    const s = state.settings;
    const uiLang = String(state.settings.uiLang || "en").split("-")[0];
    const sample1 = t("preview_text") || "The quick brown fox jumps over the lazy dog.";
    const sample2 = t("preview_text_2") || "Reading in context helps memory grow stronger every day.";
    const trans1 = t("preview_trans") || "/ðə kwɪk braʊn fɒks dʒʌmps oʊvər ðə leɪzi dɒɡ/";
    const trans2 = t("preview_trans_2") || "/ˈriːdɪŋ ɪn ˈkɒntekst helps ˈmeməri ɡroʊ ˈstrɒŋɡər/";
    const tgt1 = t("preview_tgt") || "Sample translation of the first sentence.";
    const tgt2 = t("preview_tgt_2") || "Sample translation of the second sentence.";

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

    /* Two-paragraph three-level preview: each paragraph has
       Original + highlighted word, Transcription, Translation,
       and every level reacts live to the 3 font-size sliders,
       line/paragraph spacing, font family, alignment and the
       3 toggle pills. */
    const para = (orig, tr, tgt) => `
      <div class="preview-para">
        <div class="preview-original" style="font-size:${s.fontSize}px;">${renderOrig(orig)}</div>
        ${showTr ? `<div class="preview-trans" style="font-size:${s.transcriptionFontSize||14}px;">${esc(tr)}</div>` : ""}
        ${showTgt ? `<div class="preview-tgt" style="font-size:${s.translationFontSize||15}px;">${esc(tgt)}</div>` : ""}
      </div>`;

    p.innerHTML = para(sample1, trans1, tgt1) + para(sample2, trans2, tgt2);
  },

  async checkPersist() { if (!navigator.storage || !navigator.storage.persisted) return false; try { return await navigator.storage.persisted(); } catch { return false; } },
  async getStorageUsage() {
    let used = 0, quota = 0;
    try { if (navigator.storage && navigator.storage.estimate) { const est = await navigator.storage.estimate(); used = est.usage || 0; quota = est.quota || 0; } } catch {}
    const fmt = (b) => b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB";
    return { used: fmt(used), quota: fmt(quota), percent: quota ? Math.min(100, Math.round((used / quota) * 100)) : 0 };
  },

  openLangEditor(code, icon) {
    const s = state.settings;
    const studyLangs = Array.isArray(s.studyLangs) ? s.studyLangs : [];
    const isNew = !code;
    const existing = !isNew ? studyLangs.find(l => l.code === code) : null;
    const cfg = existing || {
      code: "", dictFileName: "", dictData: null, dictUrlMode: "preset", dictUrlPreset: (ONLINE_PRESETS[0]||{}).id || "google", dictUrl: "",
      appUriMode: "preset", appUriPreset: (DICT_APP_PRESETS[0]||{}).id || "google-translate-app", appUri: ""
    };
    const host = $("#study-lang-editor-host");
    if (!host) return;
    const langOptions = sortedTextLanguages().map(l => ({ value: l.code, label: `${l.code.toUpperCase()} — ${l.label}`, flag: l.code }));
    const urlPresetOptions = ONLINE_PRESETS.map(p => ({ value: p.id, label: p.name })).concat([{ value: "__custom__", label: t("custom") || "Custom…" }]);
    const appPresetOptions = DICT_APP_PRESETS.map(p => ({ value: p.id, label: p.name })).concat([{ value: "__custom__", label: t("custom") || "Custom…" }]);

    host.innerHTML = `
      <div class="lang-editor" data-editing="${esc(isNew?"__new__":code)}">
        <div class="lang-editor-head">
          <div class="lang-editor-title">${esc(isNew ? (t("add_study_language")||"Add study language") : (t("edit_study_language")||"Edit study language"))}</div>
        </div>
        <div class="set-row set-row-stack">
          <label class="set-label" for="le-lang-btn">${esc(t("language")||"Language")}</label>
          ${this.customSelectHtml("le-lang", cfg.code || "", langOptions, { showFlags: true, placeholder: t("select_language")||"Select language…" })}
        </div>
        <div class="set-row set-row-stack">
          <span class="set-label">${esc(t("offline_dictionary")||"Offline dictionary")}</span>
          <div class="set-inline-actions">
            <label class="icon-btn-sm file-icon-btn" title="${esc(t("upload_dictionary")||"Upload dictionary")}" aria-label="${esc(t("upload_dictionary")||"Upload dictionary")}">
              ${icon.upload}
              <input type="file" id="le-dict-file" accept=".json,.csv,.txt" hidden />
            </label>
            <span class="set-muted" id="le-dict-name" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(cfg.dictFileName || (t("no_file")||"No file"))}</span>
            ${cfg.dictFileName ? `<button class="icon-btn-sm" id="le-dict-clear" type="button" title="${esc(t("remove")||"Remove")}" aria-label="${esc(t("remove")||"Remove")}">${icon.close}</button>` : ""}
          </div>
        </div>

        <div class="set-row set-row-stack">
          <span class="set-label">${esc(t("online_dictionary_url")||"Online dictionary URL")}</span>
          <div class="set-inline-actions">
            ${this.customSelectHtml("le-url-preset", cfg.dictUrlMode==="custom"?"__custom__":(cfg.dictUrlPreset||ONLINE_PRESETS[0].id), urlPresetOptions)}
            <button class="icon-btn-sm" id="le-url-edit" type="button" title="${esc(t("edit")||"Edit")}" aria-label="${esc(t("edit")||"Edit")}">${icon.edit}</button>
          </div>
          <input type="text" id="le-url-custom" class="set-input ${cfg.dictUrlMode==="custom"?"":"hidden"}" placeholder="https://...{word}...{from}...{to}" value="${esc(cfg.dictUrl||"")}" />
          <div class="set-muted set-hint ${cfg.dictUrlMode==="custom"?"":"hidden"}" id="le-url-hint">{word} {text} {from} {to} {src} {tgt}</div>
        </div>

        <div class="set-row set-row-stack">
          <span class="set-label">${esc(t("external_app_uri")||"External app URI")}</span>
          <div class="set-inline-actions">
            ${this.customSelectHtml("le-app-preset", cfg.appUriMode==="custom"?"__custom__":(cfg.appUriPreset||DICT_APP_PRESETS[0].id), appPresetOptions)}
            <button class="icon-btn-sm" id="le-app-edit" type="button" title="${esc(t("edit")||"Edit")}" aria-label="${esc(t("edit")||"Edit")}">${icon.edit}</button>
          </div>
          <input type="text" id="le-app-custom" class="set-input ${cfg.appUriMode==="custom"?"":"hidden"}" placeholder="app://...{word}..." value="${esc(cfg.appUri||"")}" />
          <div class="set-muted set-hint ${cfg.appUriMode==="custom"?"":"hidden"}" id="le-app-hint">{word} {text} {from} {to} {src} {tgt}</div>
        </div>

        <div class="lang-editor-actions">
          ${!isNew ? `<button class="icon-btn-sm danger" id="le-delete" type="button" title="${esc(t("delete")||"Delete")}" aria-label="${esc(t("delete")||"Delete")}">${icon.trash}</button>` : `<span></span>`}
          <div class="set-inline-actions">
            <button class="icon-btn-sm" id="le-cancel" type="button" title="${esc(t("cancel"))}" aria-label="${esc(t("cancel"))}">${icon.close}</button>
            <button class="icon-btn-sm primary" id="le-save" type="button" title="${esc(t("save"))}" aria-label="${esc(t("save"))}">${icon.check}</button>
          </div>
        </div>
      </div>`;

    this.bindLangEditor(isNew ? null : code, cfg, icon, langOptions, urlPresetOptions, appPresetOptions);
  },

  bindLangEditor(originalCode, cfg, icon, langOptions, urlPresetOptions, appPresetOptions) {
    const host = $("#study-lang-editor-host");
    if (!host) return;

    /* Custom language selector inside the editor. */
    this.bindCustomSelect("le-lang", (v) => { /* selection captured on save */ });

    let urlPresetVal = cfg.dictUrlMode === "custom" ? "__custom__" : (cfg.dictUrlPreset || ONLINE_PRESETS[0].id);
    let appPresetVal = cfg.appUriMode === "custom" ? "__custom__" : (cfg.appUriPreset || DICT_APP_PRESETS[0].id);
    const urlCustom = $("#le-url-custom");
    const urlHint = $("#le-url-hint");
    const appCustom = $("#le-app-custom");
    const appHint = $("#le-app-hint");
    const syncUrl = (val) => {
      urlPresetVal = val;
      const custom = val === "__custom__";
      urlCustom.classList.toggle("hidden", !custom);
      urlHint.classList.toggle("hidden", !custom);
    };
    const syncApp = (val) => {
      appPresetVal = val;
      const custom = val === "__custom__";
      appCustom.classList.toggle("hidden", !custom);
      appHint.classList.toggle("hidden", !custom);
    };
    this.bindCustomSelect("le-url-preset", (v) => syncUrl(v));
    this.bindCustomSelect("le-app-preset", (v) => syncApp(v));
    $("#le-url-edit")?.addEventListener("click", () => {
      /* Force the URL preset dropdown to the Custom option. */
      const root = $("#le-url-preset");
      if (root) {
        const btn = $("#le-url-preset-btn");
        const menu = $("#le-url-preset-menu");
        const opt = menu.querySelector('.custom-select-opt[data-value="__custom__"]');
        if (opt) opt.click();
      }
      urlCustom.focus();
    });
    $("#le-app-edit")?.addEventListener("click", () => {
      const menu = $("#le-app-preset-menu");
      const opt = menu.querySelector('.custom-select-opt[data-value="__custom__"]');
      if (opt) opt.click();
      appCustom.focus();
    });

    let pickedDict = { name: cfg.dictFileName || "", data: cfg.dictData || null };
    $("#le-dict-file")?.addEventListener("change", async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const text = await f.text();
        let data = null;
        if (f.name.toLowerCase().endsWith(".json")) data = JSON.parse(text);
        else data = { raw: text }; // keep raw for csv/txt; app can extend later
        pickedDict = { name: f.name, data };
        const nameEl = $("#le-dict-name"); if (nameEl) nameEl.textContent = f.name;
      } catch (err) { toast(t("import_failed") || "Import failed"); }
    });
    $("#le-dict-clear")?.addEventListener("click", () => {
      pickedDict = { name: "", data: null };
      const nameEl = $("#le-dict-name"); if (nameEl) nameEl.textContent = t("no_file") || "No file";
    });

    $("#le-cancel")?.addEventListener("click", () => { host.innerHTML = ""; });
    $("#le-delete")?.addEventListener("click", async () => {
      const code = originalCode;
      if (!code) return;
      const list = (state.settings.studyLangs || []).filter(l => l.code !== code);
      await Settings.save("studyLangs", list);
      host.innerHTML = "";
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
        dictFileName: pickedDict.name || "",
        dictData: pickedDict.data || null,
        dictUrlMode: urlPresetVal === "__custom__" ? "custom" : "preset",
        dictUrlPreset: urlPresetVal === "__custom__" ? (cfg.dictUrlPreset || (ONLINE_PRESETS[0]||{}).id) : urlPresetVal,
        dictUrl: urlPresetVal === "__custom__" ? String(urlCustom.value || "").trim() : "",
        appUriMode: appPresetVal === "__custom__" ? "custom" : "preset",
        appUriPreset: appPresetVal === "__custom__" ? (cfg.appUriPreset || (DICT_APP_PRESETS[0]||{}).id) : appPresetVal,
        appUri: appPresetVal === "__custom__" ? String(appCustom.value || "").trim() : "",
      };
      const idx = list.findIndex(l => l.code === (originalCode || code));
      if (idx >= 0) list[idx] = { ...list[idx], ...next }; else list.push(next);
      await Settings.save("studyLangs", list);
      host.innerHTML = "";
      this.render();
    });
  },

  bind(icon) {
    // prevent details summary reset button from toggling
    $$(".set-reset").forEach(btn => btn.addEventListener("click", async (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!confirm(t("confirm_reset"))) return;
      await Settings.resetSection(btn.dataset.reset);
      this.render();
    }));

    /* Custom dropdowns (replacing the former native <select>s). */
    this.bindCustomSelect("ui-lang-select", async (v) => {
      await Settings.save("uiLang", v);
      this.render();
      Nav.switch(Nav.currentTab);
    });
    this.bindCustomSelect("native-lang-select", async (v) => { await Settings.save("nativeLang", v); });
    this.bindCustomSelect("theme-select", async (v) => { await Settings.save("theme", v); });
    this.bindCustomSelect("accent-select", async (v) => { await Settings.save("accent", v); });
    this.bindCustomSelect("font-family-select", async (v) => { await Settings.save("fontFamily", v); this.renderPreview(); if (Reader.text) Reader.render(); });
    this.bindCustomSelect("tts-voice-select", async (v) => { await Settings.save("ttsVoiceURI", v); });
    this.bindCustomSelect("align-select", async (v) => { await Settings.save("textAlign", v); this.renderPreview(); if (Reader.text) { Reader.render(); Reader.renderToolbar(); } });

    /* Click-away closes any open custom-select menu. */
    document.addEventListener("click", (e) => {
      if (!e.target.closest || !e.target.closest(".custom-select")) this._closeAllCustomSelects();
    }, { capture: true });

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
        el.closest(".set-toggle-pill")?.classList.toggle("active", val);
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
