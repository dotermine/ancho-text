/* ============================================================
   AnchoText v4.2 — bootstrap & global event wiring
   The app is split into modules, loaded in this order:
     js/i18n.js    — localization dictionaries + t()/applyI18n()
     js/flags.js   — offline flag icons (Twemoji, CC-BY 4.0)
     js/core.js    — constants, state, DB, SM-2, Speech, Settings,
                     Backup, Nav, Modal, DictLinks, SearchSelect
     js/sheetio.js — offline XLSX/CSV generation & parsing
     js/library.js — Library tab
     js/read.js    — Read tab, Reader, word sheet, import wizard
     js/quiz.js    — Quiz tab (SRS loop)
     js/settings.js— Settings tab
   ============================================================ */

function wireGlobal() {
  $$(".tab").forEach(tab => tab.addEventListener("click", () => Nav.switch(tab.dataset.tab)));

  // Reader top bar
  $("#reader-close")?.addEventListener("click", () => Reader.close());
  $("#reader-settings-btn")?.addEventListener("click", () => {
    const p = $("#reader-settings-panel");
    if (p.hidden) ReaderSettings.open(); else ReaderSettings.close();
  });
  $("#rsp-close")?.addEventListener("click", () => ReaderSettings.close());

  // Player bar
  $("#btn-play")?.addEventListener("click", () => Reader.togglePlay());
  $("#btn-prev")?.addEventListener("click", () => Reader.prev());
  $("#btn-next")?.addEventListener("click", () => Reader.next());
  $("#speed-btn")?.addEventListener("click", () => Reader.cycleSpeed());

  // Toolbar toggles — the three tool buttons live in .text-toggles now
  $("#btn-translation")?.addEventListener("click", () => Reader.toggleTranslation());
  $("#btn-transcription")?.addEventListener("click", () => Reader.toggleTranscription());
  $("#btn-highlight")?.addEventListener("click", () => Reader.toggleHighlight());

  // FAB (+) — opens the import modal (Ready JSON / TXT file)
  $("#fab-add")?.addEventListener("click", () => ImportWizard.openAddText());

  // Fallback menu
  $("#fb-dict-app")?.addEventListener("click", () => FallbackMenu.openDictApp());
  $("#fb-web")?.addEventListener("click", () => FallbackMenu.openWebService());
  $("#fb-share")?.addEventListener("click", () => FallbackMenu.share());
  $("#fallback-menu-backdrop")?.addEventListener("click", () => FallbackMenu.close());

  // Word sheet backdrop
  $("#word-sheet-backdrop")?.addEventListener("click", () => WordSheet.close());

  // Modal backdrop
  $("#modal-backdrop")?.addEventListener("click", () => UI.closeModal());

  // Reader settings panel outside click
  document.addEventListener("click", (e) => {
    const p = $("#reader-settings-panel");
    if (!p || p.hidden) return;
    if (p.contains(e.target)) return;
    if (e.target.closest("#reader-settings-btn")) return;
    ReaderSettings.close();
  });
}

/* ---------- Boot ---------- */
(async function boot() {
  await state.db.open();
  await Settings.load();
  Speech.loadVoices();
  if (state.speech.synth && state.speech.synth.onvoiceschanged !== undefined) {
    state.speech.synth.onvoiceschanged = () => Speech.loadVoices();
  }
  state.cards = await state.db.getAll("cards");
  wireGlobal();
  Nav.switch("library");

  // PWA: register the service worker for full offline support
  if ("serviceWorker" in navigator &&
      (location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname))) {
    try { navigator.serviceWorker.register("./sw.js"); } catch { /* offline-first still works from cache */ }
  }
})();
