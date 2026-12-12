/* ============================================================
   AnchoText v4.3 — Library tab module
   Grouped text list with language flag icons (offline Twemoji).
   v4.3: groups sorted alphabetically, texts persisted in the
   canonical multi-transcription JSON format (tr + arrays).
   ============================================================ */

const Library = {
  expanded: new Set(),

  async render() {
    const texts = await state.db.getAll("texts");
    state.texts = texts.sort((a, b) => b.createdAt - a.createdAt);
    const body = $("#library-list"); const empty = $("#library-empty");
    if (!state.texts.length) { body.innerHTML = ""; empty.hidden = false; return; }
    empty.hidden = true;

    const groups = new Map();
    state.texts.forEach(t => { const src = t.src || "unknown"; if (!groups.has(src)) groups.set(src, []); groups.get(src).push(t); });
    /* alphabetical language groups (by localized name) */
    const sortedGroups = [...groups.entries()].sort((a, b) =>
      langName(a[0]).localeCompare(langName(b[0]), state?.settings?.uiLang || "en", { sensitivity: "base" }));

    const html = [];
    for (const [src, items] of sortedGroups) {
      const isOpen = this.expanded.has(src);
      html.push(`
        <div class="lang-group ${isOpen ? "open" : ""}" data-lang="${esc(src)}">
          <div class="lang-header" data-lang-toggle="${esc(src)}">
            ${flagBadge(src)}
            <div class="lang-meta">
              <div class="lang-name">${esc(langName(src))}</div>
              <div class="lang-count">${items.length} text${items.length > 1 ? "s" : ""}</div>
            </div>
            <svg class="chevron" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
          </div>
          <div class="text-list">
            ${items.map(t => `
              <div class="text-item" data-text-id="${esc(t.id)}">
                <div class="text-item-meta">
                  <div class="text-item-title">${esc(t.title)}</div>
                  <div class="text-item-sub">${esc(langName(t.src))} → ${esc(langName(t.tgt))} · ${fmtDate(t.createdAt)}</div>
                </div>
                <div class="progress-bar"><div class="progress-fill" style="width:${Math.round((t.progress || 0) * 100)}%"></div></div>
                <button class="icon-btn-sm" data-delete-text="${esc(t.id)}" aria-label="Delete">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                </button>
              </div>
            `).join("")}
          </div>
        </div>
      `);
    }
    body.innerHTML = html.join("");

    $$("[data-lang-toggle]").forEach(el => {
      el.addEventListener("click", () => {
        const lang = el.dataset.langToggle;
        if (this.expanded.has(lang)) this.expanded.delete(lang); else this.expanded.add(lang);
        this.render();
      });
    });
    $$("[data-text-id]").forEach(el => {
      el.addEventListener("click", (e) => { if (e.target.closest("[data-delete-text]")) return; Reader.open(el.dataset.textId); });
    });
    $$("[data-delete-text]").forEach(el => {
      el.addEventListener("click", async (e) => {
        e.stopPropagation(); if (!confirm(t("delete_text"))) return;
        await state.db.delete("texts", el.dataset.deleteText);
        await Backup.snapshot("delete-text", { force: true });
        toast(t("text_deleted")); this.render();
      });
    });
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
      createdAt: Date.now(), progress: 0, lastOpened: 0
    };
    await state.db.put("texts", text);
    await Backup.snapshot("add-text", { force: true });
    return text;
  }
};
