/* ============================================================
   AnchoText v6 — bootstrap & global event wiring
   The app is split into modules, loaded in this order:
     js/i18n.js    — localization dictionaries + t()/applyI18n()
     js/i18n-ext.js— extended keys + plural helper
     js/flags.js   — offline flag icons (Twemoji, CC-BY 4.0)
     js/core.js    — constants, state, DB, SM-2, Speech, Settings,
                     Backup, AppHistory, Nav, Modal, DictLinks,
                     SearchSelect, CustomDropdown, text↔card helpers
     js/sheetio.js — offline XLSX/CSV generation & parsing
     js/library.js — Library tab (catalog, sort/filter, word decks)
     js/read.js    — Read tab (direct-to-reader), Reader, corner
                     hub, typography sheet, word sheet, import
     js/quiz.js    — Quiz tab (SRS / loop sessions)
     js/settings.js— Settings tab
   ============================================================ */

function wireGlobal() {
  $$(".tab").forEach(tab => tab.addEventListener("click", () => Nav.switch(tab.dataset.tab)));

  /* Reader top bar — close returns to the Library tab */
  $("#reader-close")?.addEventListener("click", () => Reader.close());

  /* Floating corner hub */
  $("#hub-main-btn")?.addEventListener("click", () => Reader.hubToggle());
  $("#hub-typo-btn")?.addEventListener("click", () => { Reader.hubClose(); TypeSheet.open(); });
  $("#type-sheet-backdrop")?.addEventListener("click", () => TypeSheet.close());
  $("#ts-close")?.addEventListener("click", () => TypeSheet.close());

  /* Audio capsule */
  $("#btn-play")?.addEventListener("click", () => Reader.togglePlay());
  $("#btn-prev")?.addEventListener("click", () => Reader.prev());
  $("#btn-next")?.addEventListener("click", () => Reader.next());
  $("#speed-btn")?.addEventListener("click", () => Reader.cycleSpeed());

  /* Text layer capsule — translation / highlight / transcription
     (transcription buttons are rendered per text, so wire them
     through a delegated listener on the capsule). */
  $("#btn-translation")?.addEventListener("click", () => Reader.toggleTranslation());
  $("#btn-highlight")?.addEventListener("click", () => Reader.toggleHighlight());
  $("#hub-layer")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tr-idx]");
    if (b) Reader.toggleTrIdx(parseInt(b.dataset.trIdx, 10));
  });

  /* FAB (+) — opens the import modal (Ready JSON / TXT file).
     Importing lives exclusively in the Library tab. */
  $("#fab-add")?.addEventListener("click", () => ImportWizard.openAddText());

  /* Word sheet backdrop */
  $("#word-sheet-backdrop")?.addEventListener("click", () => WordSheet.close());

  /* Modal backdrop */
  $("#modal-backdrop")?.addEventListener("click", () => UI.closeModal());
}

/* ---------- Boot ---------- */
(async function boot() {
  /* Hardware/browser Back button: close overlays and return to the
     previous tab; leave the PWA only at the root screen. */
  AppHistory.init();

  await state.db.open();
  await Settings.load();
  Speech.loadVoices();
  if (state.speech.synth && state.speech.synth.onvoiceschanged !== undefined) {
    state.speech.synth.onvoiceschanged = () => Speech.loadVoices();
  }
  state.cards = await state.db.getAll("cards");
  wireGlobal();
  Nav.switch("library");

  /* PWA: register the service worker for full offline support.
     Registration errors (e.g. opened from file://) are non-fatal —
     the app itself still runs from the local files. */
  if ("serviceWorker" in navigator &&
      (location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname))) {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("Service worker registration failed:", err);
    });
  }
})();
