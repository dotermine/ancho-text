/* ============================================================
   AnchoText v5 — Read tab module
   Direct-to-reader navigation (no list screen), Reader with the
   floating corner control hub + compact typography bottom sheet,
   word sheet, unknown-word action bar + New Word modal, selection
   handling, fallback dictionary menu and the TXT → Excel → JSON
   import wizard.

   v5 changes:
   - ReadTab.open(): tapping the Read tab opens the most recently
     read text at its saved scroll position (or the first Library
     text, or an empty-state CTA to the Library).
   - Reader.close() returns to the Library tab; leaving the Read
     context hides the reader via Reader.hideView().
   - The old full-width player bar + settings popover are replaced
     by the corner hub (audio capsule stays expanded while playing)
     and the typography bottom sheet.
   - Transcription toggles render one hub button per root "tr"
     type (あ / Rō / [ə] …) instead of a single cyclic button.
   - The reader preserves its scroll position across re-renders,
   and scrollPos is persisted per text.
   ============================================================ */

/* ---------- Read tab: direct-to-reader ---------- */
const ReadTab = {
  /* No intermediate list screen — open the reader right away. */
  async open() {
    if (Reader.isVisible()) return; /* already reading */
    const texts = (await state.db.getAll("texts"))
      .sort((a, b) => (b.lastOpened || b.createdAt || 0) - (a.lastOpened || a.createdAt || 0));
    if (!texts.length) { Reader.showEmpty(); return; }
    const recent = texts.find(t => t.lastOpened) || texts[0];
    Reader.open(recent.id, { restoreScroll: true });
  }
};

/* ============================================================
   READER
   ============================================================ */
const Reader = {
  text: null, sentences: [], wordMap: new Map(), tr: [],
  activeIndex: -1, playing: false, rate: 1, _ttsPromptTs: 0,

  async open(textId, { restoreScroll = true } = {}) {
    const text = await state.db.get("texts", textId);
    if (!text) { toast("Text not found"); return; }
    text.lastOpened = Date.now();
    await state.db.put("texts", text);
    this.text = text;

    /* Canonical multi-transcription shape (converts legacy data too) */
    const norm = normalizeTextJSON(text);
    this.tr = norm.tr;
    this.sentences = norm.s.map(pair => ({ src: pair[0], tr: pair[1], tgt: pair[2] }));
    this.wordMap = new Map();
    norm.w.forEach(([w, trs, mean]) => {
      if (w) this.wordMap.set(w.toLowerCase(), { word: w, transcriptions: trs, translation: mean });
    });

    this.activeIndex = -1;
    this.playing = false;
    this._ttsPromptTs = 0;
    this.rate = parseFloat(state.settings.speed) || 1;
    this.render();
    this.renderToolbar();
    $("#reader-title").textContent = text.title;

    const view = $("#reader-view");
    view.classList.remove("hidden");
    view.setAttribute("aria-hidden", "false");
    try { view.inert = false; } catch { /* older browsers */ }
    requestAnimationFrame(() => view.classList.add("open"));

    /* Corner hub: reset the menu, keep the audio capsule only if
       playback is somehow active. */
    $("#corner-hub")?.classList.remove("hidden");
    TypeSheet.close();
    this.hubClose();

    /* Continue reading at the saved scroll position */
    const content = $("#reader-content");
    if (content) content.onscroll = () => this._scheduleScrollSave();
    if (restoreScroll && Number.isFinite(text.scrollPos)) {
      const target = text.scrollPos || 0;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const el = $("#reader-content");
        if (el) el.scrollTop = target;
      }));
    }

    this.updateProgress();
    this.updatePlayIcon();
    this.updateSpeedBtn();
  },

  /* Closing the reader returns to the Library tab. */
  close() {
    this._saveScroll();
    this.hideView();
    Nav.switch("library");
  },

  /* Hide the reader overlay without navigating away — used when a
     different tab is selected while reading. */
  hideView() {
    if (!this.isVisible()) return;
    this._saveScroll();
    Speech.cancel();
    this.playing = false;
    this.updatePlayIcon();
    UnknownBar.hide();
    if (window.TextSelection) TextSelection.hide();
    TypeSheet.close();
    this.hubClose();
    const view = $("#reader-view");
    /* Blur any focused descendant before hiding so the browser
       never warns about aria-hidden retaining focus; then mark
       the container inert so descendants leave the a11y tree. */
    if (view.contains(document.activeElement) && document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    view.classList.remove("open");
    setTimeout(() => {
      view.classList.add("hidden");
      view.setAttribute("aria-hidden", "true");
      try { view.inert = true; } catch { /* older browsers */ }
    }, 280);
  },

  isVisible() {
    const v = $("#reader-view");
    return !!(v && !v.classList.contains("hidden"));
  },

  /* No texts yet: empty-state placeholder with a CTA to Library. */
  showEmpty() {
    this.text = null;
    this.sentences = [];
    this.wordMap = new Map();
    this.tr = [];
    this.activeIndex = -1;
    $("#reader-title").textContent = t("read");
    $("#corner-hub")?.classList.add("hidden");
    TypeSheet.close();
    const view = $("#reader-view");
    view.classList.remove("hidden");
    view.setAttribute("aria-hidden", "false");
    try { view.inert = false; } catch { /* older browsers */ }
    requestAnimationFrame(() => view.classList.add("open"));
    $("#reader-content").innerHTML = `
      <div class="empty-state reader-empty">
        <svg viewBox="0 0 24 24" width="64" height="64" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
        <p>${esc(t("no_texts"))}</p>
        <button class="btn btn-primary" id="empty-goto-library" type="button">${esc(t("go_to_library"))}</button>
      </div>`;
    $("#empty-goto-library")?.addEventListener("click", () => Reader.close());
  },

  /* ---------- Saved scroll position ---------- */
  _scheduleScrollSave() {
    clearTimeout(this._scrollTimer);
    this._scrollTimer = setTimeout(() => this._saveScroll(), 350);
  },
  _saveScroll() {
    if (!this.text) return;
    const el = $("#reader-content");
    const top = el ? Math.round(el.scrollTop) : 0;
    if (top === (this.text.scrollPos || 0)) return;
    this.text.scrollPos = top;
    state.db.put("texts", this.text);
  },

  /* ---------- Corner hub menu state ---------- */
  hubToggle() {
    const hub = $("#corner-hub");
    if (!hub) return;
    const open = hub.classList.toggle("open");
    const main = $("#hub-main-btn");
    if (main) main.setAttribute("aria-expanded", open ? "true" : "false");
    $("#hub-icon-menu")?.toggleAttribute("hidden", open);
    $("#hub-icon-close")?.toggleAttribute("hidden", !open);
  },
  hubClose() {
    const hub = $("#corner-hub");
    if (!hub) return;
    hub.classList.remove("open");
    const main = $("#hub-main-btn");
    if (main) main.setAttribute("aria-expanded", "false");
    $("#hub-icon-menu")?.removeAttribute("hidden");
    $("#hub-icon-close")?.setAttribute("hidden", "");
  },

  /* ============================================================
     Transcription modes (v4.3).
     state.settings.trActive = array of active indices into this.tr.
     ============================================================ */
  trActiveIdx() {
    const n = this.tr.length;
    const raw = Array.isArray(state.settings.trActive) ? state.settings.trActive : [0, 1];
    return [...new Set(raw.filter(i => Number.isInteger(i) && i >= 0 && i < n))];
  },

  /* Strings shown for a word entry, honouring the active indices. */
  activeTrStrings(trArr) {
    return this.trActiveIdx().map(i => (Array.isArray(trArr) ? trArr[i] : null))
      .filter(x => x != null && String(x).trim() !== "");
  },

  trModeLabel() {
    const active = this.trActiveIdx();
    if (!active.length) return t("off");
    return active.map(i => trTypeLabel(this.tr[i])).join(" + ");
  },

  /* ---------- Render the vertical sentence feed ---------- */
  render() {
    const container = $("#reader-content");
    if (!this.text) return;
    /* Keep the current scroll position across re-renders (typography
       changes, toggles…) so the reading position never jumps. */
    const prevTop = container ? container.scrollTop : 0;
    const lang = this.text.src;
    /* Words saved for study (SRS cards) → background highlight;
       words present in the JSON dictionary → underline. */
    const studyWords = new Set(state.cards.filter(c => c.src === lang).map(c => String(c.word || "").toLowerCase()));
    const activeTr = this.trActiveIdx();

    const html = this.sentences.map((s, i) => {
      const tokens = tokenize(s.src, lang);
      const originalHtml = tokens.map((tok, ti) => {
        if (!tok.isWord) return esc(tok.text);
        const key = tok.text.toLowerCase();
        const inDict = this.wordMap.has(key);
        const studied = studyWords.has(key);
        let cls = "word";
        if (state.settings.highlightVocabulary) {
          if (inDict) cls += " known";
          if (studied) cls += " studied";
        }
        return `<span class="${cls}" data-word="${esc(key)}" data-raw="${esc(tok.text)}" data-si="${i}" data-ti="${ti}">${esc(tok.text)}</span>`;
      }).join("");

      /* Full-sentence transcription block (orange), stacked lines */
      const trLines = activeTr.map(idx => s.tr[idx]).filter(x => x != null && String(x).trim() !== "");
      const transLine = trLines.length ? `<div class="trans-block">${trLines.map(x => `<div class="trans-line">${esc(x)}</div>`).join("")}</div>` : "";
      const transTgt = state.settings.showTranslation ? `<div class="translation">${esc(s.tgt)}</div>` : "";

      return `
        <div class="phrase-card" data-idx="${i}">
          <div class="original-text">${originalHtml}</div>
          ${transLine}
          ${transTgt}
        </div>
      `;
    }).join("");

    container.innerHTML = html;
    if (container && prevTop) container.scrollTop = prevTop;
    container.classList.toggle("highlight-active", !!state.settings.highlightVocabulary);

    let downX = 0, downY = 0, downTime = 0;
    container.onpointerdown = (e) => {
      downX = e.clientX;
      downY = e.clientY;
      downTime = Date.now();
    };

    $$(".word", container).forEach(el => {
      el.addEventListener("click", (e) => {
        if (Date.now() - (window._sheetClosedAt || 0) < 350) {
          e.stopPropagation();
          return;
        }
        if (window.getSelection()?.toString().trim()) return;

        e.stopPropagation();
        const key = el.dataset.word;
        const raw = el.dataset.raw;
        const entry = this.wordMap.get(key);
        const hasContent = entry && (String(entry.translation || "").trim() || (entry.transcriptions || []).some(x => String(x || "").trim()));
        if (hasContent) {
          WordSheet.open(key, raw, this.text.src, this.text.tgt, parseInt(el.dataset.si, 10));
        } else {
          UnknownBar.show(el);
        }
      });
    });

    $$(".phrase-card", container).forEach(el => {
      el.addEventListener("click", (e) => {
        if (Date.now() - (window._sheetClosedAt || 0) < 350) return;
        if (e.target.closest(".word")) return;
        /* Tapping the text collapses the corner hub menu (the audio
           capsule stays visible while playback is running). */
        this.hubClose();
        if (window.getSelection()?.toString().trim()) return;
        this.jumpTo(parseInt(el.dataset.idx, 10));
      });
    });


    $$(".phrase-card", container).forEach(el => {
      el.addEventListener("click", (e) => {
        if (Date.now() - (window._sheetClosedAt || 0) < 350) return;
        if (e.target.closest(".word")) return;
        const moved = Math.hypot(e.clientX - downX, e.clientY - downY) > 6;
        const selText = window.getSelection()?.toString().trim();
        if (moved || selText || window.TextSelection?.isActive()) return;
        this.jumpTo(parseInt(el.dataset.idx, 10));
      });
    });
  
  },

  /* ============================================================
     Corner hub toolbar — #btn-highlight / #btn-translation live
     statically in the layer capsule; transcription buttons are
     rendered dynamically (one per root "tr" type: [ə], あ, Rō …).
     ============================================================ */
  renderToolbar() {
    const s = state.settings;
    const btnT = $("#btn-translation");
    if (btnT) { btnT.classList.toggle("active", s.showTranslation); btnT.title = t("show_translation"); }
    const btnH = $("#btn-highlight");
    if (btnH) { btnH.classList.toggle("active", s.highlightVocabulary); btnH.title = t("highlight_vocab"); }
    $("#reader-content")?.classList.toggle("highlight-active", s.highlightVocabulary);

    const wrap = $("#hub-tr-wrap");
    if (wrap) {
      const n = this.tr.length;
      if (!n) {
        wrap.innerHTML = ""; /* no transcription types in this text */
      } else {
        const active = this.trActiveIdx();
        wrap.innerHTML = this.tr.map((ty, i) => {
          const label = trTypeLabel(ty);
          const on = active.includes(i);
          /* Standard languages have a single [ə] button; multi-type
             texts (e.g. Japanese) get one button per type (あ, Rō). */
          const id = (i === 0 && n === 1) ? "btn-transcription" : `btn-tr-${i}`;
          const pressed = on ? "true" : "false";
          return `<button class="hub-btn tr-toggle ${on ? "active" : ""}" id="${id}" data-tr-idx="${i}" type="button" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${pressed}">${trTypeIcon(ty)}</button>`;
        }).join("");
      }
    }
  },

  async toggleTranslation() {
    await Settings.save("showTranslation", !state.settings.showTranslation);
    this.render(); this.renderToolbar();
  },

  /* Toggle a single transcription type (hub button per tr index). */
  async toggleTrIdx(i) {
    const n = this.tr.length;
    if (!n || !Number.isInteger(i) || i < 0 || i >= n) return;
    const cur = this.trActiveIdx();
    const next = cur.includes(i) ? cur.filter(x => x !== i) : [...cur, i];
    await Settings.save("trActive", next);
    this.render(); this.renderToolbar();
  },

  async toggleHighlight() {
    await Settings.save("highlightVocabulary", !state.settings.highlightVocabulary);
    this.render();
    this.renderToolbar();
  },

  highlightPhrase(idx) {
    $$(".phrase-card").forEach(el => el.classList.remove("active"));
    const el = $(`.phrase-card[data-idx="${idx}"]`);
    if (el) { el.classList.add("active"); el.scrollIntoView({ behavior: "smooth", block: "center" }); }
    this.activeIndex = idx;
    this.updateProgress();
  },

  highlightWord(charIndex) {
    $$(".word").forEach(el => el.classList.remove("speaking"));
    if (charIndex == null) return;
    const activeEl = $(`.phrase-card[data-idx="${this.activeIndex}"]`);
    if (!activeEl) return;
    const srcEl = activeEl.querySelector(".original-text"); if (!srcEl) return;
    let pos = 0;
    for (const w of srcEl.querySelectorAll(".word")) {
      const len = w.textContent.length;
      if (charIndex >= pos && charIndex < pos + len) { w.classList.add("speaking"); return; }
      pos += len;
    }
  },

  updateProgress() {
    if (!this.text || this.sentences.length === 0) return;
    const prog = (this.activeIndex + 1) / this.sentences.length;
    if (prog > (this.text.progress || 0)) {
      this.text.progress = prog;
      state.db.put("texts", this.text).then(() => Backup.snapshot("progress"));
    }
  },

  /* ============================================================
     Voiceover playback — robust play/pause state management.
     The button state is class-driven (SVG elements have no
     .hidden IDL property), errors reset the state cleanly and
     the "install a voice" dialog is throttled.
     ============================================================ */
  play() {
    if (this.playing) return;
    if (!this.sentences.length) return;
    if (!Speech.hasVoice(this.text.src)) { this.promptTTSInstall(this.text.src); return; }
    this.playing = true;
    this.updatePlayIcon();
    if (this.activeIndex < 0 || this.activeIndex >= this.sentences.length) this.activeIndex = 0;
    this.speakCurrent();
  },

  promptTTSInstall(langCode) {
    const now = Date.now();
    if (now - (this._ttsPromptTs || 0) < 15000) return; /* don't spam the dialog */
    this._ttsPromptTs = now;
    $("#modal-title").textContent = t("tts_management");
    $("#modal-body").innerHTML = `
      <p style="padding:8px 0 16px;line-height:1.5;">${esc(t("no_voice"))}</p>
      <p style="color:var(--text-2);font-size:13px;">${esc(t("tts_open_settings"))}:</p>
    `;
    $("#modal-footer").innerHTML = `<button class="btn btn-ghost" id="tts-close">${esc(t("cancel"))}</button><button class="btn btn-primary" id="tts-open">${esc(t("tts_open_settings"))}</button>`;
    UI.openModal();
    $("#tts-close").addEventListener("click", () => UI.closeModal());
    $("#tts-open").addEventListener("click", () => { TTS.openSystemSettings(); UI.closeModal(); });
  },

  speakCurrent() {
    if (!this.playing) return;
    if (this.activeIndex >= this.sentences.length) { this.playing = false; this.updatePlayIcon(); return; }
    this.highlightPhrase(this.activeIndex);
    const sent = this.sentences[this.activeIndex];
    if (!String(sent.src || "").trim()) {
      this.activeIndex++;
      this.speakCurrent();
      return;
    }
    Speech.speak(sent.src, this.text.src, {
      rate: this.rate,
      onBoundary: (e) => { if (e.name === "word") this.highlightWord(e.charIndex); },
      onEnd: () => {
        if (!this.playing) return;
        this.activeIndex++;
        if (this.activeIndex < this.sentences.length) this.speakCurrent();
        else { this.playing = false; this.updatePlayIcon(); $$(".word").forEach(el => el.classList.remove("speaking")); }
      },
      onError: (e) => {
        /* Cancellations we triggered ourselves (pause/jump) are not errors. */
        const err = String(e?.error || e?.name || "");
        if (err === "canceled" || err === "interrupted" || err === "InterruptedError" || err === "aborted") return;
        this.playing = false;
        this.updatePlayIcon();
        $$(".word").forEach(el => el.classList.remove("speaking"));
        this.promptTTSInstall(this.text.src);
      }
    });
  },

  pause() {
    this.playing = false; Speech.cancel(); this.updatePlayIcon();
    $$(".word").forEach(el => el.classList.remove("speaking"));
  },
  togglePlay() { if (this.playing) this.pause(); else this.play(); },
  jumpTo(idx) {
    if (idx < 0) idx = 0;
    if (idx >= this.sentences.length) idx = this.sentences.length - 1;
    const wasPlaying = this.playing;
    this.pause();
    this.activeIndex = idx;
    this.highlightPhrase(idx);
    if (wasPlaying) { this.playing = true; this.updatePlayIcon(); this.speakCurrent(); }
  },
  prev() { this.jumpTo(this.activeIndex - 1); },
  next() { this.jumpTo(this.activeIndex + 1); },

  updatePlayIcon() {
    const play = $("#icon-play"), pause = $("#icon-pause"), btn = $("#btn-play");
    /* SVG elements have no `hidden` IDL property — toggle the
       attribute so the [hidden] CSS rule applies. */
    if (play) play.toggleAttribute("hidden", this.playing);
    if (pause) pause.toggleAttribute("hidden", !this.playing);
    if (btn) {
      btn.setAttribute("aria-label", this.playing ? "Pause" : "Play");
      btn.setAttribute("aria-pressed", this.playing ? "true" : "false");
    }
    /* The audio capsule stays expanded while playing, even when
       the hub menu itself is dismissed. */
    $("#corner-hub")?.classList.toggle("playing", this.playing);
  },

  updateSpeedBtn() { const btn = $("#speed-btn"); if (btn) btn.textContent = this.rate.toFixed(1) + "x"; },
  cycleSpeed() {
    const speeds = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];
    let idx = speeds.findIndex(s => Math.abs(s - this.rate) < 0.01);
    if (idx === -1) idx = 2;
    idx = (idx + 1) % speeds.length;
    this.setRate(speeds[idx]);
  },
  setRate(r) {
    this.rate = parseFloat(r);
    Settings.save("speed", this.rate);
    this.updateSpeedBtn();
    if (this.playing) { Speech.cancel(); setTimeout(() => this.speakCurrent(), 60); }
  },

  /* Download the current text in the app's native JSON format. */
  exportJson() {
    if (!this.text) return;
    Library.exportTextJson(this.text);
  }
};

/* ---------- Transcription-type hub icon glyphs ----------
   [ə] for standard languages, あ for kana, Rō for romaji… — text
   glyphs inside inline SVG, colored via currentColor. */
function trTypeIcon(ty) {
  const k = String(ty || "").trim().toLowerCase();
  let glyph = "[ə]", size = 9.5;
  if (k === "kana") { glyph = "あ"; size = 14; }
  else if (k === "romaji" || k === "romaja") { glyph = "Rō"; size = 11; }
  else if (k === "pinyin") { glyph = "pīn"; size = 10; }
  return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><text x="12" y="16.5" text-anchor="middle" font-size="${size}" fill="currentColor" stroke="none" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif">${glyph}</text></svg>`;
}

/* ============================================================
   SELECTION POPUP
   ============================================================ */
const TextSelection = {
  _active: false,
  show(x, y) {
    const sel = window.getSelection(); const text = sel.toString().trim(); if (!text) return;
    const popup = $("#sel-popup"); if (!popup) return;
    popup.hidden = false;
    const rect = popup.getBoundingClientRect(); const pad = 12;
    let left = x - rect.width / 2; let top = y - rect.height - 12;
    if (left < pad) left = pad;
    if (left + rect.width > window.innerWidth - pad) left = window.innerWidth - rect.width - pad;
    if (top < pad) top = y + 20;
    popup.style.left = left + "px"; popup.style.top = top + "px";
    popup._selection = text; this._active = true;
    $$(".sel-btn", popup).forEach(btn => { btn.onclick = (e) => { e.stopPropagation(); this.handle(btn.dataset.act, text); }; });
  },
  hide() { const p = $("#sel-popup"); if (p) p.hidden = true; this._active = false; },
  isActive() { return this._active; },
  handle(action, text) {
    if (action === "copy") { navigator.clipboard?.writeText(text).then(() => toast(t("copied"))); }
    else if (action === "share") { if (navigator.share) navigator.share({ text }).catch(() => {}); else { navigator.clipboard?.writeText(text); toast(t("copied")); } }
    else if (action === "lookup") {
      const src = Reader.text?.src || "en"; const tgt = Reader.text?.tgt || "ru";
      DictLinks.openApp(text, src, tgt);
    } else if (action === "add") {
      const key = text.toLowerCase().trim();
      const entry = Reader.wordMap.get(key);
      if (!entry || !String(entry.translation || "").trim()) {
        const si = Reader.sentences.findIndex(s => s.src.toLowerCase().includes(key));
        NewWord.open(text, si);
      } else {
        this.addToStudy(text);
      }
    }
    this.hide(); window.getSelection()?.removeAllRanges();
  },
  async addToStudy(text) {
    if (!Reader.text) { toast("No active reader"); return; }
    const key = text.toLowerCase().trim();
    const entry = Reader.wordMap.get(key);
    const existing = state.cards.find(c => c.word.toLowerCase() === key && c.src === Reader.text.src);
    if (existing) { toast(t("already_in_srs")); return; }
    const card = {
      id: uid(), textId: Reader.text.id, src: Reader.text.src, tgt: Reader.text.tgt, word: text,
      transcription: Reader.activeTrStrings(entry?.transcriptions).join(" / "),
      translation: entry?.translation || "",
      example: "", exampleTranslation: "",
      interval: 1, easeFactor: 2.5, repetitions: 0, nextReview: Date.now(),
      createdAt: Date.now(), addedVia: "reader"
    };
    for (let i = 0; i < Reader.sentences.length; i++) {
      if (Reader.sentences[i].src.toLowerCase().includes(key)) { card.example = Reader.sentences[i].src; card.exampleTranslation = Reader.sentences[i].tgt; break; }
    }
    await state.db.put("cards", card); state.cards.push(card);
    await Backup.snapshot("add-card", { force: true });
    toast(t("added_to_srs")); Reader.render();
  }
};
window.TextSelection = TextSelection;

let _selTimer = null;
document.addEventListener("selectionchange", () => {
  clearTimeout(_selTimer);
  _selTimer = setTimeout(() => {
    const sel = window.getSelection();
    const text = sel?.toString().trim();
    const container = $("#reader-content");
    if (!text || !sel.rangeCount || !container?.contains(sel.anchorNode)) {
      if (TextSelection.isActive()) TextSelection.hide();
      return;
    }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      UnknownBar.hide();
      TextSelection.show(rect.left + rect.width / 2, rect.top);
    }
  }, 180);
});

document.addEventListener("pointerdown", (e) => {
  if (!TextSelection.isActive()) return;
  if (e.target.closest("#sel-popup")) return;
  if (window.getSelection()?.toString().trim()) return;
  TextSelection.hide();
});

/* ============================================================
   FALLBACK MENU (kept for compatibility — external dictionary
   actions are now also available from the word sheet)
   ============================================================ */
const FallbackMenu = {
  _word: "", _lang: "", _tgt: "",
  open(word, langCode, tgtCode) {
    this._word = word; this._lang = langCode; this._tgt = tgtCode;
    $("#fallback-word").textContent = word;
    $("#fallback-hint").textContent = t("fallback_no_data");
    $("#fallback-menu-backdrop").hidden = false;
    const menu = $("#fallback-menu");
    menu.hidden = false; menu.setAttribute("aria-hidden", "false");
  },
  close() {
    $("#fallback-menu-backdrop").hidden = true;
    const menu = $("#fallback-menu");
    menu.hidden = true; menu.setAttribute("aria-hidden", "true");
  },
  share() {
    const word = this._word;
    if (navigator.share) navigator.share({ text: word }).catch(() => {});
    else navigator.clipboard?.writeText(word).then(() => toast(t("copied")));
    this.close();
  },
  openDictApp() {
    DictLinks.openApp(this._word, this._lang, this._tgt);
    this.close();
  },
  openWebService() {
    DictLinks.openWeb(this._word, this._lang, this._tgt);
    this.close();
  }
};

/* ============================================================
   WORD SHEET — known words (present in the JSON dictionary).
   Shows the transcriptions that are currently active (same
   visibility settings as the main text) and the same external
   dictionary actions as the fallback menu.
   ============================================================ */
const WordSheet = {
  open(key, raw, langCode, tgtCode, sentenceIdx) {
    if (window._dismissingSheet) return;
    const entry = Reader.wordMap.get(key);
    const existing = state.cards.find(c => c.word.toLowerCase() === key && c.src === langCode);
    const trs = Reader.activeTrStrings(entry?.transcriptions);
    const body = $("#word-sheet-body");
    const ic = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0">${d}</svg>`;

    body.innerHTML = `
      <div class="word-head">
        <div class="word-title-wrap">
          <div class="word-title">${esc(raw)}</div>
          ${trs.length ? `<div class="word-transcription">${trs.map(x => `<div>${esc(x)}</div>`).join("")}</div>` : ""}
        </div>
        <button class="icon-btn" id="ws-speak" type="button" aria-label="Speak">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
        </button>
      </div>
      <div class="word-translation">${entry && String(entry.translation || "").trim() ? esc(entry.translation) : `<em style="color:var(--text-2)">${esc(t("enter_translation"))}</em><div class="field" style="margin-top:10px"><input id="ws-custom-trans" placeholder="${esc(t("enter_translation"))}" /></div>`}</div>
      <div class="word-external">
        <button class="btn btn-secondary" id="ws-dict-app" type="button" title="${esc(t("open_dictionary_app"))}">${ic('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>')}<span>${esc(t("open_dictionary_app"))}</span></button>
        <button class="btn btn-secondary" id="ws-web" type="button" title="${esc(t("open_online"))}">${ic('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>')}<span>${esc(t("open_online"))}</span></button>
        <button class="btn btn-ghost" id="ws-share" type="button" title="${esc(t("share"))}">${ic('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"/>')}<span>${esc(t("share"))}</span></button>
      </div>
      <div class="word-actions">
        ${existing ? `<span class="srs-badge">${ic('<polyline points="20 6 9 17 4 12"/>')}<span>${esc(t("already_in_srs"))}</span></span>` : `<button class="btn btn-primary" id="ws-add-srs" type="button">${ic('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>')}<span>${esc(t("add_to_srs"))}</span></button>`}
      </div>
    `;

    $("#ws-speak").addEventListener("click", () => {
      if (!Speech.hasVoice(langCode)) { Reader.promptTTSInstall(langCode); return; }
      Speech.speak(raw, langCode, { rate: 0.9 });
    });

    $("#ws-dict-app")?.addEventListener("click", () => { WordSheet.close(); DictLinks.openApp(raw, langCode, tgtCode); });
    $("#ws-web")?.addEventListener("click", () => { WordSheet.close(); DictLinks.openWeb(raw, langCode, tgtCode); });
    $("#ws-share")?.addEventListener("click", () => {
      if (navigator.share) navigator.share({ text: raw }).catch(() => {});
      else navigator.clipboard?.writeText(raw).then(() => toast(t("copied")));
    });

    const addBtn = $("#ws-add-srs");
    if (addBtn) {
      addBtn.addEventListener("click", async () => {
        const customInput = $("#ws-custom-trans");
        const translation = (entry && String(entry.translation || "").trim()) || customInput?.value?.trim() || "";
        if (!translation) { toast(t("enter_translation")); return; }
        const card = {
          id: uid(), textId: Reader.text?.id || null, src: langCode, tgt: tgtCode, word: raw,
          transcription: trs.join(" / "), translation,
          example: sentenceIdx != null ? Reader.sentences[sentenceIdx]?.src || "" : "",
          exampleTranslation: sentenceIdx != null ? Reader.sentences[sentenceIdx]?.tgt || "" : "",
          interval: 1, easeFactor: 2.5, repetitions: 0, nextReview: Date.now(),
          createdAt: Date.now(), addedVia: "reader"
        };
        await state.db.put("cards", card); state.cards.push(card);
        await Backup.snapshot("add-card", { force: true });
        toast(t("added_to_srs"));
        WordSheet.close(); Reader.render();
      });
    }
    $("#word-sheet-backdrop").hidden = false;
    $("#word-sheet").hidden = false;
    $("#word-sheet").setAttribute("aria-hidden", "false");
    try { $("#word-sheet").inert = false; } catch { /* older browsers */ }
  },
  close() {
    const sheet = $("#word-sheet");
    /* Blur the active descendant before hiding so aria-hidden
       never traps focus; restore focus to the reader afterwards. */
    if (sheet && sheet.contains(document.activeElement) && document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    $("#word-sheet-backdrop").hidden = true;
    sheet.hidden = true;
    sheet.setAttribute("aria-hidden", "true");
    try { sheet.inert = true; } catch { /* older browsers */ }
    window._sheetClosedAt = Date.now();
  }
};


/* ============================================================
   UNKNOWN WORD ACTION BAR (#uwBar)
   Shown next to a word that is absent from the JSON dictionary.
   Five actions: dictionary app, online service, share, add to
   dictionary (opens the New Word modal), copy.
   ============================================================ */

/* ============================================================
   UNKNOWN WORD SHEET (#uwBar)
   ============================================================ */
/* ============================================================
   UNKNOWN WORD BOTTOM SHEET (#uwBar)
   ============================================================ */
const UnknownBar = {
  _word: "", _raw: "", _si: -1, _visible: false,

  _ensureDOM() {
    let bd = document.getElementById("uw-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "uw-backdrop"; bd.hidden = true;
      bd.addEventListener("click", () => this.hide());
      document.body.appendChild(bd);
    }
    let bar = document.getElementById("uwBar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "uwBar"; bar.hidden = true; bar.setAttribute("aria-hidden", "true");
      document.body.appendChild(bar);
    }
    return { bd, bar };
  },

  show(anchorEl) {
    if (window._dismissingSheet) return; 
    const { bd, bar } = this._ensureDOM();
    const raw = anchorEl.dataset.raw || anchorEl.textContent || "";
    const cleaned = (typeof stripWordPunct === "function" ? stripWordPunct(raw) : raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")) || String(raw).trim();
    this._raw = raw;
    this._word = cleaned || raw;
    this._si = parseInt(anchorEl.dataset.si, 10);
    this._visible = true;

    const len = this._word.length;
    const sizeCls = len > 45 ? "uw-len-lg" : (len > 18 ? "uw-len-md" : "");
    const ic = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0">${d}</svg>`;

    bar.innerHTML = `
      <div class="uw-head">
        <div>
          <div class="uw-word ${sizeCls}">${esc(this._word)}</div>
          <div class="uw-sub">${esc(t("fallback_no_data"))}</div>
        </div>
        <div class="uw-head-actions">
          <button class="uw-ic-btn uw-btn" data-a="speak" type="button" aria-label="Speak">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
          </button>
          <button class="uw-ic-btn uw-btn" data-a="copy" type="button" title="${esc(t("copy"))}" aria-label="${esc(t("copy"))}">
            ${ic('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>')}
          </button>
        </div>
      </div>
      <div class="uw-grid">
        <button class="uw-btn" data-a="dict" type="button" title="${esc(t("open_dictionary_app"))}">${ic('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>')}<span>${esc(t("open_dictionary_app"))}</span></button>
        <button class="uw-btn" data-a="online" type="button" title="${esc(t("open_online"))}">${ic('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>')}<span>${esc(t("open_online"))}</span></button>
        <button class="uw-btn" data-a="share" type="button" title="${esc(t("share"))}">${ic('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"/>')}<span>${esc(t("share"))}</span></button>
      </div>
      <button class="uw-add-btn uw-btn" data-a="add" type="button">
        ${ic('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>')}
        <span>${esc(t("add_to_srs"))}</span>
      </button>
    `;

    const actions = {
      speak: () => {
        const lang = Reader.text?.src;
        if (!Speech.hasVoice(lang)) { Reader.promptTTSInstall(lang); return; }
        Speech.speak(this._word, lang, { rate: 0.9 });
      },
      dict: () => { DictLinks.openApp(this._word, Reader.text?.src, Reader.text?.tgt); this.hide(); },
      online: () => { DictLinks.openWeb(this._word, Reader.text?.src, Reader.text?.tgt); this.hide(); },
      share: () => {
        const w = this._word;
        if (navigator.share) navigator.share({ text: w }).catch(() => {});
        else navigator.clipboard?.writeText(w).then(() => toast(t("copied")));
        this.hide();
      },
      copy: () => {
        navigator.clipboard?.writeText(this._word).then(() => toast(t("copied")));
        this.hide();
      },
      add: () => { const si = this._si; const w = this._word; this.hide(); NewWord.open(w, si); }
    };

    $$(".uw-btn", bar).forEach(btn => {
      btn.addEventListener("click", (e) => { e.stopPropagation(); actions[btn.dataset.a]?.(); });
    });

    bd.hidden = false;
    bar.hidden = false;
    bar.setAttribute("aria-hidden", "false");
    try { bar.inert = false; } catch { /* older browsers */ }
  },

  hide() {
    const bar = document.getElementById("uwBar");
    const bd = document.getElementById("uw-backdrop");
    if (bar && bar.contains(document.activeElement) && document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    if (bd) bd.hidden = true;
    if (bar) {
      bar.hidden = true;
      bar.setAttribute("aria-hidden", "true");
      try { bar.inert = true; } catch { /* older browsers */ }
    }
    this._visible = false;
  },

  isVisible() { return !!this._visible; }
};




/* ============================================================
   NEW WORD MODAL (#uwBg)
   Saves an unknown word (with transcription / translation /
   context sentence + its translation) into the app dictionary
   storage (IndexedDB "cards"). The word immediately becomes
   known (highlighted in text) and appears in the Quiz tab.
   ============================================================ */

/* ============================================================
   NEW WORD MODAL (#uwBg)
   ============================================================ */
const NewWord = {
  _si: -1,

  _ensureDOM() {
    let bd = document.getElementById("uw-bg-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "uw-bg-backdrop"; bd.hidden = true;
      bd.addEventListener("click", () => this.close());
      document.body.appendChild(bd);
    }
    let modal = document.getElementById("uwBg");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "uwBg"; modal.hidden = true; modal.setAttribute("aria-hidden", "true");
      document.body.appendChild(modal);
    }
    return { bd, modal };
  },

  open(word, sentenceIdx) {
    if (!Reader.text) return;
    const { bd, modal } = this._ensureDOM();
    this._si = Number.isInteger(sentenceIdx) ? sentenceIdx : -1;
    const sent = Number.isInteger(sentenceIdx) && sentenceIdx >= 0 ? Reader.sentences[sentenceIdx] : null;
    const cleanWord = (typeof stripWordPunct === "function" ? stripWordPunct(word) : String(word || "").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")) || String(word || "").trim();

    modal.innerHTML = `
      <h3>${esc(t("add_to_dict") || "Add word")}</h3>
      <div class="nw-form">
        <div class="field">
          <label for="nwW">${esc(t("word") || "Word")}</label>
          <input id="nwW" type="text" />
        </div>
        <div class="field">
          <label for="nwTr">${esc(t("transcription") || "Transcription")}</label>
          <input id="nwTr" type="text" placeholder="['eksəmpl]" />
        </div>
        <div class="field">
          <label for="nwTl">${esc(t("translation") || "Translation")}</label>
          <input id="nwTl" type="text" placeholder="-" />
        </div>
        <div class="field">
          <label for="nwCtx">${esc(t("context_sentence") || "Context")}</label>
          <textarea id="nwCtx" rows="2"></textarea>
        </div>
        <div class="field">
          <label for="nwStl">${esc(t("sentence_translation") || "Sentence translation")}</label>
          <textarea id="nwStl" rows="2" placeholder="-"></textarea>
        </div>
      </div>
      <div class="nw-actions">
        <button class="btn btn-ghost" id="nwCancel" type="button">${esc(t("cancel"))}</button>
        <button class="btn btn-primary" id="nwSave" type="button">${esc(t("save"))}</button>
      </div>
    `;

    $("#nwW").value = cleanWord;
    $("#nwTr").value = "";
    $("#nwTl").value = "";
    $("#nwCtx").value = sent ? String(sent.src || "") : "";
    $("#nwStl").value = sent ? String(sent.tgt || "") : "";

    $("#nwSave").addEventListener("click", () => this.save());
    $("#nwCancel").addEventListener("click", () => this.close());

    bd.hidden = false;
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    try { modal.inert = false; } catch { /* older browsers */ }
    setTimeout(() => $("#nwTr")?.focus?.(), 50);
  },

  close() {
    const bd = document.getElementById("uw-bg-backdrop");
    const modal = document.getElementById("uwBg");
    if (modal && modal.contains(document.activeElement) && document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    if (bd) bd.hidden = true;
    if (modal) {
      modal.hidden = true;
      modal.setAttribute("aria-hidden", "true");
      try { modal.inert = true; } catch { /* older browsers */ }
    }
  },

  async save() {
    if (!Reader.text) { this.close(); return; }
    const word = String($("#nwW").value || "").trim();
    if (!word) { toast(t("missing_word")); return; }
    const transcription = String($("#nwTr").value || "").trim();
    const translation = String($("#nwTl").value || "").trim();
    const example = String($("#nwCtx").value || "").trim();
    const exampleTranslation = String($("#nwStl").value || "").trim();

    const existing = state.cards.find(c => c.word.toLowerCase() === word.toLowerCase() && c.src === Reader.text.src);
    if (existing) { toast(t("already_in_srs")); this.close(); return; }

    const card = {
      id: uid(), textId: Reader.text.id, src: Reader.text.src, tgt: Reader.text.tgt,
      word, transcription, translation, example, exampleTranslation,
      interval: 1, easeFactor: 2.5, repetitions: 0, nextReview: Date.now(),
      createdAt: Date.now(), addedVia: "reader"
    };
    await state.db.put("cards", card);
    state.cards.push(card);
    await Backup.snapshot("add-card", { force: true });
    toast(t("word_saved"));
    this.close();
    Reader.render();
  }
};

/* The base UI.closeModal (core.js) already blurs the active
   descendant, toggles aria-hidden + inert, restores focus to the
   trigger and hides #modal-backdrop. No extra wrapper needed. */

/* ============================================================
   TYPOGRAPHY BOTTOM SHEET (#type-sheet)
   Compact sheet over the lower part of the reading area.
   Contains ONLY typography controls: font family + alignment in
   one row, then a 2×2 grid of icon sliders (original size,
   translation size, line height, paragraph spacing) with live
   numeric readouts. Translation / transcription / highlight
   toggles live in the corner hub; JSON export lives in Library.
   ============================================================ */
const TypeSheet = {
  FONTS: [
    { value: "serif", label: "Georgia", family: "Georgia, 'Times New Roman', serif" },
    { value: "sans", label: "Sans-Serif", family: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
    { value: "mono", label: "Monospace", family: "'SF Mono', Menlo, Consolas, monospace" }
  ],

  open() {
    if (!Reader.text) return;
    this.render();
    Reader.hubClose();
    $("#type-sheet-backdrop").hidden = false;
    const sheet = $("#type-sheet");
    sheet.hidden = false;
    sheet.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => sheet.classList.add("in"));
  },

  close() {
    const sheet = $("#type-sheet");
    const backdrop = $("#type-sheet-backdrop");
    if (!sheet || sheet.hidden) return;
    sheet.classList.remove("in");
    if (backdrop) backdrop.hidden = true;
    setTimeout(() => { sheet.hidden = true; sheet.setAttribute("aria-hidden", "true"); }, 220);
  },

  render() {
    const s = state.settings;
    /* Font options render each name in its own typeface */
    const fontOptions = this.FONTS.map(f => ({
      value: f.value, label: f.label, bare: true,
      html: `<span class="cs-font" style="font-family:${esc(f.family)}">${esc(f.label)}</span>`
    }));
    const ic = {
      size: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><text x="12" y="16.5" text-anchor="middle" font-size="12" fill="currentColor" stroke="none" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif">Aa</text></svg>',
      trans: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><text x="12" y="16.5" text-anchor="middle" font-size="10" fill="currentColor" stroke="none" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif">\u6587A</text></svg>',
      line: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>',
      para: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><text x="12" y="17" text-anchor="middle" font-size="13" fill="currentColor" stroke="none" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif">\u00b6</text></svg>'
    };
    $("#ts-body").innerHTML = `
      <div class="ts-row">
        <div class="ts-font">${CustomDropdown.html("ts-font-select", fontOptions, s.fontFamily)}</div>
        <div class="ts-align">
          <button class="align-btn ${s.textAlign === "left" ? "selected" : ""}" data-talign="left" type="button" title="${esc(t("left"))}" aria-label="${esc(t("left"))}">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="17" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="17" y1="18" x2="3" y2="18"/></svg>
          </button>
          <button class="align-btn ${s.textAlign === "justify" ? "selected" : ""}" data-talign="justify" type="button" title="${esc(t("justify"))}" aria-label="${esc(t("justify"))}">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="21" y1="18" x2="3" y2="18"/></svg>
          </button>
          <button class="align-btn ${s.textAlign === "center" ? "selected" : ""}" data-talign="center" type="button" title="${esc(t("center"))}" aria-label="${esc(t("center"))}">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="10" x2="6" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="18" y1="18" x2="6" y2="18"/></svg>
          </button>
        </div>
      </div>
      <div class="ts-grid">
        <div class="ts-cell" title="${esc(t("original_text_size"))}">
          <span class="ts-ic">${ic.size}</span>
          <input type="range" min="14" max="32" step="1" value="${s.fontSize}" id="rsp-font-size" aria-label="${esc(t("original_text_size"))}" />
          <span class="ts-val" id="rsp-fs-val">${s.fontSize}px</span>
        </div>
        <div class="ts-cell" title="${esc(t("translation_size"))}">
          <span class="ts-ic">${ic.trans}</span>
          <input type="range" min="10" max="26" step="1" value="${s.translationFontSize || 15}" id="rsp-tl-font-size" aria-label="${esc(t("translation_size"))}" />
          <span class="ts-val" id="rsp-tls-val">${s.translationFontSize || 15}px</span>
        </div>
        <div class="ts-cell" title="${esc(t("line_spacing"))}">
          <span class="ts-ic">${ic.line}</span>
          <input type="range" min="1.2" max="2.4" step="0.1" value="${s.lineHeight}" id="rsp-line-height" aria-label="${esc(t("line_spacing"))}" />
          <span class="ts-val" id="rsp-lh-val">${s.lineHeight}</span>
        </div>
        <div class="ts-cell" title="${esc(t("para_spacing"))}">
          <span class="ts-ic">${ic.para}</span>
          <input type="range" min="8" max="48" step="2" value="${s.paraSpacing}" id="rsp-para-spacing" aria-label="${esc(t("para_spacing"))}" />
          <span class="ts-val" id="rsp-ps-val">${s.paraSpacing}px</span>
        </div>
      </div>`;
    this.bind();
  },

  bind() {
    const refresh = () => { if (Reader.text) Reader.render(); };
    CustomDropdown.bind("ts-font-select", async (v) => { await Settings.save("fontFamily", v); refresh(); });
    $$("[data-talign]").forEach(btn => {
      btn.addEventListener("click", async () => {
        await Settings.save("textAlign", btn.dataset.talign);
        $$("[data-talign]").forEach(b => b.classList.toggle("selected", b === btn));
        refresh();
      });
    });
    $("#rsp-font-size")?.addEventListener("input", async (e) => {
      const v = parseInt(e.target.value, 10);
      $("#rsp-fs-val").textContent = v + "px";
      await Settings.save("fontSize", v); refresh();
    });
    $("#rsp-tl-font-size")?.addEventListener("input", async (e) => {
      const v = parseInt(e.target.value, 10);
      $("#rsp-tls-val").textContent = v + "px";
      await Settings.save("translationFontSize", v); refresh();
    });
    $("#rsp-line-height")?.addEventListener("input", async (e) => {
      const v = parseFloat(e.target.value);
      $("#rsp-lh-val").textContent = v;
      await Settings.save("lineHeight", v); refresh();
    });
    $("#rsp-para-spacing")?.addEventListener("input", async (e) => {
      const v = parseInt(e.target.value, 10);
      $("#rsp-ps-val").textContent = v + "px";
      await Settings.save("paraSpacing", v); refresh();
    });
  }
};

/* ============================================================
   IMPORT WIZARD (#fab-add)
   ============================================================ */
const ImportWizard = {
  draft: null,
  _file: null,
  _srcSel: null, _tgtSel: null, _created: null,

  openAddText() {
    this.draft = null; this._file = null; this._created = null;
    $("#modal-title").textContent = t("add_text");
    $("#modal-body").innerHTML = `
      <p class="import-choose-hint">${esc(t("import_choose"))}</p>
      <div class="import-choose">
        <button class="import-option" id="opt-json" type="button">
          <span class="import-option-icon">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          </span>
          <span class="import-option-text">
            <span class="io-title">${esc(t("import_ready_json"))}</span>
            <span class="io-sub">.json — { src, tgt, tr, s, w }</span>
          </span>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--text-3);flex:0 0 auto;"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
        <button class="import-option" id="opt-txt" type="button">
          <span class="import-option-icon">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
          </span>
          <span class="import-option-text">
            <span class="io-title">${esc(t("import_txt_file"))}</span>
            <span class="io-sub">.txt → ${esc(t("download_template"))}</span>
          </span>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--text-3);flex:0 0 auto;"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
      </div>`;
    $("#modal-footer").innerHTML = `<button class="btn btn-ghost" id="iw-cancel" type="button">${esc(t("cancel"))}</button>`;
    UI.openModal();
    $("#iw-cancel").addEventListener("click", () => UI.closeModal());
    $("#opt-json").addEventListener("click", () => this.pickJson());
    $("#opt-txt").addEventListener("click", () => this.stepFile());
  },

  pickJson() {
    const input = document.createElement("input");
    input.type = "file"; input.accept = ".json,application/json";
    input.onchange = async () => {
      const file = input.files?.[0]; if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        const title = String(data.title || file.name.replace(/\.[^.]+$/, "") || "").slice(0, 60);
        const text = await Library.addTextFromJSON(data, title);
        UI.closeModal();
        toast(t("text_saved"));
        Reader.open(text.id);
      } catch (err) { toast(t("invalid_file") + ": " + err.message); }
    };
    input.click();
  },

  stepFile() {
    this.draft = null; this._file = null;
    $("#modal-title").textContent = t("import_txt_file");
    $("#modal-body").innerHTML = `
      <div class="import-step">
        <button class="file-pick" id="iw-pick" type="button">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:0 0 auto;color:var(--accent-color)"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
          <span id="iw-pick-label">${esc(t("select_txt"))}</span>
        </button>
        <div class="field"><label>${esc(t("src_lang"))}</label><div id="iw-src"></div></div>
        <div class="field"><label>${esc(t("tgt_lang"))}</label><div id="iw-tgt"></div></div>
      </div>`;
    $("#modal-footer").innerHTML = `
      <button class="btn btn-ghost" id="iw-back" type="button">${esc(t("back"))}</button>
      <button class="btn btn-primary" id="iw-next" type="button" disabled>${esc(t("next"))}</button>`;

    const langOptions = () => sortedTextLanguages().map(l => ({ value: l.code, label: l.label, sub: l.name, flag: l.code }));
    this._srcSel = new SearchSelect({ mode: "single", placeholder: "English", searchPlaceholder: t("search"), options: langOptions() });
    const native = String(state.settings.nativeLang || "").split("-")[0];
    const uiLang = String(state.settings.uiLang || "en").split("-")[0];
    const tgtDefault = TEXT_LANG_SET.has(native) ? native : (TEXT_LANG_SET.has(uiLang) && uiLang !== "en" ? uiLang : "en");
    this._tgtSel = new SearchSelect({ mode: "single", placeholder: "English", searchPlaceholder: t("search"), options: langOptions() });
    this._srcSel.setValue("en");
    this._tgtSel.setValue(tgtDefault);
    $("#iw-src").appendChild(this._srcSel.el);
    $("#iw-tgt").appendChild(this._tgtSel.el);

    $("#iw-pick").addEventListener("click", () => {
      const input = document.createElement("input");
      input.type = "file"; input.accept = ".txt,text/plain";
      input.onchange = async () => {
        const file = input.files?.[0]; if (!file) return;
        this._file = file;
        $("#iw-pick-label").textContent = file.name;
        try {
          const text = await file.text();
          let detected = detectLang(text);
          if (!TEXT_LANG_SET.has(detected)) detected = "en";
          this._srcSel.setValue(detected);
        } catch {}
        $("#iw-next").disabled = false;
      };
      input.click();
    });
    $("#iw-back").addEventListener("click", () => this.openAddText());
    $("#iw-next").addEventListener("click", async () => {
      if (!this._file) return;
      try {
        const text = await this._file.text();
        const src = this._srcSel.value || "en";
        const tgt = this._tgtSel.value || "en";
        const parsed = this.parseTxt(text, src);
        if (!parsed.sentences.length) { toast(t("parse_error")); return; }
        this.draft = { name: String(this._file.name.replace(/\.[^.]+$/, "") || "Text").slice(0, 60), src, tgt, sentences: parsed.sentences, words: parsed.words };
        this.stepTranslate();
      } catch (err) { toast(t("parse_error") + ": " + err.message); }
    });
  },


  parseTxt(text, src) {
    const raw = [];
    for (const para of String(text || "").split(/\n+/)) {
      const p = para.trim(); if (!p) continue;
      for (const sent of splitSentences(p, src)) {
        raw.push({ text: sent, words: tokenize(sent, src).filter(x => x.isWord).map(x => x.text) });
      }
    }
    const sentences = raw.slice(0, 2000);
    const seen = new Set(); const words = [];
    for (const s of sentences) {
      for (const w of s.words) {
        const k = w.toLowerCase();
        if (!seen.has(k)) { seen.add(k); words.push(w); }
      }
    }
    return { sentences, words };
  },

  templateRows() {
    return this.draft.sentences.map(s => [s.text, ...s.words]);
  },

  downloadTemplate(kind) {
    if (!this.draft) return;
    const rows = this.templateRows();
    const base = (this.draft.name || "text").replace(/[^\w\-]+/g, "_").slice(0, 40) || "text";
    if (kind === "csv") {
      downloadBlob(new Blob([SheetIO.toCsvText(rows)], { type: "text/csv;charset=utf-8" }), base + "-template.csv");
    } else {
      downloadBlob(SheetIO.rowsToXlsxBlob(rows), base + "-template.xlsx");
    }
  },

  stepTranslate() {
    const d = this.draft;
    $("#modal-title").textContent = t("import_txt_file");
    $("#modal-body").innerHTML = `
      <div class="import-step">
        <div class="import-summary">
          <strong>${esc(d.name)}</strong>
          <span>${esc(t("parsed_info").replace("{s}", d.sentences.length).replace("{w}", d.words.length))}</span>
          <span>${esc(langName(d.src))} → ${esc(langName(d.tgt))}</span>
        </div>
        <div class="import-dl">
          <button class="btn btn-primary" id="iw-xlsx" type="button">${esc(t("download_template"))}</button>
          <button class="btn btn-secondary" id="iw-csv" type="button">${esc(t("download_csv"))}</button>
        </div>
        <p class="import-hint">${esc(t("template_hint"))}</p>
        <button class="btn btn-primary import-upload" id="iw-upload" type="button">${esc(t("upload_translated"))}</button>
        <p class="import-hint">${esc(t("upload_hint"))}</p>
      </div>`;
    $("#modal-footer").innerHTML = `<button class="btn btn-ghost" id="iw-back" type="button">${esc(t("back"))}</button>`;
    $("#iw-xlsx").addEventListener("click", () => this.downloadTemplate("xlsx"));
    $("#iw-csv").addEventListener("click", () => this.downloadTemplate("csv"));
    $("#iw-back").addEventListener("click", () => this.stepFile());
    $("#iw-upload").addEventListener("click", () => {
      const input = document.createElement("input");
      input.type = "file"; input.accept = ".xlsx,.xlsm,.csv,.tsv";
      input.onchange = () => this.handleTranslated(input.files?.[0]);
      input.click();
    });
  },

  async handleTranslated(file) {
    if (!file || !this.draft) return;
    let rows;
    try { rows = await SheetIO.parseSheetFile(file); }
    catch (err) { toast(t("parse_error") + " (" + err.message + ")"); return; }

    while (rows.length && rows[rows.length - 1].every(c => !String(c || "").trim())) rows.pop();

    const d = this.draft;
    if (rows.length !== d.sentences.length) { toast(t("structure_mismatch")); return; }

    const wordTrans = new Map();
    const sentenceTrans = [];
    rows.forEach((row, i) => {
      sentenceTrans.push(String(row[0] ?? "").trim());
      const words = d.sentences[i].words;
      for (let j = 0; j < words.length; j++) {
        const cell = String(row[j + 1] ?? "").trim();
        if (cell) {
          const k = words[j].toLowerCase();
          if (!wordTrans.has(k)) wordTrans.set(k, cell);
        }
      }
    });

    const json = {
      src: d.src, tgt: d.tgt, tr: [],
      s: d.sentences.map((x, i) => [x.text, [], sentenceTrans[i] || ""]),
      w: d.words.map(word => [word, [], wordTrans.get(word.toLowerCase()) || ""])
    };

    let text;
    try { text = await Library.addTextFromJSON(json, d.name); }
    catch (err) { toast(t("invalid_file") + ": " + err.message); return; }

    this._created = text;
    Reader.open(text.id);
    this.stepDone();
  },

  stepDone() {
    const d = this.draft;
    $("#modal-title").textContent = t("import_txt_file");
    $("#modal-body").innerHTML = `
      <div class="import-step import-done">
        <svg class="done-icon" viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="8 12.5 11 15.5 16 9.5"/></svg>
        <div class="done-title">${esc(t("text_ready"))}</div>
        <div class="import-summary">
          <strong>${esc(d.name)}</strong>
          <span>${esc(t("parsed_info").replace("{s}", d.sentences.length).replace("{w}", d.words.length))}</span>
        </div>
      </div>`;
    $("#modal-footer").innerHTML = `
      <button class="btn btn-secondary" id="iw-json" type="button">${esc(t("download_json"))}</button>
      <button class="btn btn-primary" id="iw-read" type="button">${esc(t("read_now"))}</button>`;
    $("#iw-json").addEventListener("click", () => Reader.exportJson());
    $("#iw-read").addEventListener("click", () => UI.closeModal());
  }
};

/* ============================================================
   ЕДИНЫЙ КОНТРОЛЛЕР ЗАКРЫТИЯ ВСЕХ ШТОРОК
   ============================================================ */
(function setupSheetDismiss() {
  window._dismissingSheet = false;

  const isSheetOpen = () => {
    const ws = document.getElementById("word-sheet");
    const uw = document.getElementById("uwBar");
    const wsOpen = !!(ws && !ws.hidden);
    const uwOpen = !!(uw && !uw.hidden) || (typeof UnknownBar !== "undefined" && UnknownBar.isVisible());
    return wsOpen || uwOpen;
  };

  const closeAll = () => {
    window._dismissingSheet = true;
    window._sheetClosedAt = Date.now();
    WordSheet.close();
    if (typeof UnknownBar !== "undefined") UnknownBar.hide();
    window.getSelection()?.removeAllRanges();
  };

  document.addEventListener("pointerdown", (e) => {
    if (!isSheetOpen()) {
      window._dismissingSheet = false;
      return;
    }

    if (e.target?.closest?.("#word-sheet, #uwBar, #uwBg, #modal")) {
      window._dismissingSheet = false;
      return;
    }

    e.preventDefault();
    e.stopImmediatePropagation();
    closeAll();
  }, true);

  document.addEventListener("click", (e) => {
    if (window._dismissingSheet || Date.now() - (window._sheetClosedAt || 0) < 400) {
      if (!e.target?.closest?.("#word-sheet, #uwBar, #uwBg, #modal")) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      setTimeout(() => { window._dismissingSheet = false; }, 50);
    }
  }, true);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (typeof NewWord !== "undefined") NewWord.close();
      closeAll();
      window._dismissingSheet = false;
    }
  });
})();


/* ============================================================
   CHAR DRAG SELECTION — ВЫДЕЛЕНИЕ СЛОВ И ЧАСТЕЙ СЛОВ В .original-text
   ============================================================ */
(function enableCharDragSelection() {
  const oldPopup = document.getElementById("sel-popup");
  if (oldPopup) oldPopup.remove();
  if (window.TextSelection) {
    TextSelection.show = () => {};
    TextSelection.hide = () => {};
    TextSelection.isActive = () => false;
  }

  const getCaretInOriginal = (x, y, activeBlock) => {
    let range = null;
    if (document.caretRangeFromPoint) {
      range = document.caretRangeFromPoint(x, y);
    } else if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(x, y);
      if (p) {
        range = document.createRange();
        range.setStart(p.offsetNode, p.offset);
        range.collapse(true);
      }
    }
    if (!range) return null;

    const node = range.startContainer.nodeType === 3 ? range.startContainer.parentElement : range.startContainer;
    const block = node?.closest?.("#reader-content .original-text");
    if (!block || (activeBlock && block !== activeBlock)) return null;
    return range;
  };

  let startCaret = null;
  let activeBlock = null;
  let dragging = false;
  let touchHoldTimer = null;
  let startX = 0, startY = 0;

  // Блокируем скролл страницы на телефоне, когда началось выделение
  document.addEventListener("touchmove", (e) => {
    if (dragging) e.preventDefault();
  }, { capture: true, passive: false });

  document.addEventListener("pointerdown", (e) => {
    // Если жест только что закрыл шторку — не начинаем выделение
    if (window._dismissingSheet) return;

    const block = e.target?.closest?.("#reader-content .original-text");
    if (!block) return;

    const caret = getCaretInOriginal(e.clientX, e.clientY, block);
    if (!caret) return;

    activeBlock = block;
    startCaret = caret;
    startX = e.clientX;
    startY = e.clientY;
    dragging = false;

    if (e.pointerType === "touch") {
      clearTimeout(touchHoldTimer);
      touchHoldTimer = setTimeout(() => {
        if (!startCaret) return;
        dragging = true;
        navigator.vibrate?.(15);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(startCaret);
      }, 280);
    }
  }, true);

  document.addEventListener("pointermove", (e) => {
    if (!startCaret || !activeBlock) return;
    const dist = Math.hypot(e.clientX - startX, e.clientY - startY);

    if (e.pointerType === "touch" && !dragging) {
      if (dist > 10) { clearTimeout(touchHoldTimer); startCaret = null; activeBlock = null; }
      return;
    }

    if (e.pointerType === "mouse" && !dragging && dist > 3) {
      dragging = true;
    }

    if (dragging) {
      e.preventDefault();
      e.stopImmediatePropagation();

      const rect = activeBlock.getBoundingClientRect();
      const clampedY = Math.max(rect.top + 2, Math.min(e.clientY, rect.bottom - 2));
      const endCaret = getCaretInOriginal(e.clientX, clampedY, activeBlock);
      if (!endCaret) return;

      const range = document.createRange();
      const cmp = startCaret.startContainer.compareDocumentPosition(endCaret.startContainer);
      const isForward = cmp === 0
        ? startCaret.startOffset <= endCaret.startOffset
        : !!(cmp & Node.DOCUMENT_POSITION_FOLLOWING);

      if (isForward) {
        range.setStart(startCaret.startContainer, startCaret.startOffset);
        range.setEnd(endCaret.startContainer, endCaret.startOffset);
      } else {
        range.setStart(endCaret.startContainer, endCaret.startOffset);
        range.setEnd(startCaret.startContainer, startCaret.startOffset);
      }

      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }, { capture: true, passive: false });

  const finishDrag = (e) => {
    clearTimeout(touchHoldTimer);
    if (dragging) {
      e.stopImmediatePropagation();
      window._dismissingSheet = true;
      window._sheetClosedAt = Date.now();
      setTimeout(() => { window._dismissingSheet = false; }, 100);

      const text = window.getSelection()?.toString().trim();
      if (text) {
        const si = activeBlock?.closest?.(".phrase-card")?.dataset?.idx ?? "-1";
        WordSheet.close();
        // Временно разрешаем показ UnknownBar для выделенного фрагмента
        window._dismissingSheet = false;
        UnknownBar.show({ dataset: { raw: text, si: String(si) }, textContent: text });
      }
    }
    dragging = false;
    startCaret = null;
    activeBlock = null;
  };

  document.addEventListener("pointerup", finishDrag, true);
  document.addEventListener("pointercancel", finishDrag, true);
})();
