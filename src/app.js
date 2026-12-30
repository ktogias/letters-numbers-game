/*
 * Presenter / projector user interface.
 *
 * One laptop drives the projector. The presenter (or a helper) uses the
 * buttons or keyboard shortcuts; the teams write on paper and the operator
 * types their answers. All game state is saved in localStorage so that a
 * page reload during the event loses nothing.
 */
(function () {
  "use strict";

  const LNG = window.LNG;
  const { greek, letters, numbers, tournament: T } = LNG;

  const STORAGE_KEY = "lng-state-v1";
  const SAVE_FORMAT = "letters-numbers-game";
  const SAVE_VERSION = 1;
  const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
  const MAX_SAVED_TEXT = 4096;
  const SAVE_STATE_FIELDS = new Set([
    "settings", "view", "modal", "bracket", "matchRef", "match", "round",
    "acceptedWords", "acceptedWordsEn", "acceptedNamesEl", "acceptedNamesEn",
    "setupTeams", "setupHeadStarts", "setupMatchFormat", "setupFinalFormat", "setupBracketDraw",
    "setupError", "settingsError", "scoreLimit",
  ]);
  const DEFAULT_SETTINGS = Object.freeze({
    title: document.title,
    language: "el",
    allowProperNames: false,
    classroomFilter: true,
    letterCount: 9,
    minVowels: 4,
    minConsonants: 4,
    numberCount: 6,
    maxLargeNumbers: 4,
    secondsLetters: 60,
    secondsNumbers: 90,
    targetMin: 101,
    targetMax: 500,
    maxOperations: 3,
    scoring: "own",
    bestWords: 5,
    sound: true,
  });

  const LETTER_STATUSES = ["empty", "valid", "letters", "dictionary", "proper-name", "not-greek", "inappropriate", "classroom-review", "rejected"];
  const NUMBER_SETTINGS_RANGES = Object.freeze({
    letterCount: [6, 10], minVowels: [1, 6], minConsonants: [1, 7], numberCount: [4, 6],
    secondsLetters: [10, 180], secondsNumbers: [10, 180], targetMin: [10, 999], targetMax: [20, 999],
    maxOperations: [1, 5], maxLargeNumbers: [0, 4], bestWords: [1, 20],
  });

  /* Difficulty presets (see knowledge/decisions/0004-child-friendly-default-parameters.md). */
  const PRESETS = Object.freeze({
    g: { label: "Γ΄", letterCount: 7, minVowels: 3, minConsonants: 3, numberCount: 5, maxLargeNumbers: 2, secondsLetters: 90, secondsNumbers: 90, targetMin: 11, targetMax: 100, maxOperations: 2 },
    d: { label: "Δ΄", numberCount: 6, maxLargeNumbers: 4, letterCount: 8, minVowels: 4, minConsonants: 4, secondsLetters: 90, secondsNumbers: 90, targetMin: 101, targetMax: 300, maxOperations: 3 },
    es: { label: "Ε΄–Στ΄", numberCount: 6, maxLargeNumbers: 4, letterCount: 9, minVowels: 4, minConsonants: 4, secondsLetters: 60, secondsNumbers: 90, targetMin: 101, targetMax: 500, maxOperations: 3 },
    final: { label: "Τελικός", numberCount: 6, maxLargeNumbers: 4, letterCount: 9, minVowels: 4, minConsonants: 4, secondsLetters: 60, secondsNumbers: 90, targetMin: 101, targetMax: 500, maxOperations: 4 },
    practice: { label: "Δοκιμαστικός γύρος", numberCount: 6, maxLargeNumbers: 4, letterCount: 9, minVowels: 4, minConsonants: 4, secondsLetters: 45, secondsNumbers: 60, targetMin: 101, targetMax: 300, maxOperations: 2 },
  });

  // Q has no Greek alphabet key equivalent (the Greek layout uses it for punctuation).
  // Leave unsupported input unchanged so the word checker can reject it.
  const LATIN_TO_GREEK = {
    A: "Α", B: "Β", G: "Γ", D: "Δ", E: "Ε", Z: "Ζ", H: "Η", U: "Θ", I: "Ι",
    K: "Κ", L: "Λ", M: "Μ", N: "Ν", J: "Ξ", O: "Ο", P: "Π", R: "Ρ", S: "Σ",
    T: "Τ", Y: "Υ", F: "Φ", X: "Χ", C: "Ψ", V: "Ω", W: "Σ",
  };

  const app = document.getElementById("app");

  const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const pair = (value, valid) => Array.isArray(value) && value.length === 2 && value.every(valid);
  const string = (value) => typeof value === "string";

  let lastSavedSnapshot = null;
  let staleSnapshot = false;
  let saveFailed = false;
  let restoreProblem = false;
  let clockRecovery = false;
  let state = loadState();
  const acceptedKeys = { el: ["acceptedWords", "acceptedNamesEl"], en: ["acceptedWordsEn", "acceptedNamesEn"] };
  const lexicons = LNG.dictionary.createLanguageLoader(LNG,
    (path) => LNG.dictionary.loadClassicScript(document, path),
    (language, words, properNames, projectorWords) => {
      const [wordKey, nameKey] = acceptedKeys[language];
      const dictionary = LNG.dictionary.createDictionary(words, state[wordKey]);
      const names = LNG.dictionary.createDictionary(properNames, state[nameKey]);
      return { dictionary, names, suggest: letters.createProjectorSuggestions(projectorWords, dictionary, { language }) };
    });
  let undoLoadingEntry = null;
  let restoredPendingRound = state.round?.phase === "answers" && !state.round.recorded &&
    (state.round.results || (state.round.type === T.LETTERS && state.round.overrides?.some(Boolean))) ? state.round : null;
  if (restoredPendingRound?.type === T.NUMBERS) {
    checkNumberAnswers(restoredPendingRound);
    restoredPendingRound = null;
  }
  let letterSource = state.round?.type === T.LETTERS && state.round.phase === "pick"
    ? letters.createLetterSource({ language: roundSettings().language, picked: state.round.tiles,
      englishBagVersion: state.round.englishBagVersion })
    : null;
  const tr = (el, en) => state.settings.language === "en" ? en : el;
  const defaultTitle = (language) => language === "en" ? "Letters & Numbers" : DEFAULT_SETTINGS.title;
  const activeTitle = () => state.settings.titleIsCustom ? state.settings.title : defaultTitle(state.settings.language);
  const localFormat = (f) => ({ short: tr("Σύντομο", "Short"), standard: tr("Κανονικό", "Standard"),
    final: tr("Τελικός", "Final"), free: tr("Ελεύθερο", "Free play") })[f.id];
  const localRoundName = (b, r) => b.rounds.length - r === 1 ? tr("Τελικός", "Final") :
    b.rounds.length - r === 2 ? tr("Ημιτελικοί", "Semifinals") :
    b.rounds.length - r === 3 ? tr("Προημιτελικοί", "Quarterfinals") : tr(`Γύρος ${r + 1}`, `Round ${r + 1}`);
  let timer = null;
  let audio = null;
  const activeTones = new Set();
  let settingsDraft = null;
  let renderedView = null;
  let modalOpener = null;
  let pendingConfirmation = null;
  let modalTimerRound = null;
  // Independent, current-page drafts are deliberately not part of saved state.
  const setupDrafts = new Map();
  const MAX_LETTER_INPUT = 64;
  const MAX_CALC_INPUT = 1024;
  const MAX_TEAM_INPUT = 40;
  const MAX_TITLE_INPUT = 60;
  let dataError = null;
  let importGeneration = 0;

  const FOCUSABLE = "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]";
  const CONTROL_KEYS = ["id", "name", "data-action", "data-team", "data-answer", "data-round", "data-match",
    "data-delta", "data-text", "data-value", "data-preset", "data-count"];

  // ------------------------------------------------------------------
  // State and persistence
  // ------------------------------------------------------------------

  function initialState() {
    return {
      settings: Object.assign({}, DEFAULT_SETTINGS),
      view: "home",
      modal: null,
      bracket: null,
      matchRef: null,
      match: null,
      round: null,
      acceptedWords: [],
      acceptedWordsEn: [],
      acceptedNamesEl: [],
      acceptedNamesEn: [],
      setupError: null,
    };
  }

  function normaliseSettings(saved, defaults = DEFAULT_SETTINGS) {
    const settings = { ...defaults };
    const source = isObject(saved) ? saved : {};
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      const candidate = source[key];
      if (key === "title" && (!string(candidate) || !candidate.trim())) continue;
      if (key === "language" && !["el", "en"].includes(candidate)) continue;
      if (key === "scoring" && !["own", "classic"].includes(candidate)) continue;
      if (Object.hasOwn(NUMBER_SETTINGS_RANGES, key) && !validNumberSetting(key, candidate)) continue;
      if (typeof candidate === typeof value && (typeof value !== "number" || Number.isFinite(candidate))) {
        settings[key] = candidate;
      }
    }
    if (settings.minVowels + settings.minConsonants > settings.letterCount) {
      settings.minVowels = Math.min(DEFAULT_SETTINGS.minVowels, Math.floor(settings.letterCount / 2));
      settings.minConsonants = Math.min(DEFAULT_SETTINGS.minConsonants, settings.letterCount - settings.minVowels);
    }
    if (settings.targetMin >= settings.targetMax) {
      settings.targetMin = defaults.targetMin;
      settings.targetMax = defaults.targetMax;
    }
    if (source.titleIsCustom === true && string(source.title) && source.title.trim()) settings.titleIsCustom = true;
    return settings;
  }

  function validNumberSetting(key, value) {
    const [min, max] = NUMBER_SETTINGS_RANGES[key];
    return Number.isInteger(value) && value >= min && value <= max;
  }

  function validBracket(bracket) {
    if (!isObject(bracket) || !Array.isArray(bracket.teams) || !bracket.teams.every((v) => string(v) && v.length <= 256) ||
        bracket.teams.length < 2 || bracket.teams.length > T.MAX_TEAMS ||
        !Array.isArray(bracket.rounds) || !bracket.rounds.length) return false;
    const size = 2 ** Math.ceil(Math.log2(bracket.teams.length));
    if (bracket.rounds.length !== Math.log2(size)) return false;
    const validTeam = (slot) => Number.isInteger(slot) && slot >= 0 && slot < bracket.teams.length;
    const seeded = [];
    for (let r = 0; r < bracket.rounds.length; r += 1) {
      const row = bracket.rounds[r];
      if (!Array.isArray(row) || row.length !== size / (2 ** (r + 1))) return false;
      for (let m = 0; m < row.length; m += 1) {
        const match = row[m];
        if (!isObject(match) || !pair(match.slots, (slot) => slot === null || slot === T.BYE || validTeam(slot)) ||
            !(match.winner === null || (validTeam(match.winner) && match.slots.includes(match.winner)))) return false;
        const [a, b] = match.slots;
        if (r === 0) {
          if (!validTeam(a) || !(validTeam(b) || b === T.BYE) ||
              (b === T.BYE && match.winner !== a) || (validTeam(b) && a === b)) return false;
          seeded.push(a);
          if (b !== T.BYE) seeded.push(b);
        } else {
          const earlier = bracket.rounds[r - 1];
          if (a !== earlier[m * 2].winner || b !== earlier[m * 2 + 1].winner ||
              (match.winner !== null && (!validTeam(a) || !validTeam(b)))) return false;
        }
      }
    }
    return seeded.length === bracket.teams.length && new Set(seeded).size === bracket.teams.length &&
      T.isBracketFormat(bracket.matchFormat) && T.isBracketFormat(bracket.finalFormat) &&
      (bracket.headStarts == null || (Array.isArray(bracket.headStarts) && bracket.headStarts.length === bracket.teams.length &&
        bracket.headStarts.every((x) => Number.isSafeInteger(x) && x >= 0 && x <= 50)));
  }

  function roundType(type) { return [T.LETTERS, T.NUMBERS].includes(type); }
  function safePoints(value) { return Number.isSafeInteger(value) && value >= 0; }
  function samePair(a, b) { return pair(a, safePoints) && a.every((v, i) => v === b[i]); }

  /** The count of a completed pre-freeze draw is its physical length, not a guess. */
  function savedRoundSettings(round, savedSettings) {
    const current = normaliseSettings(savedSettings);
    if (!round || round.phase === "choose" || (round.phase === "pick" && !round.tiles.length)) return current;
    const complete = !["pick", "working"].includes(round.phase);
    const count = complete ? (round.type === T.LETTERS ? { letterCount: round.tiles.length } : { numberCount: round.numbers.length }) : {};
    return normaliseSettings(round.settings, { ...current, language: "el", allowProperNames: false, classroomFilter: true, maxLargeNumbers: 4, ...count });
  }

  function validSavedMatch(match) {
    if (!isObject(match) || !pair(match.teams, (v) => string(v) && v.length <= 256) || !T.isMatchFormat(match.format) ||
        !Array.isArray(match.rounds) || !Array.isArray(match.history) || !pair(match.scores, safePoints)) return false;
    const planned = T.FORMATS[match.format].rounds;
    if (match.rounds.length !== planned.length || !match.rounds.every((type, i) => type === planned[i])) return false;
    const headStart = Object.hasOwn(match,"headStart") ? match.headStart : [0, 0];
    const corrections = Object.hasOwn(match, "adjustments") ? match.adjustments : [0, 0];
    if (!pair(headStart, (v) => safePoints(v) && v <= 50) || !pair(corrections, Number.isSafeInteger)) return false;
    if (match.firstChooser != null && ![0, 1].includes(match.firstChooser)) return false;
    for (let i = 0; i < match.history.length; i++) {
      const entry = match.history[i];
      if (!isObject(entry) || !roundType(entry.type) || !pair(entry.points, safePoints) ||
          (match.format !== "free" && entry.type !== (planned[i] || T.NUMBERS))) return false;
      const tiebreak = match.format !== "free" && i >= planned.length;
      const possible = entry.type === T.LETTERS ? entry.points.every((p) => p <= 20)
        : tiebreak ? entry.points.every((p) => p <= 1) && entry.points[0] + entry.points[1] <= 1
        : entry.points.every((p) => [0, 5, 7, 10].includes(p));
      if (!possible) return false;
    }
    try { return samePair(match.scores, T.scoreLedger(match).scores); }
    catch (_) { return false; }
  }

  function validLetterResult(result) {
    return result === null || (LETTER_STATUSES.includes(result.status) && string(result.word) &&
      Number.isSafeInteger(result.length) && result.length === result.word.length);
  }

  function optionalSavedMessage(value) {
    // Persisted draw/calculation errors are rendered as text, not arbitrary
    // JSON objects whose primitive conversion could throw during startup.
    return value == null || string(value);
  }

  function validNumberResult(result) {
    return result === null || (isObject(result) && typeof result.ok === "boolean" &&
      (result.ok ? Number.isSafeInteger(result.value) && result.value > 0
        : [result.message, result.messageEl, result.messageEn].every(optionalSavedMessage)));
  }

  /** Validate against the same finite bag and pick constraints as a live draw. */
  function validLetterDraw(round, settings) {
    if (!Array.isArray(round.tiles) || round.tiles.length > settings.letterCount ||
        (round.phase === "pick" ? round.tiles.length === settings.letterCount : round.tiles.length !== settings.letterCount)) return false;
    const oldEnglish = (round.englishBagVersion ?? (round.tiles.length ? 1 : 2)) === 1;
    const vowels = settings.language !== "en" ? letters.DEFAULT_VOWEL_TILES
      : oldEnglish ? letters.LEGACY_EN_VOWEL_TILES : letters.EN_VOWEL_TILES;
    const consonants = settings.language !== "en" ? letters.DEFAULT_CONSONANT_TILES
      : oldEnglish ? letters.LEGACY_EN_CONSONANT_TILES : letters.EN_CONSONANT_TILES;
    const remaining = { ...vowels, ...consonants };
    const seen = [];
    for (const tile of round.tiles) {
      if (!string(tile) || !Object.hasOwn(remaining, tile) || remaining[tile]-- <= 0) return false;
      const kind = Object.hasOwn(vowels, tile) ? "vowel" : "consonant";
      if (!letters.allowedKinds(seen, lettersRules(settings))[kind]) return false;
      seen.push(tile);
    }
    return true;
  }

  function validateOrRestoreSolution(round, settings) {
    // Keep the exact solution computed for a legacy draw so the presenter
    // can show it after scoring. Never replace an explicitly invalid solution.
    if (round.solution == null) {
      if (round.numbers.includes(round.target)) return true;
      const exact = numbers.analyze(round.numbers, round.target, settings.maxOperations).get(round.target);
      if (!exact) return false;
      round.solution = { value: round.target, distance: 0, operations: exact.operations, steps: exact.steps };
      return true;
    }
    const { steps, value, distance, operations } = round.solution;
    const positive = (v) => Number.isSafeInteger(v) && v > 0;
    if (!Array.isArray(steps) || steps.length >= round.numbers.length || steps.length > settings.maxOperations ||
        (value != null && value !== round.target) || (distance != null && distance !== 0) ||
        (operations != null && operations !== steps.length)) return false;
    const pool = round.numbers.slice();
    const take = (value) => {
      const index = pool.indexOf(value);
      if (index < 0) return false;
      pool.splice(index, 1);
      return true;
    };
    for (const step of steps) {
      if (!isObject(step) || ![step.a, step.b, step.result].every(positive) ||
          !["+", "-", "*", "/"].includes(step.op) || !take(step.a) || !take(step.b)) return false;
      const expected = step.op === "+" ? step.a + step.b : step.op === "-" ? step.a - step.b
        : step.op === "*" ? step.a * step.b : step.a / step.b;
      if (!Number.isSafeInteger(expected) || step.result !== expected) return false;
      pool.push(step.result);
    }
    return steps.length ? steps.at(-1).result === round.target : pool.includes(round.target);
  }

  function prepareNumberDraw(round, settings) {
    if (!Array.isArray(round.numbers) || Object.hasOwn(round, "tiles")) return false;
    if (["choose", "working"].includes(round.phase)) return round.numbers.length === 0 && round.target === null && round.solution == null;
    if (round.numbers.length !== settings.numberCount ||
        !Number.isSafeInteger(round.target) || round.target < settings.targetMin || round.target > settings.targetMax) return false;
    const pool = numbers.SMALL.concat(numbers.LARGE);
    let large = 0;
    for (const n of round.numbers) {
      const index = pool.indexOf(n);
      if (index < 0) return false;
      pool.splice(index, 1);
      if (numbers.LARGE.includes(n)) large += 1;
    }
    return large <= settings.maxLargeNumbers && (round.large == null || round.large === large) &&
      validateOrRestoreSolution(round, settings);
  }

  function validReveal(round, match, settings) {
    const latest = match.history.at(-1);
    if (!latest || latest.type !== round.type || !samePair(round.points, latest.points) ||
        !pair(round.results, round.type === T.LETTERS ? validLetterResult : validNumberResult)) return false;
    let actual;
    if (round.type === T.LETTERS) {
      const overrides = round.overrides || [null, null];
      for (let i = 0; i < 2; i++) {
        const result = round.results[i];
        // Recompute physical/normalisation checks, without forcing a history
        // change based on today's dictionary or teacher choices.
        const ordinary = letters.checkWord(round.answers[i], round.tiles, null,
          { language: settings.language, classroomFilter: settings.classroomFilter });
        if (!result ? ordinary.status !== "empty" : result.word !== ordinary.word ||
            (ordinary.status !== "valid" ? result.status !== ordinary.status :
              !["valid", "dictionary", "proper-name"].includes(result.status))) return false;
        if (overrides[i] != null && !canOverride(result, overrides[i], settings.allowProperNames)) return false;
        if (["dictionary", "proper-name", "classroom-review"].includes(result?.status) &&
            !canOverride(result, overrides[i], settings.allowProperNames)) return false;
      }
      const effective = round.results.map((result, i) => effectiveLetterResult(result, overrides[i]));
      actual = letters.awardLetters(effective, lettersRules(settings));
      if (latest.detail != null && (latest.detail.tiles !== round.tiles.join("") ||
          !pair(latest.detail.words, string) || latest.detail.words.some((word, i) => word !== (effective[i]?.word || "")))) return false;
    } else {
      const verified = round.answers.map((answer) => answer.trim() ? numbers.checkCalculation(answer, round.numbers) : null);
      if (verified.some((result, i) => {
        const stored = round.results[i];
        return result === null ? stored !== null : !stored || result.ok !== stored.ok || (result.ok && result.value !== stored.value);
      })) return false;
      const tiebreak = match.format !== "free" && match.history.length > match.rounds.length;
      actual = numbers.awardNumbers(verified, round.target, tiebreak ? { scoring: "tiebreak" } : numbersRules(settings));
      if (latest.detail != null && (!Array.isArray(latest.detail.numbers) ||
          latest.detail.numbers.length !== round.numbers.length ||
          latest.detail.numbers.some((n, i) => n !== round.numbers[i]) || latest.detail.target !== round.target ||
          !pair(latest.detail.values, (v) => v === null || Number.isSafeInteger(v)) ||
          latest.detail.values.some((v, i) => v !== (verified[i]?.ok ? verified[i].value : null)))) return false;
    }
    return samePair(round.points, actual);
  }

  function validRoundDeadline(round, settings) {
    const deadline = round.endsAt;
    if (round.phase !== "running") return deadline == null;
    const seconds = round.type === T.LETTERS ? settings.secondsLetters : settings.secondsNumbers;
    return Number.isSafeInteger(deadline) && deadline > 0 && deadline <= Date.now() + seconds * 1000 + 1000;
  }

  // Validate a freshly parsed snapshot for restore or import. The only derived
  // data added to this private copy is a missing legacy numbers solution.
  function prepareSavedGame(saved) {
    if (!isObject(saved) || Object.keys(saved).some((key) => !SAVE_STATE_FIELDS.has(key)) ||
        !boundedJson(saved, 0, {nodes: Infinity}) || !validImportedSettings(saved.settings)) return false;
    const { match, bracket, round, matchRef } = saved;
    for (const key of ["acceptedWords","acceptedWordsEn","acceptedNamesEl","acceptedNamesEn"]) {
      if (Object.hasOwn(saved,key) && (!Array.isArray(saved[key]) || !saved[key].every((word) => string(word) && word.length <= 64))) return false;
    }
    const listOf = (list, valid) => list == null || (Array.isArray(list) && list.length <= T.MAX_TEAMS && list.every(valid));
    if (saved.view != null && !["home", "setup-tournament", "setup-match", "bracket", "match", "result"].includes(saved.view)) return false;
    if (!listOf(saved.setupTeams, (value) => string(value) && value.length <= 256) ||
        !listOf(saved.setupHeadStarts, (value) => safePoints(value) && value <= 50)) return false;
    for (const key of ["setupMatchFormat", "setupFinalFormat"]) {
      if (Object.hasOwn(saved, key) && !T.isBracketFormat(saved[key])) return false;
    }
    if (Object.hasOwn(saved, "setupBracketDraw") && !["random", "fixed"].includes(saved.setupBracketDraw)) return false;
    if (match != null && !validSavedMatch(match)) return false;
    if (bracket != null && !validBracket(bracket)) return false;
    if (saved.view === "bracket" && !bracket) return false;
    if (["match", "result"].includes(saved.view) && !match) return false;
    if (matchRef != null) {
      if (!match || !isObject(matchRef) || !pair(matchRef.teams, Number.isInteger) ||
          !Number.isInteger(matchRef.round) || !Number.isInteger(matchRef.match) ||
          matchRef.round < 0 || matchRef.match < 0) return false;
      const slot = bracket?.rounds[matchRef.round]?.[matchRef.match];
      if (!slot || slot.winner !== null || !slot.slots.every(Number.isInteger) ||
          !matchRef.teams.every((team, i) => team === slot.slots[i] && match.teams[i] === bracket.teams[team]) ||
          match.format !== T.formatForRound(bracket, matchRef.round) ||
          !samePair(match.headStart ?? [0, 0], T.headStartFor(bracket, slot.slots))) return false;
    }
    if (round == null) return saved.view !== "result" && (!match || match.format === "free");
    if (!match || !isObject(round) || !roundType(round.type) || !pair(round.answers, (v) => string(v) && v.length <= MAX_SAVED_TEXT) ||
        ![T.LETTERS, T.NUMBERS].includes(round.type) ||
        (round.results != null && !pair(round.results, (v) => v === null || isObject(v))) ||
        (Object.hasOwn(round, "recorded") && (typeof round.recorded !== "boolean" ||
          round.recorded !== (round.phase === "reveal"))) || ![round.error, round.errorEn].every(optionalSavedMessage) ||
        (round.englishBagVersion != null && ![1, 2].includes(round.englishBagVersion))) return false;
    const isLetters = round.type === T.LETTERS;
    if (!(isLetters ? ["pick", "ready", "running", "answers", "reveal"] : ["choose", "working", "ready", "running", "answers", "reveal"]).includes(round.phase)) return false;
    if (!Array.isArray(isLetters ? round.tiles : round.numbers)) return false;
    // A legacy draw can supply its own count. Check its physical size before
    // inferring settings or invoking the solver. Partial draws remain legal.
    if (isLetters && round.phase !== "pick" && !validNumberSetting("letterCount", round.tiles.length)) return false;
    if (!isLetters && !["choose", "working"].includes(round.phase) &&
        !validNumberSetting("numberCount", round.numbers.length)) return false;
    if (saved.view === "result" && (round.phase !== "reveal" || T.winnerOf(match) === null)) return false;
    if (match.format !== "free" && round.type !== (match.rounds[match.history.length - Number(round.phase === "reveal")] || T.NUMBERS)) return false;
    if (round.phase !== "reveal" && round.points != null) return false;
    if (!["answers", "reveal"].includes(round.phase) &&
        (round.answers.some(Boolean) || round.results != null || (Array.isArray(round.overrides) && round.overrides.some((v) => v !== null)))) return false;
    // Unstarted draws have not frozen rules; all saved active rules must be valid.
    if (round.phase !== "choose" && !(round.phase === "pick" && round.tiles.length === 0) &&
        !validImportedSettings(round.settings)) return false;
    const settings = savedRoundSettings(round, saved.settings);
    // Missing historical rule fields can inherit deterministic values, but
    // explicitly saved frozen choices must not be silently changed by normalization.
    if (round.phase !== "choose" && !(round.phase === "pick" && round.tiles.length === 0) &&
        Object.keys(NUMBER_SETTINGS_RANGES).some((key) => round.settings && Object.hasOwn(round.settings,key) &&
          round.settings[key] !== settings[key])) return false;
    if (!validRoundDeadline(round, settings)) return false;
    if (isLetters ? !(round.overrides == null || pair(round.overrides, (v) =>
        v === null || ["accept", "accept-once", "accept-ordinary", "accept-classroom", "reject", "reject-forget"].includes(v))) ||
        !validLetterDraw(round, settings) : round.overrides != null || !prepareNumberDraw(round, settings)) return false;
    if (round.phase === "reveal" && !validReveal(round, match, settings)) return false;
    return true;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      lastSavedSnapshot = raw;
      if (raw === null) return initialState();
      let saved = JSON.parse(raw);
      const s = initialState();
      if (!isObject(saved)) { restoreProblem = true; return s; }
      s.settings = normaliseSettings(saved.settings);
      for (const key of ["acceptedWords", "acceptedWordsEn", "acceptedNamesEl", "acceptedNamesEn"]) {
        if (Array.isArray(saved[key])) s[key] = saved[key].filter((word) => string(word) && word.length <= 64);
      }
      // Older versions could leave the previous match reference on a new bracket.
      if (saved.match == null && saved.round == null) saved.matchRef = null;
      // A structurally coherent running round whose deadline is too far in
      // the future may reflect a changed device clock. Validate everything
      // else with a bounded scratch deadline, then restore the SAME draw in
      // ready phase. Never guess elapsed time, start a timer, or overwrite
      // the original without explicit recovery and a verified backup.
      const interrupted = saved.round;
      if (interrupted?.phase === "running" && roundType(interrupted.type) &&
          Array.isArray(interrupted.type === T.LETTERS ? interrupted.tiles : interrupted.numbers) &&
          Number.isSafeInteger(interrupted.endsAt) && interrupted.endsAt > 0) {
        const frozen = savedRoundSettings(interrupted, saved.settings);
        const seconds = interrupted.type === T.LETTERS ? frozen.secondsLetters : frozen.secondsNumbers;
        const now = Date.now();
        if (interrupted.endsAt > now + seconds * 1000 + 1000 &&
            prepareSavedGame({ ...saved, round: { ...interrupted, endsAt: now } })) {
          const ready = { ...interrupted, phase: "ready" };
          delete ready.endsAt;
          const candidate = { ...saved, round: ready };
          if (prepareSavedGame(candidate)) {
            saved = candidate;
            clockRecovery = restoreProblem = true;
          }
        }
      }
      if (prepareSavedGame(saved)) {
        for (const key of ["view", "bracket", "matchRef", "match", "round",
          "setupBracketDraw", "setupMatchFormat", "setupFinalFormat"]) {
          if (Object.hasOwn(saved, key)) s[key] = saved[key];
        }
        for (const key of ["setupTeams", "setupHeadStarts"]) {
          if (Array.isArray(saved[key])) s[key] = saved[key];
        }
      } else restoreProblem = true;
      if (!["home", "setup-tournament", "setup-match", "bracket", "match", "result"].includes(s.view)) s.view = "home";
      if (s.view === "result" && (!s.match || T.winnerOf(s.match) === null)) {
        s.view = s.match ? "match" : "home";
      }
      if (!s.settings.titleIsCustom && ![DEFAULT_SETTINGS.title, "Letters & Numbers"].includes(s.settings.title)) {
        s.settings.titleIsCustom = true;
      }
      s.modal = null;
      const round = s.round;
      if (s.match && s.match.adjustments == null) s.match.adjustments = [0, 0];
      if (round) {
        const frozen = savedRoundSettings(round, s.settings);
        if (round.type === T.LETTERS) {
          round.overrides ||= [null, null];
          round.englishBagVersion ??= round.tiles.length ? 1 : 2;
        }
        round.recorded = round.phase === "reveal";
        if (round.phase === "working") round.phase = "choose";
        if (round.phase === "choose" || (round.phase === "pick" && !round.tiles.length)) {
          delete round.settings;
          if (round.type === T.LETTERS) round.englishBagVersion = 2;
        } else round.settings = frozen;
      }
      return s;
    } catch (err) {
      if (lastSavedSnapshot !== null) restoreProblem = true;
      else saveFailed = true;
      return initialState();
    }
  }

  function currentSnapshot() {
    syncAcceptedWords();
    return { ...state, modal: null, settingsError: null, setupError: null };
  }

  // Detect a newer snapshot before writing. This is not a cross-tab lock.
  function sameStoredSnapshot() {
    if (staleSnapshot || localStorage.getItem(STORAGE_KEY) !== lastSavedSnapshot) {
      staleSnapshot = true;
      return false;
    }
    return true;
  }

  function saveState({ recover = false } = {}) {
    try {
      if (!sameStoredSnapshot()) return;
      // A rejected snapshot remains byte-for-byte intact until explicit recovery.
      if (restoreProblem && !recover) return;
      const snapshot = JSON.stringify(currentSnapshot());
      if (recover && !prepareSavedGame(JSON.parse(snapshot))) throw Error("Incompatible replacement game");
      localStorage.setItem(STORAGE_KEY, snapshot);
      lastSavedSnapshot = snapshot;
      restoreProblem = clockRecovery = false;
      saveFailed = false;
    } catch (err) {
      // Keep playing in memory but never imply that the current state was saved.
      saveFailed = true;
    } finally {
      showSaveNotice();
    }
  }

  function showSaveNotice() {
    const notice = document.getElementById("save-notice");
    if (!notice || notice === app) return;
    const message = staleSnapshot
      ? tr("Άλλη καρτέλα άλλαξε την αποθήκευση. Οι αλλαγές εδώ δεν αποθηκεύονται. Από την Αρχική μπορείτε να εξαγάγετε το τρέχον παιχνίδι πριν ανανεώσετε τη σελίδα.", "Another tab changed the saved game. Changes here are not being saved. You can export the current game from Home before reloading.")
      : restoreProblem
        ? (clockRecovery ? tr("Η προθεσμία του γύρου δεν συμφωνεί με το ρολόι της συσκευής. Το σκορ, το ταμπλό και η κλήρωση ανακτήθηκαν, αλλά ο χρόνος δεν επανεκκινείται. Διορθώστε το ρολόι και ανανεώστε ή επιβεβαιώστε την ανάκτηση για νέα χρονομέτρηση. Το αρχικό αντίγραφο διατηρείται.",
          "The round deadline does not match the device clock. The scores, bracket and draw are restored, but the timer will not restart. Correct the clock and reload, or confirm recovery for new timing. The original snapshot is preserved.") : tr("Το αποθηκευμένο παιχνίδι δεν μπορεί να ανακτηθεί με ασφάλεια. Το αρχικό αντίγραφο διατηρείται. Οι νέες αλλαγές δεν αποθηκεύονται μέχρι να επιλέξετε νέα αποθήκευση.",
          "The saved game cannot be restored safely. The original snapshot is preserved. New changes are not saved until you choose a new save.")) +
          (saveFailed ? tr(" Η δημιουργία αντιγράφου ή η νέα αποθήκευση απέτυχε.", " The backup or new save failed.") : "")
        : saveFailed
        ? tr("Ο browser δεν αποθήκευσε τις τελευταίες αλλαγές. Εξαγάγετε το τρέχον παιχνίδι ή σημειώστε το σκορ και το ταμπλό πριν κλείσετε ή ανανεώσετε τη σελίδα.", "The browser did not save the latest changes. Export the current game or write down the score and bracket before closing or reloading.")
        : "";
    if (notice.textContent !== message) {
      notice.hidden = !message;
      notice.textContent = message;
    }
  }

  function recoveryControlsHtml() {
    if (!restoreProblem) return "";
    return `<div class="controls recovery-actions">
      <button data-action="download-save">${tr("Λήψη αρχικού αντιγράφου", "Download original save")}</button>
      <button data-action="recover-save" ${staleSnapshot ? "disabled" : ""}>${(clockRecovery ? tr("Ανάκτηση διακοπέντος γύρου", "Recover interrupted round") : tr("Έναρξη νέας αποθήκευσης", "Start a new save"))}</button>
    </div>`;
  }

  function downloadJson(raw, filename) {
    const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
    try {
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  function downloadOriginalSave() {
    if (!restoreProblem || lastSavedSnapshot === null) return;
    downloadJson(lastSavedSnapshot, "letters-numbers-recovery.json");
  }

  // Preserve the exact bytes of the old save before any replacement. Do not
  // overwrite prior backups. A quota/readback failure stops the replacement.
  function backupSnapshot(raw) {
    if (raw === null) return;
    let key = STORAGE_KEY + "-recovery";
    for (let i = 1; ; i += 1) {
      const existing = localStorage.getItem(key);
      if (existing === null) { localStorage.setItem(key, raw); break; }
      if (existing === raw) break;
      if (i >= 100) throw Error("No free recovery key");
      key = STORAGE_KEY + "-recovery-" + i;
    }
    if (localStorage.getItem(key) !== raw) throw Error("Recovery backup mismatch");
  }

  // Confirmation is local UI state, never serialized into a saved game.
  // Keep the dialog inside the fullscreen document and default to Cancel.
  function askConfirmation(question, onConfirm) {
    if (pendingConfirmation) return;
    pendingConfirmation = { question, onConfirm, previousModal: state.modal };
    if (!state.modal) modalOpener = controlKey(document.activeElement);
    if (state.view === "match" && state.round?.phase === "running") modalTimerRound = state.round;
    state.modal = "confirm";
    render();
  }

  function dismissModal(approved = false) {
    if (pendingConfirmation) {
      const request = pendingConfirmation;
      pendingConfirmation = null;
      state.modal = approved ? null : request.previousModal;
      if (!state.modal) modalTimerRound = null;
      if (approved) {
        request.onConfirm();
        render(); // also covers a no-op callback after state changed
      } else render();
      return;
    }
    modalTimerRound = null;
    update((s) => { s.modal = null; });
  }

  function recoverSave() {
    if (!restoreProblem || lastSavedSnapshot === null || staleSnapshot) return;
    askConfirmation(clockRecovery ? tr("Να ανακτηθεί η τρέχουσα κατάσταση χωρίς την αβέβαιη χρονομέτρηση; Θα διατηρηθεί πρώτα αντίγραφο του αρχικού παιχνιδιού. Ο εκπαιδευτικός θα κρίνει αν και πότε θα ξεκινήσει ξανά ο χρόνος.",
      "Recover the current game without the uncertain countdown? The original will be backed up first. The teacher decides if and when to restart the timer.") : tr("Να αποθηκευτεί η τρέχουσα κατάσταση; Τα ασύμβατα πεδία θα παραλειφθούν. Πρώτα θα διατηρηθεί ξεχωριστό αντίγραφο της αρχικής αποθήκευσης.",
      "Save the current game? Incompatible fields will be omitted. A separate backup of the original save will be preserved first."), commitRecovery);
  }

  function commitRecovery() {
    if (!restoreProblem || lastSavedSnapshot === null || staleSnapshot) return;
    try {
      if (!sameStoredSnapshot()) return;
      backupSnapshot(lastSavedSnapshot);
      if (!sameStoredSnapshot()) return;
      // Preserve the full rejected bytes in the verified backup; only then
      // replace an overlong title with the language default in the new save.
      for (const settings of [state.settings, state.round?.settings]) {
        if (settings?.title?.length > 256) {
          settings.title = settings.language === "en" ? "Letters & Numbers" : DEFAULT_SETTINGS.title;
          settings.titleIsCustom = false;
        }
      }
      saveState({ recover: true });
    } catch (err) {
      saveFailed = true;
    } finally {
      render();
    }
  }

  // JSON imports are untrusted local files: restrict size/shape before handing
  // the snapshot to the normal restore path. Legacy raw game snapshots remain
  // supported; a future explicit format version is never guessed or truncated.
  function boundedJson(value, depth = 0, budget = { nodes: 100000 }) {
    if (--budget.nodes < 0 || depth > 24) return false;
    if (value === null || typeof value === "boolean") return true;
    if (string(value)) return value.length <= MAX_SAVED_TEXT;
    if (typeof value === "number") return Number.isFinite(value);
    if (!isObject(value) && !Array.isArray(value)) return false;
    return Object.entries(value).every(([key, child]) =>
      key.length <= MAX_SAVED_TEXT && !["__proto__", "constructor", "prototype"].includes(key) &&
      boundedJson(child, depth + 1, budget));
  }

  function validImportedSettings(settings) {
    if (settings == null) return true; // legacy snapshots may omit settings
    if (!isObject(settings)) return false;
    return Object.entries(DEFAULT_SETTINGS).every(([key, value]) => {
      if (!Object.hasOwn(settings, key)) return true;
      const candidate = settings[key];
      if (typeof candidate !== typeof value) return false;
      if (Object.hasOwn(NUMBER_SETTINGS_RANGES, key)) return validNumberSetting(key, candidate);
      if (key === "language") return ["el", "en"].includes(candidate);
      if (key === "scoring") return ["own", "classic"].includes(candidate);
      return key !== "title" || Boolean(candidate.trim()) && candidate.length <= 256;
    }) && (settings.titleIsCustom == null || typeof settings.titleIsCustom === "boolean") &&
      !(Number.isFinite(settings.targetMin) && Number.isFinite(settings.targetMax) && settings.targetMin >= settings.targetMax) &&
      !([settings.minVowels, settings.minConsonants, settings.letterCount].every(Number.isFinite) &&
        settings.minVowels + settings.minConsonants > settings.letterCount);
  }

  function parseImportedSnapshot(raw) {
    if (!string(raw) || raw.length > MAX_IMPORT_BYTES) throw Error("Import too large");
    const parsed = JSON.parse(raw);
    if (!isObject(parsed) || !boundedJson(parsed)) throw Error("Invalid JSON structure");
    const hasFormat = Object.hasOwn(parsed, "format");
    if (hasFormat && (parsed.format !== SAVE_FORMAT || parsed.version !== SAVE_VERSION ||
        Object.keys(parsed).some((key) => !["format", "version", "state"].includes(key)))) {
      throw Error("Unknown save format");
    }
    const saved = hasFormat ? parsed.state : parsed;
    if (!isObject(saved) || !string(saved.view)) throw Error("Invalid game state");
    const { match, round } = saved;
    // Keep the selected state unchanged. Restore can derive a missing solution
    // in memory without enlarging the validated import at the size limit.
    const snapshot = JSON.stringify(saved);
    // The usual restore path ignores an old orphaned match reference.
    if (!prepareSavedGame(match == null && round == null ? { ...saved, matchRef: null } : saved)) throw Error("Invalid game");
    return snapshot;
  }

  function openData(el) {
    importGeneration += 1;
    dataError = null;
    modalOpener = controlKey(el);
    state.modal = "data";
    render(); // Opening a backup panel must not save/replace anything.
  }

  function showDataError(el, en) {
    dataError = tr(el, en);
    state.modal = "data";
    render();
  }

  function exportSave() {
    try {
      const raw = JSON.stringify({ format: SAVE_FORMAT, version: SAVE_VERSION, state: currentSnapshot() });
      downloadJson(raw, "letters-numbers-save.json");
      // A very old/large in-memory game must remain exportable, but don't
      // imply that a file exceeding today's import limits can be restored.
      try {
        if (new Blob([raw]).size > MAX_IMPORT_BYTES) throw Error("Export exceeds import limit");
        parseImportedSnapshot(raw);
      } catch (err) {
        showDataError("Λήφθηκε αντίγραφο, αλλά δεν πληροί τα όρια ασφαλούς εισαγωγής. Φυλάξτε το για ανάκτηση δεδομένων.", "The file was exported but does not meet the safe import limits. Keep it for data recovery.");
      }
    } catch (err) {
      showDataError("Δεν ήταν δυνατή η εξαγωγή.", "Could not export the current game.");
    }
  }

  function reloadChangedSave() {
    stopTimer();
    staleSnapshot = true; // An old in-memory game cannot write again before reload.
    window.location.reload();
  }

  function replaceWithImportedSnapshot(snapshot) {
    try {
      // The selected source is an immutable, already validated JSON string.
      // Its wall-clock-dependent deadline can change validity while the
      // confirmation is open or while the destination backup is written.
      const saved = JSON.parse(snapshot);
      const running = saved.round?.phase === "running" ? saved.round : null;
      const frozen = running ? savedRoundSettings(running, saved.settings) : null;
      const deadlineStillValid = () => !running || validRoundDeadline(running, frozen);
      const rejectDeadline = () => showDataError(
        "Η προθεσμία του εισαγόμενου γύρου δεν συμφωνεί πλέον με το ρολόι της συσκευής. Η τρέχουσα αποθήκευση δεν άλλαξε.",
        "The imported round deadline no longer matches the device clock. The current save was not changed.");
      if (!sameStoredSnapshot()) throw Error("Newer save");
      if (!deadlineStillValid()) return rejectDeadline();
      backupSnapshot(lastSavedSnapshot);
      if (!sameStoredSnapshot()) throw Error("Newer save");
      if (!deadlineStillValid()) return rejectDeadline();
      localStorage.setItem(STORAGE_KEY, snapshot);
      // A replacement may have been committed even if readback fails. Prevent
      // any further write from this tab; do not try to undo a concurrent write.
      staleSnapshot = true;
      if (localStorage.getItem(STORAGE_KEY) !== snapshot) throw Error("Import readback mismatch");
      reloadChangedSave();
    } catch (err) {
      showDataError("Η εισαγωγή δεν επιβεβαιώθηκε. Ελέγξτε την αποθήκευση σε νέα καρτέλα. Δεν θα αντικατασταθεί νεότερη αποθήκευση.", "Import could not be verified. Check the saved game in a new tab. A newer save will not be overwritten.");
    }
  }

  async function importSaveFile(file) {
    const generation = ++importGeneration;
    if (!file || state.modal !== "data") return;
    const stillCurrent = () => generation === importGeneration && state.modal === "data";
    let snapshot;
    try {
      if (file.size > MAX_IMPORT_BYTES) throw Error("Import too large");
      snapshot = parseImportedSnapshot(await file.text());
    } catch (err) {
      if (stillCurrent()) showDataError("Μη έγκυρο αρχείο παιχνιδιού ή μέγεθος πάνω από 2 MiB. Δεν άλλαξε η αποθήκευση.", "Invalid game file or larger than 2 MiB. The save was not changed.");
      return;
    }
    if (!stillCurrent()) return;
    try {
      if (!sameStoredSnapshot()) throw Error("Newer save");
      askConfirmation(tr("Να εισαχθεί το παιχνίδι από το αρχείο; Η τρέχουσα αποθήκευση θα διατηρηθεί ως ξεχωριστό αντίγραφο και η σελίδα θα ανανεωθεί. Τυχόν μη αποθηκευμένες αλλαγές θα χαθούν.", "Import this game? The existing save will be backed up and the page reloaded. Any unsaved changes will be lost."), () => replaceWithImportedSnapshot(snapshot));
    } catch (err) {
      showDataError("Δεν μπορεί να επιβεβαιωθεί η τρέχουσα αποθήκευση. Ανανεώστε πριν από εισαγωγή.", "Cannot verify the current save. Reload before importing.");
    }
  }

  function gameStorageEntries() {
    // Match only the exact main key and the bounded names backupSnapshot creates.
    const entries = new Map();
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key === STORAGE_KEY || /^lng-state-v1-recovery(?:-[1-9][0-9]?)?$/.test(key || "")) {
        entries.set(key, localStorage.getItem(key));
      }
    }
    return entries;
  }

  function deleteGameData() {
    try {
      if (!sameStoredSnapshot()) throw Error("Newer save");
      const entries = gameStorageEntries();
      askConfirmation(tr("Να διαγραφούν οριστικά από αυτόν τον browser το παιχνίδι, οι αποθηκευμένες λέξεις και τα αντίγραφα ανάκτησης; Δεν διαγράφονται αρχεία που έχετε κατεβάσει.", "Permanently delete the game, learned words and recovery copies from this browser? Downloaded files are not deleted."), () => {
        try {
          if (!sameStoredSnapshot()) throw Error("Newer save");
          const latest = gameStorageEntries();
          if (entries.size !== latest.size || [...entries].some(([key, raw]) => latest.get(key) !== raw)) throw Error("Changed backups");
          // Remove the main save last so a failure while deleting backups does
          // not erase the still-readable current game.
          const keys = [...entries.keys()].filter((key) => key !== STORAGE_KEY).concat(STORAGE_KEY);
          for (const key of keys) {
            if (!sameStoredSnapshot() || localStorage.getItem(key) !== (entries.get(key) ?? null)) throw Error("Changed save");
            localStorage.removeItem(key);
          }
          staleSnapshot = true;
          if (gameStorageEntries().size !== 0) throw Error("Deletion readback mismatch");
          reloadChangedSave();
        } catch (err) {
          showDataError("Η διαγραφή δεν ολοκληρώθηκε με ασφάλεια. Ορισμένα αντίγραφα μπορεί να έχουν αφαιρεθεί. Ανανεώστε για έλεγχο.", "Deletion could not be completed safely. Some backups may have been removed. Reload to check.");
        }
      });
    } catch (err) {
      showDataError("Δεν μπορεί να επιβεβαιωθεί η τρέχουσα αποθήκευση. Ανανεώστε πριν από διαγραφή.", "Cannot verify the current save. Reload before deleting.");
    }
  }

  function storageChanged(event) {
    if (event.key !== null && event.key !== STORAGE_KEY) return;
    try {
      if (event.storageArea && event.storageArea !== localStorage) return;
      sameStoredSnapshot();
    } catch (err) {
      saveFailed = true;
    }
    showSaveNotice();
    if (state.modal === "data") render();
  }

  function update(mutator) {
    mutator(state);
    saveState();
    render();
  }

  function roundSettings() {
    return state.round?.settings || state.settings;
  }

  function loadedDictionary(language) {
    const record = lexicons.get(language);
    return record?.status === "ready" ? record.value : null;
  }

  function syncAcceptedWords() {
    // An unloaded language has no runtime set yet; its persisted lists are
    // authoritative and must not be erased by a numbers-only session.
    for (const [language, [wordKey, nameKey]] of Object.entries(acceptedKeys)) {
      const data = loadedDictionary(language);
      if (data) {
        state[wordKey] = data.dictionary.accepted;
        state[nameKey] = data.names.accepted;
      }
    }
  }

  function recheckRestoredRound() {
    if (restoredPendingRound !== state.round) restoredPendingRound = null;
    if (restoredPendingRound && loadedDictionary(roundSettings().language)) {
      checkLetterAnswers(restoredPendingRound);
      restoredPendingRound = null;
    }
  }

  function requestDictionary(language, retry = false) {
    const previous = lexicons.get(language);
    const record = lexicons.load(language, retry);
    if (record.status === "loading" && record !== previous) {
      record.promise.then(() => {
        // The user may have switched languages, finished the match or returned
        // home while scripts loaded. Never score or revive a stale round.
        if (["match", "result"].includes(state.view) &&
            ((state.round?.type === T.LETTERS && roundSettings().language === language) ||
             (undoLoadingEntry && state.match?.history.at(-1) === undoLoadingEntry &&
              undoLoadingEntry.detail.learning.language === language))) render();
      });
    }
    return record;
  }

  function dictionaryStatusHtml(language) {
    const status = lexicons.get(language)?.status;
    const label = language === "el" ? tr("Ελληνικά", "Greek") : tr("Αγγλικά", "English");
    return status === "error"
      ? `<p class="message error-text" role="alert" data-dictionary-status="error">${tr("Αποτυχία φόρτωσης λεξικού:", "Could not load dictionary:")} ${label}</p>
         <div class="controls"><button data-action="retry-dictionary" data-value="${language}">${tr("Νέα προσπάθεια", "Retry")}</button></div>`
      : `<p class="message" role="status" data-dictionary-status="loading">${tr("Φόρτωση λεξικού:", "Loading dictionary:")} ${label}…</p>`;
  }

  function lettersRules(s = roundSettings()) {
    return {
      total: s.letterCount,
      language: s.language,
      minVowels: s.minVowels,
      minConsonants: s.minConsonants,
      allLettersBonus: true,
      scoring: s.scoring === "classic" ? "longest" : "own",
    };
  }

  function numbersRules(s = roundSettings()) {
    return {
      count: s.numberCount,
      maxLargeNumbers: s.maxLargeNumbers,
      targetMin: s.targetMin,
      targetMax: s.targetMax,
      maxOperations: s.maxOperations,
      scoring: s.scoring === "classic" ? "closest" : "own",
    };
  }

  function roundSeconds() {
    const s = roundSettings();
    return state.round.type === T.NUMBERS ? s.secondsNumbers : s.secondsLetters;
  }

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------

  function esc(text) {
    return String(text).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[c]);
  }

  function toGreekLetters(text) {
    let out = "";
    for (const ch of String(text)) {
      if (/^[A-Za-z]$/.test(ch)) out += LATIN_TO_GREEK[ch.toUpperCase()] || ch;
      else {
        const normalized = greek.normalize(ch);
        out += greek.isGreekWord(normalized) ? normalized : ch;
      }
    }
    return out;
  }

  function teamNames() {
    return state.match ? state.match.teams : [tr("Ομάδα Α", "Team A"), tr("Ομάδα Β", "Team B")];
  }

  function opSymbol(op) {
    return { "+": "+", "-": "−", "*": "×", "/": "÷" }[op];
  }

  // ------------------------------------------------------------------
  // Sound (generated tones, no recorded music)
  // ------------------------------------------------------------------

  function showAudioNotice() {
    const notice = document.getElementById("audio-notice");
    if (!notice || notice === app) return;
    const blocked = state.settings.sound && audio?.state !== "running";
    if (!blocked && notice.contains?.(document.activeElement)) {
      app.querySelector("[data-autofocus], [data-action=end-timer], [data-action=go-home]")?.focus();
    }
    notice.hidden = !blocked;
  }

  function cancelTones() {
    for (const playing of activeTones) {
      try { playing.osc.disconnect(); playing.gain.disconnect(); playing.osc.stop(); } catch { /* Already ended. */ }
    }
    activeTones.clear();
  }

  // This is invoked only by user controls or keyboard interaction, never
  // by a timer or restoration. Autoplay may otherwise leave a context suspended.
  function activateAudio() {
    if (!state.settings.sound || audio?.state === "running") return;
    try {
      if (!audio || audio.state === "closed") {
        const context = new (window.AudioContext || window.webkitAudioContext)();
        audio = context;
        context.addEventListener?.("statechange", () => {
          if (audio !== context) return;
          if (context.state !== "running") cancelTones();
          showAudioNotice();
        });
      }
      if (audio.state !== "running") audio.resume().then(showAudioNotice, showAudioNotice);
    } catch (err) { /* User can still operate the visual countdown. */ }
    showAudioNotice();
  }

  function audioNoticeHtml() {
    return `<div class="audio-notice" id="audio-notice" hidden>
      <span role="status">${tr("Ο ήχος δεν είναι ενεργός. Ο χρόνος συνεχίζει κανονικά.", "Sound is not active. The timer continues normally.")}</span>
      <button data-action="enable-audio">${tr("Ενεργοποίηση ήχου", "Enable sound")}</button>
    </div>`;
  }

  function tone(freq, duration, delay, volume) {
    // Never queue a past cue on a suspended Web Audio clock.
    if (!state.settings.sound || audio?.state !== "running") return;
    try {
      const t0 = audio.currentTime + (delay || 0);
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(volume || 0.25, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain).connect(audio.destination);
      const playing = { osc, gain };
      activeTones.add(playing);
      osc.onended = () => { activeTones.delete(playing); osc.disconnect(); gain.disconnect(); };
      osc.start(t0);
      osc.stop(t0 + duration + 0.05);
    } catch (err) {
      /* audio unavailable */
    }
  }

  const sounds = {
    tile: () => tone(660, 0.12),
    tick: () => tone(880, 0.08, 0, 0.15),
    end: () => {
      tone(784, 0.35, 0);
      tone(659, 0.35, 0.3);
      tone(523, 0.7, 0.6);
    },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, i * 0.15)),
  };

  // ------------------------------------------------------------------
  // Timer
  // ------------------------------------------------------------------

  function startTimer() {
    stopTimer();
    if (state.round?.phase !== "running") return;
    const duration = roundSeconds() * 1000;
    timer = { endsAt: state.round.endsAt, duration, lastSecond: null };
    timer.handle = setInterval(tickTimer, 100);
    tickTimer();
  }

  function stopTimer() {
    if (timer) clearInterval(timer.handle);
    timer = null;
  }

  function tickTimer() {
    if (!timer) return;
    const left = Math.max(0, timer.endsAt - Date.now());
    const seconds = Math.ceil(left / 1000);
    if (seconds !== timer.lastSecond) {
      timer.lastSecond = seconds;
      if (seconds > 0 && seconds <= 5) sounds.tick();
    }
    updateTimerDom(left, timer.duration);
    if (left <= 0) {
      sounds.end();
      endThinking();
    }
  }

  function updateTimerDom(left, duration) {
    const modalClock = document.getElementById("modal-timer-seconds");
    if (modalClock) modalClock.textContent = String(Math.ceil(left / 1000));
    const el = document.getElementById("timer");
    if (!el) return;
    const fraction = duration > 0 ? left / duration : 0;
    const circle = el.querySelector(".progress");
    const length = 2 * Math.PI * 45;
    circle.setAttribute("stroke-dasharray", `${length}`);
    circle.setAttribute("stroke-dashoffset", `${length * (1 - fraction)}`);
    el.querySelector(".seconds").textContent = String(Math.ceil(left / 1000));
    el.classList.toggle("warning", left <= 10000);
    el.classList.toggle("done", left <= 0);
  }

  function timerHtml(seconds) {
    return `
      <div class="timer" id="timer" role="timer" aria-label="${tr("Χρόνος", "Time")}">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle class="track" cx="50" cy="50" r="45" fill="none" stroke-width="8"></circle>
          <circle class="progress" cx="50" cy="50" r="45" fill="none" stroke-width="8"
            stroke-linecap="round"></circle>
        </svg>
        <div class="seconds">${seconds}</div>
      </div>`;
  }

  // ------------------------------------------------------------------
  // Game flow
  // ------------------------------------------------------------------

  function newLettersRound() {
    letterSource = letters.createLetterSource({ language: state.settings.language, englishBagVersion: 2 });
    return {
      type: T.LETTERS,
      englishBagVersion: 2,
      phase: "pick",
      tiles: [],
      answers: ["", ""],
      results: null,
      overrides: [null, null],
      points: null,
      recorded: false,
    };
  }

  function newNumbersRound() {
    return {
      type: T.NUMBERS,
      phase: "choose",
      numbers: [],
      target: null,
      solution: null,
      answers: ["", ""],
      results: null,
      points: null,
      recorded: false,
    };
  }

  function makeRound(type) {
    return type === T.NUMBERS ? newNumbersRound() : newLettersRound();
  }

  function startRound(type) {
    stopTimer();
    update((s) => {
      s.round = makeRound(type);
    });
  }

  function startMatch(names, formatId, matchRef, headStart, { clearBracket = false } = {}) {
    stopTimer();
    update((s) => {
      s.match = T.createMatch(names, formatId, headStart, LNG.random.system);
      if (clearBracket) s.bracket = null;
      s.matchRef = matchRef || null;
      s.view = "match";
      const type = T.nextRoundType(s.match);
      s.round = type ? makeRound(type) : null;
    });
  }

  function pickLetter(kind) {
    const round = state.round;
    if (!round || round.type !== T.LETTERS || round.phase !== "pick") return;
    const allowed = letters.allowedKinds(round.tiles, lettersRules());
    if (!allowed[kind]) return;
    const letter = kind === "vowel" ? letterSource.drawVowel() : letterSource.drawConsonant();
    sounds.tile();
    update((s) => {
      s.round.settings ||= { ...s.settings };
      s.round.tiles.push(letter);
      s.round.justAdded = s.round.tiles.length - 1;
      if (s.round.tiles.length >= s.round.settings.letterCount) s.round.phase = "ready";
    });
  }

  function chooseLarge(count) {
    const round = state.round;
    if (!round || round.type !== T.NUMBERS || round.phase !== "choose") return;
    if (!numbers.allowedLargeCounts(numbersRules()).includes(count)) return;
    update((s) => {
      s.round.phase = "working";
      delete s.round.error;
      delete s.round.errorEn;
      s.round.settings = { ...s.settings };
    });
    // Let the browser paint the "working" message before the search.
    setTimeout(() => {
      if (state.round !== round) return;
      try {
        const created = numbers.createRound(count, numbersRules());
        sounds.tile();
        update((s) => {
          s.round.numbers = created.numbers;
          s.round.target = created.target;
          s.round.solution = created.solution;
          s.round.large = count;
          s.round.phase = "ready";
        });
      } catch (err) {
        update((s) => {
          s.round.phase = "choose";
          s.round.error = err.messageEl || err.message;
          s.round.errorEn = err.messageEn || "No reachable target found. Try another draw.";
          delete s.round.settings;
        });
      }
    }, 30);
  }

  function beginThinking() {
    if (clockRecovery || !state.round || state.round.phase !== "ready" ||
        (state.round.type === T.LETTERS && !loadedDictionary(roundSettings().language))) return;
    update((s) => {
      s.round.phase = "running";
      s.round.endsAt = Date.now() + roundSeconds() * 1000;
    });
    startTimer();
  }

  function requestEndThinking() {
    const round = state.round;
    if (round?.phase !== "running") return;
    askConfirmation(tr("Να λήξει ο χρόνος τώρα;", "End the timer now?"), () => {
      if (state.round === round && round.phase === "running") endThinking();
    });
  }

  function endThinking() {
    stopTimer();
    if (state.round?.phase !== "running") return;
    update((s) => {
      s.round.phase = "answers";
      delete s.round.endsAt;
    });
  }

  function effectiveLetterResult(result, override) {
    if (!result || result.status === "empty") return null;
    if (override === "reject" || (override === "reject-forget" && result.status === "valid" && result.accepted)) {
      return Object.assign({}, result, { status: "rejected" });
    }
    if (["accept", "accept-once"].includes(override) && result.status === "dictionary") {
      return Object.assign({}, result, { status: "valid", accepted: true, roundOnly: override === "accept-once" });
    }
    // A name-list-only spelling can have a genuine common-word meaning (e.g.
    // chile, a pepper). A judge must explicitly confirm that meaning each
    // round: the uppercase answer alone cannot establish the intended sense.
    if (override === "accept-ordinary" && result.status === "proper-name") {
      return Object.assign({}, result, { status: "valid", accepted: true, ordinarySense: true });
    }
    if (override === "accept-classroom" && result.status === "classroom-review") {
      return Object.assign({}, result, { status: "valid", accepted: true, roundOnly: true, classroomApproved: true });
    }
    return result;
  }

  function canOverride(result, value, allowProperNames) {
    const status = result?.status;
    return ["accept", "accept-once"].includes(value) ? status === "dictionary"
      : value === "accept-classroom" ? status === "classroom-review"
        : value === "accept-ordinary" ? status === "proper-name" && !allowProperNames
          : value === "reject-forget" ? status === "valid" && result.accepted === true
            : value === "reject" && ["valid", "dictionary", "proper-name", "classroom-review"].includes(status);
  }

  function requiresRuling(round) {
    return Boolean(round.results?.some((result, i) =>
      ["dictionary", "proper-name", "classroom-review"].includes(result?.status) &&
      !canOverride(result, round.overrides?.[i], roundSettings().allowProperNames)));
  }

  function checkLetterAnswers(round) {
    const { language, allowProperNames, classroomFilter } = roundSettings();
    const data = loadedDictionary(language);
    if (!data) return false;
    round.results = round.answers.map((a) => letters.checkWord(a, round.tiles, data.dictionary, {
      language, properNames: data.names, allowProperNames, classroomFilter,
    }));
    round.overrides = round.results.map((result, i) => {
      const override = round.overrides?.[i];
      return canOverride(result, override, allowProperNames) ? override : null;
    });
    return true;
  }

  function checkNumberAnswers(round) {
    // Calculations are language-independent; errors contain both translations.
    // Like all UI labels, the fallback message follows the current interface.
    round.results = round.answers.map((a) =>
      String(a).trim() ? numbers.checkCalculation(a, round.numbers, state.settings.language) : null
    );
  }

  function checkAnswers() {
    if (!state.round || state.round.phase !== "answers" ||
        (state.round.type === T.LETTERS && !loadedDictionary(roundSettings().language))) return;
    update((s) => {
      const round = s.round;
      if (round.type === T.LETTERS) checkLetterAnswers(round);
      else checkNumberAnswers(round);
    });
  }

  function setOverride(team, value) {
    const round = state.round;
    if (round?.type !== T.LETTERS || round.phase !== "answers" || ![0, 1].includes(team) ||
        !loadedDictionary(roundSettings().language)) return;
    const result = round.results?.[team];
    if (!canOverride(result, value, roundSettings().allowProperNames)) return;
    update(() => {
      round.overrides[team] = round.overrides[team] === value ? null : value;
    });
  }

  // Knowledge mutations occur only with the recorded score, so undo can
  // reverse the exact changes instead of guessing from the winning answer.
  function applyLearning(round) {
    const { language, allowProperNames } = roundSettings();
    const data = loadedDictionary(language);
    const dict = allowProperNames ? data.names : data.dictionary;
    const changes = [];
    round.results.forEach((result, i) => {
      const override = round.overrides[i];
      if (!canOverride(result, override, allowProperNames)) return;
      const word = result.word;
      if (override === "accept" && !dict.has(word)) {
        dict.accept(word);
        changes.push({ word, added: true });
      } else if (override === "reject-forget" && dict.has(word) && !dict.hasListed(word)) {
        dict.reject(word);
        changes.push({ word, added: false });
      }
    });
    return { language, allowProperNames, changes };
  }

  function learningUndoPlan(entry) {
    const detail = entry?.detail;
    const learning = detail?.learning;
    if (entry?.type !== T.LETTERS || !isObject(learning)) return;
    const { language, allowProperNames, changes } = learning;
    if (!["el", "en"].includes(language) || typeof allowProperNames !== "boolean" ||
        !Array.isArray(changes) || changes.length > 2 || !pair(detail.words, string) ||
        typeof detail.tiles !== "string") return;
    const alphabet = language === "en" ? /^[A-Z]+$/ : /^[Α-Ω]+$/;
    if (!alphabet.test(detail.tiles) || detail.tiles.length > 10) return;
    // A verified, empty learning delta needs no dictionary lookup.
    if (!changes.length) return { changes };
    const data = loadedDictionary(language);
    if (!data) return;
    const dict = allowProperNames ? data.names : data.dictionary;
    const seen = new Set();
    const isBundled = (word) => data.dictionary.hasListed(word) || data.names.hasListed(word);
    // Reject malformed or inconsistent metadata as a whole. A dictionary
    // update may promote a learned word into a bundled list: validate its
    // history too, but do not require the old learned membership to survive.
    for (const change of changes) {
      if (!isObject(change) || !string(change.word) || !alphabet.test(change.word) ||
          change.word.length > 10 || typeof change.added !== "boolean" ||
          seen.has(change.word) || !detail.words.includes(change.word) ||
          !letters.canForm(change.word, [...detail.tiles]) ||
          (!isBundled(change.word) && dict.has(change.word) !== change.added)) return;
      seen.add(change.word);
    }
    return { dict, isBundled, changes };
  }

  function undoLearning(plan) {
    if (!plan) return;
    const { dict, isBundled, changes } = plan;
    for (const { word, added } of changes) {
      if (added) dict.reject(word); // deletes only learned extras, never a bundled word
      else if (!isBundled(word)) dict.accept(word);
    }
  }

  function reveal() {
    const round = state.round;
    if (!round || round.recorded || round.phase !== "answers" ||
        (round.type === T.LETTERS && !loadedDictionary(roundSettings().language))) return;
    if (!round.results) checkAnswers();
    // Enter and direct reveal both require an explicit ruling where the
    // dictionary or the classroom/name policy cannot decide the meaning.
    if (round.type === T.LETTERS && requiresRuling(round)) return;
    if (round.type === T.NUMBERS && tiebreakIssue(state.match, round)) return;
    update((s) => {
      const r = s.round;
      let points;
      let detail;
      if (r.type === T.LETTERS) {
        const effective = r.results.map((res, i) => effectiveLetterResult(res, r.overrides[i]));
        points = letters.awardLetters(effective, lettersRules());
        detail = { tiles: r.tiles.join(""), words: effective.map((e) => (e ? e.word : "")) };
      } else {
        const rules = T.isTiebreak(s.match) ? { scoring: "tiebreak" } : numbersRules();
        points = numbers.awardNumbers(r.results, r.target, rules);
        detail = { numbers: r.numbers.slice(), target: r.target, values: r.results.map((e) => (e && e.ok ? e.value : null)) };
      }
      let scored;
      try {
        scored = T.recordRound(s.match, { type: r.type, points, detail });
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        r.scoreLimit = true;
        return;
      }
      delete r.scoreLimit;
      if (r.type === T.LETTERS) {
        const index = scored.history.length - 1;
        scored.history[index] = { ...scored.history[index], detail: { ...detail, learning: applyLearning(r) } };
      }
      r.points = points;
      r.phase = "reveal";
      r.recorded = true;
      s.match = scored;
      if (T.winnerOf(s.match) !== null) sounds.win();
    });
  }

  function tiebreakIssue(match, round) {
    if (!match || !T.isTiebreak(match)) return null;
    const active = round?.type === T.NUMBERS && !round.recorded && round.phase !== "reveal";
    if (!active && T.winnerOf(match) !== null) return null;
    if (T.carriedDeductions(match).some(Boolean)) return "carry";
    return active && match.scores[0] !== match.scores[1] ? "unequal" : null;
  }

  function reconcileCarriedDeductions() {
    const match = state.match;
    if (tiebreakIssue(match, state.round) !== "carry") return;
    const amounts = T.carriedDeductions(match).map((amount, i) => amount ? `${match.teams[i]}: ${amount}` : null)
      .filter(Boolean).join(" · ");
    askConfirmation(tr(`Να ακυρωθούν ρητά οι εκκρεμείς αφαιρέσεις (${amounts}) ώστε ο γύρος ισοπαλίας να κριθεί από έναν πόντο; Οι ορατοί πόντοι και οι λοιπές διορθώσεις δεν αλλάζουν.`,
      `Cancel the carried deductions (${amounts}) so the tiebreak can be decided by one point? Visible scores and other adjustments do not change.`), () => {
      if (state.match !== match) return;
      update((s) => { s.match = T.reconcileDeductions(match); });
    });
  }

  function nextStep() {
    const match = state.match;
    if (!match) return;
    if (T.winnerOf(match) !== null) {
      update((s) => {
        s.view = "result";
      });
      return;
    }
    if (tiebreakIssue(match, state.round)) return;
    const type = T.nextRoundType(match);
    if (type) startRound(type);
  }

  function finishMatch() {
    if (!state.match) return;
    const winnerSlot = T.winnerOf(state.match);
    if (winnerSlot === null) {
      update((s) => { s.view = "match"; });
      return;
    }
    const match = state.match;
    askConfirmation(tr("Να οριστικοποιηθεί το αποτέλεσμα του αγώνα;", "Finalize the match result?"), () => {
      if (state.match !== match || T.winnerOf(match) !== winnerSlot) return;
      update((s) => {
        if (s.bracket && s.matchRef) {
          s.bracket = T.setWinner(s.bracket, s.matchRef.round, s.matchRef.match, s.matchRef.teams[winnerSlot]);
          s.view = "bracket";
        } else {
          s.view = "home";
        }
        s.match = null;
        s.matchRef = null;
        s.round = null;
      });
    });
  }

  function correctWinner(r, m) {
    const b = state.bracket;
    const match = b?.rounds[r]?.[m];
    if (!match || match.winner === null || !match.slots.every(Number.isInteger)) return;
    const next = match.slots[0] === match.winner ? match.slots[1] : match.slots[0];
    const cleared = T.dependentResults(b, r, m).length;
    const ref = state.matchRef;
    const dropsMatch = Boolean(state.match && ref && ref.round > r && ref.match === (m >> (ref.round - r)));
    const question = tr(`Να οριστεί νικητής η ομάδα «${b.teams[next]}» αντί για την ομάδα «${b.teams[match.winner]}»;`,
      `Set “${b.teams[next]}” as the winner instead of “${b.teams[match.winner]}”?`) +
      (cleared ? tr(cleared === 1 ? " Θα διαγραφεί και 1 επόμενο αποτέλεσμα που εξαρτάται από αυτό."
        : ` Θα διαγραφούν και ${cleared} επόμενα αποτελέσματα που εξαρτώνται από αυτό.`,
        ` This also clears ${cleared} later result(s) that depend on it.`) : "") +
      (dropsMatch ? tr(" Ο ενεργός αγώνας εξαρτάται από αυτό και θα χαθεί μαζί με το σκορ του.",
        " The active match depends on it and will be lost with its score.") : "");
    askConfirmation(question, () => {
      if (state.bracket !== b) return;
      update((s) => {
        s.bracket = T.correctWinner(b, r, m);
        if (dropsMatch) {
          s.match = null;
          s.matchRef = null;
          s.round = null;
        }
      });
    });
  }

  function undoLastRound() {
    if (!state.match || state.match.history.length === 0) return;
    const entry = state.match.history.at(-1);
    const language = entry.detail?.learning?.language;
    if (entry.type === T.LETTERS && ["el", "en"].includes(language) &&
        Array.isArray(entry.detail?.learning?.changes) && entry.detail.learning.changes.length) {
      const record = requestDictionary(language);
      if (record.status !== "ready") {
        undoLoadingEntry = entry;
        render();
        return;
      }
    }
    undoLoadingEntry = null;
    const plan = learningUndoPlan(entry);
    let question = entry.type !== T.LETTERS
      ? tr("Αναίρεση του τελευταίου γύρου και των πόντων του;", "Undo the last round and its points?")
      : plan
        ? tr("Αναίρεση του τελευταίου γύρου; Οι πόντοι του και οι αλλαγές στις αποθηκευμένες λέξεις αναιρούνται.", "Undo the last round? Its points and learned-word changes will be reversed.")
        : tr("Αναίρεση των πόντων του τελευταίου γύρου; Δεν υπάρχουν επαληθεύσιμα στοιχεία αλλαγών στις αποθηκευμένες λέξεις και αυτές θα μείνουν ως έχουν.", "Undo the last round's points? Learned words will stay unchanged because their changes cannot be verified.");
    question += tr(" Οι χειροκίνητες διορθώσεις σκορ διατηρούνται.", " Manual score adjustments are retained.");
    if (state.round && !state.round.recorded) {
      question += tr(" Ο τρέχων μη βαθμολογημένος γύρος θα χαθεί μαζί με τυχόν κλήρωση, απαντήσεις και χρόνο.",
        " The current unscored round will be discarded, including any draw, answers and timer.");
    }
    const match = state.match;
    askConfirmation(question, () => {
      if (state.match !== match) return;
      stopTimer();
      update((s) => {
        undoLearning(plan);
        s.match = T.undoRound(s.match);
        s.view = "match";
        const type = T.nextRoundType(s.match) || entry.type;
        s.round = makeRound(type);
      });
    });
  }

  // Repair a just-scored round without drawing again. Only offer this when
  // its evidence agrees with history and learning can be reversed safely.
  function rescorePlan() {
    const { round, match } = state;
    const entry = match?.history.at(-1);
    if (!round?.recorded || round.phase !== "reveal" || !entry || entry.type !== round.type ||
        !pair(round.points, Number.isFinite) || !pair(entry.points, Number.isFinite) ||
        round.points.some((p, i) => p !== entry.points[i])) return null;
    if (round.type === T.LETTERS) {
      if (!loadedDictionary(roundSettings().language)) return null;
      if (entry.detail?.tiles !== round.tiles.join("") || !pair(round.results, (v) => v == null || isObject(v)) ||
          !pair(entry.detail?.words, string) || entry.detail.words.some((word, i) =>
            word !== (effectiveLetterResult(round.results[i], round.overrides?.[i])?.word || "")) ||
          entry.detail.learning?.language !== roundSettings().language ||
          entry.detail.learning?.allowProperNames !== roundSettings().allowProperNames) return null;
      const learning = learningUndoPlan(entry);
      if (!learning) return null;
      return { learning };
    }
    if (!Array.isArray(entry.detail?.numbers) || entry.detail.numbers.length !== round.numbers.length ||
        entry.detail.numbers.some((n, i) => n !== round.numbers[i]) || entry.detail.target !== round.target ||
        !pair(round.results, (v) => v == null || isObject(v)) ||
        !pair(entry.detail?.values, (v) => v === null || Number.isFinite(v)) ||
        entry.detail.values.some((value, i) => value !== (round.results[i]?.ok ? round.results[i].value : null))) return null;
    return {};
  }

  function rescoreRound() {
    const round = state.round;
    const match = state.match;
    const plan = rescorePlan();
    if (!plan) return;
    askConfirmation(tr("Να διορθωθεί η τελευταία βαθμολογία; Οι πόντοι και η εκμάθηση αυτού του γύρου αναιρούνται, αλλά η κλήρωση, οι απαντήσεις και οι χειροκίνητες διορθώσεις σκορ παραμένουν.",
      "Correct the last round score? Its points and learning are undone, but the draw, answers and manual score adjustments are retained."), () => {
      if (state.round !== round || state.match !== match) return;
      update((s) => {
        undoLearning(plan.learning);
        s.match = T.undoRound(match);
        s.view = "match";
        round.phase = "answers";
        round.recorded = false;
        round.points = null;
        round.results = null;
        if (round.type === T.LETTERS) checkLetterAnswers(round);
        else checkNumberAnswers(round);
      });
    });
  }

  // ------------------------------------------------------------------
  // Rendering
  // ------------------------------------------------------------------

  function controlKey(el) {
    if (!el?.matches?.(FOCUSABLE + ", #settings-error")) return null;
    const attrs = CONTROL_KEYS.map((attr) => el.getAttribute(attr));
    return attrs.some((v) => v !== null) ? JSON.stringify([el.tagName, ...attrs]) : null;
  }

  function focusEquivalent(scope, key) {
    if (!key || !scope) return null;
    return Array.from(scope.querySelectorAll(FOCUSABLE + ", #settings-error")).find((el) => controlKey(el) === key);
  }

  function render() {
    if (["match", "result"].includes(state.view) && state.round?.type === T.LETTERS) {
      requestDictionary(roundSettings().language);
      recheckRestoredRound();
    }
    if (undoLoadingEntry !== state.match?.history.at(-1)) undoLoadingEntry = null;
    const active = document.activeElement;
    const oldModal = app.querySelector(".modal");
    const hadModal = Boolean(oldModal);
    const inScope = (oldModal || app).contains?.(active);
    const previousKey = inScope ? controlKey(active) : null;
    if (state.modal && !hadModal) modalOpener ||= previousKey;
    const gateStatus = state.round?.type === T.LETTERS && ["ready", "answers"].includes(state.round.phase)
      ? lexicons.get(roundSettings().language)?.status : "";
    const nextView = [state.view, state.round?.type, state.round?.phase, state.modal, gateStatus].join(":");
    const viewChanged = renderedView !== nextView;
    renderedView = nextView;
    const views = {
      home: renderHome,
      "setup-tournament": renderSetupTournament,
      "setup-match": renderSetupMatch,
      bracket: renderBracket,
      match: renderMatch,
      result: renderResult,
    };
    const screen = recoveryControlsHtml() + (views[state.view] || renderHome)();
    app.innerHTML = state.modal ? '<div class="game-screen" inert>' + screen + '</div>' + renderModal() : screen;
    fitBracketNames();
    document.title = activeTitle();
    if (document.documentElement) document.documentElement.lang = state.settings.language;
    showSaveNotice();
    showAudioNotice();
    if (state.view === "match" && state.round && state.round.phase === "running" && timer) {
      updateTimerDom(Math.max(0, timer.endsAt - Date.now()), timer.duration);
    }
    const modal = app.querySelector(".modal");
    const scope = modal || app;
    const restoring = hadModal && !modal ? modalOpener : (hadModal && modal) || !viewChanged ? previousKey : null;
    if (!modal) modalOpener = null;
    const equivalent = focusEquivalent(scope, restoring);
    const target = equivalent || (viewChanged || previousKey ? scope.querySelector("[data-autofocus]") : null) ||
      (modal && (viewChanged || previousKey) ? modal : null);
    if (target) {
      target.focus();
      if (equivalent && typeof active?.selectionStart === "number" && typeof target.setSelectionRange === "function") {
        target.setSelectionRange(active.selectionStart, active.selectionEnd);
      }
    }
    const settingsStatus = document.getElementById("settings-status");
    if (settingsStatus && settingsStatus !== app) {
      const error = state.modal === "settings" ? state.settingsError || "" : "";
      if (settingsStatus.textContent !== error) settingsStatus.textContent = error;
    }
    for (const [id, message] of [["setup-status", !modal && ["setup-tournament", "setup-match"].includes(state.view) ? state.setupError || "" : ""],
      ["draw-status", !modal && state.view === "match" && state.round?.type === T.NUMBERS && state.round.phase === "choose"
        ? drawError(state.round) : ""]]) {
      const region = document.getElementById(id);
      if (region && region !== app && region.textContent !== message) region.textContent = message;
    }
    const status = document.getElementById("answer-status");
    if (status && status !== app) {
      const results = !modal && state.view === "match" ? Array.from(app.querySelectorAll(".answer .verdict"))
        .map((verdict, index) => teamNames()[index] + ": " + verdict.textContent).join(". ") || drawAnnouncement(state.round) : "";
      if (status.textContent !== results) status.textContent = results;
    }
  }

  /** Text for the shared status region after a tile or number draw. */
  function drawAnnouncement(round) {
    if (round?.type === T.LETTERS && round.phase === "pick" && round.tiles.length) {
      return `${tr("Νέο γράμμα:", "New letter:")} ${round.tiles.at(-1)} (${round.tiles.length}/${roundSettings().letterCount})`;
    }
    if (round?.phase !== "ready") return "";
    return round.type === T.LETTERS
      ? `${tr("Γράμματα:", "Letters:")} ${round.tiles.join(", ")}`
      : `${tr("Αριθμοί:", "Numbers:")} ${round.numbers.join(", ")}. ${tr("Στόχος:", "Target:")} ${round.target}`;
  }

  function titleHtml() {
    const t = esc(activeTitle());
    return `<h1 class="title"><span class="t-letters">${t}</span></h1>`;
  }

  function originNotice() {
    return tr(
      "Ανεξάρτητο σχολικό παιχνίδι εμπνευσμένο από τηλεπαιχνίδια λέξεων και αριθμών. Δεν αποτελεί επίσημη έκδοση εκπομπής. Ο τίτλος δεν υποδηλώνει συνεργασία ή έγκριση από τρίτους.",
      "An independent classroom game inspired by TV game shows about words and numbers. It is not an official edition of any show. The title implies no affiliation or endorsement."
    );
  }

  function teamPrivacyHint() {
    return tr("Χρησιμοποιήστε ψευδώνυμα ομάδων, χωρίς ονόματα παιδιών. Τα ονόματα των ομάδων και οι απαντήσεις προβάλλονται και μπορεί να αποθηκευτούν τοπικά.",
      "Use team nicknames without children’s names. Team names and answers are displayed and may be saved locally.");
  }

  function renderHome() {
    const hasMatch = Boolean(state.match);
    const hasBracket = Boolean(state.bracket);
    return `
      <main class="home">
        ${titleHtml()}
        <p class="origin">${originNotice()}</p>
        <div class="subtitle">${tr("Ομαδικές προκλήσεις", "Team challenges")} · ${state.settings.letterCount} ${tr("γράμματα", "letters")} ·
          ${state.settings.secondsLetters}″ ${tr("για λέξεις", "for words")} · ${state.settings.secondsNumbers}″ ${tr("για αριθμούς", "for numbers")}</div>
        <div class="menu">
          ${hasMatch ? `<button class="primary big" data-action="resume-match">${tr("Συνέχεια ματς", "Resume match")}</button>` : ""}
          ${hasBracket ? `<button class="big" data-action="show-bracket">${tr("Ταμπλό τουρνουά", "Tournament bracket")}</button>` : ""}
          <button class="big ${hasMatch ? "" : "primary"}" data-action="setup-tournament">${tr("Νέο τουρνουά", "New tournament")}</button>
          <button class="big" data-action="setup-match">${tr("Ένα ματς", "Single match")}</button>
          <button class="big" data-action="free-play">${tr("Ελεύθερο παιχνίδι", "Free play")}</button>
        </div>
        <p class="hint" style="margin-top:2rem">
          <button class="ghost" data-action="open-settings">${tr("Ρυθμίσεις", "Settings")}</button>
          <button class="ghost" data-action="open-help">${tr("Κανόνες και πλήκτρα", "Rules and keys")}</button>
          <button class="ghost" data-action="fullscreen">${tr("Πλήρης οθόνη", "Full screen")}</button>
          <button class="ghost" data-action="open-data">${tr("Αποθήκευση και αντίγραφα", "Saves and backups")}</button>
        </p>
        <p class="hint">${tr("Λεξικό:", "Dictionary:")} ${loadedDictionary(state.settings.language)
          ? loadedDictionary(state.settings.language).dictionary.words.length.toLocaleString(state.settings.language) + " " + tr("λέξεις", "words")
          : tr("Φορτώνεται όταν χρειαστεί", "Loaded when needed")}</p>
      </main>`;
  }

  function formatOptions(selected, includeFree) {
    return ["short", "standard", "final"].concat(includeFree ? ["free"] : [])
      .map((id) => {
        const f = T.FORMATS[id];
        const desc = f.rounds.length
          ? f.rounds.map((r) => (r === T.LETTERS ? tr("Γ", "L") : tr("Α", "N"))).join("-")
          : tr("ο παρουσιαστής διαλέγει κάθε γύρο", "the presenter chooses each round");
        return `<option value="${id}" ${id === selected ? "selected" : ""}>${localFormat(f)} (${desc})</option>`;
      })
      .join("");
  }

  function setupDefaults(view) {
    if (view === "setup-tournament") {
      const names = state.setupTeams || [tr("Ε΄ – Ομάδα 1", "Grade 5 – Team 1"), tr("Ε΄ – Ομάδα 2", "Grade 5 – Team 2"),
        tr("Στ΄ – Ομάδα 1", "Grade 6 – Team 1"), tr("Στ΄ – Ομάδα 2", "Grade 6 – Team 2")];
      return {
        names: Array.from({ length: T.MAX_TEAMS }, (_, i) => names[i] ?? ""),
        headStarts: Array.from({ length: T.MAX_TEAMS }, (_, i) => String(state.setupHeadStarts?.[i] ?? 0)),
        format: state.setupMatchFormat || "standard",
        bracketDraw: state.setupBracketDraw || "random",
        finalFormat: state.setupFinalFormat || "final",
      };
    }
    return { names: [tr("Ομάδα Α", "Team A"), tr("Ομάδα Β", "Team B")], headStarts: ["0", "0"], format: "standard" };
  }

  function setupViewForForm(form) {
    return form?.id === "tournament-form" ? "setup-tournament"
      : form?.id === "match-form" ? "setup-match" : null;
  }

  function captureSetupDraft(form, data, force = false) {
    const view = setupViewForForm(form);
    if (!view || state.view !== view || state.modal) return null;
    const defaults = setupDefaults(view);
    const values = data || new FormData(form);
    const draft = {
      names: values.getAll("team").map(String),
      headStarts: values.getAll("headStart").map(String),
      format: values.get(view === "setup-tournament" ? "matchFormat" : "format") ?? defaults.format,
      ...(view === "setup-tournament" ? {
        bracketDraw: values.get("bracketDraw") ?? defaults.bracketDraw,
        finalFormat: values.get("finalFormat") ?? defaults.finalFormat,
      } : {}),
    };
    // Do not turn untouched translated default labels into a draft merely
    // because the user opened Settings to change the interface language.
    if (force || setupDrafts.has(view) || JSON.stringify(draft) !== JSON.stringify(defaults)) {
      setupDrafts.set(view, draft);
    }
    return draft;
  }

  function captureVisibleSetup() {
    if (state.modal) return;
    const id = state.view === "setup-tournament" ? "tournament-form"
      : state.view === "setup-match" ? "match-form" : null;
    if (id) {
      const form = app.querySelector("#" + id);
      if (form) captureSetupDraft(form);
    }
  }

  function resetSetupDraft() {
    captureVisibleSetup();
    const view = state.view;
    if (!["setup-tournament", "setup-match"].includes(view) || state.modal) return;
    const reset = () => {
      if (state.view !== view) return;
      setupDrafts.delete(view);
      state.setupError = null;
    };
    if (setupDrafts.has(view)) askConfirmation(tr("Να επανέλθει η φόρμα στις αρχικές τιμές; Οι μη καταχωρισμένες αλλαγές θα χαθούν. Το παιχνίδι και το τουρνουά δεν αλλάζουν.",
      "Reset this form to its initial values? Unsubmitted changes will be discarded. The game and tournament will not change."), reset);
    else { reset(); render(); }
  }

  function setupControlsHtml() {
    return `<div class="actions">
      <button type="button" class="ghost" data-action="open-settings">${tr("Ρυθμίσεις", "Settings")}</button>
      <button type="button" class="ghost" data-action="open-help">${tr("Κανόνες και πλήκτρα", "Rules and keys")}</button>
      <button type="button" class="ghost" data-action="reset-setup">${tr("Επαναφορά φόρμας", "Reset form")}</button>
    </div>`;
  }

  // Text with numeric input mode preserves partially typed tokens (e.g. "-")
  // across a re-render; number inputs sanitize such edits to the empty string.
  // Validate the same 0..50 whole-point range on actual submission.
  function setupHeadStartValues(raw) {
    const values = raw.map((entry) => {
      const text = entry.trim();
      return text === "" ? 0 : /^[0-9]+$/.test(text) ? Number(text) : NaN;
    });
    return values.every((number) => Number.isInteger(number) && number >= 0 && number <= 50) ? values : null;
  }

  function setupHeadStartError() {
    return tr("Το αβάντζ πρέπει να είναι ακέραιος 0–50 (ή κενό για 0).", "Head starts must be whole numbers from 0–50 (or blank for 0).");
  }

  function renderSetupTournament() {
    const draft = setupDrafts.get("setup-tournament") || setupDefaults("setup-tournament");
    const saved = draft.names;
    const savedHs = draft.headStarts;
    const described = state.setupError ? ' aria-describedby="setup-error"' : "";
    const rows = [];
    for (let i = 0; i < T.MAX_TEAMS; i += 1) {
      rows.push(`<div class="team-row"><input name="team"${described} maxlength="40" value="${esc(saved[i] || "")}" placeholder="${tr("Ομάδα", "Team")} ${i + 1}" aria-label="${tr("Ομάδα", "Team")} ${i + 1}">
        <input name="headStart"${described} type="text" inputmode="numeric" value="${esc(savedHs[i] ?? "0")}" aria-label="${tr("Αβάντζ ομάδας", "Team head start")} ${i + 1}" title="${tr("Αβάντζ (πόντοι εκκίνησης)", "Head start (starting points)")}"></div>`);
    }
    return `
      <main class="setup">
        <h1>${tr("Νέο τουρνουά (νοκ-άουτ)", "New knockout tournament")}</h1>
        ${setupControlsHtml()}
        <p class="hint">${teamPrivacyHint()}</p>
        <p class="hint"> ${tr(`Γράψτε 2–${T.MAX_TEAMS} ομάδες. Με την προεπιλεγμένη κλήρωση, οι θέσεις και οι απευθείας προκρίσεις
          επιλέγονται τυχαία μία φορά. Για προκαθορισμένη σειρά αλλάξτε την επιλογή παρακάτω.
          Ο αριθμός δίπλα σε κάθε ομάδα είναι το <strong>αβάντζ</strong>: πόντοι με τους οποίους ξεκινά κάθε ματς της,
          όταν μικρότερη τάξη παίζει με μεγαλύτερη (π.χ. Γ΄–Δ΄ με Ε΄–Στ΄). Δώστε ακέραιο 0–50 (ή αφήστε κενό για 0).`,
          `Enter 2–${T.MAX_TEAMS} teams. By default, positions and byes are randomly drawn once.
          To use an agreed order, change the option below. The number beside each team is its <strong>head start</strong>:
          starting points for each match when a younger grade plays an older one. Enter a whole number 0–50 (or leave blank for 0).`)}</p>
        <form id="tournament-form" autocomplete="off">
          <div class="team-list">${rows.join("")}</div>
          <div class="field"><label for="bracketDraw">${tr("Σειρά ομάδων", "Team order")}</label>
            <select id="bracketDraw" name="bracketDraw">
              <option value="random" ${draft.bracketDraw !== "fixed" ? "selected" : ""}>${tr("Τυχαία κλήρωση", "Random draw")}</option>
              <option value="fixed" ${draft.bracketDraw === "fixed" ? "selected" : ""}>${tr("Με τη σειρά δήλωσης", "Entered order")}</option>
            </select></div>
          <div class="field"><label for="matchFormat">${tr("Ματς πριν τον τελικό", "Matches before the final")}</label>
            <select id="matchFormat" name="matchFormat">${formatOptions(draft.format)}</select></div>
          <div class="field"><label for="finalFormat">${tr("Τελικός", "Final")}</label>
            <select id="finalFormat" name="finalFormat">${formatOptions(draft.finalFormat)}</select></div>
          ${state.setupError ? `<p id="setup-error" class="error-text">${esc(state.setupError)}</p>` : ""}
          <div class="actions">
            <button type="button" data-action="go-home">${tr("Πίσω", "Back")}</button>
            <button type="submit" class="primary"${described}>${tr("Δημιουργία ταμπλό", "Create bracket")}</button>
          </div>
        </form>
      </main>`;
  }

  function renderSetupMatch() {
    const draft = setupDrafts.get("setup-match") || setupDefaults("setup-match");
    const described = state.setupError ? ' aria-describedby="setup-error"' : "";
    return `
      <main class="setup">
        <h1>${tr("Ένα ματς", "Single match")}</h1>
        ${setupControlsHtml()}
        <p class="hint">${teamPrivacyHint()}</p>
        <form id="match-form" autocomplete="off">
          <div class="team-list">
            <div class="team-row"><input name="team"${described} maxlength="40" value="${esc(draft.names[0] ?? "")}" aria-label="${tr("Πρώτη ομάδα", "First team")}">
              <input name="headStart"${described} type="text" inputmode="numeric" value="${esc(draft.headStarts[0] ?? "0")}" aria-label="${tr("Αβάντζ πρώτης ομάδας", "First team head start")}" title="${tr("Αβάντζ (πόντοι εκκίνησης)", "Head start (starting points)")}"></div>
            <div class="team-row"><input name="team"${described} maxlength="40" value="${esc(draft.names[1] ?? "")}" aria-label="${tr("Δεύτερη ομάδα", "Second team")}">
              <input name="headStart"${described} type="text" inputmode="numeric" value="${esc(draft.headStarts[1] ?? "0")}" aria-label="${tr("Αβάντζ δεύτερης ομάδας", "Second team head start")}" title="${tr("Αβάντζ (πόντοι εκκίνησης)", "Head start (starting points)")}"></div>
          </div>
          <p class="hint">${tr("Αβάντζ: πόντοι εκκίνησης για μικρότερη τάξη που παίζει με μεγαλύτερη· ακέραιος 0–50 (ή κενό για 0).", "Head start: starting points for a younger grade playing an older grade; whole number 0–50 (or blank for 0).")}</p>
          <div class="field"><label for="format">${tr("Μορφή", "Format")}</label>
            <select id="format" name="format">${formatOptions(draft.format, true)}</select></div>
          ${state.setupError ? `<p id="setup-error" class="error-text">${esc(state.setupError)}</p>` : ""}
          <p class="hint">${tr("Γ = γύρος γραμμάτων, Α = γύρος αριθμών. Το «Ελεύθερο» ταιριάζει για ζέσταμα ή σκυταλοδρομία ομάδων.", "L = letters, N = numbers. Free play is useful for warm-ups and team relays.")}</p>
          <div class="actions">
            <button type="button" data-action="go-home">${tr("Πίσω", "Back")}</button>
            <button type="submit" class="primary">${tr("Έναρξη", "Start")}</button>
          </div>
        </form>
      </main>`;
  }

  function bracketName(name) {
    return `<span class="bracket-name">${esc(name)}</span>`;
  }

  /**
   * In the 16-team bracket a row has the height of one normal line. Shrink each
   * name until all of it, wrapped as needed, fits that height.
   */
  function fitBracketNames() {
    let tooBig = Array.from(app.querySelectorAll?.(".bracket-large .bracket-name") || [], (el) =>
      ({ el, height: 1.25 * parseFloat(getComputedStyle(el.parentElement).fontSize) }));
    // Write every size before measuring, so each step needs a single layout.
    for (const size of [1, 0.85, 0.7, 0.6, 0.55, 0.5, 0.45, 0.4]) {
      for (const { el } of tooBig) el.style.fontSize = `${size}em`;
      tooBig = tooBig.filter(({ el, height }) => el.offsetHeight > height || el.scrollWidth > el.clientWidth + 1);
    }
  }

  function renderBracket() {
    const b = state.bracket;
    if (!b) return renderHome();
    const champion = T.championOf(b);
    const columns = b.rounds
      .map((round, r) => {
        const matches = round
          .map((match, m) => {
            if (match.slots[1] === T.BYE) {
              return `<div class="bracket-match"><div class="bracket-team winner">${bracketName(b.teams[match.slots[0]])}</div>
                <div class="bracket-team pending">${tr("απευθείας πρόκριση", "bye")}</div></div>`;
            }
            const teamsHtml = match.slots
              .map((slot) => {
                if (typeof slot !== "number") return `<div class="bracket-team pending"><span aria-hidden="true">—</span><span class="screen-reader-only">${tr("Εκκρεμεί ομάδα", "Team pending")}</span></div>`;
                const cls = match.winner === null ? "" : match.winner === slot ? "winner" : "loser";
                const correct = cls === "loser"
                  ? `<button class="correct-winner" data-action="correct-winner" data-round="${r}" data-match="${m}" title="${tr("Διόρθωση νικητή", "Correct winner")}" aria-label="${tr("Διόρθωση: νικητής είναι", "Correct: the winner is")} ${esc(b.teams[slot])}">⇄</button>`
                  : "";
                return `<div class="bracket-team ${cls}">${bracketName(b.teams[slot])}${cls === "winner" ? `<span class="screen-reader-only">(${tr("νικητής", "winner")})</span>` : ""}${correct}</div>`;
              })
              .join("");
            const active = state.match && state.matchRef?.round === r && state.matchRef.match === m;
            const playLabel = active ? tr("Συνέχεια ματς", "Resume match") : tr("Έναρξη ματς", "Start match");
            const playable = match.winner === null && match.slots.every((x) => typeof x === "number");
            return `<div class="bracket-match ${playable ? "playable" : ""}">${teamsHtml}
              ${playable ? `<button class="primary" data-action="play-match" data-round="${r}" data-match="${m}" aria-label="${playLabel}: ${match.slots.map((slot) => esc(b.teams[slot])).join(" – ")}, ${localRoundName(b, r)}">${playLabel}</button>` : ""}
            </div>`;
          })
          .join("");
        return `<section class="bracket-round"><h2>${localRoundName(b, r)}</h2>${matches}</section>`;
      })
      .join("");
    const banner = champion !== null
      ? `<div class="winner-banner"><div class="trophy" aria-hidden="true">🏆</div>
           <div class="who">${esc(b.teams[champion])}</div><div class="message">${tr("Πρωταθλητές!", "Champions!")}</div></div>${confettiHtml()}`
      : `<div class="message">${esc(activeTitle())} · ${tr("Ανεξάρτητο σχολικό παιχνίδι · απομένουν περίπου", "Independent classroom game · about")} ${T.remainingRounds(b)} ${tr("γύροι", "rounds remaining")}</div>`;
    return `
      <header class="stage-area bracket-stage ${champion !== null && b.rounds.length === 4 ? "bracket-stage--champion-large" : ""}">${banner}</header>
      <main class="bracket ${b.rounds.length === 4 ? "bracket-large" : ""}"><h1 class="screen-reader-only">${tr("Ταμπλό", "Bracket")}</h1>${columns}</main>
      ${footerHtml()}`;
  }

  function scoreboardHtml() {
    const match = state.match;
    const names = teamNames();
    const carried = T.carriedDeductions(match);
    const chooser = state.round && state.view === "match" ? T.chooserOf(match, state.round.recorded) : -1;
    const format = T.formatById(match.format);
    let stage = "";
    if (state.bracket && state.matchRef) stage = localRoundName(state.bracket, state.matchRef.round);
    else stage = format.id === "free" ? tr("Ελεύθερο παιχνίδι", "Free play") : tr("Ματς", "Match");
    const index = T.currentRoundIndex(match) + (state.round && state.round.recorded ? 0 : 1);
    let progress = state.round ? ` · ${tr("Γύρος", "Round")} ${index}` : "";
    if (format.id !== "free") {
      progress = T.isTiebreak(match) && !(state.round && state.round.recorded && index <= match.rounds.length)
        ? tr(" · Γύρος ισοπαλίας", " · Tiebreak round")
        : ` · ${tr("Γύρος", "Round")} ${Math.min(index, match.rounds.length)}/${match.rounds.length}`;
    }
    const kind = state.round
      ? state.round.type === T.LETTERS
        ? `<div class="kind letters">${tr("ΓΡΑΜΜΑΤΑ", "LETTERS")}</div>`
        : `<div class="kind numbers">${tr("ΑΡΙΘΜΟΙ", "NUMBERS")}</div>`
      : "";
    return `
      <header class="topbar">
        <div class="team a ${chooser === 0 ? "chooser" : ""}"><span class="name">${esc(names[0])}${headStartNote(match, 0)}${carriedDeductionNote(carried[0])}${chooser === 0 ? chooserNote() : ""}</span><span class="score">${match.scores[0]}</span></div>
        <div class="round-info"><h1 class="screen-reader-only">${esc(names[0])} – ${esc(names[1])}</h1><div class="stage">${esc(stage)}${progress}</div>${kind}</div>
        <div class="team b ${chooser === 1 ? "chooser" : ""}"><span class="name">${esc(names[1])}${headStartNote(match, 1)}${carriedDeductionNote(carried[1])}${chooser === 1 ? chooserNote() : ""}</span><span class="score">${match.scores[1]}</span></div>
      </header>`;
  }

  function chooserNote() {
    return `<span class="chooser-note"> • ${tr("διαλέγει", "chooses")}</span>`;
  }

  function carriedDeductionNote(amount) {
    return amount ? `<span class="head-start">${tr("Εκκρεμεί αφαίρεση:", "Carried deduction:")} ${amount} ${tr("(το +1 τη μειώνει πρώτα)", "(+1 offsets it first)")}</span>` : "";
  }

  function headStartNote(match, team) {
    const hs = match.headStart ? match.headStart[team] : 0;
    return hs > 0 ? `<span class="head-start">${tr("αβάντζ", "head start")} +${hs}</span>` : "";
  }

  function lettersTilesHtml(round) {
    const total = roundSettings().letterCount;
    const tiles = [];
    for (let i = 0; i < total; i += 1) {
      const letter = round.tiles[i];
      tiles.push(letter
        ? `<div class="tile ${round.justAdded === i && round.phase === "pick" ? "new" : ""}">${letter}</div>`
        : `<div class="tile empty"></div>`);
    }
    const compact = round.phase === "answers" || round.phase === "reveal";
    return `<div class="tiles ${compact ? "compact" : ""}" role="group" aria-label="${tr("Γράμματα", "Letters")}">${tiles.join("")}</div>`;
  }

  function numbersTilesHtml(round) {
    const tiles = round.numbers.length
      ? round.numbers.map((n) => `<div class="tile number">${n}</div>`)
      : Array.from({ length: roundSettings().numberCount }, () => `<div class="tile number empty"></div>`);
    const compact = round.phase === "answers" || round.phase === "reveal";
    return `<div class="tiles ${compact ? "compact" : ""}" role="group" aria-label="${tr("Αριθμοί", "Numbers")}">${tiles.join("")}</div>`;
  }

  function letterVerdictHtml(result, override) {
    if (!result || result.status === "empty") return `<div class="verdict">${tr("Χωρίς απάντηση", "No answer")}</div>`;
    const eff = effectiveLetterResult(result, override);
    const n = result.length;
    const word = hideClassroomAnswer(result.word) ? tr("Κρυφή λέξη", "Hidden word") : result.word;
    const messages = {
      valid: [`✓ ${tr("ΕΓΚΥΡΗ", "VALID")} · ${word} · ${n} ${tr("γράμματα", "letters")}`, eff.classroomApproved ? tr("Κατάλληλη σημασία δεκτή από τον κριτή μόνο για τον γύρο", "Classroom-appropriate meaning accepted for this round only") : eff.ordinarySense ? tr("Κοινή σημασία δεκτή από τον κριτή", "Ordinary sense accepted by the judge") : eff.roundOnly ? tr("Δεκτή μόνο για τον γύρο", "Accepted this round only") : eff.accepted ? tr("Δεκτή από τον κριτή", "Accepted by the judge") : result.properName ? tr("Κύριο όνομα", "Proper name") : tr("Υπάρχει στο λεξικό", "Found in the dictionary")],
      letters: [`✗ ${tr("ΑΚΥΡΗ", "INVALID")} · ${word}`, tr("Χρησιμοποιεί γράμματα που δεν υπάρχουν στα πλακίδια", "Uses letters not available on the tiles")],
      dictionary: [`✗ ${tr("ΑΚΥΡΗ", "INVALID")} · ${word}`, tr("Δεν βρέθηκε στο λεξικό · ο κριτής μπορεί να τη δεχτεί", "Not found in the dictionary; the judge may accept it")],
      "proper-name": [`✗ ${tr("ΑΚΥΡΗ", "INVALID")} · ${word}`, tr("Τα κύρια ονόματα δεν επιτρέπονται. Ο κριτής μπορεί να δεχτεί μόνο κοινή σημασία.", "Proper names are not allowed. The judge may accept an ordinary meaning only.")],
      "not-greek": [`✗ ${tr("ΑΚΥΡΗ", "INVALID")} · ${word}`, roundSettings().language === "el" ? tr("Μόνο ελληνικά γράμματα", "Greek letters only") : tr("Μόνο αγγλικά γράμματα", "English letters only")],
      inappropriate: [tr("✗ ΑΚΑΤΑΛΛΗΛΗ ΛΕΞΗ", "✗ INAPPROPRIATE WORD"), tr("Δεν βαθμολογείται με ενεργό το σχολικό φίλτρο.", "Not scored with the classroom filter enabled.")],
      "classroom-review": [tr("Χρειάζεται κρίση εκπαιδευτικού", "Teacher ruling required"), tr("Δεχτείτε μόνο κατάλληλη σημασία, έγκυρη και σύμφωνα με τον κανόνα ονομάτων του γύρου.", "Accept only a classroom-appropriate meaning that is valid under this round’s names rule.")],
      rejected: [`✗ ${tr("ΑΚΥΡΗ", "INVALID")} · ${word}`, override === "reject-forget"
        ? state.round?.recorded
          ? tr("Απορρίφθηκε και διαγράφηκε από τις αποθηκευμένες λέξεις", "Rejected and forgotten")
          : tr("Απορρίφθηκε· διαγραφή από τις αποθηκευμένες λέξεις κατά τη βαθμολόγηση", "Rejected; forget learned word when scored")
        : tr("Απορρίφθηκε από τον κριτή", "Rejected by the judge")],
    };
    const [main, detail] = messages[eff.status] || ["", ""];
    return `<div class="verdict ${eff.status === "valid" ? "ok" : "bad"}">${esc(main)}<span class="detail">${esc(detail)}</span></div>`;
  }

  function numberVerdictHtml(result, target) {
    if (!result) return `<div class="verdict">${tr("Χωρίς απάντηση", "No answer")}</div>`;
    if (!result.ok) return `<div class="verdict bad">✗ ${tr("ΑΚΥΡΗ πράξη", "INVALID calculation")}<span class="detail">${esc(tr(result.messageEl || result.message, result.messageEn || "Invalid calculation."))}</span></div>`;
    const distance = Math.abs(result.value - target);
    const detail = distance === 0 ? tr("Ακριβώς στον στόχο!", "Exactly on target!") : `${distance} ${tr("μακριά από τον στόχο", "away from the target")}`;
    return `<div class="verdict ${distance === 0 ? "ok" : ""}">✓ ${tr("ΕΓΚΥΡΗ", "VALID")} · = ${result.value}<span class="detail">${esc(detail)}</span></div>`;
  }

  function hideClassroomAnswer(answer) {
    if (!roundSettings().classroomFilter) return false;
    const content = letters.classroomContent(answer, roundSettings().language);
    // A ruling changes eligibility and points, never classroom visibility.
    return content === "inappropriate" || content === "classroom-review";
  }

  function answerPanelsHtml(round) {
    const names = teamNames();
    return `<div class="answers">${[0, 1]
      .map((i) => {
        const result = round.results ? round.results[i] : undefined;
        const revealed = round.phase === "reveal";
        let input;
        let keypad;
        let verdict = "";
        const masked = round.type === T.LETTERS && hideClassroomAnswer(round.answers[i]);
        if (revealed) {
          input = `<div class="answer-text">${masked ? tr("Κρυφή λέξη", "Hidden word") : esc(round.answers[i]) || "—"}</div>`;
        }
        if (round.type === T.LETTERS) {
          input = input || `<input type="${masked ? "password" : "text"}" data-answer="${i}" value="${esc(round.answers[i])}" placeholder="${tr("Λέξη της ομάδας", "Team word")}" aria-label="${tr("Λέξη:", "Word:")} ${esc(names[i])}"
            autocomplete="off" spellcheck="false" ${revealed ? "disabled" : ""} ${i === 0 && !round.results ? "data-autofocus" : ""}>`;
          keypad = revealed ? "" : `<div class="mini-tiles" role="group" aria-label="${tr("Πληκτρολόγιο:", "Keypad:")} ${esc(names[i])}">${round.tiles
            .map((t) => `<button data-action="type" data-team="${i}" data-text="${t}" aria-label="${t}: ${esc(names[i])}">${t}</button>`)
            .join("")}<button class="op" data-action="backspace" data-team="${i}" aria-label="${tr("Σβήσιμο", "Delete")}: ${esc(names[i])}">⌫</button></div>`;
          if (result !== undefined) {
            verdict = letterVerdictHtml(result, round.overrides[i]);
            if (!revealed && result && result.status !== "empty" && result.status !== "letters" && result.status !== "not-greek" && result.status !== "inappropriate") {
              const rulingButton = (value, label) => {
                const pressed = round.overrides[i] === value;
                return `<button data-action="override" data-team="${i}" data-value="${value}" aria-pressed="${pressed}" aria-label="${esc(label)}: ${esc(names[i])}">${pressed ? "✓ " : ""}${label}</button>`;
              };
              verdict += `<div class="controls">
                ${result.status === "dictionary" ? rulingButton("accept", tr("Δεκτή και αποθήκευση", "Accept and remember")) : ""}
                ${result.status === "dictionary" ? rulingButton("accept-once", tr("Δεκτή μόνο για τον γύρο", "Accept this round only")) : ""}
                ${result.status === "valid" && result.accepted ? rulingButton("reject-forget", tr("Απόρριψη και διαγραφή από τις αποθηκευμένες λέξεις", "Reject and forget")) : ""}
                ${result.status === "classroom-review" ? rulingButton("accept-classroom", tr("Κατάλληλη σημασία σύμφωνα με τους κανόνες", "Classroom-appropriate meaning allowed by rules")) : ""}
                ${result.status === "proper-name" ? rulingButton("accept-ordinary", tr("Δεκτή ως κοινή λέξη", "Accept as ordinary word")) : ""}
                ${rulingButton("reject", tr("Απορρίπτεται", "Reject"))}
              </div>`;
            }
          }
        } else {
          input = input || `<textarea data-answer="${i}" placeholder="${tr("π.χ. (75 + 25) × 3 − 7 ή ένα βήμα σε κάθε γραμμή", "e.g. (75 + 25) × 3 − 7 or one step per line")}" aria-label="${tr("Πράξεις:", "Calculation:")} ${esc(names[i])}"
            spellcheck="false" ${revealed ? "disabled" : ""} ${i === 0 && !round.results ? "data-autofocus" : ""}>${esc(round.answers[i])}</textarea>`;
          const ops = ["+", "−", "×", "÷", "(", ")", "="];
          keypad = revealed ? "" : `<div class="mini-tiles" role="group" aria-label="${tr("Πληκτρολόγιο:", "Keypad:")} ${esc(names[i])}">${round.numbers
            .map((n) => `<button class="num" data-action="type" data-team="${i}" data-text=" ${n} " aria-label="${n}: ${esc(names[i])}">${n}</button>`)
            .join("")}${ops
            .map((o) => `<button class="op" data-action="type" data-team="${i}" data-text=" ${o} " aria-label="${o}: ${esc(names[i])}">${o}</button>`)
            .join("")}${Array.from({ length: 10 }, (_, digit) =>
              `<button class="op digit" data-action="type" data-team="${i}" data-text="${digit}" aria-label="${tr("Ψηφίο", "Digit")} ${digit}: ${esc(names[i])}">${digit}</button>`).join("")}<button class="op" data-action="type" data-team="${i}" data-text="\n" aria-label="${tr("Νέο βήμα", "New step")}: ${esc(names[i])}">↵</button>
            <button class="op" data-action="backspace" data-team="${i}" aria-label="${tr("Σβήσιμο", "Delete")}: ${esc(names[i])}">⌫</button></div>`;
          if (result !== undefined) verdict = numberVerdictHtml(result, round.target);
        }
        const points = revealed ? `<span class="points">+${round.points[i]}</span>` : "";
        return `<section class="answer ${i === 1 ? "b" : ""} ${revealed ? "revealed" : ""}"><h2>${esc(names[i])}${points}</h2>${input}${keypad}${verdict}</section>`;
      })
      .join("")}</div>`;
  }

  function renderLettersStage(round) {
    const match = state.match;
    const names = teamNames();
    const data = loadedDictionary(roundSettings().language);
    const parts = [`<p class="hint">${roundSettings().language === "el" ? tr("Ελληνικά", "Greek") : tr("Αγγλικά", "English")} · ${roundSettings().allowProperNames ? tr("Κύρια ονόματα δεκτά", "Proper names allowed") : tr("Χωρίς κύρια ονόματα", "No proper names")} · ${roundSettings().classroomFilter ? tr("Σχολικό φίλτρο ενεργό", "Classroom filter on") : tr("Σχολικό φίλτρο ανενεργό", "Classroom filter off")}</p>`, lettersTilesHtml(round)];
    if (!data && ["ready", "answers"].includes(round.phase)) {
      parts.push(dictionaryStatusHtml(roundSettings().language));
      return parts.join("");
    }
    if (round.phase === "pick") {
      if (!data) parts.push(dictionaryStatusHtml(roundSettings().language));
      const rules = lettersRules();
      const allowed = letters.allowedKinds(round.tiles, rules);
      parts.unshift(`<div class="message">${tr("Διαλέγει:", "Choosing:")} <strong>${esc(names[T.chooserOf(match)])}</strong> · ${tr("γράμμα", "letter")} ${round.tiles.length + 1} ${tr("από", "of")} ${rules.total}</div>`);
      parts.push(`<div class="controls">
        <button class="big primary" data-action="vowel" ${allowed.vowel ? "" : "disabled"}>${tr("Φωνήεν", "Vowel")}<kbd aria-hidden="true">F</kbd></button>
        <button class="big primary" data-action="consonant" ${allowed.consonant ? "" : "disabled"}>${tr("Σύμφωνο", "Consonant")}<kbd aria-hidden="true">S</kbd></button>
      </div>
      <div class="hint">${tr("Τουλάχιστον", "At least")} ${rules.minVowels} ${tr("φωνήεντα και", "vowels and")} ${rules.minConsonants} ${tr("σύμφωνα", "consonants")}</div>`);
    } else if (round.phase === "ready") {
      parts.push(`<div class="controls"><button class="big primary" data-action="start-timer" ${clockRecovery ? "disabled" : "data-autofocus"}>${tr("Έναρξη χρόνου", "Start timer")}<kbd aria-hidden="true">Space</kbd></button></div>`);
    } else if (round.phase === "running") {
      parts.push(timerHtml(roundSeconds()));
      parts.push(`<div class="message silence">${tr("🤫 Σιωπή στην κερκίδα: γράψτε κι εσείς στο χαρτί σας!", "🤫 Quiet, audience: write your own answer on paper!")}</div>`);
      parts.push(`<div class="controls"><button data-action="end-timer">${tr("Τέλος χρόνου", "End timer")}</button></div>`);
    } else if (round.phase === "answers") {
      parts.push(`<div class="message">${tr("Γράψτε τη λέξη κάθε ομάδας", "Enter each team's word")}</div>`);
      parts.push(answerPanelsHtml(round));
      const needsRuling = requiresRuling(round);
      if (needsRuling) parts.push(`<p class="message" role="status">${tr("Απαιτείται κρίση εκπαιδευτικού πριν από τη βαθμολογία.", "A teacher ruling is required before scoring.")}</p>`);
      parts.push(`<div class="controls">
        <button class="big" data-action="check">${tr("Έλεγχος", "Check")}</button>
        <button class="big primary" data-action="reveal" ${needsRuling ? "disabled" : ""}>${tr("Βαθμολογία και λύση", "Score and solution")}<kbd aria-hidden="true">Enter</kbd></button></div>`);
    } else if (round.phase === "reveal") {
      parts.push(answerPanelsHtml(round));
      const entries = data?.suggest(round.tiles, roundSettings().bestWords);
      parts.push(!data ? dictionaryStatusHtml(roundSettings().language) : entries.length
        ? `<section class="reveal"><h2 class="message">${tr("Προτάσεις λέξεων", "Word suggestions")}</h2>
           <ul class="word-suggestions">${entries.map(({ word, length, explanation }) =>
             `<li>${esc(word)}<span class="len">${length}<span class="screen-reader-only"> ${tr("γράμματα", "letters")}</span></span>
               ${explanation ? `<span class="word-explanation">${esc(explanation)}</span>` : ""}</li>`
           ).join("")}</ul></section>`
        : `<p class="message">${tr("Δεν υπάρχει πρόταση για αυτά τα γράμματα.", "No suggestions for these letters.")}</p>`);
      parts.push(nextControlsHtml());
    }
    return parts.join("");
  }

  function drawError(round) {
    return round.error ? tr(round.error, round.errorEn || "No reachable target found. Try another draw.") : "";
  }

  function renderNumbersStage(round) {
    const match = state.match;
    const names = teamNames();
    const parts = [];
    if (round.phase === "choose" || round.phase === "working") {
      parts.push(`<div class="message">${tr("Διαλέγει:", "Choosing:")} <strong>${esc(names[T.chooserOf(match)])}</strong> · ${tr("πόσοι μεγάλοι αριθμοί", "how many large numbers")} (25, 50, 75, 100)?</div>`);
      const allowedCounts = numbers.allowedLargeCounts(numbersRules());
      parts.push(numbersTilesHtml(round));
      if (round.phase === "working") {
        parts.push(`<div class="message">${tr("Ετοιμάζεται ο στόχος…", "Preparing a target…")}</div>`);
      } else {
        parts.push(`<div class="controls">${allowedCounts
          .map((k) => `<button class="big primary" data-action="large" data-count="${k}" aria-label="${k} ${k === 1 ? tr("μεγάλος αριθμός", "large number") : tr("μεγάλοι αριθμοί", "large numbers")}"${round.error ? ' aria-describedby="draw-error"' : ""}>${k}<kbd aria-hidden="true">${k}</kbd></button>`)
          .join("")}</div>`);
        if (!allowedCounts.length) parts.push(`<p role="alert" class="error-text">${tr("Οι ρυθμίσεις δεν επιτρέπουν στόχο. Αλλάξτε τις Ρυθμίσεις.", "These settings cannot produce a target. Change Settings.")}</p>`);
        if (round.error) parts.push(`<p id="draw-error" class="error-text">${esc(drawError(round))}</p>`);
      }
      return parts.join("");
    }
    const compactTarget = round.phase === "answers" || round.phase === "reveal";
    parts.push(`<div class="target-label">${tr("Στόχος", "Target")}</div><div class="target ${compactTarget ? "compact" : ""}">${round.target}</div>`);
    // While answers are typed, the numbers appear on each team's keypad.
    if (round.phase !== "answers") parts.push(numbersTilesHtml(round));
    if (round.phase === "ready") {
      parts.push(`<div class="controls"><button class="big primary" data-action="start-timer" ${clockRecovery ? "disabled" : "data-autofocus"}>${tr("Έναρξη χρόνου", "Start timer")}<kbd aria-hidden="true">Space</kbd></button></div>`);
    } else if (round.phase === "running") {
      parts.push(timerHtml(roundSeconds()));
      parts.push(`<div class="message silence">${tr("🤫 Σιωπή στην κερκίδα: γράψτε κι εσείς στο χαρτί σας!", "🤫 Quiet, audience: write your own answer on paper!")}</div>`);
      parts.push(`<div class="controls"><button data-action="end-timer">${tr("Τέλος χρόνου", "End timer")}</button></div>`);
    } else if (round.phase === "answers") {
      parts.push(answerPanelsHtml(round));
      parts.push(`<div class="controls">
        <button class="big" data-action="check">${tr("Έλεγχος", "Check")}</button>
        <button class="big primary" data-action="reveal" ${tiebreakIssue(match, round) ? "disabled" : ""}>${tr("Βαθμολογία και λύση", "Score and solution")}<kbd aria-hidden="true">Enter</kbd></button></div>`);
    } else if (round.phase === "reveal") {
      parts.push(answerPanelsHtml(round));
      const steps = round.solution ? round.solution.steps : [];
      parts.push(`<section class="reveal"><div class="message">${tr("Μια λύση", "A solution")}</div>
        <div class="solution"${steps.length ? ' role="list"' : ""}>${steps.length
          ? steps.map((s) => `<span role="listitem">${s.a} ${opSymbol(s.op)} ${s.b} = ${s.result}</span>`).join("")
          : round.numbers.includes(round.target)
            ? tr("Ο στόχος είναι ένας από τους αριθμούς!", "The target is one of the numbers!")
            : tr("Δεν υπάρχει αποθηκευμένη λύση.", "No saved solution is available.")}</div></section>`);
      parts.push(nextControlsHtml());
    }
    return parts.join("");
  }

  function nextControlsHtml() {
    const match = state.match;
    if (T.isOpenEnded(match)) {
      return `<div class="controls">
        <button class="big primary" data-action="next-letters">${tr("Γύρος γραμμάτων", "Letters round")}</button>
        <button class="big primary" data-action="next-numbers">${tr("Γύρος αριθμών", "Numbers round")}</button></div>`;
    }
    if (T.winnerOf(match) !== null) {
      return `<div class="controls"><button class="big primary" data-action="next" data-autofocus>${tr("Αποτέλεσμα ματς", "Match result")}<kbd aria-hidden="true">Enter</kbd></button></div>`;
    }
    const tiebreak = T.isTiebreak(match);
    return `<div class="controls">
      ${tiebreak ? `<div class="message big">${tr("Ισοπαλία! Ένας γύρος αριθμών ακόμη: κερδίζει όποιος πλησιάσει περισσότερο.", "Tie! One more numbers round: closest answer wins.")}</div>` : ""}
      <button class="big primary" data-action="next" ${tiebreakIssue(match, state.round) ? "disabled" : "data-autofocus"}>${tr("Επόμενος γύρος", "Next round")}<kbd aria-hidden="true">Enter</kbd></button></div>`;
  }

  function renderMatch() {
    if (!state.match) return renderHome();
    const round = state.round;
    const stage = !round ? nextControlsHtml() : round.type === T.LETTERS ? renderLettersStage(round) : renderNumbersStage(round);
    const undoLanguage = undoLoadingEntry?.detail.learning.language;
    const undoStatus = undoLanguage
      ? loadedDictionary(undoLanguage)
        ? `<p class="hint" role="status">${tr("Το λεξικό είναι έτοιμο. Επιλέξτε ξανά «Αναίρεση γύρου».", "Dictionary ready. Select Undo round again.")}</p>`
        : (round?.type === T.LETTERS && round.phase !== "running" && roundSettings().language === undoLanguage
          ? "" : dictionaryStatusHtml(undoLanguage))
      : "";
    const tieIssue = tiebreakIssue(state.match, round);
    const tieWarning = tieIssue === "carry" ? `<div class="controls"><p class="error-text" role="alert">${tr("Ο γύρος ισοπαλίας απαιτεί να μην εκκρεμούν αφαιρέσεις. Μειώστε τις με +1 ή ακυρώστε τις ρητά.", "Resolve carried deductions before playing or scoring a tiebreak. Offset them with +1 or explicitly cancel them.")}</p><button data-action="reconcile-deductions">${tr("Ακύρωση εκκρεμών αφαιρέσεων", "Cancel carried deductions")}</button></div>`
      : tieIssue === "unequal" ? `<p class="error-text" role="alert">${tr("Επαναφέρετε την ισοπαλία με διόρθωση σκορ πριν βαθμολογήσετε αυτόν τον γύρο.", "Restore a tie with score adjustments before scoring this tiebreak.")}</p>` : "";
    const scoreWarning = state.scoreLimit || round?.scoreLimit ? `<p class="error-text" role="alert">${tr("Το σκορ δεν μπορεί να ξεπεράσει το όριο ασφαλούς ακεραίου. Διορθώστε τους πόντους.", "The score cannot exceed the safe integer limit. Adjust the points.")}</p>` : "";
    const inputWarning = round?.phase === "answers" ? `<p id="answer-size-warning" role="alert" class="error-text" hidden>${tr("Η απάντηση ξεπερνά το όριο μεγέθους. Δεν άλλαξε.", "The answer exceeds the size limit. It was not changed.")}</p>` : "";
    return `${scoreboardHtml()}${audioNoticeHtml()}<main class="stage-area match-stage match-stage--${round?.phase || "choose"}">${stage}${undoStatus}${inputWarning}${scoreWarning}${tieWarning}</main>${footerHtml()}`;
  }

  function confettiHtml() {
    const colors = ["var(--accent)", "var(--accent-2)", "var(--ok)", "var(--team-a)", "var(--tile)"];
    let pieces = "";
    for (let i = 0; i < 70; i += 1) {
      const left = (i * 37) % 100;
      const delay = ((i * 13) % 30) / 10;
      const duration = 3 + ((i * 7) % 20) / 10;
      pieces += `<i style="left:${left}vw;background:${colors[i % colors.length]};animation-duration:${duration}s;animation-delay:${delay}s"></i>`;
    }
    return `<div class="confetti" aria-hidden="true">${pieces}</div>`;
  }

  function renderResult() {
    const match = state.match;
    if (!match) return renderHome();
    const winner = T.winnerOf(match);
    if (winner === null) return renderMatch();
    const names = match.teams;
    return `${scoreboardHtml()}
      <main class="stage-area">
        <div class="winner-banner">
          <div class="trophy" aria-hidden="true">🏆</div>
          <div class="message">${tr("Νικητής", "Winner")}</div>
          <div class="who">${esc(names[winner])}</div>
          <div class="message">${match.scores[winner]} – ${match.scores[1 - winner]}</div>
        </div>
        <div class="controls"><button data-action="back-to-match">${tr("Πίσω στον αγώνα", "Back to match")}</button>${rescorePlan() ? `<button data-action="rescore">${tr("Διόρθωση γύρου", "Correct round")}</button>` : ""}<button class="big primary" data-action="finish-match" data-autofocus>${state.bracket && state.matchRef ? tr("Οριστικοποίηση και ταμπλό", "Finalize to bracket") : tr("Οριστικοποίηση και αρχική", "Finalize and go home")}<kbd aria-hidden="true">Enter</kbd></button></div>
        ${state.round?.type === T.LETTERS && !loadedDictionary(roundSettings().language) ? dictionaryStatusHtml(roundSettings().language) : ""}
      </main>${confettiHtml()}`;
  }

  function footerHtml() {
    const inMatch = state.view === "match" && state.match;
    return `
      <footer class="footer">
        <div class="left">
          <button data-action="go-home">${tr("Αρχική", "Home")}</button>
          ${state.bracket ? `<button data-action="show-bracket">${tr("Ταμπλό", "Bracket")}</button>` : ""}
          <button data-action="open-settings">${tr("Ρυθμίσεις", "Settings")}</button>
          <button data-action="open-help">${tr("Κανόνες", "Rules")}</button>
          <button data-action="fullscreen">${tr("Πλήρης οθόνη", "Full screen")}</button>
        </div>
        <div class="right">
          ${inMatch ? `
            <span>${tr("Διόρθωση σκορ:", "Adjust score:")}</span>
            <button data-action="adjust" data-team="0" data-delta="-1" ${state.match.scores[0] === 0 ? "disabled" : ""} aria-label="${tr("Α −1: μείον 1 στην πρώτη ομάδα", "A −1: subtract 1 from first team")}">${tr("Α", "A")} −1</button>
            <button data-action="adjust" data-team="0" data-delta="1" aria-label="${tr("Α +1: συν 1 στην πρώτη ομάδα", "A +1: add 1 to first team")}">${tr("Α", "A")} +1</button>
            <button data-action="adjust" data-team="1" data-delta="-1" ${state.match.scores[1] === 0 ? "disabled" : ""} aria-label="${tr("Β −1: μείον 1 στη δεύτερη ομάδα", "B −1: subtract 1 from second team")}">${tr("Β", "B")} −1</button>
            <button data-action="adjust" data-team="1" data-delta="1" aria-label="${tr("Β +1: συν 1 στη δεύτερη ομάδα", "B +1: add 1 to second team")}">${tr("Β", "B")} +1</button>
            ${rescorePlan() ? `<button data-action="rescore">${tr("Διόρθωση γύρου", "Correct round")}</button>` : ""}
            <button data-action="undo">${tr("Αναίρεση γύρου", "Undo round")}</button>` : ""}
        </div>
      </footer>`;
  }

  function renderModal() {
    let html = "";
    if (state.modal === "settings") html = renderSettings();
    else if (state.modal === "help") html = renderHelp();
    else if (state.modal === "data") html = renderData();
    else if (state.modal === "confirm" && pendingConfirmation) {
      html = `<div class="modal-backdrop"><section class="modal confirmation" role="alertdialog" aria-modal="true"
        aria-labelledby="confirm-heading" aria-describedby="confirm-question" tabindex="-1">
        <h2 id="confirm-heading">${tr("Επιβεβαίωση", "Confirm")}</h2>
        <p id="confirm-question">${esc(pendingConfirmation.question)}</p>
        <div class="actions">
          <button type="button" data-action="close-modal" data-autofocus>${tr("Άκυρο", "Cancel")}</button>
          <button type="button" data-action="confirm-action" class="primary">${tr("Επιβεβαίωση", "Confirm")}</button>
        </div></section></div>`;
    }
    if (modalTimerRound && modalTimerRound === state.round) {
      const running = state.round.phase === "running";
      const notice = running
        ? `${tr("Ο χρόνος συνεχίζει", "Timer continues")}: <span id="modal-timer-seconds" role="timer" aria-label="${tr("Χρόνος", "Time")}">${Math.ceil(Math.max(0, state.round.endsAt - Date.now()) / 1000)}</span>″`
        : tr("Ο χρόνος έληξε.", "Time ended.");
      html = html.replace("</h2>", `</h2><p class="modal-clock">${notice}</p>`);
    }
    return html;
  }

  function renderData() {
    return `<div class="modal-backdrop">
      <section class="modal" role="dialog" aria-modal="true" aria-labelledby="data-heading" tabindex="-1">
        <h2 id="data-heading">${tr("Αποθήκευση και αντίγραφα", "Saves and backups")}</h2>
        <p>${tr("Τα δεδομένα μένουν σε αυτόν τον browser. Σε αρχεία που ανοίγουν τοπικά (file://) η αποθήκευση μπορεί να διαφέρει ανά browser ή φάκελο. Χρησιμοποιείτε μία καρτέλα.", "Data stays in this browser. Storage for local files (file://) may differ by browser or folder. Use one tab.")}</p>
        <p>${tr("Η εξαγωγή περιέχει το τρέχον παιχνίδι αυτής της καρτέλας, ακόμη και μη αποθηκευμένες αλλαγές. Μπορεί να περιλαμβάνει ονόματα ομάδων και απαντήσεις. Φυλάξτε το αρχείο ιδιωτικά.", "Export includes the current game in this tab, even unsaved changes. It may contain team names and answers. Keep the file private.")}</p>
        <div class="controls"><button data-action="export-save">${tr("Εξαγωγή τρέχοντος παιχνιδιού", "Export current game")}</button></div>
        <div class="field"><label for="import-save-file">${tr("Εισαγωγή JSON", "Import JSON")}</label>
          <input type="file" id="import-save-file" accept=".json,application/json" ${staleSnapshot ? "disabled" : ""}>
          <small>${tr("Μέγιστο μέγεθος 2 MiB. Η εισαγωγή διατηρεί αντίγραφο της προηγούμενης αποθήκευσης.", "Maximum 2 MiB. Import keeps a backup of the previous save.")}</small></div>
        <div class="controls"><button data-action="delete-data" ${staleSnapshot ? "disabled" : ""}>${tr("Διαγραφή δεδομένων παιχνιδιού", "Delete game data")}</button></div>
        ${dataError ? `<p class="error-text" role="alert">${esc(dataError)}</p>` : ""}
        <div class="controls"><button data-action="close-modal" data-autofocus>${tr("Κλείσιμο", "Close")}</button></div>
      </section>
    </div>`;
  }

  function renderSettings() {
    const s = settingsDraft;
    const num = (name, label, value, help) => {
      const [min, max] = NUMBER_SETTINGS_RANGES[name];
      return `
      <div class="field"><label for="${name}">${label}</label>
        <input type="number" id="${name}" name="${name}" value="${esc(value)}" min="${min}" max="${max}" required ${help ? `aria-describedby="${name}-help"` : ""}>
        ${help ? `<small id="${name}-help">${help}</small>` : ""}</div>`;
    };
    return `
      <div class="modal-backdrop">
        <section class="modal" id="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-heading" tabindex="-1">
        <form id="settings-form">
          <h2 id="settings-heading">${tr("Ρυθμίσεις", "Settings")}</h2>
          <div class="field"><span>${tr("Έτοιμο επίπεδο", "Difficulty preset")}</span>
            <div class="controls" style="justify-content:flex-start">${Object.keys(PRESETS)
              .map((key) => `<button type="button" data-action="preset" data-preset="${key}">${state.settings.language === "en" ? ({g:"Grade 3", d:"Grade 4", es:"Grades 5–6", final:"Final", practice:"Practice"})[key] : PRESETS[key].label}</button>`)
              .join("")}</div>
            <small>${tr("Αλλάζει γράμματα, χρόνους και δυσκολία αριθμών. Γύρος που έχει αρχίσει κρατά τις ρυθμίσεις του.", "Changes letters, timers and numbers difficulty. A started round retains its settings.")}</small></div>
          <div class="field"><label for="title">${tr("Τίτλος", "Title")}</label><input id="title" name="title" data-autofocus value="${esc(s.title)}" maxlength="60"></div>
          <div class="settings-fields">
          <div class="field"><label for="language">${tr("Γλώσσα / Language", "Language / Γλώσσα")}</label>
            <select id="language" name="language" aria-describedby="language-help"><option value="el" ${s.language === "el" ? "selected" : ""}>Ελληνικά</option>
              <option value="en" ${s.language === "en" ? "selected" : ""}>English</option></select>
            <small id="language-help">${tr("Η γλώσσα του γύρου αλλάζει από τον επόμενο γύρο.", "The next round uses the new game language.")}</small></div>
          <div class="field"><label for="allowProperNames">${tr("Να επιτρέπονται κύρια ονόματα", "Allow proper names")}</label>
            <input type="checkbox" id="allowProperNames" name="allowProperNames" aria-describedby="allowProperNames-help" ${s.allowProperNames ? "checked" : ""}>
            <small id="allowProperNames-help">${tr("Πρόσωπα, πόλεις, βουνά, χώρες κ.λπ.", "People, cities, mountains, countries and other names.")}</small></div>
          <div class="field"><label for="classroomFilter">${tr("Φίλτρο σχολικής καταλληλότητας", "Classroom word filter")}</label>
            <input type="checkbox" id="classroomFilter" name="classroomFilter" aria-describedby="classroomFilter-help" ${s.classroomFilter ? "checked" : ""}>
            <small id="classroomFilter-help">${tr("Αποκλεισμός γνωστών ακατάλληλων λέξεων· κρίση εκπαιδευτικού για αμφίσημες.", "Blocks known unsuitable forms; ambiguous ones need a teacher ruling.")}</small></div>
          ${num("letterCount", tr("Γράμματα ανά γύρο", "Letters per round"), s.letterCount)}
          ${num("minVowels", tr("Ελάχιστα φωνήεντα", "Minimum vowels"), s.minVowels)}
          ${num("minConsonants", tr("Ελάχιστα σύμφωνα", "Minimum consonants"), s.minConsonants)}
          ${num("numberCount", tr("Αριθμοί ανά γύρο", "Numbers per round"), s.numberCount, tr("Κανονικά 6· για Γ΄ προτείνονται 5", "Normally 6; 5 recommended for grade 3"))}
          ${num("maxLargeNumbers", tr("Το πολύ μεγάλοι αριθμοί", "Maximum large numbers"), s.maxLargeNumbers)}
          ${num("secondsLetters", tr("Χρόνος για λέξεις (δευτ.)", "Letters time (sec)"), s.secondsLetters)}
          ${num("secondsNumbers", tr("Χρόνος για αριθμούς (δευτ.)", "Numbers time (sec)"), s.secondsNumbers)}
          ${num("targetMin", tr("Στόχος αριθμών από", "Number target from"), s.targetMin)}
          ${num("targetMax", tr("Στόχος αριθμών έως", "Number target to"), s.targetMax)}
          ${num("maxOperations", tr("Το πολύ πράξεις για τον στόχο", "Maximum operations for the target"), s.maxOperations, tr("Αν δεν βρεθεί στόχος με αυτές τις ρυθμίσεις, δοκιμάστε άλλη κλήρωση ή αλλάξτε τις ρυθμίσεις.", "If no target is found, try another draw or change settings."))}
          <div class="field"><label for="scoring">${tr("Βαθμολογία", "Scoring")}</label>
            <select id="scoring" name="scoring">
              <option value="own" ${s.scoring !== "classic" ? "selected" : ""}>${tr("Κάθε ομάδα παίρνει τους πόντους της σωστής απάντησής της", "Each team scores its own valid answer")}</option>
              <option value="classic" ${s.scoring === "classic" ? "selected" : ""}>${tr("Κλασική: πόντους παίρνει μόνο η καλύτερη απάντηση", "Classic: only the best answer scores")}</option>
            </select></div>
          ${num("bestWords", tr("Μέγιστες προτάσεις λέξεων", "Maximum word suggestions"), s.bestWords)}
          <div class="field"><label for="sound">${tr("Ήχοι", "Sounds")}</label>
            <input type="checkbox" id="sound" name="sound" ${s.sound ? "checked" : ""}></div>
          </div>
          ${state.settingsError ? `<p id="settings-error" class="error-text" tabindex="-1">${esc(state.settingsError)}</p>` : ""}
          <div class="actions">
            <button type="button" data-action="reset-settings">${tr("Προεπιλογές", "Defaults")}</button>
            <button type="button" data-action="close-modal">${tr("Άκυρο", "Cancel")}</button>
            <button type="submit" class="primary" ${state.settingsError ? 'aria-describedby="settings-error"' : ""}>${tr("Αποθήκευση", "Save")}</button>
          </div>
        </form>
        </section>
      </div>`;
  }

  function renderHelp() {
    const frozen = state.round?.settings;
    const letter = state.round?.type === T.LETTERS && frozen ? roundSettings() : state.settings;
    const number = state.round?.type === T.NUMBERS && frozen ? roundSettings() : state.settings;
    return `
      <div class="modal-backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="help-heading" tabindex="-1">
          <h2 id="help-heading">${tr("Κανόνες και πλήκτρα", "Rules and keys")}</h2>
          <p class="hint">${originNotice()} ${tr(
            "Η έρευνα για τους κανόνες ξεκίνησε από την ελληνική Wikipedia και περιέλαβε μαρτυρίες στο Retromaniax. Οι αναφορές τεκμηριώνουν την έμπνευση. Δεν υποδηλώνουν συνεργασία, χορηγία ή έγκριση από σταθμούς, παραγωγούς, εκδότες ομώνυμων παιχνιδιών ή τις ίδιες τις πηγές.",
            "Research into the rules started with Greek Wikipedia and included accounts on Retromaniax. These references document the inspiration for the game. They imply no affiliation with, sponsorship by or endorsement from broadcasters, producers, publishers of similarly named games or the sources themselves."
          )}</p>
          ${frozen ? `<p class="hint">${tr("Για το ενεργό είδος γύρου εμφανίζονται οι ήδη ορισμένοι κανόνες του. Για το άλλο είδος εμφανίζονται οι ρυθμίσεις του επόμενου γύρου.", "The active round type shows its frozen rules. The other type shows the settings for the next round.")}</p>` : ""}
          <p>${tr(`<strong>Γράμματα:</strong> η ομάδα διαλέγει φωνήεντα ή σύμφωνα μέχρι να γίνουν ${letter.letterCount} γράμματα
          (τουλάχιστον ${letter.minVowels} φωνήεντα και ${letter.minConsonants} σύμφωνα). Σε ${letter.secondsLetters}″ κάθε ομάδα γράφει τη μεγαλύτερη λέξη που βρίσκει.`,
          `<strong>Letters:</strong> the team chooses vowels or consonants until there are ${letter.letterCount} letters (at least ${letter.minVowels} vowels and ${letter.minConsonants} consonants). Each team has ${letter.secondsLetters} seconds to find the longest word.`)}
          ${letter.language === "en" ? tr("Λεξικό: Αγγλικά.", "Dictionary: English.") : tr("Λεξικό: Ελληνικά.", "Dictionary: Greek.")}
          ${tr("Μετράνε οι λέξεις του λεξικού σε όλες τις καταχωρημένες μορφές τους. Οι τόνοι δεν μετράνε στα ελληνικά.", "Words in the dictionary count in all listed forms. Greek accents do not count.")}
          ${letter.allowProperNames ? tr("Επιτρέπονται κύρια ονόματα.", "Proper names are allowed.") : tr("Δεν επιτρέπονται κύρια ονόματα.", "Proper names are not allowed.")}
          ${letter.classroomFilter ? tr("Το σχολικό φίλτρο αποκλείει γνωστές ακατάλληλες λέξεις και απαιτεί κρίση για αμφίσημες.", "The classroom filter blocks known unsuitable words and requires a ruling for ambiguous forms.") : tr("Το σχολικό φίλτρο απενεργοποιήθηκε.", "The classroom filter is off.")}
          ${letter.scoring === "classic" ? tr("Πόντους παίρνει μόνο η μεγαλύτερη σωστή λέξη. Αν έχουν το ίδιο μήκος, παίρνουν και οι δύο.", "Only the longest valid word scores; equal lengths both score.")
            : tr("Κάθε σωστή λέξη παίρνει έναν πόντο ανά γράμμα.", "Every valid word gets one point per letter.")}
          ${tr("Λέξη με όλα τα γράμματα παίρνει διπλούς πόντους.", "Using all letters doubles the points.")}</p>
          <p>${tr(`<strong>Αριθμοί:</strong> διαλέξτε έως ${number.maxLargeNumbers} μεγάλους αριθμούς (25, 50, 75, 100), από τις διαθέσιμες επιλογές. Οι υπόλοιποι είναι μικροί (1–10).
          Σε ${number.secondsNumbers}″ πλησιάζετε τον στόχο με + − × ÷. Κάθε αριθμός χρησιμοποιείται το πολύ μία φορά και κάθε αποτέλεσμα είναι θετικός ακέραιος.`,
          `<strong>Numbers:</strong> choose up to ${number.maxLargeNumbers} large numbers (25, 50, 75, 100) from the available options. The remaining numbers are small (1–10).
          In ${number.secondsNumbers} seconds approach the target using + − × ÷. Use each number at most once and keep every result a positive integer.`)}
          ${tr("Σε κανονικό γύρο:", "In a regular round:")} ${number.scoring === "classic" ? tr("Πόντους παίρνει μόνο όποιος είναι πιο κοντά:", "Only the closest answer scores:")
            : tr("Κάθε σωστή πράξη παίρνει πόντους ανάλογα με την απόσταση από τον στόχο:", "Each valid calculation scores according to its distance from the target:")}
          ${tr("ακριβώς 10, έως 5 μακριά 7, έως 10 μακριά 5.", "exactly 10, within 5 gets 7, within 10 gets 5.")}</p>
          <p>${tr("<strong>Ισοπαλία:</strong> η ομάδα με τη μοναδική πιο κοντινή έγκυρη απάντηση κερδίζει με έναν πόντο. Αν δεν υπάρχει, παίζεται άλλος γύρος αριθμών.",
            "<strong>Tiebreak:</strong> the team with the uniquely closest valid answer wins by one point. If no team wins, play another numbers round.")}</p>
          <h2>${tr("Πλήκτρα", "Keys")}</h2>
          <p>${tr("<kbd>F</kbd> φωνήεν · <kbd>S</kbd> σύμφωνο · <kbd>0</kbd>–<kbd>4</kbd> μεγάλοι αριθμοί · <kbd>Space</kbd> έναρξη χρόνου · <kbd>Enter</kbd> επόμενο βήμα (σε ελεύθερο παιχνίδι επιλέξτε είδος γύρου· εκτός πεδίων κειμένου). Στους ελληνικούς γύρους μετατρέπονται τα αντίστοιχα λατινικά πλήκτρα σε ελληνικά γράμματα. Το Q δεν αντιστοιχεί σε ελληνικό γράμμα.",
            "<kbd>F</kbd> vowel · <kbd>S</kbd> consonant · <kbd>0</kbd>–<kbd>4</kbd> large numbers · <kbd>Space</kbd> starts timer · <kbd>Enter</kbd> next step (in free play choose the round type; outside text fields). In Greek rounds, Latin keys with Greek-letter equivalents are converted. Q has no Greek-letter equivalent.")}</p>
          <div class="actions"><button class="primary" data-action="close-modal" data-autofocus>${tr("Κλείσιμο", "Close")}</button></div>
        </div>
      </div>`;
  }

  // ------------------------------------------------------------------
  // Events
  // ------------------------------------------------------------------

  function showAnswerLimit(visible) {
    const warning = document.getElementById("answer-size-warning");
    if (warning) warning.hidden = !visible;
  }

  function answerLimit(round) {
    return round.type === T.LETTERS ? MAX_LETTER_INPUT : MAX_CALC_INPUT;
  }

  function changeAnswer(team, value) {
    const round = state.round;
    if (round?.phase !== "answers" || ![0, 1].includes(team) || round.answers[team] === value) return false;
    // Do not truncate a proposed answer into a potentially valid one. Legacy
    // oversized answers can still be edited down, one operation at a time.
    if (value.length > answerLimit(round) && value.length >= round.answers[team].length) return false;
    const hadResults = Boolean(round.results);
    round.answers[team] = value;
    round.results = null;
    if (round.type === T.LETTERS && round.overrides) {
      round.overrides[team] = null;
      // A checked letter answer retains the other team's visible ruling.
      if (hadResults) checkLetterAnswers(round);
    }
    return true;
  }

  function backspace(team) {
    if (state.round?.phase !== "answers" || ![0, 1].includes(team)) return;
    const value = state.round.answers[team];
    const token = state.round.type === T.NUMBERS ? /\s*(?:[0-9]+|\S)\s*$/ : /\s*\S\s*$/;
    const shortened = value.replace(token, "").replace(/\s+$/, (space) => space.includes("\n") ? "" : space);
    update(() => changeAnswer(team, shortened));
  }

  function resumeMatch() {
    update((s) => { s.view = "match"; });
    startTimer();
  }

  function replacementQuestion({ discardBracket = false } = {}) {
    if (discardBracket && state.bracket) {
      if (state.match && !state.matchRef) {
        return tr("Υπάρχουν αποθηκευμένο τουρνουά και ξεχωριστός ενεργός αγώνας. Να αντικατασταθούν; Θα χαθούν το ταμπλό του τουρνουά και το σκορ και ο γύρος του ξεχωριστού αγώνα.", "Replace the saved tournament and separate active match? Their bracket, score and round will be lost.");
      }
      return tr("Υπάρχει αποθηκευμένο τουρνουά. Να αντικατασταθεί; Το ταμπλό και η πρόοδός του θα χαθούν.", "Replace the saved tournament? Its bracket and progress will be lost.");
    }
    return state.match ? tr("Υπάρχει ενεργός αγώνας. Να αντικατασταθεί; Το σκορ και ο γύρος του θα χαθούν.", "Replace the active match? Its score and round will be lost.") : null;
  }

  function confirmReplacement(onConfirm, options) {
    const question = replacementQuestion(options);
    if (question) askConfirmation(question, onConfirm);
    else onConfirm();
  }

  function setupNamesError(names) {
    if (names.some((name) => name.length > MAX_TEAM_INPUT))
      return tr("Το όνομα ομάδας δεν μπορεί να ξεπερνά τους 40 χαρακτήρες.", "Team names cannot exceed 40 characters.");
    const keys = names.filter(Boolean).map((name) => name.normalize("NFC").toLocaleLowerCase(state.settings.language));
    if (new Set(keys).size !== keys.length)
      return tr("Κάθε ομάδα χρειάζεται διαφορετικό όνομα.", "Each team needs a distinct name.");
    return null;
  }

  const actions = {
    "open-data": openData,
    "export-save": exportSave,
    "delete-data": deleteGameData,
    "recover-save": recoverSave,
    "download-save": downloadOriginalSave,
    "retry-dictionary": (el) => {
      const language = el.dataset.value;
      if (["el", "en"].includes(language)) {
        requestDictionary(language, true);
        render();
      }
    },
    "enable-audio": activateAudio,
    "go-home": () => { captureVisibleSetup(); stopTimer(); update((s) => { s.view = "home"; s.modal = null; }); },
    "resume-match": resumeMatch,
    "show-bracket": () => { stopTimer(); update((s) => { s.view = "bracket"; }); },
    "setup-tournament": () => { update((s) => { s.view = "setup-tournament"; s.setupError = null; }); },
    "setup-match": () => { update((s) => { s.view = "setup-match"; s.setupError = null; }); },
    "free-play": () => confirmReplacement(() => startMatch([tr("Ομάδα Α", "Team A"), tr("Ομάδα Β", "Team B")], "free")),
    "reset-setup": resetSetupDraft,
    "open-settings": (el) => {
      captureVisibleSetup();
      modalOpener = controlKey(el);
      modalTimerRound = state.view === "match" && state.round?.phase === "running" ? state.round : null;
      settingsDraft = { ...state.settings, title: activeTitle() };
      update((s) => { s.modal = "settings"; s.settingsError = null; });
    },
    "open-help": (el) => {
      captureVisibleSetup();
      modalOpener = controlKey(el);
      modalTimerRound = state.view === "match" && state.round?.phase === "running" ? state.round : null;
      update((s) => { s.modal = "help"; });
    },
    "close-modal": () => dismissModal(),
    "confirm-action": () => dismissModal(true),
    "reset-settings": () => update((s) => {
      settingsDraft = { ...DEFAULT_SETTINGS };
      s.settingsError = null;
    }),
    preset: (el) => update((s) => {
      const { label, ...preset } = PRESETS[el.dataset.preset];
      Object.assign(settingsDraft, preset);
      s.settingsError = null;
    }),
    fullscreen: () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
    },
    "play-match": (el) => {
      const r = Number(el.dataset.round);
      const m = Number(el.dataset.match);
      const b = state.bracket;
      const candidate = b?.rounds[r]?.[m];
      if (!candidate || candidate.winner !== null || !candidate.slots.every(Number.isInteger)) return;
      if (state.match && state.matchRef?.round === r && state.matchRef.match === m) {
        resumeMatch();
        return;
      }
      confirmReplacement(() => {
        if (state.bracket !== b) return;
        const slots = candidate.slots;
        startMatch([b.teams[slots[0]], b.teams[slots[1]]], T.formatForRound(b, r), { round: r, match: m, teams: slots.slice() }, T.headStartFor(b, slots));
      });
    },
    "correct-winner": (el) => correctWinner(Number(el.dataset.round), Number(el.dataset.match)),
    vowel: () => pickLetter("vowel"),
    consonant: () => pickLetter("consonant"),
    large: (el) => chooseLarge(Number(el.dataset.count)),
    "start-timer": beginThinking,
    "end-timer": requestEndThinking,
    check: checkAnswers,
    reveal,
    override: (el) => setOverride(Number(el.dataset.team), el.dataset.value),
    next: nextStep,
    "next-letters": () => startRound(T.LETTERS),
    "next-numbers": () => startRound(T.NUMBERS),
    "finish-match": finishMatch,
    "back-to-match": () => { if (state.view === "result") update((s) => { s.view = "match"; }); },
    undo: undoLastRound,
    rescore: rescoreRound,
    "reconcile-deductions": reconcileCarriedDeductions,
    adjust: (el) => update((s) => {
      try {
        s.match = T.adjustScore(s.match, Number(el.dataset.team), Number(el.dataset.delta));
        delete s.scoreLimit;
        if (s.round) delete s.round.scoreLimit;
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        s.scoreLimit = true;
      }
    }),
    type: (el) => {
      const team = Number(el.dataset.team);
      if (changeAnswer(team, state.round.answers[team] + el.dataset.text)) {
        saveState();
        render();
      } else showAnswerLimit(true);
    },
    backspace: (el) => backspace(Number(el.dataset.team)),
  };

  // A game phase can replace its button with a different actionable control
  // under the pointer. Protect the old button's actual viewport footprint
  // (plus edge slop for touch/tremor), not just the first click's coordinates.
  // Renew the quiet interval on a suppressed click so a sustained burst
  // cannot leave the phase merely because one second has passed.
  // Ordinary navigation/dialog transitions retain a narrow point guard:
  // a relocated Close button must not be mistaken for the old opener.
  let phaseClick = null;
  const phaseEdgeSlop = 16;
  const rapidPointerActions = new Set(["adjust", "type", "backspace"]);
  function samePhaseGesture(event, earlier) {
    if (!earlier) return false;
    const elapsed = event.timeStamp - earlier.time;
    // Some engines reset detail when the DOM is replaced; still recognize a
    // short burst in that case, and the longer genuine multi-click interval.
    if (elapsed < 0 || elapsed > (event.detail > 1 ? 1000 : 400)) return false;
    if (!earlier.bounds) return Math.hypot(event.clientX - earlier.x, event.clientY - earlier.y) <= 8;
    const { left, right, top, bottom } = earlier.bounds;
    return event.clientX >= left - phaseEdgeSlop && event.clientX <= right + phaseEdgeSlop &&
      event.clientY >= top - phaseEdgeSlop && event.clientY <= bottom + phaseEdgeSlop;
  }

  app.addEventListener("click", (event) => {
    const pointer = event.detail > 0 && Number.isFinite(event.timeStamp);
    if (phaseClick?.bounds) {
      if (pointer && samePhaseGesture(event, phaseClick)) {
        // Even a replacement rapid score, keypad or tile control, or
        // temporarily empty space, belongs to the old phase burst.
        event.preventDefault();
        phaseClick.time = event.timeStamp;
        return;
      }
      // A click elsewhere or fresh keyboard/assistive input is independent.
      phaseClick = null;
    }
    const el = event.target.closest("[data-action]");
    if (!el || el.disabled || (state.modal && !el.closest(".modal"))) return;
    const name = el.dataset.action;
    const action = actions[name];
    if (action) {
      event.preventDefault();
      if (pointer && !rapidPointerActions.has(name) && samePhaseGesture(event, phaseClick)) return;
      phaseClick = null;
      // Capture the footprint before the action replaces the DOM.
      const bounds = pointer ? el.getBoundingClientRect() : null;
      const before = renderedView;
      const previousView = state.view;
      const previousRound = state.round;
      const previousPhase = previousRound?.phase;
      if (event.isTrusted && name !== "enable-audio") activateAudio();
      action(el);
      if (pointer && (renderedView !== before || state.round !== previousRound)) {
        const gameTransition = ["match", "result"].includes(previousView) &&
          ["match", "result"].includes(state.view) &&
          (state.round !== previousRound || state.round?.phase !== previousPhase || state.view !== previousView);
        phaseClick = { time: event.timeStamp, x: event.clientX, y: event.clientY,
          bounds: gameTransition ? bounds : null };
      }
    }
  });

  app.addEventListener("change", (event) => {
    if (setupViewForForm(event.target.form)) {
      captureSetupDraft(event.target.form);
      return;
    }
    if (event.target.id !== "import-save-file") return;
    const file = event.target.files?.[0];
    event.target.value = ""; // Permit retrying the same file.
    return importSaveFile(file);
  });

  window.addEventListener?.("storage", storageChanged);

  app.addEventListener("input", (event) => {
    const el = event.target;
    if (setupViewForForm(el.form)) {
      captureSetupDraft(el.form);
      return;
    }
    if (el.form?.id === "settings-form") {
      settingsDraft[el.name] = el.type === "checkbox" ? el.checked : el.value;
      return;
    }
    if (!el.dataset || el.dataset.answer === undefined || !state.round) return;
    const team = Number(el.dataset.answer);
    if (state.round.type === T.LETTERS) {
      const converted = roundSettings().language === "el" ? toGreekLetters(el.value) : el.value.replace(/[a-z]/g, (c) => c.toUpperCase());
      if (converted !== el.value) {
        const pos = el.selectionStart;
        el.value = converted;
        el.setSelectionRange(pos, pos);
      }
    }
    const hadResults = state.round.results;
    const proposed = el.value;
    const changed = changeAnswer(team, proposed);
    if (proposed !== state.round.answers[team]) {
      el.value = state.round.answers[team];
      showAnswerLimit(true);
      return;
    }
    showAnswerLimit(false);
    if (state.round.type === T.LETTERS) {
      el.type = hideClassroomAnswer(el.value) ? "password" : "text";
    }
    saveState();
    if (hadResults && changed) {
      const start = el.selectionStart, end = el.selectionEnd;
      render();
      const again = app.querySelector(`[data-answer="${team}"]`);
      if (again) {
        again.focus();
        again.setSelectionRange(start, end);
      }
    }
  });

  let bracketFitPending = false;
  window.addEventListener?.("resize", () => {
    if (bracketFitPending || state.view !== "bracket") return;
    bracketFitPending = true;
    window.requestAnimationFrame(() => {
      bracketFitPending = false;
      if (state.view === "bracket") fitBracketNames();
    });
  });

  app.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    if (state.modal && (state.modal !== "settings" || form.id !== "settings-form")) return;
    const data = new FormData(form);
    if (form.id === "tournament-form") {
      const draft = captureSetupDraft(form, data, true);
      if (!draft) return;
      const rawNames = draft.names.map((n) => n.trim());
      const rawHs = setupHeadStartValues(draft.headStarts);
      const matchFormat = draft.format;
      const finalFormat = draft.finalFormat;
      const bracketDraw = draft.bracketDraw === "fixed" ? "fixed" : "random";
      const namesError = setupNamesError(rawNames) || (rawHs === null ? setupHeadStartError() : null);
      if (namesError) {
        state.setupError = namesError;
        render();
        return;
      }
      try {
        const bracket = T.createBracket(rawNames, {
          matchFormat,
          finalFormat,
          headStarts: rawHs,
          rng: bracketDraw === "random" ? LNG.random.system : undefined,
        });
        state.setupError = null;
        confirmReplacement(() => {
          setupDrafts.delete("setup-tournament");
          update((s) => {
            s.bracket = bracket;
            s.setupTeams = rawNames;
            s.setupHeadStarts = rawHs;
            s.setupMatchFormat = matchFormat;
            s.setupFinalFormat = finalFormat;
            s.setupBracketDraw = bracketDraw;
            s.view = "bracket";
            s.matchRef = null;
            s.match = null;
            s.round = null;
            s.setupError = null;
          });
        }, { discardBracket: true });
      } catch (err) {
        // An unsuccessful submission remains a transient draft, not the
        // next tournament's committed defaults or part of an exported game.
        state.setupError = state.settings.language === "en"
          ? (rawNames.filter(Boolean).length < 2 ? "At least two teams are required." : "Check the number of teams and settings.")
          : err.message;
        render();
      }
    } else if (form.id === "match-form") {
      const draft = captureSetupDraft(form, data, true);
      if (!draft) return;
      const rawNames = draft.names.map((n) => n.trim());
      const names = rawNames.map((name, i) => name || tr(`Ομάδα ${i + 1}`, `Team ${i + 1}`));
      const headStart = setupHeadStartValues(draft.headStarts);
      const format = draft.format;
      const error = setupNamesError(names) || (headStart === null ? setupHeadStartError() : null);
      if (error) {
        state.setupError = error;
        render();
        return;
      }
      state.setupError = null;
      confirmReplacement(() => {
        setupDrafts.delete("setup-match");
        state.setupError = null;
        startMatch(names, format, null, headStart, { clearBracket: true });
      }, { discardBracket: true });
    } else if (form.id === "settings-form") {
      const language = data.get("language") === "en" ? "en" : data.get("language") === "el" ? "el" : state.settings.language;
      const title = String(data.get("title") || "").trim() || defaultTitle(language);
      const next = {
        language,
        allowProperNames: data.get("allowProperNames") === "on",
        classroomFilter: data.get("classroomFilter") === "on",
        title,
        titleIsCustom: ![defaultTitle("el"), defaultTitle("en")].includes(title),
        sound: data.get("sound") === "on",
        scoring: data.get("scoring") === "classic" ? "classic" : "own",
      };
      for (const key of ["letterCount", "numberCount", "minVowels", "minConsonants", "secondsLetters", "secondsNumbers", "targetMin", "targetMax", "maxOperations", "maxLargeNumbers", "bestWords"]) {
        next[key] = Number(data.get(key));
      }
      let error = null;
      if (Object.keys(NUMBER_SETTINGS_RANGES).some((key) => !validNumberSetting(key, next[key]))) {
        error = tr("Ελέγξτε τα επιτρεπόμενα όρια των αριθμητικών ρυθμίσεων.", "Check the allowed ranges of the numeric settings.");
      }
      if (title.length > MAX_TITLE_INPUT && title !== state.settings.title)
        error = tr("Ο τίτλος δεν μπορεί να ξεπερνά τους 60 χαρακτήρες.", "The title cannot exceed 60 characters.");
      if (next.minVowels + next.minConsonants > next.letterCount) error = tr("Τα ελάχιστα φωνήεντα και σύμφωνα ξεπερνούν τα γράμματα του γύρου.", "Minimum vowels and consonants exceed the round's total letters.");
      if (next.targetMin >= next.targetMax) error = tr("Το «από» του στόχου πρέπει να είναι μικρότερο από το «έως».", "The lower target must be less than the upper target.");
      if (!error && !numbers.allowedLargeCounts(numbersRules(next)).length) error = tr("Δεν υπάρχει εφικτή επιλογή μεγάλων αριθμών με αυτά τα όρια στόχου και πράξεων.", "No large-number choice can produce a target within these limits.");
      update((s) => {
        if (error) {
          s.settingsError = error;
        } else {
          if (["setup-tournament", "setup-match"].includes(s.view) && next.language !== s.settings.language) s.setupError = null;
          s.settings = Object.assign({}, s.settings, next);
          if (s.round?.type === T.LETTERS && s.round.phase === "pick" && !s.round.tiles.length) {
            s.round.englishBagVersion = 2;
            letterSource = letters.createLetterSource({ language: s.settings.language, englishBagVersion: 2 });
            delete s.round.settings;
          }
          s.modal = null;
          modalTimerRound = null;
          s.settingsError = null;
        }
      });
      // A repeated identical error may not trigger a live-region change.
      // Focus the visible error inside the modal, including on repeated saves.
      if (error) app.querySelector("#settings-error")?.focus();
      else if (!state.settings.sound) cancelTones();
      else if (event.isTrusted) activateAudio();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (!event.repeat) phaseClick = null;
    if (event.isTrusted && !event.repeat) activateAudio();
    const tag = (event.target.tagName || "").toLowerCase();
    const typing = tag === "input" || tag === "textarea" || tag === "select" || event.target.isContentEditable;
    // Stop repeating shortcuts before native button activation as well as our
    // own handlers. Keep editing and key repeat inside text fields intact.
    if (event.repeat && ((!typing && (["Enter", " ", "Escape"].includes(event.key) ||
      ["KeyF", "KeyS", "Space"].includes(event.code) || /^(?:Digit|Numpad)[0-4]$/.test(event.code))) ||
      (tag === "input" && event.key === "Enter"))) {
      event.preventDefault();
      return;
    }
    if (state.modal) {
      const modal = app.querySelector(".modal");
      if (event.key === "Escape") {
        event.preventDefault();
        actions["close-modal"]();
      } else if (event.key === "Tab" && modal) {
        const controls = Array.from(modal.querySelectorAll(FOCUSABLE));
        const first = controls[0], last = controls.at(-1), active = document.activeElement;
        if (!first || !controls.includes(active) || (event.shiftKey ? active === first : active === last)) {
          event.preventDefault();
          ((event.shiftKey ? last : first) || modal).focus();
        }
      } else if (modal && !modal.contains(event.target) && ["Enter", " "].includes(event.key)) {
        event.preventDefault();
      }
      return;
    }
    if (typing || event.ctrlKey || event.metaKey || event.altKey ||
        (tag === "button" && ["Enter", " "].includes(event.key))) return;
    const round = state.view === "match" ? state.round : null;
    if (state.view === "result" && event.key === "Enter") {
      event.preventDefault();
      finishMatch();
      return;
    }
    if (!round) return;
    if (round.phase === "pick" && event.code === "KeyF") pickLetter("vowel");
    else if (round.phase === "pick" && event.code === "KeyS") pickLetter("consonant");
    else if (round.phase === "choose" && /^(?:Digit|Numpad)[0-4]$/.test(event.code) && /^[0-4]$/.test(event.key)) {
      event.preventDefault();
      chooseLarge(Number(event.key));
    }
    else if (round.phase === "ready" && event.code === "Space") {
      event.preventDefault();
      beginThinking();
    } else if (round.phase === "answers" && event.key === "Enter") {
      event.preventDefault();
      reveal();
    } else if (round.phase === "reveal" && event.key === "Enter" && !T.isOpenEnded(state.match)) {
      event.preventDefault();
      nextStep();
    }
  });

  render();
  if (state.view === "match") startTimer();
})();
