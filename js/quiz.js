/* ============================================================
   AnchoText v5 — Quiz tab module
   Compact, scannable setup screen:
   - Card type toggle pills (Choice / Input) with inline SVG icons
   - Custom study-material dropdown (#material-select): All texts
     or individual texts as "Title (Source → Target)" with flags
   - Evaluation mode segmented control: Spaced Repetition
     (4-button Anki rating) or Loop (Don't know / Know loop)
   - Display order dropdown (#order-dropdown: Added / A–Z / Random)
     + square direction toggle (#order-dir-btn, disabled on Random)
   - Scrollable selected-words preview (max-height 116px)
   - Card faces collapsed into a <details> accordion
     ("Front: X • Back: Y") with exactly five standardized options
   - "Start practice" CTA anchored at the bottom with a pill badge
   Active session: two-line source badge with flags + document
   title, typed input with compact color-coded feedback banner,
   interval-labelled rating buttons, and a persistent bottom tab
   bar with .nav-btn/.tab active on Quiz.
   ============================================================ */

const pluralLabel = window.pluralLabel || ((type, count) => {
  const n = Number(count) || 0;
  if (typeof t === "function") {
    const key = `${type}_${n === 1 ? "one" : "many"}`;
    const localized = t(key);
    if (localized && localized !== key) return localized.replace("{n}", n);
  }
  return `${n} ${type}${n === 1 ? "" : "s"}`;
});

/* Shared inline SVG icons */
const QUIZ_ICONS = {
  choice: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><path d="m8 15 2 2 4-4"/></svg>',
  input: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01"/><path d="M10 10h.01"/><path d="M14 10h.01"/><path d="M18 10h.01"/><path d="M7 14h10"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 13.5"/></svg>',
  repeat: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
  plusCircle: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
  sort: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="3" x2="12" y2="21"/><polyline points="8 7 12 3 16 7"/><polyline points="8 17 12 21 16 17"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h2.5a4 4 0 0 0 3.4-1.9L10 12l2.1-4.1A4 4 0 0 1 15.5 6H18"/><path d="m18 3 3 3-3 3"/><path d="M2 6h2.5a4 4 0 0 1 3.4 1.9L10 12"/><path d="m18 15 3 3-3 3"/><path d="M10 12l2.1 4.1a4 4 0 0 0 3.4 1.9H18"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  doc: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
  checkCircle: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="8 12.5 11 15.5 16 9.5"/></svg>',
  xCircle: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="9" y1="9" x2="15" y2="15"/><line x1="15" y1="9" x2="9" y2="15"/></svg>'
};

const Quiz = {
  /* Card-face field registry — the exact five standardized options
     for both FRONT and BACK columns (Title Case in every locale). */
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
  /* Training modes: compact pills — Choice (flip) / Input (typed) */
  MODES: [
    ["flashcards", "choice_mode"],
    ["typed", "input_mode"]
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

  /* Evaluation mode: 'srs' (4-button Anki rating) | 'loop' */
  evalMode() { return state.settings.quizEval === "loop" ? "loop" : "srs"; },

  /* Refresh the setup counters (debounced) when the study deck
     changes from outside the Quiz tab (Library word dropdown). */
  _refreshTimer: null,
  refreshIfVisible() {
    if (Nav.currentTab !== "quiz" || state.quiz.state !== "setup") return;
    clearTimeout(this._refreshTimer);
    this._refreshTimer = setTimeout(() => this.renderSetup(), 60);
  },

  async render() {
    if (state.quiz.state === "active") this.renderActive();
    else await this.renderSetup();
  },

  /* ============================================================
     Setup screen — compact, scannable layout
     ============================================================ */
  async renderSetup() {
    $("#quiz-setup").hidden = false;
    $("#quiz-active").hidden = true;

    /* Always read live from IndexedDB so newly added texts/cards
       appear immediately. */
    const all = await state.db.getAll("cards");
    state.cards = all;
    const texts = (await state.db.getAll("texts")).sort((a, b) => b.createdAt - a.createdAt);
    state.texts = texts;

    const material = state.settings.quizMaterial && state.settings.quizMaterial !== "all"
      && texts.some(t => t.id === state.settings.quizMaterial)
      ? state.settings.quizMaterial : "all";
    const pool = this.resolvePool(all, texts, material);
    const modes = this.normalizedModes();
    const evalMode = this.evalMode();
    const order = state.settings.quizOrder || "added";
    const dir = state.settings.quizOrderDir === "desc" ? "desc" : "asc";

    const setupContainer = $("#quiz-setup");

    /* --- Material dropdown options: All texts / individual texts
           formatted "Title (Source → Target)" with SVG flags --- */
    const materialOptions = [
      { value: "all", label: t("all_texts"), icon: QUIZ_ICONS.book }
    ].concat(texts.map(x => ({
      value: x.id,
      label: `${x.title} (${langName(x.src)} → ${langName(x.tgt)})`,
      html: flagBadge(x.src, "sm") + flagBadge(x.tgt, "sm")
    })));

    /* --- Display order options --- */
    const orderOptions = [
      { value: "added", label: t("order_added"), icon: QUIZ_ICONS.plusCircle },
      { value: "alpha", label: dir === "desc" ? t("order_za") : t("order_az"), icon: QUIZ_ICONS.sort },
      { value: "random", label: t("order_random"), icon: QUIZ_ICONS.shuffle }
    ];

    setupContainer.innerHTML = `
      <div class="study-card">
        <div class="study-head">
          <span class="study-title">${esc(t("training_mode"))}</span>
        </div>
        <div class="mode-pills">
          ${this.MODES.map(([key, i18nKey]) => {
            const on = modes.includes(key);
            const pillPressed = on ? "true" : "false";
            return `
            <button class="mode-pill ${on ? "active" : ""}" data-mode-pill="${key}" type="button" aria-pressed="${pillPressed}">
              ${key === "flashcards" ? QUIZ_ICONS.choice : QUIZ_ICONS.input}
              <span>${esc(t(i18nKey))}</span>
            </button>`;
          }).join("")}
        </div>
        <div class="set-muted">${esc(t("mixed_mode_hint"))}</div>
      </div>

      <div class="study-card">
        <div class="study-head">
          <span class="study-title">${esc(t("study_material"))}</span>
          <span class="study-badge">${esc(pluralLabel("word", pool.length))}</span>
        </div>
        ${CustomDropdown.html("material-select", materialOptions, material)}
      </div>

      <div class="study-card">
        <div class="study-head">
          <span class="study-title">${esc(t("eval_mode"))}</span>
        </div>
        <div class="eval-seg">
          <button class="eval-btn ${evalMode === "srs" ? "active" : ""}" data-eval="srs" type="button">${QUIZ_ICONS.clock}<span>${esc(t("spaced_repetition"))}</span></button>
          <button class="eval-btn ${evalMode === "loop" ? "active" : ""}" data-eval="loop" type="button">${QUIZ_ICONS.repeat}<span>${esc(t("loop_mode"))}</span></button>
        </div>
      </div>

      <div class="study-card">
        <div class="study-head">
          <span class="study-title">${esc(t("display_order"))}</span>
        </div>
        <div class="order-row">
          ${CustomDropdown.html("order-dropdown", orderOptions, order)}
          <button class="order-dir-btn ${dir}" id="order-dir-btn" type="button" title="${esc(dir === "asc" ? t("order_az") : t("order_za"))}" aria-label="${esc(t("display_order"))}" ${order === "random" ? "disabled" : ""}>
            <svg class="dir-arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
          </button>
        </div>
        <div class="queue-preview">
          <div class="qp-head">
            <span class="qp-title">${esc(t("queue_preview"))}</span>
            <span class="qp-badge">${pool.length}</span>
          </div>
          <div class="qp-list">
            ${pool.slice(0, 500).map((c, i) => `
              <div class="qp-row">
                <span class="qp-idx">${i + 1}</span>
                <span class="qp-word">${esc(c.word)}</span>
                <span class="qp-trans">${esc(c.translation || "—")}</span>
              </div>`).join("") || `<div class="qp-empty">${esc(t("no_cards"))}</div>`}
          </div>
        </div>
      </div>

      ${this.faceConfigHtml()}

      <div class="quiz-start-wrap">
        <button class="btn btn-primary quiz-start-btn" id="quiz-start" type="button" ${pool.length ? "" : "disabled"}>
          ${esc(t("start_practice").replace(/\s*\(\{n\}\)\s*/, ""))}
          <span class="qp-badge">${pool.length}</span>
        </button>
      </div>
      ${!all.length ? `<div class="quiz-empty"><p>${esc(t("no_cards"))}</p></div>` : ""}
    `;

    /* Card type pills — at least one mode must stay selected */
    $$("[data-mode-pill]").forEach(btn => btn.addEventListener("click", async () => {
      const key = btn.dataset.modePill;
      const cur = this.normalizedModes();
      let next;
      if (cur.includes(key)) {
        if (cur.length === 1) { toast(t("select_at_least_one_mode")); return; }
        next = cur.filter(k => k !== key);
      } else next = [...cur, key];
      await this.setModes(next);
      await this.renderSetup();
    }));

    CustomDropdown.bind("material-select", async (v) => {
      await Settings.save("quizMaterial", v);
      await this.renderSetup();
    });

    $$("[data-eval]").forEach(btn => btn.addEventListener("click", async () => {
      await Settings.save("quizEval", btn.dataset.eval);
      await this.renderSetup();
    }));

    CustomDropdown.bind("order-dropdown", async (v) => {
      await Settings.save("quizOrder", v);
      await this.renderSetup();
    });

    $("#order-dir-btn")?.addEventListener("click", async () => {
      await Settings.save("quizOrderDir", state.settings.quizOrderDir === "desc" ? "asc" : "desc");
      await this.renderSetup();
    });

    this.bindFaceChips();
    $("#quiz-start")?.addEventListener("click", () => this.start());
  },

  /* ---------- Queue resolution (material + order + direction) ---------- */

  /* Material filter: 'all' → every card; a text id → the cards that
     belong to that text (explicit textId, or legacy word matches). */
  poolForMaterial(cards, texts, material) {
    if (!material || material === "all") return [...cards];
    const text = (texts || state.texts || []).find(t => t.id === material);
    if (!text) return [...cards];
    return cardsForText(text, cards);
  },

  /* Resolve the exact queue order: Added (creation time), A–Z / Z–A
     (locale-aware word compare) or Random (Fisher–Yates shuffle of
     both words and card types together). */
  resolvePool(cards, texts, material) {
    let pool = this.poolForMaterial(cards, texts, material);
    const order = state.settings.quizOrder || "added";
    const dir = state.settings.quizOrderDir === "desc" ? -1 : 1;
    if (order === "alpha") {
      const loc = state.settings.uiLang || "en";
      pool.sort((a, b) => dir * String(a.word || "").localeCompare(String(b.word || ""), loc, { sensitivity: "base", numeric: true }));
    } else if (order === "random") {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    } else {
      pool.sort((a, b) => dir * ((cardTs(a) || 0) - (cardTs(b) || 0)));
    }
    return pool;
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

  /* Card faces collapsed into a compact <details> accordion whose
     summary shows the active face count (Front: X • Back: Y). */
  faceConfigHtml() {
    const front = this.normalizedFields("frontFields");
    const back = this.normalizedFields("backFields");
    const chip = (fields, side) => this.FIELDS.map(([key, i18nKey]) => {
      const on = fields.includes(key);
      return `<button class="face-chip ${on ? "active" : ""}" data-side="${side}" data-key="${key}" type="button">${esc(t(i18nKey))}</button>`;
    }).join("");
    return `
      <details class="set-details faces-details" ${this._facesOpen ? "open" : ""}>
        <summary class="set-summary">
          <span class="set-summary-title">${esc(t("card_faces"))}</span>
          <span class="set-summary-right">
            <span class="faces-summary">${esc(t("front"))}: ${front.length} • ${esc(t("back"))}: ${back.length}</span>
            <svg class="set-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </summary>
        <div class="set-body">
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
        </div>
      </details>`;
  },

  bindFaceChips() {
    const det = $(".faces-details");
    det?.addEventListener("toggle", () => { this._facesOpen = det.open; });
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
     Practice session — the resolved pool in its exact order
     ============================================================ */
  async start() {
    const all = await state.db.getAll("cards");
    state.cards = all;
    const texts = await state.db.getAll("texts");
    state.texts = texts;
    const pool = this.resolvePool(all, texts);
    if (!pool.length) { toast(t("no_cards")); return; }
    state.quiz.state = "active";
    state.quiz.queue = [...pool];
    state.quiz.total = pool.length;
    state.quiz.reviewedCount = 0;
    state.quiz.current = state.quiz.queue.shift();
    state.quiz.revealed = false;
    state.quiz.typed = { value: "", submitted: false, result: null };
    state.quiz.mode = this.pickMode();
    /* Back button ends the session and returns to the setup screen. */
    AppHistory.push("quiz-active", () => Quiz.backToSetup());
    this.renderActive();
  },

  /* ---------- Active review card ---------- */
  renderActive() {
    $("#quiz-setup").hidden = true;
    const active = $("#quiz-active");
    active.hidden = false;

    const card = state.quiz.current;
    if (!card) { this.backToSetup(); return; }

    const total = state.quiz.total || (state.quiz.queue.length + 1);
    const current = Math.min(total, (state.quiz.reviewedCount || 0) + 1);
    const pct = total ? Math.round(((current - 1) / total) * 100) : 0;

    const mode = state.quiz.mode || this.pickMode();
    const front = this.normalizedFields("frontFields");
    const back = this.normalizedFields("backFields");
    const revealed = state.quiz.revealed;

    const slot = (inner, backOnly) => `<div class="card-slot ${backOnly ? "back-slot" : ""} ${!backOnly || revealed ? "show" : ""}">${inner}</div>`;

    /* Word → Transcription → Audio button → Word Translation →
       Sentence → Sentence Translation (Transcription always between
       Word and Word Translation; the audio slot follows the
       word/transcription block). */
    const audioHtml = `
      <button class="card-audio" id="quiz-speak" aria-label="Speak" type="button">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
        </svg>
      </button>`;

    const fieldInner = (key) => {
      if (key === "word") return `<div class="card-word" id="card-word">${esc(card.word)}</div>`;
      if (key === "transcription") return card.transcription ? `<div class="card-transcription" id="card-transcription">${esc(card.transcription)}</div>` : "";
      if (key === "wordTranslation") return `<div class="card-translation">${esc(card.translation || "?")}</div>`;
      if (key === "sentence") return card.example ? `<div class="card-example">${esc(card.example)}</div>` : "";
      if (key === "sentenceTranslation") return card.exampleTranslation ? `<div class="card-example-tgt">${esc(card.exampleTranslation)}</div>` : "";
      return "";
    };

    /* Front slots in canonical order, inserting the audio button
       right after the word/transcription block. */
    let frontHtml = "";
    let audioDone = false;
    for (const k of this.FIELDS.map(f => f[0])) {
      if (!front.includes(k)) continue;
      const h = fieldInner(k);
      if (!h) continue;
      frontHtml += slot(h, false);
      if (k === "transcription" || (k === "word" && !front.includes("transcription"))) {
        frontHtml += slot(audioHtml, false);
        audioDone = true;
      }
    }
    if (!audioDone) frontHtml += slot(audioHtml, false);

    let backHtml = "";
    back.filter(k => !front.includes(k)).forEach(k => { const h = fieldInner(k); if (h) backHtml += slot(h, true); });

    /* Two-line source badge: flags + language direction on top,
       document icon + source text title below. */
    const srcTitle = this.cardSourceText(card);
    const typeTag = `
      <div class="q-type-tag">
        <div class="qtt-lang">
          ${flagBadge(card.src, "sm")}<span>${esc(langName(card.src))}</span>
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
          ${flagBadge(card.tgt, "sm")}<span>${esc(langName(card.tgt))}</span>
        </div>
        <div class="qtt-doc">${QUIZ_ICONS.doc}<span>${esc(srcTitle || "—")}</span></div>
      </div>`;

    /* Typed mode: input + check button before the back; after
       submitting, a compact color-coded banner (Correct / Your
       answer) without duplicating the target translation. */
    const typed = state.quiz.typed || { value: "", submitted: false, result: null };
    const answerTarget = this.typedAnswerFor(card, front, back);
    const typedBlock = mode === "typed" ? this.renderTypedBlock(card, typed, answerTarget) : "";

    active.innerHTML = `
      <div class="quiz-active-header">
        <button class="icon-btn quiz-back" id="quiz-back-btn" aria-label="${esc(t("quiz_back"))}" type="button">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div class="quiz-progress"><div class="quiz-progress-fill" style="width:${pct}%"></div></div>
        <div class="quiz-count" title="${esc(t("reviewed"))}: ${current - 1} · ${esc(t("remaining"))}: ${total - current + 1}">${current} / ${total}</div>
      </div>

      <div class="review-card ${mode === "typed" ? "typed-mode" : ""}" id="review-card">
        ${typeTag}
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

  /* Title/filename of the card's source text. */
  cardSourceText(card) {
    const texts = state.texts || [];
    let text = texts.find(t => t.id === card.textId) || null;
    if (!text) {
      const k = String(card.word || "").toLowerCase();
      text = texts.find(t => (t.w || []).some(item => String(item?.[0] || "").toLowerCase() === k)) || null;
    }
    return text ? String(text.title || "") : "";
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
          ${!submitted ? `<button class="btn btn-primary typed-check-btn" id="typed-check" type="button" title="${esc(t("check") || "Check")}" aria-label="${esc(t("check") || "Check")}">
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

  /* Compact color-coded feedback banner: "Correct" or "Your answer"
     only — the target translation is never duplicated here because
     the revealed back face already shows it. */
  renderTypedDiff(got, expected, result) {
    const ok = !!(result && result.ok);
    const gotSafe = esc(got || "?");
    return `
      <div class="typed-result ${ok ? "ok" : "bad"}">
        <div class="typed-result-head">${ok ? QUIZ_ICONS.checkCircle + esc(t("correct") || "Correct") : QUIZ_ICONS.xCircle + esc(t("your_answer") || "Your answer") + ": " + gotSafe}</div>
      </div>`;
  },

  /* Evaluation buttons: Spaced Repetition renders 4 buttons with
     intervals above labels; Loop renders Don't know / Know. */
  renderQuizActions(mode, revealed, typed) {
    if (mode === "typed" && !typed.submitted) {
      return `<div class="typed-actions-hint set-muted">${esc(t("press_enter_to_check") || "Press Enter or tap Check")}</div>`;
    }
    if (mode !== "typed" && !revealed) {
      return `<button class="btn btn-primary reveal-btn" id="quiz-reveal" type="button">${esc(t("show_answer"))}</button>`;
    }
    if (this.evalMode() === "loop") {
      return `
        <div class="srs-bar loop-bar">
          <button class="srs-btn loop-no" data-quality="0" type="button"><span class="srs-label">${esc(t("dont_know"))}</span></button>
          <button class="srs-btn loop-yes" data-quality="4" type="button"><span class="srs-label">${esc(t("know"))}</span></button>
        </div>`;
    }
    return `
      <div class="srs-bar">
        <button class="srs-btn srs-again" data-quality="0" type="button"><span class="srs-interval">&lt;1m</span><span class="srs-label">${esc(t("again"))}</span></button>
        <button class="srs-btn srs-hard" data-quality="3" type="button"><span class="srs-interval">10m</span><span class="srs-label">${esc(t("hard"))}</span></button>
        <button class="srs-btn srs-good" data-quality="4" type="button"><span class="srs-interval">1d</span><span class="srs-label">${esc(t("good"))}</span></button>
        <button class="srs-btn srs-easy" data-quality="5" type="button"><span class="srs-interval">4d</span><span class="srs-label">${esc(t("easy"))}</span></button>
      </div>`;
  },

  /* ============================================================
     Session engine. The queue covers the whole resolved pool;
     every rating still updates the SM-2 intervals. In Loop mode a
     "Don't know" card is re-queued at the END of the active
     session and "Know" removes it from the loop. In Spaced
     Repetition mode "Again" re-inserts the card a few positions
     later (learning step).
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
      const at = this.evalMode() === "loop"
        ? state.quiz.queue.length                      /* end of session */
        : Math.min(3, state.quiz.queue.length);        /* learning step */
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
    /* Consumes the session's history entry when leaving via the UI
       (X button, finished queue); the Back-button path is already
       popped by AppHistory. */
    AppHistory.close("quiz-active");
    state.quiz.state = "setup";
    state.quiz.queue = [];
    state.quiz.current = null;
    state.quiz.revealed = false;
    state.quiz.reviewedCount = 0;
    state.quiz.total = 0;
    state.quiz.typed = { value: "", submitted: false, result: null };
    this.render();
  }
};
