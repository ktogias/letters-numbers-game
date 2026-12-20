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
  const DEFAULT_SETTINGS = Object.freeze({
    title: document.title,
    letterCount: 9,
    minVowels: 4,
    minConsonants: 4,
    numberCount: 6,
    secondsLetters: 60,
    secondsNumbers: 90,
    targetMin: 101,
    targetMax: 500,
    maxOperations: 3,
    scoring: "own",
    bestWords: 5,
    sound: true,
  });

  /* Difficulty presets (see knowledge/decisions/0004-child-friendly-default-parameters.md). */
  const PRESETS = Object.freeze({
    g: { label: "Γ΄", letterCount: 7, minVowels: 3, minConsonants: 3, numberCount: 5, secondsLetters: 90, secondsNumbers: 90, targetMin: 11, targetMax: 100, maxOperations: 2 },
    d: { label: "Δ΄", numberCount: 6, letterCount: 8, minVowels: 4, minConsonants: 4, secondsLetters: 90, secondsNumbers: 90, targetMin: 101, targetMax: 300, maxOperations: 3 },
    es: { label: "Ε΄–Στ΄", numberCount: 6, letterCount: 9, minVowels: 4, minConsonants: 4, secondsLetters: 60, secondsNumbers: 90, targetMin: 101, targetMax: 500, maxOperations: 3 },
    final: { label: "Τελικός", numberCount: 6, letterCount: 9, minVowels: 4, minConsonants: 4, secondsLetters: 60, secondsNumbers: 90, targetMin: 101, targetMax: 500, maxOperations: 4 },
    practice: { label: "Δοκιμαστικός γύρος", numberCount: 6, letterCount: 9, minVowels: 4, minConsonants: 4, secondsLetters: 45, secondsNumbers: 60, targetMin: 101, targetMax: 300, maxOperations: 2 },
  });

  const LATIN_TO_GREEK = {
    A: "Α", B: "Β", G: "Γ", D: "Δ", E: "Ε", Z: "Ζ", H: "Η", U: "Θ", I: "Ι",
    K: "Κ", L: "Λ", M: "Μ", N: "Ν", J: "Ξ", O: "Ο", P: "Π", R: "Ρ", S: "Σ",
    T: "Τ", Y: "Υ", F: "Φ", X: "Χ", C: "Ψ", V: "Ω", W: "Σ",
  };

  const dict = LNG.dictionary.createDictionary(LNG.wordsEl || "");
  const suggestWords = letters.createProjectorSuggestions(LNG.projectorWordsEl, dict);
  const app = document.getElementById("app");

  const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const pair = (value, valid) => Array.isArray(value) && value.length === 2 && value.every(valid);
  const string = (value) => typeof value === "string";

  let lastSavedSnapshot = null;
  let staleSnapshot = false;
  let saveFailed = false;
  let state = loadState();
  (state.acceptedWords || []).forEach((w) => dict.accept(w));
  let letterSource = letters.createLetterSource({ picked: state.round?.tiles });
  let timer = null;
  let audio = null;
  let settingsDraft = null;
  let renderedView = null;
  let modalOpener = null;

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
      setupError: null,
    };
  }

  function normaliseSettings(saved, defaults = DEFAULT_SETTINGS) {
    const settings = { ...defaults };
    if (!isObject(saved)) return settings;
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      const candidate = saved[key];
      if (key === "letterCount" && (!Number.isInteger(candidate) || candidate < 6 || candidate > 10)) continue;
      if (typeof candidate === typeof value && (typeof value !== "number" || Number.isFinite(candidate))) {
        settings[key] = candidate;
      }
    }
    if (saved.titleIsCustom === true) settings.titleIsCustom = true;
    return settings;
  }

  function validSavedGame(saved) {
    const { match, bracket, round, matchRef } = saved;
    if (match != null && (!isObject(match) || !pair(match.teams, string) ||
        !Object.hasOwn(T.FORMATS, match.format) || !pair(match.scores, Number.isFinite) ||
        !Array.isArray(match.rounds) || !Array.isArray(match.history) ||
        match.history.some((entry) => !isObject(entry) || !pair(entry.points, Number.isFinite)))) return false;
    if (bracket != null && (!isObject(bracket) || !Array.isArray(bracket.teams) || !bracket.teams.every(string) ||
        !Array.isArray(bracket.rounds) || !bracket.rounds.length || bracket.rounds.some((matches) =>
          !Array.isArray(matches) || !matches.length || matches.some((m) =>
            !isObject(m) || !pair(m.slots, (slot) => slot === null || slot === T.BYE ||
              (Number.isInteger(slot) && slot >= 0 && slot < bracket.teams.length)))))) return false;
    if (matchRef != null && (!match || !isObject(matchRef) || !pair(matchRef.teams, Number.isInteger) ||
        !bracket?.rounds[matchRef.round]?.[matchRef.match])) return false;
    if (round == null) return true;
    if (!match || !isObject(round) || !pair(round.answers, string) ||
        !["pick", "choose", "working", "ready", "running", "answers", "reveal"].includes(round.phase) ||
        (round.results != null && !pair(round.results, (v) => v === null || isObject(v))) ||
        (round.phase === "reveal" && !pair(round.points, Number.isFinite))) return false;
    if (round.type === T.LETTERS) return Array.isArray(round.tiles) && round.tiles.every((tile) =>
      string(tile) && /^[Α-Ω]$/.test(tile)) && (round.overrides == null || pair(round.overrides, (v) =>
        v === null || v === "accept" || v === "reject"));
    return round.type === T.NUMBERS && Array.isArray(round.numbers) && round.numbers.every(Number.isFinite) &&
      (round.target === null || Number.isFinite(round.target)) && (round.solution == null ||
        (Array.isArray(round.solution.steps) && round.solution.steps.every((step) =>
          isObject(step) && [step.a, step.b, step.result].every(Number.isFinite) && string(step.op))));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      lastSavedSnapshot = raw;
      if (!raw) return initialState();
      const saved = JSON.parse(raw);
      const s = initialState();
      if (!isObject(saved)) return s;
      s.settings = normaliseSettings(saved.settings);
      if (Array.isArray(saved.acceptedWords)) s.acceptedWords = saved.acceptedWords.filter(string);
      // Older versions could leave the previous match reference on a new bracket.
      if (saved.match == null && saved.round == null) saved.matchRef = null;
      if (validSavedGame(saved)) {
        for (const key of ["view", "bracket", "matchRef", "match", "round"]) {
          if (Object.hasOwn(saved, key)) s[key] = saved[key];
        }
        for (const key of ["setupTeams", "setupHeadStarts"]) {
          if (Array.isArray(saved[key])) s[key] = saved[key];
        }
        for (const key of ["setupMatchFormat", "setupFinalFormat"]) {
          if (Object.hasOwn(T.FORMATS, saved[key])) s[key] = saved[key];
        }
      }
      if (!["home", "setup-tournament", "setup-match", "bracket", "match", "result"].includes(s.view)) s.view = "home";
      // Refresh old built-in titles without overriding an explicitly chosen title.
      if (!s.settings.titleIsCustom && ["Λεξάριθμοι", "Λέξεις & αριθμοί"].includes(s.settings.title)) {
        s.settings.title = DEFAULT_SETTINGS.title;
      }
      s.modal = null;
      const round = s.round;
      if (round?.settings != null) round.settings = normaliseSettings(round.settings, s.settings);
      if (round?.type === T.LETTERS) round.overrides ||= [null, null];
      if (round?.phase === "running" && !Number.isFinite(round.endsAt)) round.phase = "ready";
      if (round?.phase === "working") {
        round.phase = "choose";
        delete round.settings;
      }
      if (round && !round.settings && (round.tiles?.length || round.numbers?.length)) {
        round.settings = { ...s.settings };
        if (round.tiles?.length && round.phase !== "pick") round.settings.letterCount = round.tiles.length;
      }
      return s;
    } catch (err) {
      return initialState();
    }
  }

  function saveState() {
    try {
      state.acceptedWords = dict.accepted;
      // Detect a newer snapshot before writing. This is not a cross-tab lock.
      if (staleSnapshot || localStorage.getItem(STORAGE_KEY) !== lastSavedSnapshot) {
        staleSnapshot = true;
        return;
      }
      const persisted = { ...state, modal: null, settingsError: null };
      const snapshot = JSON.stringify(persisted);
      localStorage.setItem(STORAGE_KEY, snapshot);
      lastSavedSnapshot = snapshot;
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
      ? "Άλλη καρτέλα άλλαξε την αποθήκευση. Οι αλλαγές εδώ δεν αποθηκεύονται. Ανανεώστε τη σελίδα για να φορτώσετε το αποθηκευμένο παιχνίδι."
      : saveFailed
        ? "Ο browser δεν αποθήκευσε τις τελευταίες αλλαγές. Σημειώστε το σκορ και το ταμπλό πριν κλείσετε ή ανανεώσετε τη σελίδα."
        : "";
    if (notice.textContent !== message) {
      notice.hidden = !message;
      notice.textContent = message;
    }
  }

  function update(mutator) {
    mutator(state);
    saveState();
    render();
  }

  function roundSettings() {
    return state.round?.settings || state.settings;
  }

  function lettersRules() {
    const s = roundSettings();
    return {
      total: s.letterCount,
      minVowels: s.minVowels,
      minConsonants: s.minConsonants,
      allLettersBonus: true,
      scoring: s.scoring === "classic" ? "longest" : "own",
    };
  }

  function numbersRules() {
    const s = roundSettings();
    return {
      count: s.numberCount,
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
    for (const ch of String(text).toUpperCase()) out += LATIN_TO_GREEK[ch] || ch;
    return out;
  }

  function teamNames() {
    return state.match ? state.match.teams : ["Ομάδα Α", "Ομάδα Β"];
  }

  function opSymbol(op) {
    return { "+": "+", "-": "−", "*": "×", "/": "÷" }[op];
  }

  // ------------------------------------------------------------------
  // Sound (generated tones, no recorded music)
  // ------------------------------------------------------------------

  function tone(freq, duration, delay, volume) {
    if (!state.settings.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = audio.currentTime + (delay || 0);
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(volume || 0.25, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain).connect(audio.destination);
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
      <div class="timer" id="timer" role="timer" aria-label="Χρόνος">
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
    letterSource = letters.createLetterSource();
    return {
      type: T.LETTERS,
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
      s.match = T.createMatch(names, formatId, headStart);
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
    if (!Number.isInteger(count) || count < 0 || count > Math.min(numbers.LARGE.length, roundSettings().numberCount)) return;
    update((s) => {
      s.round.phase = "working";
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
          s.round.error = err.message;
          delete s.round.settings;
        });
      }
    }, 30);
  }

  function beginThinking() {
    if (!state.round || state.round.phase !== "ready") return;
    update((s) => {
      s.round.phase = "running";
      s.round.endsAt = Date.now() + roundSeconds() * 1000;
    });
    startTimer();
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
    if (override === "reject") return Object.assign({}, result, { status: "rejected" });
    if (override === "accept" && result.status === "dictionary") {
      return Object.assign({}, result, { status: "valid", accepted: true });
    }
    return result;
  }

  function checkAnswers() {
    update((s) => {
      const round = s.round;
      if (round.type === T.LETTERS) {
        round.results = round.answers.map((a) => letters.checkWord(a, round.tiles, dict));
      } else {
        round.results = round.answers.map((a) =>
          String(a).trim() ? numbers.checkCalculation(a, round.numbers) : null
        );
      }
    });
  }

  function setOverride(team, value) {
    update((s) => {
      const round = s.round;
      round.overrides[team] = round.overrides[team] === value ? null : value;
    });
  }

  function reveal() {
    const round = state.round;
    if (!round || round.recorded) return;
    if (!round.results) checkAnswers();
    update((s) => {
      const r = s.round;
      let points;
      let detail;
      if (r.type === T.LETTERS) {
        const effective = r.results.map((res, i) => effectiveLetterResult(res, r.overrides[i]));
        points = letters.awardLetters(effective, lettersRules());
        for (const result of effective) {
          if (result?.accepted) dict.accept(result.word);
        }
        detail = { tiles: r.tiles.join(""), words: effective.map((e) => (e ? e.word : "")) };
      } else {
        const rules = T.isTiebreak(s.match) ? { scoring: "tiebreak" } : numbersRules();
        points = numbers.awardNumbers(r.results, r.target, rules);
        detail = { numbers: r.numbers.slice(), target: r.target, values: r.results.map((e) => (e && e.ok ? e.value : null)) };
      }
      r.points = points;
      r.phase = "reveal";
      r.recorded = true;
      s.match = T.recordRound(s.match, { type: r.type, points, detail });
      if (T.winnerOf(s.match) !== null) sounds.win();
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
    const type = T.nextRoundType(match);
    if (type) startRound(type);
  }

  function finishMatch() {
    update((s) => {
      const winnerSlot = T.winnerOf(s.match);
      if (s.bracket && s.matchRef && winnerSlot !== null) {
        s.bracket = T.setWinner(s.bracket, s.matchRef.round, s.matchRef.match, s.matchRef.teams[winnerSlot]);
        s.view = "bracket";
      } else {
        s.view = "home";
      }
      s.match = null;
      s.matchRef = null;
      s.round = null;
    });
  }

  function undoLastRound() {
    if (!state.match || state.match.history.length === 0) return;
    if (!window.confirm("Αναίρεση του τελευταίου γύρου; Οι πόντοι του αφαιρούνται.")) return;
    stopTimer();
    update((s) => {
      s.match = T.undoRound(s.match);
      s.view = "match";
      const type = T.nextRoundType(s.match) || (s.round ? s.round.type : T.LETTERS);
      s.round = makeRound(type);
    });
  }

  // ------------------------------------------------------------------
  // Rendering
  // ------------------------------------------------------------------

  function controlKey(el) {
    if (!el?.matches?.(FOCUSABLE)) return null;
    const attrs = CONTROL_KEYS.map((attr) => el.getAttribute(attr));
    return attrs.some((v) => v !== null) ? JSON.stringify([el.tagName, ...attrs]) : null;
  }

  function focusEquivalent(scope, key) {
    if (!key || !scope) return null;
    return Array.from(scope.querySelectorAll(FOCUSABLE)).find((el) => controlKey(el) === key);
  }

  function render() {
    const active = document.activeElement;
    const oldModal = app.querySelector(".modal");
    const hadModal = Boolean(oldModal);
    const inScope = (oldModal || app).contains?.(active);
    const previousKey = inScope ? controlKey(active) : null;
    if (state.modal && !hadModal) modalOpener ||= previousKey;
    const nextView = [state.view, state.round?.type, state.round?.phase, state.modal].join(":");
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
    const screen = (views[state.view] || renderHome)();
    app.innerHTML = state.modal ? '<div class="game-screen" inert>' + screen + '</div>' + renderModal() : screen;
    document.title = state.settings.title;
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
    const status = document.getElementById("answer-status");
    if (status && status !== app) {
      const results = !modal && state.view === "match" ? Array.from(app.querySelectorAll(".answer .verdict"))
        .map((verdict, index) => teamNames()[index] + ": " + verdict.textContent).join(". ") : "";
      if (status.textContent !== results) status.textContent = results;
    }
  }

  function titleHtml() {
    const t = esc(state.settings.title);
    return `<h1 class="title"><span class="t-letters">${t}</span></h1>`;
  }

  function renderHome() {
    const hasMatch = Boolean(state.match);
    const hasBracket = Boolean(state.bracket);
    return `
      <main class="home">
        ${titleHtml()}
        <div class="subtitle">Γράμματα και αριθμοί για ομάδες · ${state.settings.letterCount} γράμματα ·
          ${state.settings.secondsLetters}″ για λέξεις · ${state.settings.secondsNumbers}″ για αριθμούς</div>
        <div class="menu">
          ${hasMatch ? `<button class="primary big" data-action="resume-match">Συνέχεια ματς</button>` : ""}
          ${hasBracket ? `<button class="big" data-action="show-bracket">Ταμπλό τουρνουά</button>` : ""}
          <button class="big ${hasMatch ? "" : "primary"}" data-action="setup-tournament">Νέο τουρνουά</button>
          <button class="big" data-action="setup-match">Ένα ματς</button>
          <button class="big" data-action="free-play">Ελεύθερο παιχνίδι</button>
        </div>
        <p class="hint" style="margin-top:2rem">
          <button class="ghost" data-action="open-settings">Ρυθμίσεις</button>
          <button class="ghost" data-action="open-help">Κανόνες και πλήκτρα</button>
          <button class="ghost" data-action="fullscreen">Πλήρης οθόνη</button>
        </p>
        <p class="hint">Λεξικό: ${dict.words.length.toLocaleString("el")} λέξεις</p>
      </main>`;
  }

  function formatOptions(selected, includeFree) {
    return ["short", "standard", "final"].concat(includeFree ? ["free"] : [])
      .map((id) => {
        const f = T.FORMATS[id];
        const desc = f.rounds.length
          ? f.rounds.map((r) => (r === T.LETTERS ? "Γ" : "Α")).join("-")
          : "ο παρουσιαστής διαλέγει κάθε γύρο";
        return `<option value="${id}" ${id === selected ? "selected" : ""}>${f.label} (${desc})</option>`;
      })
      .join("");
  }

  function renderSetupTournament() {
    const saved = state.setupTeams || ["Ε΄ – Ομάδα 1", "Ε΄ – Ομάδα 2", "Στ΄ – Ομάδα 1", "Στ΄ – Ομάδα 2"];
    const savedHs = state.setupHeadStarts || [];
    const rows = [];
    for (let i = 0; i < T.MAX_TEAMS; i += 1) {
      rows.push(`<div class="team-row"><input name="team" value="${esc(saved[i] || "")}" placeholder="Ομάδα ${i + 1}" aria-label="Ομάδα ${i + 1}">
        <input name="headStart" type="number" min="0" max="50" value="${Number(savedHs[i]) || 0}" aria-label="Αβάντζ ομάδας ${i + 1}" title="Αβάντζ (πόντοι εκκίνησης)"></div>`);
    }
    return `
      <main class="setup">
        <h2>Νέο τουρνουά (νοκ-άουτ)</h2>
        <p class="hint">Γράψτε 2–${T.MAX_TEAMS} ομάδες. Αν χρειάζονται απευθείας προκρίσεις, τις παίρνουν οι πρώτες ομάδες.
          Οι υπόλοιπες παίζουν σε ζευγάρια με τη σειρά που γράφτηκαν.
          Ο αριθμός δίπλα σε κάθε ομάδα είναι το <strong>αβάντζ</strong>: πόντοι με τους οποίους ξεκινά κάθε ματς της,
          όταν μικρότερη τάξη παίζει με μεγαλύτερη (π.χ. Γ΄–Δ΄ με Ε΄–Στ΄). Αφήστε 0 όταν παίζουν ίδιες τάξεις.</p>
        <form id="tournament-form">
          <div class="team-list">${rows.join("")}</div>
          <div class="field"><label for="matchFormat">Ματς πριν τον τελικό</label>
            <select id="matchFormat" name="matchFormat">${formatOptions(state.setupMatchFormat || "standard")}</select></div>
          <div class="field"><label for="finalFormat">Τελικός</label>
            <select id="finalFormat" name="finalFormat">${formatOptions(state.setupFinalFormat || "final")}</select></div>
          ${state.setupError ? `<p class="error-text">${esc(state.setupError)}</p>` : ""}
          <div class="actions">
            <button type="button" data-action="go-home">Πίσω</button>
            <button type="submit" class="primary">Δημιουργία ταμπλό</button>
          </div>
        </form>
      </main>`;
  }

  function renderSetupMatch() {
    return `
      <main class="setup">
        <h2>Ένα ματς</h2>
        <form id="match-form">
          <div class="team-list">
            <div class="team-row"><input name="team" value="Ομάδα Α" aria-label="Πρώτη ομάδα">
              <input name="headStart" type="number" min="0" max="50" value="0" aria-label="Αβάντζ πρώτης ομάδας" title="Αβάντζ (πόντοι εκκίνησης)"></div>
            <div class="team-row"><input name="team" value="Ομάδα Β" aria-label="Δεύτερη ομάδα">
              <input name="headStart" type="number" min="0" max="50" value="0" aria-label="Αβάντζ δεύτερης ομάδας" title="Αβάντζ (πόντοι εκκίνησης)"></div>
          </div>
          <p class="hint">Αβάντζ: πόντοι εκκίνησης για μικρότερη τάξη που παίζει με μεγαλύτερη· 0 για ίδιες τάξεις.</p>
          <div class="field"><label for="format">Μορφή</label>
            <select id="format" name="format">${formatOptions("standard", true)}</select></div>
          <p class="hint">Γ = γύρος γραμμάτων, Α = γύρος αριθμών. Το «Ελεύθερο» ταιριάζει για ζέσταμα ή σκυταλοδρομία ομάδων.</p>
          <div class="actions">
            <button type="button" data-action="go-home">Πίσω</button>
            <button type="submit" class="primary">Έναρξη</button>
          </div>
        </form>
      </main>`;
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
              return `<div class="bracket-match"><div class="bracket-team winner">${esc(b.teams[match.slots[0]])}</div>
                <div class="bracket-team pending">απευθείας πρόκριση</div></div>`;
            }
            const teamsHtml = match.slots
              .map((slot) => {
                if (typeof slot !== "number") return `<div class="bracket-team pending" aria-label="Εκκρεμεί ομάδα">—</div>`;
                const cls = match.winner === null ? "" : match.winner === slot ? "winner" : "loser";
                return `<div class="bracket-team ${cls}">${esc(b.teams[slot])}</div>`;
              })
              .join("");
            const active = state.match && state.matchRef?.round === r && state.matchRef.match === m;
            const playable = match.winner === null && match.slots.every((x) => typeof x === "number");
            return `<div class="bracket-match ${playable ? "playable" : ""}">${teamsHtml}
              ${playable ? `<button class="primary" data-action="play-match" data-round="${r}" data-match="${m}">${active ? "Συνέχεια ματς" : "Έναρξη ματς"}</button>` : ""}
            </div>`;
          })
          .join("");
        return `<section class="bracket-round"><h3>${T.roundName(b, r)}</h3>${matches}</section>`;
      })
      .join("");
    const banner = champion !== null
      ? `<div class="winner-banner"><div class="trophy" aria-hidden="true">🏆</div>
           <div class="who">${esc(b.teams[champion])}</div><div class="message">Πρωταθλητές!</div></div>${confettiHtml()}`
      : `<div class="message">${esc(state.settings.title)} · Ταμπλό · απομένουν περίπου ${T.remainingRounds(b)} γύροι</div>`;
    return `
      <div class="stage-area">${banner}</div>
      <div class="bracket ${b.rounds.length === 4 ? "bracket-large" : ""}">${columns}</div>
      ${footerHtml()}`;
  }

  function scoreboardHtml() {
    const match = state.match;
    const names = teamNames();
    const chooser = state.round && state.view === "match" ? T.chooserOf(match, state.round.recorded) : -1;
    const format = T.formatById(match.format);
    let stage = "";
    if (state.bracket && state.matchRef) stage = T.roundName(state.bracket, state.matchRef.round);
    else stage = format.id === "free" ? "Ελεύθερο παιχνίδι" : "Ματς";
    const index = T.currentRoundIndex(match) + (state.round && state.round.recorded ? 0 : 1);
    let progress = state.round ? ` · Γύρος ${index}` : "";
    if (format.id !== "free") {
      progress = T.isTiebreak(match) && !(state.round && state.round.recorded && index <= match.rounds.length)
        ? " · Γύρος ισοπαλίας"
        : ` · Γύρος ${Math.min(index, match.rounds.length)}/${match.rounds.length}`;
    }
    const kind = state.round
      ? state.round.type === T.LETTERS
        ? `<div class="kind letters">ΓΡΑΜΜΑΤΑ</div>`
        : `<div class="kind numbers">ΑΡΙΘΜΟΙ</div>`
      : "";
    return `
      <header class="topbar">
        <div class="team a ${chooser === 0 ? "chooser" : ""}"><span class="name">${esc(names[0])}${headStartNote(match, 0)}</span><span class="score">${match.scores[0]}</span></div>
        <div class="round-info"><div class="stage">${esc(stage)}${progress}</div>${kind}</div>
        <div class="team b ${chooser === 1 ? "chooser" : ""}"><span class="name">${esc(names[1])}${headStartNote(match, 1)}</span><span class="score">${match.scores[1]}</span></div>
      </header>`;
  }

  function headStartNote(match, team) {
    const hs = match.headStart ? match.headStart[team] : 0;
    return hs > 0 ? `<span class="head-start">αβάντζ +${hs}</span>` : "";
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
    return `<div class="tiles ${compact ? "compact" : ""}" role="group" aria-label="Γράμματα">${tiles.join("")}</div>`;
  }

  function numbersTilesHtml(round) {
    const tiles = round.numbers.length
      ? round.numbers.map((n) => `<div class="tile number">${n}</div>`)
      : Array.from({ length: roundSettings().numberCount }, () => `<div class="tile number empty"></div>`);
    const compact = round.phase === "answers" || round.phase === "reveal";
    return `<div class="tiles ${compact ? "compact" : ""}" role="group" aria-label="Αριθμοί">${tiles.join("")}</div>`;
  }

  function letterVerdictHtml(result, override) {
    if (!result || result.status === "empty") return `<div class="verdict">Χωρίς απάντηση</div>`;
    const eff = effectiveLetterResult(result, override);
    const n = result.length;
    const messages = {
      valid: [`✓ ΕΓΚΥΡΗ · ${result.word} · ${n} γράμματα`, eff.accepted ? "Δεκτή από τον κριτή" : "Υπάρχει στο λεξικό"],
      letters: [`✗ ΑΚΥΡΗ · ${result.word}`, "Χρησιμοποιεί γράμματα που δεν υπάρχουν στα πλακίδια"],
      dictionary: [`✗ ΑΚΥΡΗ · ${result.word}`, "Δεν βρέθηκε στο λεξικό · ο κριτής μπορεί να τη δεχτεί"],
      "not-greek": [`✗ ΑΚΥΡΗ · ${result.word}`, "Μόνο ελληνικά γράμματα"],
      rejected: [`✗ ΑΚΥΡΗ · ${result.word}`, "Απορρίφθηκε από τον κριτή"],
    };
    const [main, detail] = messages[eff.status] || ["", ""];
    return `<div class="verdict ${eff.status === "valid" ? "ok" : "bad"}">${esc(main)}<span class="detail">${esc(detail)}</span></div>`;
  }

  function numberVerdictHtml(result, target) {
    if (!result) return `<div class="verdict">Χωρίς απάντηση</div>`;
    if (!result.ok) return `<div class="verdict bad">✗ ΑΚΥΡΗ πράξη<span class="detail">${esc(result.message)}</span></div>`;
    const distance = Math.abs(result.value - target);
    const detail = distance === 0 ? "Ακριβώς στον στόχο!" : `${distance} μακριά από τον στόχο`;
    return `<div class="verdict ${distance === 0 ? "ok" : ""}">✓ ΕΓΚΥΡΗ · = ${result.value}<span class="detail">${esc(detail)}</span></div>`;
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
        if (revealed) {
          input = `<div class="answer-text">${esc(round.answers[i]) || "—"}</div>`;
        }
        if (round.type === T.LETTERS) {
          input = input || `<input data-answer="${i}" value="${esc(round.answers[i])}" placeholder="Λέξη της ομάδας" aria-label="Λέξη: ${esc(names[i])}"
            autocomplete="off" spellcheck="false" ${revealed ? "disabled" : ""} ${i === 0 && !round.results ? "data-autofocus" : ""}>`;
          keypad = revealed ? "" : `<div class="mini-tiles">${round.tiles
            .map((t) => `<button data-action="type" data-team="${i}" data-text="${t}">${t}</button>`)
            .join("")}<button class="op" data-action="backspace" data-team="${i}" aria-label="Σβήσιμο">⌫</button></div>`;
          if (result !== undefined) {
            verdict = letterVerdictHtml(result, round.overrides[i]);
            if (!revealed && result && result.status !== "empty" && result.status !== "letters" && result.status !== "not-greek") {
              verdict += `<div class="controls">
                ${result.status === "dictionary" ? `<button data-action="override" data-team="${i}" data-value="accept">${round.overrides[i] === "accept" ? "✓ " : ""}Δεκτή</button>` : ""}
                <button data-action="override" data-team="${i}" data-value="reject">${round.overrides[i] === "reject" ? "✓ " : ""}Απορρίπτεται</button>
              </div>`;
            }
          }
        } else {
          input = input || `<textarea data-answer="${i}" placeholder="π.χ. (75 + 25) × 3 − 7 ή ένα βήμα σε κάθε γραμμή" aria-label="Πράξεις: ${esc(names[i])}"
            spellcheck="false" ${revealed ? "disabled" : ""} ${i === 0 && !round.results ? "data-autofocus" : ""}>${esc(round.answers[i])}</textarea>`;
          const ops = ["+", "−", "×", "÷", "(", ")", "="];
          keypad = revealed ? "" : `<div class="mini-tiles">${round.numbers
            .map((n) => `<button class="num" data-action="type" data-team="${i}" data-text=" ${n} ">${n}</button>`)
            .join("")}${ops
            .map((o) => `<button class="op" data-action="type" data-team="${i}" data-text=" ${o} ">${o}</button>`)
            .join("")}<button class="op" data-action="type" data-team="${i}" data-text="\n" aria-label="Νέο βήμα">↵</button>
            <button class="op" data-action="backspace" data-team="${i}" aria-label="Σβήσιμο">⌫</button></div>`;
          if (result !== undefined) verdict = numberVerdictHtml(result, round.target);
        }
        const points = revealed ? `<div class="points">+${round.points[i]}</div>` : "";
        return `<section class="answer ${i === 1 ? "b" : ""} ${revealed ? "revealed" : ""}"><h3>${esc(names[i])}${points}</h3>${input}${keypad}${verdict}</section>`;
      })
      .join("")}</div>`;
  }

  function renderLettersStage(round) {
    const match = state.match;
    const names = teamNames();
    const parts = [lettersTilesHtml(round)];
    if (round.phase === "pick") {
      const rules = lettersRules();
      const allowed = letters.allowedKinds(round.tiles, rules);
      parts.unshift(`<div class="message">Διαλέγει: <strong>${esc(names[T.chooserOf(match)])}</strong> · γράμμα ${round.tiles.length + 1} από ${rules.total}</div>`);
      parts.push(`<div class="controls">
        <button class="big primary" data-action="vowel" ${allowed.vowel ? "" : "disabled"}>Φωνήεν<kbd>F</kbd></button>
        <button class="big primary" data-action="consonant" ${allowed.consonant ? "" : "disabled"}>Σύμφωνο<kbd>S</kbd></button>
      </div>
      <div class="hint">Τουλάχιστον ${rules.minVowels} φωνήεντα και ${rules.minConsonants} σύμφωνα</div>`);
    } else if (round.phase === "ready") {
      parts.push(`<div class="controls"><button class="big primary" data-action="start-timer" data-autofocus>Έναρξη χρόνου<kbd>Space</kbd></button></div>`);
    } else if (round.phase === "running") {
      parts.push(timerHtml(roundSeconds()));
      parts.push(`<div class="message silence">🤫 Σιωπή στην κερκίδα: γράψτε κι εσείς στο χαρτί σας!</div>`);
      parts.push(`<div class="controls"><button data-action="end-timer">Τέλος χρόνου</button></div>`);
    } else if (round.phase === "answers") {
      parts.push(`<div class="message">Γράψτε τη λέξη κάθε ομάδας</div>`);
      parts.push(answerPanelsHtml(round));
      parts.push(`<div class="controls">
        <button class="big" data-action="check">Έλεγχος</button>
        <button class="big primary" data-action="reveal">Βαθμολογία και λύση<kbd>Enter</kbd></button></div>`);
    } else if (round.phase === "reveal") {
      parts.push(answerPanelsHtml(round));
      const suggestions = suggestWords(round.tiles, roundSettings().bestWords);
      parts.push(suggestions.length
        ? `<section class="reveal"><h2 class="message">Προτάσεις λέξεων</h2>
           <ul class="word-suggestions">${suggestions.map(({ word, length, explanation }) =>
             `<li>${esc(word)}<span class="len" aria-label="${length} γράμματα">${length}</span>
               ${explanation ? `<span class="word-explanation">${esc(explanation)}</span>` : ""}</li>`
           ).join("")}</ul></section>`
        : `<p class="message">Δεν υπάρχει πρόταση για αυτά τα γράμματα.</p>`);
      parts.push(nextControlsHtml());
    }
    return parts.join("");
  }

  function renderNumbersStage(round) {
    const match = state.match;
    const names = teamNames();
    const parts = [];
    if (round.phase === "choose" || round.phase === "working") {
      parts.push(`<div class="message">Διαλέγει: <strong>${esc(names[T.chooserOf(match)])}</strong> · πόσοι μεγάλοι αριθμοί (25, 50, 75, 100);</div>`);
      const maxLarge = Math.min(numbers.LARGE.length, roundSettings().numberCount);
      parts.push(numbersTilesHtml(round));
      if (round.phase === "working") {
        parts.push(`<div class="message">Ετοιμάζεται ο στόχος…</div>`);
      } else {
        parts.push(`<div class="controls">${[0, 1, 2, 3, 4]
          .filter((k) => k <= maxLarge)
          .map((k) => `<button class="big primary" data-action="large" data-count="${k}">${k}<kbd>${k}</kbd></button>`)
          .join("")}</div>`);
        if (round.error) parts.push(`<p class="error-text">${esc(round.error)}</p>`);
      }
      return parts.join("");
    }
    const compactTarget = round.phase === "answers" || round.phase === "reveal";
    parts.push(`<div class="target-label">Στόχος</div><div class="target ${compactTarget ? "compact" : ""}">${round.target}</div>`);
    // While answers are typed, the numbers appear on each team's keypad.
    if (round.phase !== "answers") parts.push(numbersTilesHtml(round));
    if (round.phase === "ready") {
      parts.push(`<div class="controls"><button class="big primary" data-action="start-timer" data-autofocus>Έναρξη χρόνου<kbd>Space</kbd></button></div>`);
    } else if (round.phase === "running") {
      parts.push(timerHtml(roundSeconds()));
      parts.push(`<div class="message silence">🤫 Σιωπή στην κερκίδα: γράψτε κι εσείς στο χαρτί σας!</div>`);
      parts.push(`<div class="controls"><button data-action="end-timer">Τέλος χρόνου</button></div>`);
    } else if (round.phase === "answers") {
      parts.push(answerPanelsHtml(round));
      parts.push(`<div class="controls">
        <button class="big" data-action="check">Έλεγχος</button>
        <button class="big primary" data-action="reveal">Βαθμολογία και λύση<kbd>Enter</kbd></button></div>`);
    } else if (round.phase === "reveal") {
      parts.push(answerPanelsHtml(round));
      const steps = round.solution ? round.solution.steps : [];
      parts.push(`<section class="reveal"><div class="message">Μια λύση</div>
        <div class="solution">${steps.length
          ? steps.map((s) => `<span>${s.a} ${opSymbol(s.op)} ${s.b} = ${s.result}</span>`).join("")
          : `Ο στόχος είναι ένας από τους αριθμούς!`}</div></section>`);
      parts.push(nextControlsHtml());
    }
    return parts.join("");
  }

  function nextControlsHtml() {
    const match = state.match;
    if (T.isOpenEnded(match)) {
      return `<div class="controls">
        <button class="big primary" data-action="next-letters">Γύρος γραμμάτων</button>
        <button class="big primary" data-action="next-numbers">Γύρος αριθμών</button></div>`;
    }
    if (T.winnerOf(match) !== null) {
      return `<div class="controls"><button class="big primary" data-action="next" data-autofocus>Αποτέλεσμα ματς<kbd>Enter</kbd></button></div>`;
    }
    const tiebreak = T.isTiebreak(match);
    return `<div class="controls">
      ${tiebreak ? `<div class="message big">Ισοπαλία! Ένας γύρος αριθμών ακόμη: κερδίζει όποιος πλησιάσει περισσότερο.</div>` : ""}
      <button class="big primary" data-action="next" data-autofocus>Επόμενος γύρος<kbd>Enter</kbd></button></div>`;
  }

  function renderMatch() {
    if (!state.match) return renderHome();
    const round = state.round;
    const stage = !round ? nextControlsHtml() : round.type === T.LETTERS ? renderLettersStage(round) : renderNumbersStage(round);
    return `${scoreboardHtml()}<main class="stage-area">${stage}</main>${footerHtml()}`;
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
    const names = match.teams;
    return `${scoreboardHtml()}
      <main class="stage-area">
        <div class="winner-banner">
          <div class="trophy" aria-hidden="true">🏆</div>
          <div class="message">Νικητής</div>
          <div class="who">${esc(names[winner])}</div>
          <div class="message">${match.scores[winner]} – ${match.scores[1 - winner]}</div>
        </div>
        <div class="controls"><button class="big primary" data-action="finish-match" data-autofocus>${state.bracket && state.matchRef ? "Στο ταμπλό" : "Αρχική"}<kbd>Enter</kbd></button></div>
      </main>${confettiHtml()}`;
  }

  function footerHtml() {
    const inMatch = state.view === "match" && state.match;
    return `
      <footer class="footer">
        <div class="left">
          <button data-action="go-home">Αρχική</button>
          ${state.bracket ? `<button data-action="show-bracket">Ταμπλό</button>` : ""}
          <button data-action="open-settings">Ρυθμίσεις</button>
          <button data-action="open-help">Κανόνες</button>
          <button data-action="fullscreen">Πλήρης οθόνη</button>
        </div>
        <div class="right">
          ${inMatch ? `
            <span>Διόρθωση σκορ:</span>
            <button data-action="adjust" data-team="0" data-delta="-1" aria-label="Μείον 1 στην πρώτη ομάδα">Α −1</button>
            <button data-action="adjust" data-team="0" data-delta="1" aria-label="Συν 1 στην πρώτη ομάδα">Α +1</button>
            <button data-action="adjust" data-team="1" data-delta="-1" aria-label="Μείον 1 στη δεύτερη ομάδα">Β −1</button>
            <button data-action="adjust" data-team="1" data-delta="1" aria-label="Συν 1 στη δεύτερη ομάδα">Β +1</button>
            <button data-action="undo">Αναίρεση γύρου</button>` : ""}
        </div>
      </footer>`;
  }

  function renderModal() {
    if (state.modal === "settings") return renderSettings();
    if (state.modal === "help") return renderHelp();
    return "";
  }

  function renderSettings() {
    const s = settingsDraft;
    const num = (name, label, value, min, max, help) => `
      <div class="field"><label for="${name}">${label}</label>
        <input type="number" id="${name}" name="${name}" value="${esc(value)}" min="${min}" max="${max}" required>
        ${help ? `<small>${help}</small>` : ""}</div>`;
    return `
      <div class="modal-backdrop">
        <form class="modal" id="settings-form" role="dialog" aria-modal="true" aria-labelledby="settings-heading" tabindex="-1">
          <h2 id="settings-heading">Ρυθμίσεις</h2>
          <div class="field"><span>Έτοιμο επίπεδο</span>
            <div class="controls" style="justify-content:flex-start">${Object.keys(PRESETS)
              .map((key) => `<button type="button" data-action="preset" data-preset="${key}">${PRESETS[key].label}</button>`)
              .join("")}</div>
            <small>Αλλάζει γράμματα, χρόνους και δυσκολία αριθμών. Γύρος που έχει αρχίσει κρατά τις ρυθμίσεις του.</small></div>
          <div class="field"><label for="title">Τίτλος</label><input id="title" name="title" data-autofocus value="${esc(s.title)}" maxlength="60"></div>
          <div class="settings-fields">
          ${num("letterCount", "Γράμματα ανά γύρο", s.letterCount, 6, 10)}
          ${num("minVowels", "Ελάχιστα φωνήεντα", s.minVowels, 1, 6)}
          ${num("minConsonants", "Ελάχιστα σύμφωνα", s.minConsonants, 1, 7)}
          ${num("numberCount", "Αριθμοί ανά γύρο", s.numberCount, 4, 6, "Κανονικά 6· για Γ΄ προτείνονται 5")}
          ${num("secondsLetters", "Χρόνος για λέξεις (δευτ.)", s.secondsLetters, 10, 180)}
          ${num("secondsNumbers", "Χρόνος για αριθμούς (δευτ.)", s.secondsNumbers, 10, 180)}
          ${num("targetMin", "Στόχος αριθμών από", s.targetMin, 10, 999)}
          ${num("targetMax", "Στόχος αριθμών έως", s.targetMax, 20, 999)}
          ${num("maxOperations", "Το πολύ πράξεις για τον στόχο", s.maxOperations, 1, 5, "Αν δεν βρεθεί στόχος με αυτές τις ρυθμίσεις, δοκιμάστε άλλη κλήρωση ή αλλάξτε τις ρυθμίσεις.")}
          <div class="field"><label for="scoring">Βαθμολογία</label>
            <select id="scoring" name="scoring">
              <option value="own" ${s.scoring !== "classic" ? "selected" : ""}>Κάθε ομάδα παίρνει τους πόντους της σωστής απάντησής της</option>
              <option value="classic" ${s.scoring === "classic" ? "selected" : ""}>Κλασική: πόντους παίρνει μόνο η καλύτερη απάντηση</option>
            </select></div>
          ${num("bestWords", "Μέγιστες προτάσεις λέξεων", s.bestWords, 1, 20)}
          <div class="field"><label for="sound">Ήχοι</label>
            <input type="checkbox" id="sound" name="sound" ${s.sound ? "checked" : ""}></div>
          </div>
          ${state.settingsError ? `<p class="error-text">${esc(state.settingsError)}</p>` : ""}
          <div class="actions">
            <button type="button" data-action="reset-settings">Προεπιλογές</button>
            <button type="button" data-action="close-modal">Άκυρο</button>
            <button type="submit" class="primary">Αποθήκευση</button>
          </div>
        </form>
      </div>`;
  }

  function renderHelp() {
    const s = state.settings;
    return `
      <div class="modal-backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="help-heading" tabindex="-1">
          <h2 id="help-heading">Κανόνες και πλήκτρα</h2>
          <p><strong>Γράμματα:</strong> η ομάδα που διαλέγει ζητά φωνήεν ή σύμφωνο, μέχρι να γίνουν ${s.letterCount} γράμματα
            (τουλάχιστον ${s.minVowels} φωνήεντα και ${s.minConsonants} σύμφωνα). Σε ${s.secondsLetters}″ κάθε ομάδα γράφει τη μεγαλύτερη λέξη που βρίσκει.
            Μετράει κάθε ελληνική λέξη του λεξικού σε οποιαδήποτε μορφή (π.χ. πληθυντικός, ρήμα σε άλλο πρόσωπο). Δεν μετρούν κύρια ονόματα. Οι τόνοι δεν μετράνε.
            ${s.scoring === "classic"
              ? "Πόντους παίρνει μόνο η μεγαλύτερη σωστή λέξη (ένας πόντος ανά γράμμα). Αν έχουν το ίδιο μήκος, παίρνουν και οι δύο."
              : "Κάθε σωστή λέξη παίρνει έναν πόντο ανά γράμμα."}
            Λέξη με όλα τα γράμματα παίρνει διπλούς πόντους.</p>
          <p><strong>Αριθμοί:</strong> η ομάδα διαλέγει 0–4 μεγάλους αριθμούς (25, 50, 75, 100). Οι υπόλοιποι είναι μικροί (1–10).
            Σε ${s.secondsNumbers}″ πλησιάζετε τον στόχο με + − × ÷. Κάθε αριθμός χρησιμοποιείται το πολύ μία φορά, και κάθε αποτέλεσμα πρέπει να είναι θετικός ακέραιος.
            ${s.scoring === "classic" ? "Πόντους παίρνει μόνο όποιος είναι πιο κοντά:" : "Κάθε σωστή πράξη παίρνει πόντους ανάλογα με την απόσταση από τον στόχο:"}
            ακριβώς 10, έως 5 μακριά 7, έως 10 μακριά 5.</p>
          <p><strong>Ισοπαλία:</strong> η ομάδα με τη μοναδική πιο κοντινή έγκυρη απάντηση κερδίζει με έναν πόντο. Αν δεν υπάρχει, παίζεται άλλος γύρος αριθμών.</p>
          <h2>Πλήκτρα</h2>
          <p><kbd>F</kbd> φωνήεν · <kbd>S</kbd> σύμφωνο · <kbd>0</kbd>–<kbd>4</kbd> μεγάλοι αριθμοί ·
            <kbd>Space</kbd> έναρξη χρόνου · <kbd>Enter</kbd> επόμενο βήμα (εκτός πεδίων κειμένου).
            Στα πεδία λέξεων τα λατινικά γράμματα γίνονται ελληνικά (A→Α, F→Φ, V→Ω κ.λπ.).</p>
          <div class="actions"><button class="primary" data-action="close-modal" data-autofocus>Κλείσιμο</button></div>
        </div>
      </div>`;
  }

  // ------------------------------------------------------------------
  // Events
  // ------------------------------------------------------------------

  function changeAnswer(team, value) {
    const round = state.round;
    if (round.answers[team] === value) return;
    round.answers[team] = value;
    round.results = null;
    if (round.overrides) round.overrides[team] = null;
  }

  function backspace(team) {
    const value = state.round.answers[team];
    const shortened = value.replace(/\s*\S\s*$/, "").replace(/\s+$/, (space) => space.includes("\n") ? "" : space);
    update(() => changeAnswer(team, shortened));
  }

  function resumeMatch() {
    update((s) => { s.view = "match"; });
    startTimer();
  }

  function confirmReplacement({ discardBracket = false } = {}) {
    if (discardBracket && state.bracket) {
      if (state.match && !state.matchRef) {
        return window.confirm("Υπάρχουν αποθηκευμένο τουρνουά και ξεχωριστός ενεργός αγώνας. Να αντικατασταθούν; Θα χαθούν το ταμπλό του τουρνουά και το σκορ και ο γύρος του ξεχωριστού αγώνα.");
      }
      return window.confirm("Υπάρχει αποθηκευμένο τουρνουά. Να αντικατασταθεί; Το ταμπλό και η πρόοδός του θα χαθούν.");
    }
    return !state.match || window.confirm("Υπάρχει ενεργός αγώνας. Να αντικατασταθεί; Το σκορ και ο γύρος του θα χαθούν.");
  }

  const actions = {
    "go-home": () => { stopTimer(); update((s) => { s.view = "home"; s.modal = null; }); },
    "resume-match": resumeMatch,
    "show-bracket": () => { stopTimer(); update((s) => { s.view = "bracket"; }); },
    "setup-tournament": () => update((s) => { s.view = "setup-tournament"; s.setupError = null; }),
    "setup-match": () => update((s) => { s.view = "setup-match"; }),
    "free-play": () => {
      if (confirmReplacement()) startMatch(["Ομάδα Α", "Ομάδα Β"], "free");
    },
    "open-settings": (el) => {
      modalOpener = controlKey(el);
      settingsDraft = { ...state.settings };
      update((s) => { s.modal = "settings"; s.settingsError = null; });
    },
    "open-help": (el) => {
      modalOpener = controlKey(el);
      update((s) => { s.modal = "help"; });
    },
    "close-modal": () => update((s) => { s.modal = null; }),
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
      if (!confirmReplacement()) return;
      const slots = candidate.slots;
      startMatch([b.teams[slots[0]], b.teams[slots[1]]], T.formatForRound(b, r), { round: r, match: m, teams: slots.slice() }, T.headStartFor(b, slots));
    },
    vowel: () => pickLetter("vowel"),
    consonant: () => pickLetter("consonant"),
    large: (el) => chooseLarge(Number(el.dataset.count)),
    "start-timer": beginThinking,
    "end-timer": endThinking,
    check: checkAnswers,
    reveal,
    override: (el) => setOverride(Number(el.dataset.team), el.dataset.value),
    next: nextStep,
    "next-letters": () => startRound(T.LETTERS),
    "next-numbers": () => startRound(T.NUMBERS),
    "finish-match": finishMatch,
    undo: undoLastRound,
    adjust: (el) => update((s) => { s.match = T.adjustScore(s.match, Number(el.dataset.team), Number(el.dataset.delta)); }),
    type: (el) => {
      const team = Number(el.dataset.team);
      update((s) => changeAnswer(team, s.round.answers[team] + el.dataset.text));
    },
    backspace: (el) => backspace(Number(el.dataset.team)),
  };

  app.addEventListener("click", (event) => {
    const el = event.target.closest("[data-action]");
    if (!el || el.disabled || (state.modal && !el.closest(".modal"))) return;
    const action = actions[el.dataset.action];
    if (action) {
      event.preventDefault();
      action(el);
    }
  });

  app.addEventListener("input", (event) => {
    const el = event.target;
    if (el.form?.id === "settings-form") {
      settingsDraft[el.name] = el.type === "checkbox" ? el.checked : el.value;
      return;
    }
    if (!el.dataset || el.dataset.answer === undefined || !state.round) return;
    const team = Number(el.dataset.answer);
    if (state.round.type === T.LETTERS) {
      const converted = toGreekLetters(el.value);
      if (converted !== el.value) {
        const pos = el.selectionStart;
        el.value = converted;
        el.setSelectionRange(pos, pos);
      }
    }
    const hadResults = state.round.results;
    changeAnswer(team, el.value);
    saveState();
    if (hadResults && !state.round.results) {
      render();
      const again = app.querySelector(`[data-answer="${team}"]`);
      if (again) {
        again.focus();
        again.setSelectionRange(again.value.length, again.value.length);
      }
    }
  });

  app.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const data = new FormData(form);
    if (form.id === "tournament-form") {
      const rawNames = data.getAll("team").map((n) => String(n).trim());
      const rawHs = data.getAll("headStart").map((n) => Number(n) || 0);
      const matchFormat = data.get("matchFormat");
      const finalFormat = data.get("finalFormat");
      try {
        const bracket = T.createBracket(rawNames, {
          matchFormat,
          finalFormat,
          headStarts: rawHs,
        });
        if (!confirmReplacement({ discardBracket: true })) return;
        update((s) => {
          s.bracket = bracket;
          s.setupTeams = rawNames;
          s.setupHeadStarts = rawHs;
          s.setupMatchFormat = matchFormat;
          s.setupFinalFormat = finalFormat;
          s.view = "bracket";
          s.matchRef = null;
          s.match = null;
          s.round = null;
          s.setupError = null;
        });
      } catch (err) {
        update((s) => {
          s.setupTeams = rawNames;
          s.setupHeadStarts = rawHs;
          s.setupMatchFormat = matchFormat;
          s.setupFinalFormat = finalFormat;
          s.setupError = err.message;
        });
      }
    } else if (form.id === "match-form") {
      const names = data.getAll("team").map((n) => String(n).trim() || "Ομάδα");
      const headStart = data.getAll("headStart").map((n) => Number(n) || 0);
      if (!confirmReplacement({ discardBracket: true })) return;
      startMatch(names, data.get("format"), null, headStart, { clearBracket: true });
    } else if (form.id === "settings-form") {
      const title = String(data.get("title") || "").trim() || DEFAULT_SETTINGS.title;
      const next = {
        title,
        titleIsCustom: title !== DEFAULT_SETTINGS.title,
        sound: data.get("sound") === "on",
        scoring: data.get("scoring") === "classic" ? "classic" : "own",
      };
      for (const key of ["letterCount", "numberCount", "minVowels", "minConsonants", "secondsLetters", "secondsNumbers", "targetMin", "targetMax", "maxOperations", "bestWords"]) {
        next[key] = Number(data.get(key));
      }
      let error = null;
      if (next.minVowels + next.minConsonants > next.letterCount) error = "Τα ελάχιστα φωνήεντα και σύμφωνα ξεπερνούν τα γράμματα του γύρου.";
      if (next.targetMin >= next.targetMax) error = "Το «από» του στόχου πρέπει να είναι μικρότερο από το «έως».";
      update((s) => {
        if (error) {
          s.settingsError = error;
        } else {
          s.settings = Object.assign({}, s.settings, next);
          s.modal = null;
          s.settingsError = null;
        }
      });
    }
  });

  document.addEventListener("keydown", (event) => {
    const tag = (event.target.tagName || "").toLowerCase();
    const typing = tag === "input" || tag === "textarea" || tag === "select";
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
    else if (round.phase === "choose" && /^Digit[0-4]$/.test(event.code)) chooseLarge(Number(event.code.slice(5)));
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
