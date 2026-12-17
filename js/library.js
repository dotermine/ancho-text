/* ============================================================
   AnchoText v5 — Library tab module
   The Library is the single catalog surface: hierarchical text
   tree under language accordions (with vertical guide lines and
   branch connectors), a compact sort/filter control bar, clean
   minimalist text cards (title, language direction with offline
   flags, reading progress, last read date), a per-card JSON export
   and a per-card multi-select vocabulary dropdown that manages
   the active study deck (IndexedDB cards).
   ============================================================ */

/* Shared inline SVG icons (crisp, minimalist, stroke=currentColor) */
const LIB_ICONS = {
  checklist: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  download: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 13.5"/></svg>',
  text: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="14" y2="12"/><line x1="4" y1="17" x2="17" y2="17"/></svg>',
  globe: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a13.5 13.5 0 0 1 0 18a13.5 13.5 0 0 1 0-18z"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
};

const Library = {
  expanded: new Set(),
  /* Catalog controls: sort by last-read / title / source language,
     filter to a single source language. */
  sortBy: "lastread",
  filterLang: "",
  /* Text id whose vocabulary dropdown is currently open (only one
     dropdown can be expanded at a time). */
  _openVocab: null,

  async render() {
    const texts = await state.db.getAll("texts");
    state.texts = texts;
    const body = $("#library-list"); const empty = $("#library-empty");
    if (!state.texts.length) { body.innerHTML = ""; empty.hidden = false; return; }
    empty.hidden = true;

    /* Group texts under their source language */
    const groups = new Map();
    state.texts.forEach(t => { const src = t.src || "unknown"; if (!groups.has(src)) groups.set(src, []); groups.get(src).push(t); });

    const loc = state?.settings?.uiLang || "en";
    /* Item order inside a group */
    const itemSort = (a, b) => {
      if (this.sortBy === "title") return String(a.title || "").localeCompare(String(b.title || ""), loc, { sensitivity: "base" });
      return (b.lastOpened || b.createdAt || 0) - (a.lastOpened || a.createdAt || 0);
    };
    let sortedGroups = [...groups.entries()].map(([src, items]) => [src, items.sort(itemSort)]);
    /* Group order: by most recent reading activity, or alphabetical
       by localized language name (Title / Source language sorts). */
    if (this.sortBy === "lastread") {
      sortedGroups.sort((a, b) =>
        Math.max(...b[1].map(x => x.lastOpened || x.createdAt || 0)) -
        Math.max(...a[1].map(x => x.lastOpened || x.createdAt || 0)));
    } else {
      sortedGroups.sort((a, b) => langName(a[0]).localeCompare(langName(b[0]), loc, { sensitivity: "base" }));
    }
    /* Source-language filter keeps only the matching accordion
       (auto-expanded so its texts are immediately visible). */
    if (this.filterLang) sortedGroups = sortedGroups.filter(([src]) => src === this.filterLang);

    body.innerHTML = this.controlsHtml() + sortedGroups.map(([src, items]) => this.groupHtml(src, items)).join("");
    this.bindControls();
    this.bindCards();
  },

  /* ---------- Sort & filter control bar ---------- */
  controlsHtml() {
    const sortOptions = [
      { value: "lastread", label: t("sort_lastread"), icon: LIB_ICONS.clock },
      { value: "title", label: t("sort_title"), icon: LIB_ICONS.text },
      { value: "lang", label: t("sort_lang"), icon: LIB_ICONS.globe }
    ];
    const loc = state?.settings?.uiLang || "en";
    const langs = [...new Set(state.texts.map(x => x.src || "unknown"))]
      .sort((a, b) => langName(a).localeCompare(langName(b), loc, { sensitivity: "base" }));
    const langOptions = [{ value: "", label: t("all_langs"), icon: LIB_ICONS.globe }]
      .concat(langs.map(l => ({ value: l, label: langName(l), html: flagBadge(l, "sm") })));
    return `
      <div class="lib-controls">
        <div class="lib-ctrl">
          <span class="lib-ctrl-label">${esc(t("sort_by"))}</span>
          ${CustomDropdown.html("lib-sort", sortOptions, this.sortBy)}
        </div>
        <div class="lib-ctrl">
          <span class="lib-ctrl-label">${esc(t("language"))}</span>
          ${CustomDropdown.html("lib-lang-filter", langOptions, this.filterLang)}
        </div>
      </div>`;
  },

  bindControls() {
    CustomDropdown.bind("lib-sort", async (v) => { this.sortBy = v; await this.render(); });
    CustomDropdown.bind("lib-lang-filter", async (v) => { this.filterLang = v; this.expanded.add(v); await this.render(); });
  },

  /* ---------- Hierarchical tree under language accordions ---------- */
  groupHtml(src, items) {
    const isOpen = this.filterLang ? true : this.expanded.has(src);
    return `
      <div class="lang-group ${isOpen ? "open" : ""}" data-lang="${esc(src)}">
        <div class="lang-header" data-lang-toggle="${esc(src)}">
          ${flagBadge(src)}
          <div class="lang-meta">
            <div class="lang-name">${esc(langName(src))}</div>
            <div class="lang-count">${esc(pluralLabel("text", items.length))}</div>
          </div>
          <svg class="chevron" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
        <div class="text-list">
          ${items.map(t => this.cardHtml(t)).join("")}
        </div>
      </div>`;
  },

  /* ---------- Clean minimalist text card ---------- */
  cardHtml(txt) {
    const cards = cardsForText(txt, state.cards);
    const checkedWords = new Set(cards.map(c => String(c.word || "").toLowerCase()));
    const readWords = new Set(cards
      .filter(c => !c.addedVia || c.addedVia === "reader")
      .map(c => String(c.word || "").toLowerCase()));
    const pct = Math.round((txt.progress || 0) * 100);
    const lastRead = txt.lastOpened ? fmtDate(txt.lastOpened) : "—";
    const vocabOpen = this._openVocab === txt.id;
    return `
      <div class="text-item" data-text-id="${esc(txt.id)}">
        <div class="ti-main">
          <div class="text-item-meta">
            <div class="text-item-title">${esc(txt.title)}</div>
            <div class="ti-dir">
              ${flagBadge(txt.src, "sm")}<span class="ti-lang">${esc(langName(txt.src))}</span>
              <svg class="ti-arrow" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              ${flagBadge(txt.tgt, "sm")}<span class="ti-lang">${esc(langName(txt.tgt))}</span>
            </div>
            <div class="ti-stats">
              <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
              <span class="ti-pct">${pct}%</span>
              <span class="ti-dot">·</span>
              <span class="ti-date" title="${esc(t("sort_lastread"))}">${esc(lastRead)}</span>
            </div>
          </div>
          <div class="ti-actions">
            <button class="ti-btn" data-export-text="${esc(txt.id)}" type="button" title="${esc(t("export_text_json"))}" aria-label="${esc(t("export_text_json"))}">${LIB_ICONS.download}</button>
            <button class="ti-btn" data-delete-text="${esc(txt.id)}" type="button" title="${esc(t("delete"))}" aria-label="${esc(t("delete"))}">${LIB_ICONS.trash}</button>
          </div>
        </div>
        <button class="vocab-trigger ${vocabOpen ? "open" : ""}" data-vocab-trigger="${esc(txt.id)}" type="button" aria-expanded="${vocabOpen ? "true" : "false"}">
          ${LIB_ICONS.checklist}
          <span class="vt-label">${esc(t("selected_words").replace("{n}", checkedWords.size))}</span>
          <svg class="vt-chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        ${vocabOpen ? this.vocabPanelHtml(txt, checkedWords, readWords) : ""}
      </div>`;
  },

  /* ---------- Multi-select vocabulary dropdown ---------- */
  vocabPanelHtml(txt, checkedWords, readWords) {
    const words = (txt.w || []).filter(w => Array.isArray(w) && String(w[0] || "").trim());
    const total = words.length;
    const selCount = words.filter(w => checkedWords.has(String(w[0]).toLowerCase())).length;
    const allOn = total > 0 && selCount === total;
    return `
      <div class="vocab-dd" data-vocab-panel="${esc(txt.id)}">
        <div class="vocab-dd-head">
          <button class="vocab-all-btn" type="button" data-vocab-all="${esc(txt.id)}">${allOn ? esc(t("deselect_all")) : esc(t("select_all"))}</button>
          <span class="vocab-count">${selCount} / ${total}</span>
        </div>
        <div class="vocab-list">
          ${words.map(w => {
            const key = String(w[0]).toLowerCase();
            const on = checkedWords.has(key);
            const read = readWords.has(key);
            return `
            <button class="vocab-row" type="button" data-vw="${esc(w[0])}">
              <span class="qcb sm ${on ? "checked" : ""}">${on ? LIB_ICONS.check : ""}</span>
              <span class="vw-word">${esc(w[0])}</span>
              <span class="vw-trans">${esc(w[2] || "")}</span>
              ${read ? `<span class="vw-read">${esc(t("read_badge"))}</span>` : ""}
            </button>`;
          }).join("") || `<div class="vocab-empty">${esc(t("no_results"))}</div>`}
        </div>
      </div>`;
  },

  bindCards() {
    /* Language accordion expand / collapse */
    $$("[data-lang-toggle]").forEach(el => {
      el.addEventListener("click", () => {
        const lang = el.dataset.langToggle;
        if (this.expanded.has(lang)) this.expanded.delete(lang); else this.expanded.add(lang);
        this.render();
      });
    });

    /* Open the reader (restoring the saved scroll position) */
    $$("#library-list .ti-main").forEach(el => {
      el.addEventListener("click", (e) => {
        if (e.target.closest(".ti-btn")) return;
        const card = el.closest(".text-item");
        if (card) Reader.open(card.dataset.textId, { restoreScroll: true });
      });
    });

    /* Delete */
    $$("[data-delete-text]").forEach(el => {
      el.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!confirm(t("delete_text"))) return;
        await state.db.delete("texts", el.dataset.deleteText);
        await Backup.snapshot("delete-text", { force: true });
        toast(t("text_deleted"));
        this.render();
      });
    });

    /* Export JSON (relocated here from the reader settings) */
    $$("[data-export-text]").forEach(el => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const text = state.texts.find(x => x.id === el.dataset.exportText);
        if (text) this.exportTextJson(text);
      });
    });

    /* Vocabulary dropdown trigger */
    $$("[data-vocab-trigger]").forEach(el => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = el.dataset.vocabTrigger;
        this._openVocab = this._openVocab === id ? null : id;
        this.render();
      });
    });

    /* Individual word checkbox */
    $$(".vocab-row").forEach(row => {
      row.addEventListener("click", async (e) => {
        e.stopPropagation();
        const panel = row.closest("[data-vocab-panel]");
        if (!panel) return;
        await this.toggleVocabWord(panel.dataset.vocabPanel, row.dataset.vw);
      });
    });

    /* Select all / Deselect all */
    $$("[data-vocab-all]").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        await this.toggleAllVocab(btn.dataset.vocabAll);
      });
    });
  },

  /* Build a study card from a text's JSON dictionary entry. */
  async _createCard(text, entry) {
    const word = String(entry[0] || "").trim();
    if (!word) return null;
    const key = word.toLowerCase();
    const existing = cardsForText(text, state.cards)
      .find(c => String(c.word || "").toLowerCase() === key);
    if (existing) return null;
    const card = {
      id: uid(), textId: text.id, src: text.src, tgt: text.tgt, word,
      transcription: (entry[1] || []).filter(Boolean).join(" / "),
      translation: entry[2] || "",
      example: "", exampleTranslation: "",
      interval: 1, easeFactor: 2.5, repetitions: 0, nextReview: Date.now(),
      createdAt: Date.now(), addedVia: "library"
    };
    /* Attach the first sentence containing the word as context */
    for (const s of (text.s || [])) {
      if (String(s[0] || "").toLowerCase().includes(key)) { card.example = s[0]; card.exampleTranslation = s[2] || ""; break; }
    }
    await state.db.put("cards", card);
    state.cards.push(card);
    return card;
  },

  async toggleVocabWord(textId, word) {
    const text = state.texts.find(x => x.id === textId);
    if (!text) return;
    const entry = (text.w || []).find(w => String(w[0]) === String(word));
    if (!entry) return;
    const key = String(word).toLowerCase();
    const existing = cardsForText(text, state.cards)
      .find(c => String(c.word || "").toLowerCase() === key);
    if (existing) {
      await state.db.delete("cards", existing.id);
      state.cards = state.cards.filter(c => c.id !== existing.id);
      await Backup.snapshot("remove-card", { force: true });
    } else {
      await this._createCard(text, entry);
      await Backup.snapshot("add-card", { force: true });
    }
    this.updateVocabUi(text);
    Quiz.refreshIfVisible();
  },

  async toggleAllVocab(textId) {
    const text = state.texts.find(x => x.id === textId);
    if (!text) return;
    const words = (text.w || []).filter(w => Array.isArray(w) && String(w[0] || "").trim());
    const checked = new Set(cardsForText(text, state.cards).map(c => String(c.word || "").toLowerCase()));
    const allOn = words.length > 0 && words.every(w => checked.has(String(w[0]).toLowerCase()));
    if (allOn) {
      const cards = cardsForText(text, state.cards);
      for (const c of cards) await state.db.delete("cards", c.id);
      const gone = new Set(cards.map(c => c.id));
      state.cards = state.cards.filter(c => !gone.has(c.id));
      await Backup.snapshot("remove-card", { force: true });
    } else {
      for (const w of words) {
        await this._createCard(text, w);
      }
      await Backup.snapshot("add-card", { force: true });
    }
    this.updateVocabUi(text);
    Quiz.refreshIfVisible();
  },

  /* Refresh one open vocabulary dropdown in place (without a full
     re-render, so the open panel and its scroll stay intact). */
  updateVocabUi(text) {
    const root = $(`#library-list .text-item[data-text-id="${CSS.escape(text.id)}"]`);
    if (!root) return;
    const cards = cardsForText(text, state.cards);
    const checked = new Set(cards.map(c => String(c.word || "").toLowerCase()));
    const readWords = new Set(cards
      .filter(c => !c.addedVia || c.addedVia === "reader")
      .map(c => String(c.word || "").toLowerCase()));
    const words = (text.w || []).filter(w => Array.isArray(w) && String(w[0] || "").trim());
    const selCount = words.filter(w => checked.has(String(w[0]).toLowerCase())).length;

    const trig = $("[data-vocab-trigger]", root);
    const label = trig ? $(".vt-label", trig) : null;
    if (label) label.textContent = t("selected_words").replace("{n}", selCount);

    const count = $(".vocab-count", root);
    if (count) count.textContent = `${selCount} / ${words.length}`;
    const allBtn = $("[data-vocab-all]", root);
    if (allBtn) allBtn.textContent = (words.length > 0 && selCount === words.length) ? t("deselect_all") : t("select_all");

    $$(".vocab-row", root).forEach(row => {
      const key = String(row.dataset.vw || "").toLowerCase();
      const on = checked.has(key);
      const cb = $(".qcb", row);
      if (cb) { cb.className = `qcb sm ${on ? "checked" : ""}`; cb.innerHTML = on ? LIB_ICONS.check : ""; }
      const badge = $(".vw-read", row);
      const showRead = readWords.has(key);
      if (badge && !showRead) badge.remove();
      else if (!badge && showRead) row.insertAdjacentHTML("beforeend", `<span class="vw-read">${esc(t("read_badge"))}</span>`);
    });
  },

  /* ---------- Text JSON (canonical multi-transcription format) ---------- */

  /* Download any text in the app's native JSON format. */
  exportTextJson(text) {
    if (!text) return;
    const norm = normalizeTextJSON(text);
    const data = { title: text.title, src: text.src, tgt: text.tgt, tr: norm.tr, s: norm.s, w: norm.w };
    const safe = String(text.title || "text").replace(/[^\w\-]+/g, "_").slice(0, 40) || "text";
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), safe + ".json");
  },

  /* Validate + persist a text in the app's native JSON format:
     { src, tgt, tr: [type...], s: [[sentence, [tr...], translation], ...],
       w: [[word, [tr...], translation], ...] }
     Legacy v4.2 input (string transcriptions / 2-element sentence
     pairs) is auto-converted by normalizeTextJSON(). */
  async addTextFromJSON(jsonData, title) {
    if (!jsonData || typeof jsonData !== "object") throw new Error("Invalid JSON");
    const { src, tgt } = jsonData;
    if (!src || typeof src !== "string") throw new Error("Missing 'src'");
    if (!tgt || typeof tgt !== "string") throw new Error("Missing 'tgt'");
    if (!Array.isArray(jsonData.s) || !jsonData.s.length) throw new Error("Missing 's'");
    if (!Array.isArray(jsonData.w)) throw new Error("Missing 'w'");
    for (const pair of jsonData.s) if (!Array.isArray(pair) || pair.length < 2) throw new Error("Invalid sentence pair");
    for (const triple of jsonData.w) if (!Array.isArray(triple) || triple.length < 3) throw new Error("Invalid word triple");
    const norm = normalizeTextJSON(jsonData);
    const text = {
      id: uid(), title: title || norm.s[0][0].slice(0, 40),
      src, tgt, tr: norm.tr, s: norm.s, w: norm.w,
      createdAt: Date.now(), progress: 0, lastOpened: 0, scrollPos: 0
    };
    await state.db.put("texts", text);
    await Backup.snapshot("add-text", { force: true });
    return text;
  }
};

/* Clicking outside the open vocabulary dropdown (and outside any
   custom dropdown or trigger) closes it. Registered once. */
document.addEventListener("click", (e) => {
  if (!Library._openVocab) return;
  if (e.target.closest && e.target.closest(".vocab-dd, [data-vocab-trigger], .custom-select")) return;
  Library._openVocab = null;
  Library.render();
});
