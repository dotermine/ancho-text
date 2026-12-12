/* ============================================================
   AnchoText v4.3 — Settings tab module
   - UI languages: en, zh, hi, es, ar, fr, ja, de, ru (sorted)
   - Native language picker below the interface language
   - Live text preview with the highlight styling shown INLINE
     on a word inside the sample text (← highlight)
   - Dictionary apps use native URI schemes (deep links);
     online services remain as the web fallback
   ============================================================ */

const SettingsUI = {
  async render() {
    const container = $("#settings-content");
    const persistActive = await this.checkPersist();
    const usage = await this.getStorageUsage();
    const backups = await Backup.list();
    const langs = UI_LANGS;
    const langNames = UI_LANG_NAMES;
    const accents = ["#3B82F6", "#10B981", "#EF4444", "#F59E0B", "#8B5CF6", "#EC4899"];
    const themes = [{ key: "light", label: "Light" }, { key: "sepia", label: "Sepia" }, { key: "dark", label: "Dark" }, { key: "amoled", label: "AMOLED" }];
    const voiceOptions = state.speech.voices.slice(0, 50);
    const s = state.settings;
    /* Alphabetically sorted interface languages + native-language default */
    const uiLangOptions = langs.map(l => ({ value: l, label: langNames[l] }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
    const nativeLang = TEXT_LANG_SET.has(s.nativeLang) ? s.nativeLang
      : (TEXT_LANG_SET.has(s.uiLang) ? s.uiLang : "en");

    const resetIcon = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/></svg>`;
    const sectionHeader = (title, resetKey) => `
      <div class="section-header">
        <div class="settings-section-title">${esc(title)}</div>
        <button class="reset-btn" data-reset="${resetKey}" aria-label="${esc(t("reset_section"))}" title="${esc(t("reset_section"))}">${resetIcon}</button>
      </div>`;

    // === Section 1: General & Appearance ===
    const generalSection = `
      <div class="settings-section" data-section="general">
        ${sectionHeader(t("general_appearance"), "general")}
        <div class="section-body">
          <div class="settings-item">
            <div class="settings-item-label">${esc(t("interface_language"))}</div>
            <select id="ui-lang-select">
              ${uiLangOptions.map(o => `<option value="${o.value}" ${s.uiLang === o.value ? "selected" : ""}>${esc(o.label)}</option>`).join("")}
            </select>
          </div>
          <div class="settings-item">
            <div class="settings-item-label">${esc(t("native_language"))}</div>
            <select id="native-lang-select">
              ${sortedTextLanguages().map(l => `<option value="${esc(l.code)}" ${nativeLang === l.code ? "selected" : ""}>${esc(l.label)}</option>`).join("")}
            </select>
          </div>
          <div class="settings-item" style="flex-direction:column;align-items:stretch;">
            <div class="settings-item-label" style="margin-bottom:8px;">${esc(t("theme"))}</div>
            <div class="theme-toggle">
              ${themes.map(th => `<button class="theme-btn ${s.theme === th.key ? "selected" : ""}" data-theme="${th.key}" type="button">${th.label}</button>`).join("")}
            </div>
          </div>
          <div class="settings-item" style="flex-direction:column;align-items:stretch;">
            <div class="settings-item-label" style="margin-bottom:8px;">${esc(t("accent"))}</div>
            <div class="color-row">
              ${accents.map(c => `<div class="color-dot ${s.accent === c ? "selected" : ""}" style="background:${c}" data-accent="${c}"></div>`).join("")}
            </div>
          </div>
        </div>
      </div>`;

    // === Section 2: Text settings (sticky preview + controls) ===
    const textSection = `
      <div class="settings-section" data-section="text">
        ${sectionHeader(t("text_settings"), "text")}
        <div class="section-body">
          <div class="live-preview" id="live-preview"></div>
          <div class="settings-item" style="flex-direction:column;align-items:stretch;">
            <div class="settings-item-label" style="margin-bottom:8px;">${esc(t("font_size"))}: <span id="sp-fs-val">${s.fontSize}px</span></div>
            <input type="range" min="14" max="32" step="1" value="${s.fontSize}" id="font-size-range" />
          </div>
          <div class="settings-item" style="flex-direction:column;align-items:stretch;">
            <div class="settings-item-label" style="margin-bottom:8px;">${esc(t("line_spacing"))}: <span id="sp-lh-val">${s.lineHeight}</span></div>
            <input type="range" min="1.2" max="2.4" step="0.1" value="${s.lineHeight}" id="line-height-range" />
          </div>
          <div class="settings-item" style="flex-direction:column;align-items:stretch;">
            <div class="settings-item-label" style="margin-bottom:8px;">${esc(t("para_spacing"))}: <span id="sp-ps-val">${s.paraSpacing}px</span></div>
            <input type="range" min="8" max="48" step="2" value="${s.paraSpacing}" id="para-spacing-range" />
          </div>
          <div class="settings-item">
            <div class="settings-item-label">${esc(t("font_family"))}</div>
            <select id="font-family-select">
              <option value="sans" ${s.fontFamily === "sans" ? "selected" : ""}>System Sans</option>
              <option value="serif" ${s.fontFamily === "serif" ? "selected" : ""}>Serif</option>
              <option value="mono" ${s.fontFamily === "mono" ? "selected" : ""}>Monospace</option>
            </select>
          </div>
          <div class="settings-item">
            <div class="settings-item-label">${esc(t("text_align"))}</div>
            <div class="align-buttons" style="flex:0 0 auto;">
              <button class="align-btn ${s.textAlign === "left" ? "selected" : ""}" data-align="left" type="button" title="${esc(t("left"))}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="17" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="17" y1="18" x2="3" y2="18"/></svg></button>
              <button class="align-btn ${s.textAlign === "justify" ? "selected" : ""}" data-align="justify" type="button" title="${esc(t("justify"))}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="21" y1="18" x2="3" y2="18"/></svg></button>
              <button class="align-btn ${s.textAlign === "center" ? "selected" : ""}" data-align="center" type="button" title="${esc(t("center"))}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="10" x2="6" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="18" y1="18" x2="6" y2="18"/></svg></button>
            </div>
          </div>
          <div class="settings-item">
            <div class="settings-item-label">${esc(t("show_translation"))}</div>
            <label class="switch"><input type="checkbox" id="toggle-translation" ${s.showTranslation ? "checked" : ""} /><span class="switch-track"></span></label>
          </div>
          <div class="settings-item">
            <div class="settings-item-label">${esc(t("show_transcription"))}</div>
            <label class="switch"><input type="checkbox" id="toggle-transcription" ${s.showTranscription ? "checked" : ""} /><span class="switch-track"></span></label>
          </div>
          <div class="settings-item">
            <div class="settings-item-label">${esc(t("highlight_vocab"))}</div>
            <label class="switch"><input type="checkbox" id="toggle-vocab" ${s.highlightVocabulary ? "checked" : ""} /><span class="switch-track"></span></label>
          </div>
        </div>
      </div>`;

    // === Section 3: Dictionaries (native app deep links + online services) ===
    const allDicts = [
      ...DICT_APP_PRESETS.map(p => ({ ...p, kind: "preset" })),
      ...(s.externalDictAppCustom || []).map(c => ({ ...c, kind: "custom" }))
    ];
    const allWeb = [
      ...ONLINE_PRESETS.map(p => ({ ...p, kind: "preset" })),
      ...(s.externalWebCustom || []).map(c => ({ ...c, kind: "custom" }))
    ];
    const dictRow = (d, active, group) => `
      <div class="dict-row ${active ? "active" : ""}" data-group="${group}" data-id="${esc(d.id)}">
        <input type="radio" name="active-${group}" value="${esc(d.id)}" ${active ? "checked" : ""} />
        <div class="dict-meta">
          <div class="dict-name">${esc(d.name)}${d.kind === "custom" ? ` <span style="color:var(--text-3);font-weight:400;">(${esc(t("custom"))})</span>` : ""}</div>
          <div class="dict-url">${esc(d.url)}</div>
        </div>
        <button class="icon-btn-sm" data-edit-dict="${esc(d.id)}" data-edit-group="${group}" aria-label="Edit" title="${esc(t("edit_dictionary"))}">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
        </button>
      </div>`;

    const dictSection = `
      <div class="settings-section" data-section="dict">
        ${sectionHeader(t("dictionaries"), "dict")}
        <div class="section-body">
          <div class="settings-item" style="flex-direction:column;align-items:stretch;">
            <div class="settings-item-label" style="margin-bottom:8px;">${esc(t("dict_app"))} <span style="color:var(--text-3);font-weight:400;font-size:12px;">(${esc(t("dict_app_custom"))})</span></div>
            <div class="preset-list" id="dict-app-list">
              ${allDicts.map(d => dictRow(d, s.externalDictAppPreset === d.id, "app")).join("")}
            </div>
            <button class="btn btn-secondary" id="dict-add" style="margin-top:10px;padding:8px 12px;font-size:13px;" type="button">+ ${esc(t("add_dictionary"))}</button>
          </div>
          <div class="settings-item" style="flex-direction:column;align-items:stretch;">
            <div class="settings-item-label" style="margin-bottom:8px;">${esc(t("online_service"))}</div>
            <div class="preset-list" id="dict-web-list">
              ${allWeb.map(d => dictRow(d, s.externalWebPreset === d.id, "web")).join("")}
            </div>
            <button class="btn btn-secondary" id="web-add" style="margin-top:10px;padding:8px 12px;font-size:13px;" type="button">+ ${esc(t("add_dictionary"))}</button>
          </div>
        </div>
      </div>`;

    // === Section 4: Speech & Data ===
    const speechSection = `
      <div class="settings-section" data-section="speech">
        ${sectionHeader(t("speech_data"), "speech")}
        <div class="section-body">
          <div class="settings-item">
            <div class="settings-item-label">${esc(t("tts_engine"))}</div>
            <select id="tts-voice-select">
              <option value="">Auto</option>
              ${voiceOptions.map(v => `<option value="${esc(v.voiceURI)}" ${s.ttsVoiceURI === v.voiceURI ? "selected" : ""}>${esc(v.name)} (${esc(v.lang)})</option>`).join("")}
            </select>
          </div>
          <button class="settings-row-btn" id="tts-open-system" type="button">
            <span>${esc(t("tts_open_settings"))}</span>
            <span class="chevron">›</span>
          </button>
          ${!state.speech.voices.length ? `<div class="settings-item"><div class="settings-item-sub">${esc(t("no_voice"))}</div></div>` : ""}
        </div>
      </div>`;

    const dataSection = `
      <div class="settings-section" data-section="data">
        <div class="section-header">
          <div class="settings-section-title">${esc(t("data_backup"))}</div>
        </div>
        <div class="section-body">
          <div class="settings-item" style="flex-direction:column;align-items:stretch;">
            <div class="settings-item-label">${esc(t("storage_status"))}</div>
            <div class="settings-item-sub">
              Persistent: <strong style="color:${persistActive ? "#10B981" : "#F59E0B"}">${persistActive ? "Active" : "Inactive"}</strong><br/>
              ${usage.used} / ${usage.quota} (${usage.percent}%)
            </div>
            <div class="storage-bar"><div class="storage-fill" style="width:${usage.percent}%"></div></div>
          </div>
          <div class="settings-item">
            <div class="settings-item-label">${esc(t("export_data"))}</div>
            <button class="btn btn-primary" id="btn-export" type="button" style="padding:10px 16px;">${esc(t("export_json"))}</button>
          </div>
          <div class="settings-item">
            <div class="settings-item-label">${esc(t("import_backup"))}</div>
            <button class="btn btn-secondary" id="btn-import" type="button" style="padding:10px 16px;">${esc(t("import_json"))}</button>
            <input type="file" id="import-file" accept=".json,application/json" hidden />
          </div>
          <div class="settings-item" style="flex-direction:column;align-items:stretch;">
            <div class="settings-item-label" style="margin-bottom:6px;">${esc(t("local_backups"))} (${backups.length})</div>
            ${backups.length ? backups.map(b => `
              <div class="backup-item">
                <div>
                  <div style="font-weight:500;">${esc(b.reason || "auto")}</div>
                  <div class="backup-time">${new Date(b.timestamp).toLocaleString()} · ${(b.delta.texts || []).length} texts, ${(b.delta.cards || []).length} cards</div>
                </div>
                <button class="btn btn-ghost" data-restore="${esc(b.id)}" type="button" style="padding:8px 12px;font-size:13px;">${esc(t("restore"))}</button>
              </div>
            `).join("") : `<div class="backup-item" style="color:var(--text-2);">${esc(t("no_backups"))}</div>`}
          </div>
        </div>
      </div>`;

    container.innerHTML = generalSection + textSection + dictSection + speechSection + dataSection +
      `<div style="text-align:center;color:var(--text-2);font-size:12px;padding:10px 0 30px;">AnchoText · Offline PWA · v4.2</div>`;

    this.renderPreview();
    this.bind();
  },

  /* Live preview — the highlight styling is demonstrated INLINE on a word
     inside the sample text itself (with a "← highlight" annotation),
     not as a separate element outside the text. */
  renderPreview() {
    const p = $("#live-preview"); if (!p) return;
    const s = state.settings;
    const sample = t("preview_text");
    const uiLang = String(state.settings.uiLang || "en").split("-")[0];

    let html = "";
    if (s.highlightVocabulary) {
      // highlight the 2nd word-like token (falls back to the 1st)
      const toks = tokenize(sample, uiLang);
      const wordIdxs = [];
      toks.forEach((tk, i) => { if (tk.isWord) wordIdxs.push(i); });
      const hlIdx = wordIdxs.length > 1 ? wordIdxs[1] : wordIdxs[0];
      for (let i = 0; i < toks.length; i++) {
        if (i === hlIdx) {
          html += `<span class="preview-word highlight">${esc(toks[i].text)}</span><span class="preview-annot">← ${esc(t("highlight_label"))}</span>`;
        } else html += esc(toks[i].text);
      }
    } else {
      html = esc(sample);
    }

    p.innerHTML = `
      <div class="preview-original">${html}</div>
      ${(Array.isArray(s.trActive) ? s.trActive.length > 0 : true) ? `<div class="preview-trans">${esc(t("preview_trans"))}</div>` : ""}
      ${s.showTranslation ? `<div class="preview-tgt">${esc(t("preview_tgt"))}</div>` : ""}
    `;
  },

  async checkPersist() { if (!navigator.storage || !navigator.storage.persisted) return false; try { return await navigator.storage.persisted(); } catch { return false; } },
  async getStorageUsage() {
    let used = 0, quota = 0;
    try { if (navigator.storage && navigator.storage.estimate) { const est = await navigator.storage.estimate(); used = est.usage || 0; quota = est.quota || 0; } } catch {}
    const fmt = (b) => b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB";
    return { used: fmt(used), quota: fmt(quota), percent: quota ? Math.min(100, Math.round((used / quota) * 100)) : 0 };
  },

  openDictEditor(group, id) {
    const isApp = group === "app";
    const presets = isApp ? DICT_APP_PRESETS : ONLINE_PRESETS;
    const customList = isApp ? (state.settings.externalDictAppCustom || []) : (state.settings.externalWebCustom || []);
    const preset = presets.find(p => p.id === id);
    const custom = customList.find(c => c.id === id);
    const existing = custom || preset;
    if (!existing) return;

    const isCustom = !!custom;
    $("#modal-title").textContent = t("edit_dictionary");
    $("#modal-body").innerHTML = `
      <div class="field" style="margin-bottom:10px;">
        <label>${esc(t("dict_name"))}</label>
        <input type="text" id="de-name" value="${esc(existing.name)}" ${!isCustom ? "disabled" : ""} />
      </div>
      <div class="field" style="margin-bottom:10px;">
        <label>${esc(t("dict_url"))}</label>
        <input type="text" id="de-url" value="${esc(existing.url)}" ${!isCustom ? "disabled" : ""} />
      </div>
      ${!isCustom ? `<p style="font-size:12px;color:var(--text-3);">Preset dictionaries cannot be edited. Add a custom one to modify.</p>` : ""}
    `;
    $("#modal-footer").innerHTML = `
      <button class="btn btn-ghost" id="de-cancel" type="button">${esc(t("cancel"))}</button>
      ${isCustom ? `<button class="btn btn-primary" id="de-save" type="button">${esc(t("save"))}</button>` : ""}
    `;
    UI.openModal();
    $("#de-cancel")?.addEventListener("click", () => UI.closeModal());
    $("#de-save")?.addEventListener("click", async () => {
      const name = $("#de-name").value.trim();
      const url = $("#de-url").value.trim();
      if (!name || !url) { toast(t("save_custom")); return; }
      if (isApp) {
        const list = (state.settings.externalDictAppCustom || []).map(c => c.id === id ? { ...c, name, url } : c);
        await Settings.save("externalDictAppCustom", list);
      } else {
        const list = (state.settings.externalWebCustom || []).map(c => c.id === id ? { ...c, name, url } : c);
        await Settings.save("externalWebCustom", list);
      }
      UI.closeModal();
      this.render();
    });
  },

  addDict(group) {
    const isApp = group === "app";
    $("#modal-title").textContent = t("add_dictionary");
    $("#modal-body").innerHTML = `
      <div class="field" style="margin-bottom:10px;">
        <label>${esc(t("dict_name"))}</label>
        <input type="text" id="de-name" placeholder="My dictionary" />
      </div>
      <div class="field" style="margin-bottom:10px;">
        <label>${esc(isApp ? t("dict_app_custom") : t("dict_url"))}</label>
        <input type="text" id="de-url" placeholder="${esc(isApp ? "mydict://lookup?word={word}&sl={src}&tl={tgt}" : "https://example.com/?q={word}&sl={src}&tl={tgt}")}" />
      </div>
    `;
    $("#modal-footer").innerHTML = `
      <button class="btn btn-ghost" id="de-cancel" type="button">${esc(t("cancel"))}</button>
      <button class="btn btn-primary" id="de-save" type="button">${esc(t("save"))}</button>
    `;
    UI.openModal();
    $("#de-cancel")?.addEventListener("click", () => UI.closeModal());
    $("#de-save")?.addEventListener("click", async () => {
      const name = $("#de-name").value.trim();
      const url = $("#de-url").value.trim();
      if (!name || !url) { toast("Name and URL required"); return; }
      const newId = "custom_" + uid();
      const entry = { id: newId, name, url };
      if (isApp) {
        const list = [...(state.settings.externalDictAppCustom || []), entry];
        await Settings.save("externalDictAppCustom", list);
      } else {
        const list = [...(state.settings.externalWebCustom || []), entry];
        await Settings.save("externalWebCustom", list);
      }
      UI.closeModal();
      this.render();
    });
  },

  bind() {
    // --- Reset buttons ---
    $$("[data-reset]").forEach(btn => {
      btn.addEventListener("click", async () => {
        if (!confirm(t("confirm_reset"))) return;
        await Settings.resetSection(btn.dataset.reset);
        toast(t("reset_section"));
        this.render();
      });
    });

    // --- General ---
    $("#ui-lang-select")?.addEventListener("change", async (e) => {
      await Settings.save("uiLang", e.target.value);
      this.render(); Nav.switch(Nav.currentTab);
    });
    $("#native-lang-select")?.addEventListener("change", async (e) => {
      await Settings.save("nativeLang", e.target.value);
    });
    $$("[data-theme]").forEach(btn => {
      btn.addEventListener("click", async () => {
        await Settings.save("theme", btn.dataset.theme);
        $$("[data-theme]").forEach(b => b.classList.toggle("selected", b === btn));
      });
    });
    $$("[data-accent]").forEach(dot => {
      dot.addEventListener("click", async () => {
        await Settings.save("accent", dot.dataset.accent);
        $$("[data-accent]").forEach(d => d.classList.toggle("selected", d === dot));
      });
    });

    // --- Text settings: real-time preview binding ---
    const syncPreview = () => {
      this.renderPreview();
      if (Reader.text) Reader.render();
    };
    $("#font-size-range")?.addEventListener("input", async (e) => {
      const v = parseInt(e.target.value, 10);
      $("#sp-fs-val").textContent = v + "px";
      await Settings.save("fontSize", v);
      syncPreview();
    });
    $("#line-height-range")?.addEventListener("input", async (e) => {
      const v = parseFloat(e.target.value);
      $("#sp-lh-val").textContent = v;
      await Settings.save("lineHeight", v);
      syncPreview();
    });
    $("#para-spacing-range")?.addEventListener("input", async (e) => {
      const v = parseInt(e.target.value, 10);
      $("#sp-ps-val").textContent = v + "px";
      await Settings.save("paraSpacing", v);
      syncPreview();
    });
    $("#font-family-select")?.addEventListener("change", async (e) => {
      await Settings.save("fontFamily", e.target.value);
      syncPreview();
    });
    $$("[data-align]").forEach(btn => {
      btn.addEventListener("click", async () => {
        await Settings.save("textAlign", btn.dataset.align);
        $$("[data-align]").forEach(b => b.classList.toggle("selected", b === btn));
        syncPreview();
      });
    });
    $("#toggle-translation")?.addEventListener("change", async (e) => {
      await Settings.save("showTranslation", e.target.checked);
      this.renderPreview();
      if (Reader.text) { Reader.render(); Reader.renderToolbar(); }
    });
    $("#toggle-transcription")?.addEventListener("change", async (e) => {
      /* Master transcription switch → active transcription indices */
      await Settings.save("trActive", e.target.checked ? [0, 1] : []);
      this.renderPreview();
      if (Reader.text) { Reader.render(); Reader.renderToolbar(); }
    });
    $("#toggle-vocab")?.addEventListener("change", async (e) => {
      await Settings.save("highlightVocabulary", e.target.checked);
      this.renderPreview();
      if (Reader.text) { Reader.render(); Reader.renderToolbar(); }
    });

    // --- Dictionaries ---
    $$("[data-group] input[type=radio]").forEach(radio => {
      radio.addEventListener("change", async () => {
        const row = radio.closest("[data-group]");
        const group = row.dataset.group;
        const key = group === "app" ? "externalDictAppPreset" : "externalWebPreset";
        await Settings.save(key, radio.value);
        this.render();
      });
    });
    $$("[data-edit-dict]").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.openDictEditor(btn.dataset.editGroup, btn.dataset.editDict);
      });
    });
    $("#dict-add")?.addEventListener("click", () => this.addDict("app"));
    $("#web-add")?.addEventListener("click", () => this.addDict("web"));

    // --- Speech ---
    $("#tts-voice-select")?.addEventListener("change", async (e) => {
      await Settings.save("ttsVoiceURI", e.target.value);
    });
    $("#tts-open-system")?.addEventListener("click", () => TTS.openSystemSettings());

    // --- Data ---
    $("#btn-export")?.addEventListener("click", async () => {
      await Backup.exportAll();
      toast(t("export_done"));
    });
    $("#btn-import")?.addEventListener("click", () => $("#import-file").click());
    $("#import-file")?.addEventListener("change", async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        await Backup.importAll(file);
        toast(t("import_done"));
        await Settings.load();
        this.render();
      } catch (err) { toast("Import failed: " + err.message); }
      e.target.value = "";
    });
    $$("[data-restore]").forEach(btn => {
      btn.addEventListener("click", async () => {
        if (!confirm(t("restore_confirm"))) return;
        await Backup.restore(btn.dataset.restore);
        await Settings.load();
        toast(t("import_done"));
        this.render();
      });
    });
  }
};
