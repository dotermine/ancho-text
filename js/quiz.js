/* ============================================================
   AnchoText v4.3 вЂ” Quiz tab module
   - Unified "Study material" card: live selected-words badge +
     "N texts" button that opens a two-level bottom sheet
     (texts в†’ individual saved words) with live search.
   - Front / Back card-face configuration (Word, Word Translation,
     Sentence, Sentence Translation) with clean tinted active
     states; at least one field always active per side.
   - "Start practice (N)" includes ALL selected words regardless
     of SRS due timestamps, while ratings (Again/Hard/Good/Easy)
     still update the SM-2 intervals.
   ============================================================ */

const QCB_CHECK = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
const QCB_DASH = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>`;
const pluralLabel = window.pluralLabel || ((type, count) => {
  const n = Number(count) || 0;
  if (typeof t === "function") {
    const key = `${type}_${n === 1 ? "one" : "many"}`;
    const localized = t(key);
    if (localized && localized !== key) return localized.replace("{n}", n);
  }
  return `${n} ${type}${n === 1 ? "" : "s"}`;
});

const Quiz = {
  FIELDS: [
    ["word", "target_word"],
    ["transcription", "transcription"],
    ["wordTranslation", "word_translation"],
    ["sentence", "sentence"],
    ["sentenceTranslation", "sentence_translation"]
  ],
  DEFAULT_FRONT: ["word"],
  DEFAULT_BACK: ["transcription", "wordTranslation", "sentence", "sentenceTranslation"],
  /* old field ids */
  FIELD_MIGRATION: { translation: "wordTranslation", example: "sentence", exampleTranslation: "sentenceTranslation" },
  MODES: [
    ["flashcards", "flashcards_mode", "Flashcards (Anki-style)"],
    ["typed", "typed_mode", "Typed Answer (Anki-style)"]
  ],

  normalizedModes() {
    const raw = Array.isArray(state.settings.quizModes) ? state.settings.quizModes : ["flashcards"];
    const known = this.MODES.map(m => m[0]);
    const out = known.filter(k => raw.includes(k));
    return out.length ? out : ["flashcards"];
  },
  async setModes(next) {
    const known = this.MODES.map(m => m[0]);
    const clean = known.filter(k => next.includes(k));
    await Settings.save("quizModes", clean.length ? clean : this.normalizedModes());
  },
  pickMode() {
    const modes = this.normalizedModes();
    if (modes.length === 1) return modes[0];
    return modes[Math.floor(Math.random() * modes.length)];
  },

  _sheet: null,        /* { backdrop, sheet } вЂ” created on demand */
  _sheetGroups: null,  /* [{ id, text|null, cards }] вЂ” captured on sheet open */
  _sheetSel: null,     /* Set of selected card ids вЂ” captured on sheet open */
  _expanded: new Set(),

  async render() {
    if (state.quiz.state === "active") this.renderActive();
    else await this.renderSetup();
  },

  /* ============================================================
     Setup screen вЂ” Study material card + face config + start CTA
     ============================================================ */
  async renderSetup() {
    $("#quiz-setup").hidden = false;
    $("#quiz-active").hidden = true;

    const all = await state.db.getAll("cards");
    state.cards = all;
    const texts = (await state.db.getAll("texts")).sort((a, b) => b.createdAt - a.createdAt);
    state.texts = texts;

    const groups = this.buildGroups(all, texts);
    const sel = this.effectiveSelection(all);
    const selCount = sel.size;
    const activeTexts = groups.filter(g => g.cards.some(c => sel.has(c.id))).length;

    const setupContainer = $("#quiz-setup");
    const modes = this.normalizedModes();
    const modeChecks = this.MODES.map(([key, i18nKey, fallback]) => {
      const on = modes.includes(key);
      return `
        <label class="quiz-mode-check ${on ? "active" : ""}">
          <input type="checkbox" data-quiz-mode="${key}" ${on ? "checked" : ""} />
          <span class="quiz-mode-box" aria-hidden="true"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>
          <span class="quiz-mode-label">${esc(t(i18nKey) || fallback)}</span>
        </label>`;
    }).join("");

    setupContainer.innerHTML = `
      <div class="study-card">
        <div class="study-head">
          <span class="study-title">${esc(t("training_mode") || "Training mode")}</span>
        </div>
        <div class="quiz-mode-list" id="quiz-mode-list">${modeChecks}</div>
        <div class="set-muted" style="font-size:12px;margin-top:2px;">${esc(t("mixed_mode_hint") || "Select both for a mixed session.")}</div>
      </div>

      <div class="study-card">
        <div class="study-head">
          <span class="study-title">${esc(t("study_material"))}</span>
          <span class="study-badge">${esc(pluralLabel("word", selCount))}</span>
        </div>
        <button class="study-select-btn" id="study-select" type="button" aria-haspopup="dialog">
          <span class="study-count">${esc(pluralLabel("text", activeTexts))}</span>
          <svg class="chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
      </div>
      ${this.faceConfigHtml()}
      <button class="btn btn-primary quiz-start-btn" id="quiz-start" type="button" ${selCount ? "" : "disabled"}>${esc(t("start_practice").replace("{n}", selCount))}</button>
      ${!all.length ? `<div class="quiz-empty"><p>${esc(t("no_cards"))}</p></div>` : ""}
    `;

    $("#study-select")?.addEventListener("click", () => this.openSheet());
    $("#quiz-start")?.addEventListener("click", () => this.start());
    this.bindFaceChips();
    $$("#quiz-mode-list [data-quiz-mode]").forEach(cb => {
      cb.addEventListener("change", async () => {
        const selected = $$("#quiz-mode-list [data-quiz-mode]").filter(x => x.checked).map(x => x.dataset.quizMode);
        if (!selected.length) { cb.checked = true; toast(t("select_at_least_one_mode") || "Select at least one mode"); return; }
        await this.setModes(selected);
        $$("#quiz-mode-list .quiz-mode-check").forEach(lbl => {
          const inp = lbl.querySelector("input");
          lbl.classList.toggle("active", !!inp?.checked);
        });
      });
    });
  },

  /* ---------- Data helpers ---------- */

  /* Groups the saved words (SRS cards) by their source text:
     card.textId first, then word-matching against text.w for
     legacy cards, leftovers go into an "Other words" group. */
  buildGroups(cards, texts) {
    const byId = new Map((texts || []).map(x => [x.id, x]));
    const byWord = new Map();
    (texts || []).forEach(x => (x.w || []).forEach(item => {
      const k = String(item?.[0] || "").toLowerCase();
      if (k && !byWord.has(k)) byWord.set(k, x.id);
    }));
    const groups = new Map();
    const other = [];
    for (const c of cards) {
      const tid = (c.textId && byId.has(c.textId)) ? c.textId : byWord.get(String(c.word || "").toLowerCase());
      if (!tid) { other.push(c); continue; }
      if (!groups.has(tid)) groups.set(tid, { id: tid, text: byId.get(tid), cards: [] });
      groups.get(tid).cards.push(c);
    }
    const list = [...groups.values()];
    list.sort((a, b) => (b.text?.createdAt || 0) - (a.text?.createdAt || 0));
    if (other.length) list.push({ id: "__other", text: null, cards: other });
    return list;
  },

  /* Effective selection: { all: true } в†’ every card; otherwise the
     stored custom id list (filtered to cards that still exist). */
  effectiveSelection(cards) {
    const s = state.settings.quizCardSel;
    if (!s || s.all !== false) return new Set(cards.map(c => c.id));
    const known = new Set(cards.map(c => c.id));
    return new Set((s.ids || []).filter(id => known.has(id)));
  },

  /* ---------- Front / Back face configuration ---------- */
  normalizedFields(group) {
    const known = this.FIELDS.map(f => f[0]);
    let cur = (state.settings[group] || [])
      .map(f => (this.FIELD_MIGRATION[f] !== undefined ? this.FIELD_MIGRATION[f] : f))
      .filter(f => known.includes(f));
    if (!cur.length) cur = group === "frontFields" ? [...this.DEFAULT_FRONT] : [...this.DEFAULT_BACK];
    return known.filter(k => cur.includes(k));
  },


  faceConfigHtml() {
    const front = this.normalizedFields("frontFields");
    const back = this.normalizedFields("backFields");
    const chip = (fields, side) => this.FIELDS.map(([key, i18nKey]) => {
      const on = fields.includes(key);
      return `<button class="face-chip ${on ? "active" : ""}" data-side="${side}" data-key="${key}" type="button">${esc(t(i18nKey))}</button>`;
    }).join("");
    return `
      <div class="flashcard-settings">
        <div class="flashcard-settings-title">${esc(t("card_faces"))}</div>
        <div class="face-columns">
          <div class="face-col">
            <div class="face-col-head">${esc(t("front"))}</div>
            ${chip(front, "front")}
          </div>
          <div class="face-col">
            <div class="face-col-head">${esc(t("back"))}</div>
            ${chip(back, "back")}
          </div>
        </div>
      </div>`;
  },

  bindFaceChips() {
    $$(".face-chip").forEach(el => el.addEventListener("click", async () => {
      const group = el.dataset.side === "front" ? "frontFields" : "backFields";
      const key = el.dataset.key;
      const cur = this.normalizedFields(group);
      if (cur.includes(key)) {
        if (cur.length === 1) return; /* at least one field per side */
        await Settings.save(group, cur.filter(k => k !== key));
      } else {
        await Settings.save(group, [...cur, key]);
      }
      await this.renderSetup();
    }));
  },

  /* ============================================================
     Two-level selection bottom sheet (texts в†’ individual words)
     ============================================================ */
  ensureSheet() {
    if (this._sheet) return;
    const backdrop = document.createElement("div");
    backdrop.id = "quiz-sheet-backdrop";
    backdrop.hidden = true;
    const sheet = document.createElement("div");
    sheet.id = "quiz-sheet";
    sheet.hidden = true;
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.innerHTML = `
      <div class="qs-head">
        <div class="qs-title">${esc(t("study_material"))}</div>
        <button class="btn btn-primary qs-done" id="qs-done" type="button">${esc(t("done"))}</button>
      </div>
      <input type="text" id="qs-search" class="qs-search" autocomplete="off" placeholder="${esc(t("search_texts_words"))}" />
      <div class="qs-list" id="qs-list"></div>
    `;
    document.body.appendChild(backdrop);
    document.body.appendChild(sheet);
    this._sheet = { backdrop, sheet };
    $("#qs-done").addEventListener("click", () => this.closeSheet());
    backdrop.addEventListener("click", () => this.closeSheet());
    $("#qs-search").addEventListener("input", (e) => this.renderSheetList(e.target.value));
  },

  openSheet() {
    this.ensureSheet();
    const { backdrop, sheet } = this._sheet;
    this._sheetGroups = this.buildGroups(state.cards || [], state.texts || []);
    this._sheetSel = this.effectiveSelection(state.cards || []);
    this._expanded = new Set();
    $("#qs-search").value = "";
    backdrop.hidden = false;
    sheet.hidden = false;
    sheet.setAttribute("aria-hidden", "false");
    this.renderSheetList("");
  },

  closeSheet() {
    if (!this._sheet) return;
    this._sheet.backdrop.hidden = true;
    this._sheet.sheet.hidden = true;
    this._sheet.sheet.setAttribute("aria-hidden", "true");
    this._sheetGroups = null;
    this._sheetSel = null;
    this._expanded = new Set();
    /* Done: close the sheet and refresh the main screen counters. */
    this.renderSetup();
  },

  renderSheetList(query) {
    const host = document.getElementById("qs-list");
    if (!host || !this._sheetGroups) return;
    const q = String(query || "").trim().toLowerCase();
    const groups = this._sheetGroups;
    const sel = this._sheetSel;

    if (!groups.length) {
      host.innerHTML = `<div class="qs-empty">${esc(t("no_saved_words"))}</div>`;
      return;
    }

    let html = "";
    for (const g of groups) {
      const title = g.text ? String(g.text.title || "") : t("other_words");
      /* Search filters text titles AND individual words/translations. */
      const cards = q ? g.cards.filter(c =>
        String(c.word || "").toLowerCase().includes(q) ||
        String(c.translation || "").toLowerCase().includes(q)) : g.cards;
      const titleMatch = !q || title.toLowerCase().includes(q);
      if (q && !titleMatch && !cards.length) continue;

      const total = g.cards.length;
      const selectedCount = g.cards.filter(c => sel.has(c.id)).length;
      const cbState = total && selectedCount === total ? "checked" : selectedCount > 0 ? "ind" : "off";
      const isOpen = q ? true : this._expanded.has(g.id);
      const langSub = g.text
        ? `${langName(g.text.src)} в†’ ${langName(g.text.tgt)}`
        : langName(g.cards[0]?.src);

      html += `
        <div class="qs-group ${isOpen ? "open" : ""}" data-gid="${esc(g.id)}">
          <div class="qs-text-head" data-gid="${esc(g.id)}">
            <button class="qcb ${cbState}" data-qcb-text="${esc(g.id)}" type="button" aria-label="Toggle all words">
              ${cbState === "checked" ? QCB_CHECK : cbState === "ind" ? QCB_DASH : ""}
            </button>
            ${g.text ? flagBadge(g.text.src) : `<span class="lang-flag">${esc(String(g.cards[0]?.src || "?").slice(0, 2).toUpperCase())}</span>`}
            <div class="qs-text-meta">
              <div class="qs-text-title">${esc(title)}</div>
              <div class="qs-text-sub">${selectedCount}/${esc(pluralLabel("word", total))} В· ${esc(langSub)}</div>
            </div>
            <button class="qs-expand-btn" type="button" aria-label="Expand words" aria-expanded="${isOpen}">
              <svg class="qs-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </button> 
          </div>
          <div class="qs-words">
            ${cards.map(c => `
              <div class="qs-word">
                <button class="qcb sm ${sel.has(c.id) ? "checked" : "off"}" data-qcb-word="${esc(c.id)}" type="button" aria-label="Toggle word">
                  ${sel.has(c.id) ? QCB_CHECK : ""}
                </button>
                <span class="qs-word-label">${esc(c.word)}${String(c.translation || "").trim() ? ` вЂ” ${esc(c.translation)}` : ""}</span>
              </div>
            `).join("")}
          </div>
        </div>`;
    }

    host.innerHTML = html || `<div class="qs-empty">${esc(t("no_results"))}</div>`;

    $$("[data-qcb-text]", host).forEach(btn => btn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleTextGroup(btn.dataset.qcbText);
    }));
    $$("[data-qcb-word]", host).forEach(btn => btn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleWord(btn.dataset.qcbWord);
    }));
    $$(".qs-text-head", host).forEach(head => head.addEventListener("click", (e) => {
      if (e.target.closest(".qcb")) return;
      if (e.target.closest(".qs-chev")) { this.toggleExpanded(head.dataset.gid); return; }
      this.toggleTextGroup(head.dataset.gid);
    }));
  },

  /* Toggle every word of a text group. */
  toggleTextGroup(gid) {
    if (!this._sheetGroups || !this._sheetSel) return;
    const g = this._sheetGroups.find(x => x.id === gid);
    if (!g) return;
    const ids = g.cards.map(c => c.id);
    const allOn = ids.length > 0 && ids.every(id => this._sheetSel.has(id));
    ids.forEach(id => { allOn ? this._sheetSel.delete(id) : this._sheetSel.add(id); });
    this.persistSelection();
    this.renderSheetList($("#qs-search")?.value || "");
  },

  /* Toggle a single word. */
  toggleWord(cardId) {
    if (!this._sheetSel) return;
    this._sheetSel.has(cardId) ? this._sheetSel.delete(cardId) : this._sheetSel.add(cardId);
    this.persistSelection();
    this.renderSheetList($("#qs-search")?.value || "");
  },

  toggleExpanded(gid) {
    if (this._expanded.has(gid)) this._expanded.delete(gid);
    else this._expanded.add(gid);
    this.renderSheetList($("#qs-search")?.value || "");
  },

  persistSelection() {
    const ids = this._sheetSel ? [...this._sheetSel] : [];
    state.settings.quizCardSel = { all: false, ids };
    Settings.save("quizCardSel", state.settings.quizCardSel);
  },

  /* ============================================================
     Practice session вЂ” ALL selected words, no artificial locks
     ============================================================ */
  async start() {
    const all = await state.db.getAll("cards");
    state.cards = all;
    const sel = this.effectiveSelection(all);
    const pool = all.filter(c => sel.has(c.id)).sort((a, b) => (a.nextReview || 0) - (b.nextReview || 0));
    if (!pool.length) { toast(t("no_cards")); return; }
    state.quiz.state = "active";
    state.quiz.queue = pool;
    state.quiz.reviewedCount = 0;
    state.quiz.current = state.quiz.queue.shift();
    state.quiz.revealed = false;
    state.quiz.typed = { value: "", submitted: false, result: null };
    state.quiz.mode = this.pickMode();
    this.renderActive();
  },

  /* ---------- Active review card ---------- */
  renderActive() {
    $("#quiz-setup").hidden = true;
    const active = $("#quiz-active");
    active.hidden = false;

    const card = state.quiz.current;
    if (!card) { this.backToSetup(); return; }

    const remaining = state.quiz.queue.length + 1; /* + current card */
    const reviewed = state.quiz.reviewedCount || 0;
    const pct = Math.min(100, Math.round((reviewed / Math.max(1, reviewed + remaining)) * 100));

    const mode = state.quiz.mode || this.pickMode();
    const front = this.normalizedFields("frontFields");
    const back = this.normalizedFields("backFields");
    const revealed = state.quiz.revealed;

    const slot = (inner, backOnly) => `<div class="card-slot ${backOnly ? "back-slot" : ""} ${!backOnly || revealed ? "show" : ""}">${inner}</div>`;

    /* Word block ? the speak button sits DIRECTLY BETWEEN
       #card-word and #card-transcription (stacked, centered). */
    const wordHtml = `
      <div class="card-word" id="card-word">${esc(card.word)}</div>
      <button class="card-audio" id="quiz-speak" aria-label="Speak" type="button">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
        </svg>
      </button>`;

    const fieldInner = (key) => {
      if (key === "word") return wordHtml;
      if (key === "transcription") return card.transcription ? `<div class="card-transcription" id="card-transcription">${esc(card.transcription)}</div>` : "";
      if (key === "wordTranslation") return `<div class="card-translation">${esc(card.translation || "?")}</div>`;
      if (key === "sentence") return card.example ? `<div class="card-example">${esc(card.example)}</div>` : "";
      if (key === "sentenceTranslation") return card.exampleTranslation ? `<div class="card-example-tgt">${esc(card.exampleTranslation)}</div>` : "";
      return "";
    };

    let frontHtml = "";
    front.forEach(k => { const h = fieldInner(k); if (h) frontHtml += slot(h, false); });
    let backHtml = "";
    back.filter(k => !front.includes(k)).forEach(k => { const h = fieldInner(k); if (h) backHtml += slot(h, true); });

    // Typed mode: prompt with a front field (prefer translation/sentenceTranslation), answer expects word/translation depending.
    const typed = state.quiz.typed || { value: "", submitted: false, result: null };
    const answerTarget = this.typedAnswerFor(card, front, back);
    const typedBlock = mode === "typed" ? this.renderTypedBlock(card, typed, answerTarget) : "";

    active.innerHTML = `
      <div class="quiz-active-header">
        <button class="icon-btn quiz-back" id="quiz-back-btn" aria-label="${esc(t("quiz_back"))}" type="button">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div class="quiz-progress"><div class="quiz-progress-fill" style="width:${pct}%"></div></div>
        <div class="quiz-count" title="${esc(t("reviewed"))}: ${reviewed} ? ${esc(t("remaining"))}: ${remaining}">${remaining}</div>
      </div>

      <div class="review-card ${mode==="typed" ? "typed-mode" : ""}" id="review-card">
        <div class="card-lang">${esc(langName(card.src))} ? ${esc(langName(card.tgt))} ${mode==="typed" ? `? ${esc(t("typed_mode_short")||"Typed")}` : ""}</div>
        ${frontHtml}
        ${typedBlock}
        ${(revealed && backHtml) ? `<div class="card-divider"></div>${backHtml}` : ""}
        ${(!revealed && mode !== "typed") ? `<div class="flip-hint">${esc(t("show_answer"))}</div>` : ""}
      </div>

      ${this.renderQuizActions(mode, revealed, typed)}
    `;

    /* Event isolation: audio does not flip the card */
    $("#quiz-speak")?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!Speech.hasVoice(card.src)) { Reader.promptTTSInstall(card.src); return; }
      Speech.speak(card.word, card.src, { rate: 0.85 });
    });
    $("#review-card")?.addEventListener("click", (e) => {
      if (e.target.closest("#quiz-speak") || e.target.closest("input") || e.target.closest("button") || e.target.closest(".typed-answer-wrap")) return;
      if (mode === "typed") return; // typed mode reveals via Check
      if (!state.quiz.revealed) { state.quiz.revealed = true; this.renderActive(); }
    });
    $("#quiz-reveal")?.addEventListener("click", () => { state.quiz.revealed = true; this.renderActive(); });
    $("#quiz-back-btn")?.addEventListener("click", () => this.backToSetup());
    $$(".srs-btn", active).forEach(btn => {
      btn.addEventListener("click", () => this.rate(parseInt(btn.dataset.quality, 10)));
    });

    const typedInput = $("#typed-answer");
    if (typedInput) {
      typedInput.addEventListener("input", (e) => { state.quiz.typed.value = e.target.value; });
      typedInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); this.submitTypedAnswer(); }
      });
      if (!typed.submitted) typedInput.focus();
    }
    $("#typed-check")?.addEventListener("click", () => this.submitTypedAnswer());
  },

  typedAnswerFor(card) {
    // Determine expected answer: if front shows word, expect translation; if front shows translation, expect word.
    const front = this.normalizedFields("frontFields");
    const showsWord = front.includes("word");
    const showsTrans = front.includes("wordTranslation");
    if (showsWord && !showsTrans) return { label: t("word_translation") || "Translation", value: card.translation || "" };
    if (showsTrans && !showsWord) return { label: t("target_word") || "Word", value: card.word || "" };
    // default: expect translation
    return { label: t("word_translation") || "Translation", value: card.translation || card.word || "" };
  },

  renderTypedBlock(card, typed, answerTarget) {
    const submitted = !!typed.submitted;
    const result = typed.result;
    return `
      <div class="typed-answer-wrap">
        <label class="typed-label" for="typed-answer">${esc(t("type_your_answer") || "Type your answer")}</label>
        <div class="typed-input-row">
          <input type="text" id="typed-answer" class="typed-input" value="${esc(typed.value || "")}" placeholder="${esc(t("type_here") || "Type here...")}" ${submitted ? "disabled" : ""} autocomplete="off" autocapitalize="off" spellcheck="false" />
          ${!submitted ? `<button class="btn btn-primary typed-check-btn" id="typed-check" type="button" title="${esc(t("check")||"Check")}" aria-label="${esc(t("check")||"Check")}">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </button>` : ""}
        </div>
        ${submitted ? this.renderTypedDiff(typed.value || "", answerTarget.value || "", result) : ""}
      </div>`;
  },

  normalizeAnswer(s) {
    return String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
  },

  submitTypedAnswer() {
    const card = state.quiz.current; if (!card) return;
    const typed = state.quiz.typed || { value: "", submitted: false, result: null };
    if (typed.submitted) return;
    const answerTarget = this.typedAnswerFor(card);
    const ok = this.normalizeAnswer(typed.value) === this.normalizeAnswer(answerTarget.value);
    state.quiz.typed = { ...typed, submitted: true, result: { ok, expected: answerTarget.value } };
    state.quiz.revealed = true;
    this.renderActive();
  },

  renderTypedDiff(got, expected, result) {
    const ok = !!(result && result.ok);
    const gotSafe = esc(got || "");
    const expSafe = esc(expected || "?");
    return `
      <div class="typed-result ${ok ? "ok" : "bad"}">
        <div class="typed-result-head">${ok ? (esc(t("correct")||"Correct")) : (esc(t("incorrect")||"Incorrect"))}</div>
        <div class="typed-result-row"><span class="typed-result-label">${esc(t("your_answer")||"Your answer")}</span><span class="typed-result-value ${ok?"":"is-bad"}">${gotSafe || "?"}</span></div>
        <div class="typed-result-row"><span class="typed-result-label">${esc(t("correct_answer")||"Correct answer")}</span><span class="typed-result-value is-good">${expSafe}</span></div>
      </div>`;
  },

  renderQuizActions(mode, revealed, typed) {
    if (mode === "typed") {
      if (!typed.submitted) {
        return `<div class="typed-actions-hint set-muted" style="text-align:center;font-size:12px;">${esc(t("press_enter_to_check") || "Press Enter or tap ? to check")}</div>`;
      }
      return `
        <div class="srs-bar">
          <button class="srs-btn srs-again" data-quality="0" type="button">${esc(t("again"))}</button>
          <button class="srs-btn srs-hard" data-quality="3" type="button">${esc(t("hard"))}</button>
          <button class="srs-btn srs-good" data-quality="4" type="button">${esc(t("good"))}</button>
          <button class="srs-btn srs-easy" data-quality="5" type="button">${esc(t("easy"))}</button>
        </div>`;
    }
    if (revealed) {
      return `
        <div class="srs-bar">
          <button class="srs-btn srs-again" data-quality="0" type="button">${esc(t("again"))}</button>
          <button class="srs-btn srs-hard" data-quality="3" type="button">${esc(t("hard"))}</button>
          <button class="srs-btn srs-good" data-quality="4" type="button">${esc(t("good"))}</button>
          <button class="srs-btn srs-easy" data-quality="5" type="button">${esc(t("easy"))}</button>
        </div>`;
    }
    return `<button class="btn btn-primary reveal-btn" id="quiz-reveal" type="button">${esc(t("show_answer"))}</button>`;
  },

  /* ============================================================
     True SRS loop. The session covers all selected words
     regardless of due timestamps, but every rating still updates
     the SM-2 intervals. "Again" (quality 0) ??' SM-2 schedules a
     1-minute relearn step and the card is re-inserted into the
     session queue a few positions later.
     ============================================================ */
  async rate(q) {
    const card = state.quiz.current;
    if (!card) return;
    const updated = SM2.review(card, q);
    await state.db.put("cards", updated);
    const i = state.cards.findIndex(c => c.id === updated.id);
    if (i >= 0) state.cards[i] = updated; else state.cards.push(updated);
    Backup.snapshot("srs-review"); /* debounced + non-blocking */
    state.quiz.reviewedCount = (state.quiz.reviewedCount || 0) + 1;

    if (q === 0) {
      /* re-queue the lapsed card inside this session (learning step) */
      const at = Math.min(3, state.quiz.queue.length);
      state.quiz.queue.splice(at, 0, updated);
    }
    await this.next();
  },

  async next() {
    if (!state.quiz.queue.length) {
      toast(t("session_done"));
      this.backToSetup();
      return;
    }
    state.quiz.current = state.quiz.queue.shift();
    state.quiz.revealed = false;
    state.quiz.typed = { value: "", submitted: false, result: null };
    state.quiz.mode = this.pickMode();
    this.renderActive();
  },

  backToSetup() {
    state.quiz.state = "setup";
    state.quiz.queue = [];
    state.quiz.current = null;
    state.quiz.revealed = false;
    state.quiz.reviewedCount = 0;
    state.quiz.typed = { value: "", submitted: false, result: null };
    this.render();
  }
};
