/* ============================================================
   AnchoText v4.3 вЂ” i18n extension module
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
      other_words: "Other words",
      training_mode: "Training mode",
      flashcards_mode: "Flashcards (Anki-style)",
      typed_mode: "Typed Answer (Anki-style)",
      typed_mode_short: "Typed",
      mixed_mode_hint: "Select both for a mixed session.",
      select_at_least_one_mode: "Select at least one mode",
      type_your_answer: "Type your answer",
      type_here: "Type here...",
      check: "Check",
      correct: "Correct",
      incorrect: "Incorrect",
      your_answer: "Your answer",
      correct_answer: "Correct answer",
      press_enter_to_check: "Press Enter or tap check",
      study_languages: "Study languages",
      add_study_language: "Add study language",
      edit_study_language: "Edit study language",
      select_language: "Select language...",
      no_study_langs: "No study languages yet",
      language: "Language",
      offline_dictionary: "Offline dictionary",
      upload_dictionary: "Upload dictionary",
      no_file: "No file",
      online_dictionary_url: "Online dictionary URL",
      external_app_uri: "External app URI",
      language_exists: "Language already added",
      original_text_size: "Original text size",
      transcription_size: "Transcription size",
      translation_size: "Translation size",
      highlight_short: "Highlight",
      right: "Right",
      preview_text_2: "Reading in context helps memory grow stronger every day.",
      preview_trans_2: "/?ri?d?? ?n ?k?ntekst helps ?mem?ri ?ro? ?str????r/",
      preview_tgt_2: "Reading in context helps memory become stronger every day."
    },
    ru: {
      study_material: "РЈС‡РµР±РЅС‹Р№ РјР°С‚РµСЂРёР°Р»",
      search_texts_words: "РџРѕРёСЃРє С‚РµРєСЃС‚РѕРІ РёР»Рё СЃР»РѕРІвЂ¦",
      start_practice: "РќР°С‡Р°С‚СЊ РїСЂР°РєС‚РёРєСѓ ({n})",
      new_word: "РќРѕРІРѕРµ СЃР»РѕРІРѕ",
      transcription: "РўСЂР°РЅСЃРєСЂРёРїС†РёСЏ",
      translation: "РџРµСЂРµРІРѕРґ",
      context_sentence: "РљРѕРЅС‚РµРєСЃС‚ (РїСЂРµРґР»РѕР¶РµРЅРёРµ)",
      dictionary: "РЎР»РѕРІР°СЂСЊ",
      add_to_dict: "Р”РѕР±Р°РІРёС‚СЊ РІ СЃР»РѕРІР°СЂСЊ",
      off: "Р’С‹РєР».",
      native_language: "Р РѕРґРЅРѕР№ СЏР·С‹Рє",
      word_saved: "РЎР»РѕРІРѕ СЃРѕС…СЂР°РЅРµРЅРѕ РІ СЃРїРёСЃРѕРє РёР·СѓС‡РµРЅРёСЏ",
      no_saved_words: "РЎРѕС…СЂР°РЅС‘РЅРЅС‹С… СЃР»РѕРІ РїРѕРєР° РЅРµС‚",
      other_words: "Р”СЂСѓРіРёРµ СЃР»РѕРІР°"
    },
    zh: {
      study_material: "е­¦д№ жќђж–™",
      search_texts_words: "жђњзґўж–‡жњ¬ж€–еЌ•иЇЌвЂ¦",
      start_practice: "ејЂе§‹з»ѓд№  ({n})",
      new_word: "ж–°еЌ•иЇЌ",
      transcription: "жіЁйџі",
      translation: "зї»иЇ‘",
      context_sentence: "иЇ­еўѓпј€еЏҐе­ђпј‰",
      dictionary: "иЇЌе…ё",
      add_to_dict: "ж·»еЉ е€°иЇЌе…ё",
      off: "е…і",
      native_language: "жЇЌиЇ­",
      word_saved: "еЌ•иЇЌе·Ідїќе­е€°е­¦д№ е€—иЎЁ",
      no_saved_words: "иїжІЎжњ‰дїќе­зљ„еЌ•иЇЌ",
      other_words: "е…¶д»–еЌ•иЇЌ"
    },
    hi: {
      study_material: "а¤…а¤§аҐЌа¤Їа¤Їа¤Ё а¤ёа¤ѕа¤®а¤—аҐЌа¤°аҐЂ",
      search_texts_words: "а¤џаҐ‡а¤•аҐЌа¤ёаҐЌа¤џ а¤Їа¤ѕ а¤¶а¤¬аҐЌа¤¦ а¤–аҐ‹а¤њаҐ‡а¤‚вЂ¦",
      start_practice: "а¤…а¤­аҐЌа¤Їа¤ѕа¤ё а¤¶аҐЃа¤°аҐ‚ а¤•а¤°аҐ‡а¤‚ ({n})",
      new_word: "а¤Ёа¤Їа¤ѕ а¤¶а¤¬аҐЌа¤¦",
      transcription: "а¤Іа¤їа¤ЄаҐЌа¤Їа¤‚а¤¤а¤°а¤Ј",
      translation: "а¤…а¤ЁаҐЃа¤µа¤ѕа¤¦",
      context_sentence: "а¤ёа¤‚а¤¦а¤°аҐЌа¤­ (а¤µа¤ѕа¤•аҐЌа¤Ї)",
      dictionary: "а¤¶а¤¬аҐЌа¤¦а¤•аҐ‹а¤¶",
      add_to_dict: "а¤¶а¤¬аҐЌа¤¦а¤•аҐ‹а¤¶ а¤®аҐ‡а¤‚ а¤њаҐ‹а¤Ўа¤јаҐ‡а¤‚",
      off: "а¤¬а¤‚а¤¦",
      native_language: "а¤®аҐ‚а¤І а¤­а¤ѕа¤·а¤ѕ",
      word_saved: "а¤¶а¤¬аҐЌа¤¦ а¤…а¤§аҐЌа¤Їа¤Їа¤Ё а¤ёаҐ‚а¤љаҐЂ а¤®аҐ‡а¤‚ а¤ёа¤№аҐ‡а¤ња¤ѕ а¤—а¤Їа¤ѕ",
      no_saved_words: "а¤…а¤­аҐЂ а¤¤а¤• а¤•аҐ‹а¤€ а¤¶а¤¬аҐЌа¤¦ а¤ёа¤№аҐ‡а¤ња¤ѕ а¤Ёа¤№аҐЂа¤‚ а¤—а¤Їа¤ѕ",
      other_words: "а¤…а¤ЁаҐЌа¤Ї а¤¶а¤¬аҐЌа¤¦"
    },
    es: {
      study_material: "Material de estudio",
      search_texts_words: "Buscar textos o palabrasвЂ¦",
      start_practice: "Comenzar prГЎctica ({n})",
      new_word: "Palabra nueva",
      transcription: "TranscripciГіn",
      translation: "TraducciГіn",
      context_sentence: "Contexto (frase)",
      dictionary: "Diccionario",
      add_to_dict: "AГ±adir al diccionario",
      off: "Desactivado",
      native_language: "Idioma nativo",
      word_saved: "Palabra guardada en la lista de estudio",
      no_saved_words: "AГєn no hay palabras guardadas",
      other_words: "Otras palabras"
    },
    ar: {
      study_material: "Щ…Ш§ШЇШ© Ш§Щ„ШЇШ±Ш§ШіШ©",
      search_texts_words: "Ш§ШЁШ­Ш« ЩЃЩЉ Ш§Щ„Щ†ШµЩ€Шµ ШЈЩ€ Ш§Щ„ЩѓЩ„Щ…Ш§ШЄвЂ¦",
      start_practice: "Ш§ШЁШЇШЈ Ш§Щ„ШЄШЇШ±ЩЉШЁ ({n})",
      new_word: "ЩѓЩ„Щ…Ш© Ш¬ШЇЩЉШЇШ©",
      transcription: "Ш§Щ„Щ†ЩЋЩ‘ШіЩ’Ш® Ш§Щ„ШµЩ€ШЄЩЉ",
      translation: "Ш§Щ„ШЄШ±Ш¬Щ…Ш©",
      context_sentence: "Ш§Щ„ШіЩЉШ§Щ‚ (Ш§Щ„Ш¬Щ…Щ„Ш©)",
      dictionary: "Ш§Щ„Щ‚Ш§Щ…Щ€Ші",
      add_to_dict: "ШЈШ¶ЩЃ ШҐЩ„Щ‰ Ш§Щ„Щ‚Ш§Щ…Щ€Ші",
      off: "ШҐЩЉЩ‚Ш§ЩЃ",
      native_language: "Ш§Щ„Щ„ШєШ© Ш§Щ„ШЈЩ…",
      word_saved: "ШЄЩ… Ш­ЩЃШё Ш§Щ„ЩѓЩ„Щ…Ш© ЩЃЩЉ Щ‚Ш§Ш¦Щ…Ш© Ш§Щ„ШЇШ±Ш§ШіШ©",
      no_saved_words: "Щ„Ш§ ШЄЩ€Ш¬ШЇ ЩѓЩ„Щ…Ш§ШЄ Щ…Ш­ЩЃЩ€ШёШ© ШЁШ№ШЇ",
      other_words: "ЩѓЩ„Щ…Ш§ШЄ ШЈШ®Ш±Щ‰"
    },
    fr: {
      study_material: "Support d'Г©tude",
      search_texts_words: "Rechercher des textes ou des motsвЂ¦",
      start_practice: "Commencer la pratique ({n})",
      new_word: "Nouveau mot",
      transcription: "Transcription",
      translation: "Traduction",
      context_sentence: "Contexte (phrase)",
      dictionary: "Dictionnaire",
      add_to_dict: "Ajouter au dictionnaire",
      off: "DГ©sactivГ©",
      native_language: "Langue maternelle",
      word_saved: "Mot enregistrГ© dans la liste d'Г©tude",
      no_saved_words: "Aucun mot enregistrГ© pour le moment",
      other_words: "Autres mots"
    },
    ja: {
      study_material: "е­¦зї’зґ жќђ",
      search_texts_words: "гѓ†г‚­г‚№гѓ€г‚„еЌиЄћг‚’ж¤њзґўвЂ¦",
      start_practice: "з·ґзї’г‚’й–‹е§‹ ({n})",
      new_word: "ж–°гЃ—гЃ„еЌиЄћ",
      transcription: "йџіиЁі",
      translation: "зї»иЁі",
      context_sentence: "ж–‡и„€пј€ж–‡пј‰",
      dictionary: "иѕћж›ё",
      add_to_dict: "иѕћж›ёгЃ«иїЅеЉ ",
      off: "г‚Єгѓ•",
      native_language: "жЇЌе›ЅиЄћ",
      word_saved: "еЌиЄћг‚’е­¦зї’гѓЄг‚№гѓ€гЃ«дїќе­гЃ—гЃѕгЃ—гЃџ",
      no_saved_words: "дїќе­жё€гЃїгЃ®еЌиЄћгЃЇгЃѕгЃ гЃ‚г‚ЉгЃѕгЃ›г‚“",
      other_words: "гЃќгЃ®д»–гЃ®еЌиЄћ"
    },
    de: {
      study_material: "Lernmaterial",
      search_texts_words: "Texte oder WГ¶rter suchenвЂ¦",
      start_practice: "Гњbung starten ({n})",
      new_word: "Neues Wort",
      transcription: "Umschrift",
      translation: "Гњbersetzung",
      context_sentence: "Kontext (Satz)",
      dictionary: "WГ¶rterbuch",
      add_to_dict: "Zum WГ¶rterbuch hinzufГјgen",
      off: "Aus",
      native_language: "Muttersprache",
      word_saved: "Wort in die Lernliste gespeichert",
      no_saved_words: "Noch keine gespeicherten WГ¶rter",
      other_words: "Weitere WГ¶rter"
    }
  };

  Object.keys(EXTRA).forEach((lang) => {
    if (typeof I18N[lang] === "object" && I18N[lang] !== null) Object.assign(I18N[lang], EXTRA[lang]);
    else I18N[lang] = EXTRA[lang];
  });

  /* ---------- Plural labels: "1 text / 2 texts", "5 СЃР»РѕРІ" ----------
     Uses Intl.PluralRules for the active UI language and falls back
     to English forms when a language has no entry here. */
  const PLURAL_FORMS = {
    en: {
      text: { one: "{n} text", other: "{n} texts" },
      word: { one: "{n} word", other: "{n} words" }
    },
    ru: {
      text: { one: "{n} С‚РµРєСЃС‚", few: "{n} С‚РµРєСЃС‚Р°", many: "{n} С‚РµРєСЃС‚РѕРІ" },
      word: { one: "{n} СЃР»РѕРІРѕ", few: "{n} СЃР»РѕРІР°", many: "{n} СЃР»РѕРІ" }
    },
    zh: {
      text: { other: "{n} дёЄж–‡жњ¬" },
      word: { other: "{n} дёЄеЌ•иЇЌ" }
    },
    hi: {
      text: { one: "{n} а¤Єа¤ѕа¤ ", other: "{n} а¤Єа¤ѕа¤ " },
      word: { one: "{n} а¤¶а¤¬аҐЌа¤¦", other: "{n} а¤¶а¤¬аҐЌа¤¦" }
    },
    es: {
      text: { one: "{n} texto", many: "{n} textos", other: "{n} textos" },
      word: { one: "{n} palabra", many: "{n} palabras", other: "{n} palabras" }
    },
    ar: {
      text: { one: "{n} Щ†Шµ", other: "{n} Щ†ШµЩ€Шµ" },
      word: { one: "{n} ЩѓЩ„Щ…Ш©", other: "{n} ЩѓЩ„Щ…Ш§ШЄ" }
    },
    fr: {
      text: { one: "{n} texte", many: "{n} textes", other: "{n} textes" },
      word: { one: "{n} mot", many: "{n} mots", other: "{n} mots" }
    },
    ja: {
      text: { other: "{n} гѓ†г‚­г‚№гѓ€" },
      word: { other: "{n} еЌиЄћ" }
    },
    de: {
      text: { one: "{n} Text", other: "{n} Texte" },
      word: { one: "{n} Wort", other: "{n} WГ¶rter" }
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
