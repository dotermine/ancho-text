/* ============================================================
   AnchoText v4.3 — i18n extension module
   Appends the new UI keys introduced in v4.3 (Study material,
   quiz bottom sheet, New Word modal, transcription labels,
   Native language) to the base I18N dictionaries from i18n.js,
   and adds a plural helper ("N texts" / "N words").
   Loaded directly AFTER js/i18n.js, BEFORE all other modules.
   ============================================================ */

(function extendI18N() {
  const EXTRA = {
    en: {
      study_material: "Study material",
      search_texts_words: "Search texts or words...",
      start_practice: "Start practice ({n})",
      new_word: "New word",
      transcription: "Transcription",
      translation: "Translation",
      context_sentence: "Context (sentence)",
      dictionary: "Dictionary",
      add_to_dict: "Add to dictionary",
      off: "Off",
      native_language: "Native language",
      word_saved: "Word saved to study list",
      no_saved_words: "No saved words yet",
      other_words: "Other words"
    },
    ru: {
      study_material: "Учебный материал",
      search_texts_words: "Поиск текстов или слов…",
      start_practice: "Начать практику ({n})",
      new_word: "Новое слово",
      transcription: "Транскрипция",
      translation: "Перевод",
      context_sentence: "Контекст (предложение)",
      dictionary: "Словарь",
      add_to_dict: "Добавить в словарь",
      off: "Выкл.",
      native_language: "Родной язык",
      word_saved: "Слово сохранено в список изучения",
      no_saved_words: "Сохранённых слов пока нет",
      other_words: "Другие слова"
    },
    zh: {
      study_material: "学习材料",
      search_texts_words: "搜索文本或单词…",
      start_practice: "开始练习 ({n})",
      new_word: "新单词",
      transcription: "注音",
      translation: "翻译",
      context_sentence: "语境（句子）",
      dictionary: "词典",
      add_to_dict: "添加到词典",
      off: "关",
      native_language: "母语",
      word_saved: "单词已保存到学习列表",
      no_saved_words: "还没有保存的单词",
      other_words: "其他单词"
    },
    hi: {
      study_material: "अध्ययन सामग्री",
      search_texts_words: "टेक्स्ट या शब्द खोजें…",
      start_practice: "अभ्यास शुरू करें ({n})",
      new_word: "नया शब्द",
      transcription: "लिप्यंतरण",
      translation: "अनुवाद",
      context_sentence: "संदर्भ (वाक्य)",
      dictionary: "शब्दकोश",
      add_to_dict: "शब्दकोश में जोड़ें",
      off: "बंद",
      native_language: "मूल भाषा",
      word_saved: "शब्द अध्ययन सूची में सहेजा गया",
      no_saved_words: "अभी तक कोई शब्द सहेजा नहीं गया",
      other_words: "अन्य शब्द"
    },
    es: {
      study_material: "Material de estudio",
      search_texts_words: "Buscar textos o palabras…",
      start_practice: "Comenzar práctica ({n})",
      new_word: "Palabra nueva",
      transcription: "Transcripción",
      translation: "Traducción",
      context_sentence: "Contexto (frase)",
      dictionary: "Diccionario",
      add_to_dict: "Añadir al diccionario",
      off: "Desactivado",
      native_language: "Idioma nativo",
      word_saved: "Palabra guardada en la lista de estudio",
      no_saved_words: "Aún no hay palabras guardadas",
      other_words: "Otras palabras"
    },
    ar: {
      study_material: "مادة الدراسة",
      search_texts_words: "ابحث في النصوص أو الكلمات…",
      start_practice: "ابدأ التدريب ({n})",
      new_word: "كلمة جديدة",
      transcription: "النَّسْخ الصوتي",
      translation: "الترجمة",
      context_sentence: "السياق (الجملة)",
      dictionary: "القاموس",
      add_to_dict: "أضف إلى القاموس",
      off: "إيقاف",
      native_language: "اللغة الأم",
      word_saved: "تم حفظ الكلمة في قائمة الدراسة",
      no_saved_words: "لا توجد كلمات محفوظة بعد",
      other_words: "كلمات أخرى"
    },
    fr: {
      study_material: "Support d'étude",
      search_texts_words: "Rechercher des textes ou des mots…",
      start_practice: "Commencer la pratique ({n})",
      new_word: "Nouveau mot",
      transcription: "Transcription",
      translation: "Traduction",
      context_sentence: "Contexte (phrase)",
      dictionary: "Dictionnaire",
      add_to_dict: "Ajouter au dictionnaire",
      off: "Désactivé",
      native_language: "Langue maternelle",
      word_saved: "Mot enregistré dans la liste d'étude",
      no_saved_words: "Aucun mot enregistré pour le moment",
      other_words: "Autres mots"
    },
    ja: {
      study_material: "学習素材",
      search_texts_words: "テキストや単語を検索…",
      start_practice: "練習を開始 ({n})",
      new_word: "新しい単語",
      transcription: "音訳",
      translation: "翻訳",
      context_sentence: "文脈（文）",
      dictionary: "辞書",
      add_to_dict: "辞書に追加",
      off: "オフ",
      native_language: "母国語",
      word_saved: "単語を学習リストに保存しました",
      no_saved_words: "保存済みの単語はまだありません",
      other_words: "その他の単語"
    },
    de: {
      study_material: "Lernmaterial",
      search_texts_words: "Texte oder Wörter suchen…",
      start_practice: "Übung starten ({n})",
      new_word: "Neues Wort",
      transcription: "Umschrift",
      translation: "Übersetzung",
      context_sentence: "Kontext (Satz)",
      dictionary: "Wörterbuch",
      add_to_dict: "Zum Wörterbuch hinzufügen",
      off: "Aus",
      native_language: "Muttersprache",
      word_saved: "Wort in die Lernliste gespeichert",
      no_saved_words: "Noch keine gespeicherten Wörter",
      other_words: "Weitere Wörter"
    }
  };

  Object.keys(EXTRA).forEach((lang) => {
    if (typeof I18N[lang] === "object" && I18N[lang] !== null) Object.assign(I18N[lang], EXTRA[lang]);
    else I18N[lang] = EXTRA[lang];
  });

  /* ---------- Plural labels: "1 text / 2 texts", "5 слов" ----------
     Uses Intl.PluralRules for the active UI language and falls back
     to English forms when a language has no entry here. */
  const PLURAL_FORMS = {
    en: {
      text: { one: "{n} text", other: "{n} texts" },
      word: { one: "{n} word", other: "{n} words" }
    },
    ru: {
      text: { one: "{n} текст", few: "{n} текста", many: "{n} текстов" },
      word: { one: "{n} слово", few: "{n} слова", many: "{n} слов" }
    },
    zh: {
      text: { other: "{n} 个文本" },
      word: { other: "{n} 个单词" }
    },
    hi: {
      text: { one: "{n} पाठ", other: "{n} पाठ" },
      word: { one: "{n} शब्द", other: "{n} शब्द" }
    },
    es: {
      text: { one: "{n} texto", many: "{n} textos", other: "{n} textos" },
      word: { one: "{n} palabra", many: "{n} palabras", other: "{n} palabras" }
    },
    ar: {
      text: { one: "{n} نص", other: "{n} نصوص" },
      word: { one: "{n} كلمة", other: "{n} كلمات" }
    },
    fr: {
      text: { one: "{n} texte", many: "{n} textes", other: "{n} textes" },
      word: { one: "{n} mot", many: "{n} mots", other: "{n} mots" }
    },
    ja: {
      text: { other: "{n} テキスト" },
      word: { other: "{n} 単語" }
    },
    de: {
      text: { one: "{n} Text", other: "{n} Texte" },
      word: { one: "{n} Wort", other: "{n} Wörter" }
    }
  };

  window.pluralLabel = function pluralLabel(kind, n) {
    const count = Number.isFinite(+n) ? Math.max(0, Math.trunc(+n)) : 0;
    const lang = (typeof state !== "undefined" && state?.settings?.uiLang) || "en";
    const forms = PLURAL_FORMS[lang] || PLURAL_FORMS.en;
    const f = forms[kind] || forms.word || PLURAL_FORMS.en.word;
    let cat = "other";
    try { cat = new Intl.PluralRules(lang).select(count); } catch { /* fall back to "other" */ }
    const tpl = f[cat] || f.other || f.many || f.one || "{n}";
    return String(tpl).replace("{n}", count);
  };
})();
