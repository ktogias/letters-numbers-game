"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const tournament = require("../../src/tournament.js");

const root = path.resolve(__dirname, "../..");
const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
const paths = Array.from(index.matchAll(/<script src="([^"]+)"><\/script>/g), ([, relative]) => relative);
const { LANGUAGE_ASSETS } = require("../../src/dictionary.js");
// The synchronous DOM fixture starts with the raw assets already furnished;
// actual asynchronous script loading is verified separately in real Chrome.
paths.splice(paths.indexOf("src/app.js"), 0, ...Object.values(LANGUAGE_ASSETS).flat().map(([path]) => path));
const scripts = paths.map((relative) => {
  const filename = path.join(root, relative);
  return new vm.Script(fs.readFileSync(filename, "utf8"), { filename });
});

test("the offline reveal scores answers and filters suggestions on new and restored rounds", () => {
  const tiles = [..."ΥΥΡΟΟΩΔΦΠ"];
  let saved = JSON.stringify({
    view: "match",
    // Request enough entries to exercise the explanation after familiar forms.
    settings: { sound: false, bestWords: 12 },
    match: tournament.createMatch(["Όρκες", "Φλαμίνγκο"], "short"),
    round: {
      type: "letters",
      phase: "answers",
      tiles,
      answers: ["ΔΩΡΟΥ", "ΥΔΩΡ"],
      results: null,
      overrides: [null, null],
      recorded: false,
    },
  });
  const handlers = {};
  const app = {
    innerHTML: "",
    querySelector: () => null,
    addEventListener(name, handler) { handlers[name] = handler; },
  };
  function openGame() {
    const document = {
      title: index.match(/<title>([^<]+)<\/title>/)[1].replaceAll("&amp;", "&"),
      getElementById: (id) => id === "app" ? app : null,
      addEventListener() {},
    };
    const globals = {
      document,
      localStorage: {
        getItem: () => saved,
        setItem(_key, value) { saved = value; },
      },
    };
    globals.window = globals;
    const context = vm.createContext(globals);
    for (const script of scripts) script.runInContext(context);
    return document;
  }

  assert.match(index, /<title>Γράμματα &amp; Αριθμοί<\/title>/);
  assert.equal(openGame().title, "Γράμματα & Αριθμοί");

  const restoredMatch = saved;
  saved = null;
  assert.equal(openGame().title, "Γράμματα & Αριθμοί");
  assert.match(app.innerHTML, /Γράμματα &amp; Αριθμοί/);
  saved = restoredMatch;
  openGame();
  assert.doesNotMatch(app.innerHTML, /Προτάσεις λέξεων/);
  handlers.click({
    target: { closest: () => ({ dataset: { action: "reveal" } }) },
    preventDefault() {},
  });
  assert.match(app.innerHTML, /Προτάσεις λέξεων/);
  assert.match(app.innerHTML, /δώρου<span/);
  assert.match(app.innerHTML, /Παλιά λέξη για το νερό/);
  const after = JSON.parse(saved);
  assert.deepEqual(after.match.scores, [5, 4]);

  after.round.best = ["ΠΟΡΔΟΥ", "ΦΟΥΡΟΥ"];
  saved = JSON.stringify(after);
  openGame();
  assert.match(app.innerHTML, /δώρου<span/);
  assert.doesNotMatch(app.innerHTML, /ΠΟΡΔΟΥ|ΦΟΥΡΟΥ/);

  after.match = tournament.recordRound(tournament.createMatch(["Όρκες", "Φλαμίνγκο"], "free"), {type:"letters",points:[0,0]});
  after.round = {...after.round, tiles:[..."ΥΥΩΩΦΦΞΨΧ"], answers:["",""], results:[{status:"empty",word:"",length:0},{status:"empty",word:"",length:0}], points:[0,0]};
  after.settings.title = "Τελικός του σχολείου";
  saved = JSON.stringify(after);
  assert.equal(openGame().title, "Τελικός του σχολείου");
  assert.match(app.innerHTML, /Δεν υπάρχει πρόταση για αυτά τα γράμματα/);
});

function setupBrowser(initial, { confirm = () => false, storage = { value: JSON.stringify(initial) },
    dictionaryUpdate = {}, drawFailure = false, drawRng, autoConfirm = true, clockNow = Date.now } = {}) {
  const handlers = {};
  const frames = [];
  let bracketFitCount = 0;
  const app = {
    innerHTML: "",
    querySelector: () => null,
    querySelectorAll(selector) {
      if (selector === ".bracket-large .bracket-name") bracketFitCount += 1;
      return [];
    },
    addEventListener(name, handler) { handlers[name] = handler; },
  };
  const notice = { textContent: "", hidden: true };
  const settingsStatus = { textContent: "" };
  const setupStatus = { textContent: "" };
  const drawStatus = { textContent: "" };
  const callbacks = [];
  const downloads = [];
  let reloads = 0;
  const keys = () => [...(storage.value == null ? [] : ["lng-state-v1"]), ...Object.keys(storage.backups || {})];
  const globals = {
    document: {
      title: "Γράμματα & Αριθμοί",
      getElementById: (id) => id === "app" ? app : id === "save-notice" ? notice : id === "settings-status" ? settingsStatus : id === "setup-status" ? setupStatus : id === "draw-status" ? drawStatus : null,
      addEventListener(name, handler) { handlers[name] = handler; },
      createElement: () => ({ click() {} }),
    },
    location: { reload() { reloads += 1; } },
    Date: class extends Date { static now() { return clockNow(); } },
    Blob,
    URL: { createObjectURL(blob) { downloads.push(blob); return "blob:test"; }, revokeObjectURL() {} },
    localStorage: {
      get length() { return keys().length; },
      key: (i) => keys()[i] ?? null,
      removeItem(key) {
        if (storage.error) throw storage.error;
        if (key === "lng-state-v1") storage.value = null;
        else delete storage.backups?.[key];
      },
      getItem: (key) => key === "lng-state-v1" ? storage.value : storage.backups?.[key] ?? null,
      setItem(key, value) {
        if (storage.error || (key !== "lng-state-v1" && storage.backupError)) throw storage.error || storage.backupError;
        if (key === "lng-state-v1") storage.value = value;
        else { (storage.backups ||= {})[key] = value; storage.afterBackup?.(); }
      },
    },
    confirm,
    addEventListener(name, handler) { handlers[name] = handler; },
    requestAnimationFrame(callback) { frames.push(callback); },
    setTimeout(callback) { callbacks.push(callback); },
    setInterval() {},
    clearInterval() {},
    FormData: class {
      constructor(form) { this.values = form.values; }
      get(key) { return this.values[key] ?? null; }
      getAll(key) { return this.values[key] ?? []; }
    },
  };
  globals.window = globals;
  const context = vm.createContext(globals);
  for (const script of scripts) {
    // Simulate a later release's bundled dictionary immediately before app initialization.
    if (script === scripts.at(-1)) {
      for (const [key, words] of Object.entries(dictionaryUpdate)) globals.LNG[key] += "\n" + words;
      if (drawRng) globals.LNG.random = { ...globals.LNG.random, system: drawRng };
      if (drawFailure) globals.LNG.numbers = { ...globals.LNG.numbers, createRound() {
        throw Object.assign(new Error("Αδύνατος στόχος"), { messageEn: "No reachable target" });
      } };
    }
    script.runInContext(context);
  }
  function dispatchClick(action, attributes = {}, insideModal = true, pointer = {}) {
    const element = { dataset: { action, ...attributes }, getBoundingClientRect: () =>
      pointer.bounds || { left: pointer.clientX - 40, right: pointer.clientX + 40,
        top: pointer.clientY - 20, bottom: pointer.clientY + 20 }, closest(selector) {
      return selector === "[data-action]" || (selector === ".modal" && insideModal) ? element : null;
    } };
    handlers.click({ target: element, preventDefault() {}, ...pointer });
  }
  function answerConfirmation() {
    const prompt = app.innerHTML.match(/<p id="confirm-question">(.*?)<\/p>/s);
    if (autoConfirm && prompt) dispatchClick(confirm(prompt[1]) ? "confirm-action" : "close-modal");
  }
  return {
    app,
    notice,
    settingsStatus, setupStatus, drawStatus,
    resize() { handlers.resize(); },
    storageEvent(key = "lng-state-v1") { handlers.storage({ key, storageArea: globals.localStorage }); },
    async importFile(text, size = Buffer.byteLength(text)) {
      await handlers.change({ target: { id: "import-save-file", files: [{ size, text: async () => text }] } });
      answerConfirmation();
    },
    downloads,
    reloads: () => reloads,
    bracketFitCount: () => bracketFitCount,
    flushFrames() { while (frames.length) frames.shift()(); },
    flushCallbacks() { while (callbacks.length) callbacks.shift()(); },
    key(key, options = {}) {
      let prevented = false;
      handlers.keydown({ key, target: { tagName: "BODY" }, ...options, preventDefault() { prevented = true; } });
      answerConfirmation();
      return prevented;
    },
    document: globals.document,
    state: () => JSON.parse(storage.value),
    enterAnswer(team, value) {
      handlers.input({ target: { dataset: { answer: String(team) }, value, selectionStart: value.length,
        setSelectionRange() {} } });
    },
    editSetup(formId, values, event = "input") {
      handlers[event]({ target: { form: { id: formId, values } } });
    },
    submit(id, values) {
      handlers.submit({ target: { id, values }, preventDefault() {} });
      answerConfirmation();
    },
    click(action, attributes = {}, { insideModal = true, pointer = {} } = {}) {
      dispatchClick(action, attributes, insideModal, pointer);
      answerConfirmation();
    },
  };
}

test("Greek reveal preserves scoring and displays a balanced example with its explanation", () => {
  const game = setupBrowser({
    view: "match",
    settings: { sound: false, bestWords: 5 },
    match: tournament.createMatch(["Α", "Β"], "short"),
    round: {
      type: "letters", phase: "answers", tiles: [..."ΕΣΚΕΔΟΗΑΒ"],
      answers: ["ΕΔΕΣΑ", "ΚΑΔΟΣ"], results: null, overrides: [null, null], recorded: false,
    },
  });
  assert.doesNotMatch(game.app.innerHTML, /Προτάσεις λέξεων/);
  game.click("reveal");
  assert.deepEqual(game.state().match.scores, [5, 5]);
  const suggestions = game.app.innerHTML.match(/<ul class="word-suggestions">(.*?)<\/ul>/s)?.[1];
  assert.ok(suggestions, "scored round should reveal suggestions");
  assert.deepEqual([...suggestions.matchAll(/<li>([^<]+)<span class="len">/g)].map((match) => match[1]),
    ["έδεσα", "κάδος", "βάση", "δάση", "βοσκή"]);
  assert.match(suggestions, /βοσκή<span class="len">5.*?<span class="word-explanation">Όταν ζώα όπως τα πρόβατα τρώνε χορτάρι στο ύπαιθρο\.<\/span>/s);
  const reopened = setupBrowser(game.state());
  assert.deepEqual(reopened.state().match.scores, [5, 5]);
  assert.ok(reopened.app.innerHTML.includes(suggestions));
});

test("the bracket resumes the same match without losing score, history or current round", () => {
  const match = tournament.recordRound(tournament.createMatch(["Α", "Β"], "short"),
    { type: "letters", points: [5, 3] });
  const round = { type: "numbers", phase: "choose", numbers: [], target: null, answers: ["", ""],recorded:false };
  const game = setupBrowser({
    view: "match", match, round,
    bracket: tournament.createBracket(["Α", "Β", "Γ", "Δ"],{matchFormat:"short"}),
    matchRef: { round: 0, match: 0, teams: [0, 1] },
  });
  game.click("show-bracket");
  assert.match(game.app.innerHTML, /Συνέχεια ματς/);
  game.click("play-match", { round: "0", match: "1" });
  assert.equal(game.state().view, "bracket");
  assert.deepEqual(game.state().match.scores, [5, 3]);
  game.click("play-match", { round: "0", match: "0" });
  const state = game.state();
  assert.equal(state.view, "match");
  assert.deepEqual(state.match.history, match.history);
  assert.deepEqual(state.round, round);
  assert.deepEqual(state.match.scores, [5, 3]);
});

test("replacing a suspended match requires confirmation and only then resets it", () => {
  let asked = 0;
  const game = setupBrowser({
    view: "bracket",
    match: tournament.createMatch(["Α", "Β"], "short", [7, 3]),
    round:{type:"letters",phase:"pick",tiles:[],answers:["",""]},
    bracket: tournament.createBracket(["Α", "Β", "Γ", "Δ"],{matchFormat:"short",headStarts:[7,3,0,0]}),
    matchRef: { round: 0, match: 0, teams: [0, 1] },
  }, { confirm: () => { asked += 1; return true; } });
  game.click("play-match", { round: "0", match: "1" });
  assert.equal(asked, 1);
  assert.deepEqual(game.state().match.teams, ["Γ", "Δ"]);
  assert.deepEqual(game.state().match.scores, [0, 0]);
});

test("malformed cached fields do not prevent loading, and compatible preferences survive", () => {
  const original = {
    view: "match", match: { teams: {} }, round: { type: "numbers", answers: {} },
    acceptedWords: {}, settings: { title: "Πρόβα", titleIsCustom: true, letterCount: "broken" },
  };
  const storage = { value: JSON.stringify(original) };
  const game = setupBrowser(original, { storage, confirm: () => true });
  assert.equal(game.document.title, "Πρόβα");
  assert.match(game.app.innerHTML, /Πρόβα/);
  game.click("end-timer");
  game.click("go-home");
  assert.deepEqual(game.state(), original, "ordinary navigation must not destroy the rejected snapshot");
  assert.equal(game.notice.hidden, false);
  assert.match(game.app.innerHTML, /data-action="recover-save"/);
  game.click("recover-save");
  assert.ok(Object.values(storage.backups).includes(JSON.stringify(original)));
  const saved = game.state();
  assert.equal(saved.settings.letterCount, 9);
  assert.deepEqual(saved.acceptedWords, []);
  assert.equal(saved.match, null);
});


test("replacing a tournament persists a reloadable bracket before its first match", () => {
  const match = tournament.createMatch(["Α", "Β"], "short");
  const matchRef = { round: 0, match: 0, teams: [0, 1] };
  const game = setupBrowser({
    view: "match", match, matchRef, round:{type:"letters",phase:"pick",tiles:[],answers:["",""]},
    bracket: tournament.createBracket(["Α", "Β", "Γ", "Δ"],{matchFormat:"short"}),
  }, { confirm: () => true });
  game.click("go-home");
  game.click("setup-tournament");
  game.submit("tournament-form", {
    team: ["Ένα", "Δύο", "Τρία", "Τέσσερα"], matchFormat: "short", finalFormat: "standard",
  });
  const saved = game.state();
  assert.equal(saved.matchRef, null);
  assert.equal(saved.match, null);
  assert.match(setupBrowser(saved).app.innerHTML, /Τέσσερα/);
  const oldSave = { ...saved, matchRef };
  assert.match(setupBrowser(oldSave).app.innerHTML, /Τέσσερα/);
});

test("saved letter totals outside the Settings range fall back in games and active rounds", () => {
  const initial = {
    view: "match", settings: { letterCount: 0, sound: false },
    match: tournament.createMatch(["Α", "Β"], "short"),
    round: { type: "letters", phase: "pick", tiles: [], answers: ["", ""], settings: { letterCount: -1 } },
  };
  const game=setupBrowser(initial,{confirm:()=>true});
  assert.match(game.app.innerHTML,/data-action="recover-save"/);
  assert.deepEqual(game.state(),initial);
  game.click("recover-save");
  game.click("free-play");
  game.click("next-letters");
  game.click("vowel");
  assert.equal(game.state().settings.letterCount, 9);
  assert.equal(game.state().round.settings.letterCount, 9);
  assert.equal(game.state().round.tiles.length, 1);
});

test("a stale tab cannot replace an already-saved score or resume writing before reload", () => {
  const before = {
    view: "match", match: tournament.createMatch(["Α", "Β"], "free"),
    round: { type: "numbers", phase: "choose", numbers: [], target: null, answers: ["", ""] },
  };
  const storage = { value: JSON.stringify(before) };
  const stale = setupBrowser(before, { storage });
  const current = setupBrowser(before, { storage });
  current.click("adjust", { team: "0", delta: "1" });
  assert.deepEqual(current.state().match.scores, [1, 0]);
  const newer = storage.value;
  stale.click("open-help");
  assert.equal(storage.value, newer);
  assert.equal(stale.notice.hidden, false);
  assert.match(stale.notice.textContent, /Οι αλλαγές εδώ δεν αποθηκεύονται/);
  stale.click("close-modal");
  assert.equal(storage.value, newer);
  const reloaded = setupBrowser(before, { storage });
  reloaded.click("adjust", { team: "0", delta: "1" });
  assert.deepEqual(reloaded.state().match.scores, [2, 0]);
});

test("starting a standalone match asks before discarding a saved tournament", () => {
  const match = tournament.createMatch(["Α", "Β"], "short", [7, 3]);
  const bracket = tournament.createBracket(["Α", "Β", "Γ", "Δ"],{matchFormat:"short",headStarts:[7,3,0,0]});
  const matchRef = { round: 0, match: 0, teams: [0, 1] };
  let allow = false;
  const prompts = [];
  const game = setupBrowser({ view: "home", bracket, match, matchRef, round:{type:"letters",phase:"pick",tiles:[],answers:["",""]} }, {
    confirm(message) { prompts.push(message); return allow; },
  });
  const form = { team: ["Ένα", "Δύο"], format: "short" };
  game.click("setup-match");
  assert.equal(prompts.length, 0);
  game.submit("match-form", form);
  assert.match(prompts[0], /ταμπλό και η πρόοδός του/);
  assert.deepEqual(game.state().bracket, bracket);
  assert.deepEqual(game.state().match.scores, [7, 3]);
  assert.match(setupBrowser({ ...game.state(), view: "bracket" }).app.innerHTML, /Συνέχεια ματς/);
  allow = true;
  game.submit("match-form", form);
  assert.equal(prompts.length, 2);
  assert.equal(game.state().bracket, null);
  assert.equal(game.state().matchRef, null);
  assert.deepEqual(game.state().match.teams, ["Ένα", "Δύο"]);
});

test("canceling a new tournament or free play preserves the active tournament match", () => {
  const match = tournament.createMatch(["Α", "Β"], "short", [5, 2]);
  const bracket = tournament.createBracket(["Α", "Β", "Γ", "Δ"],{matchFormat:"short",headStarts:[5,2,0,0]});
  const matchRef = { round: 0, match: 0, teams: [0, 1] };
  const prompts = [];
  const game = setupBrowser({ view: "home", bracket, match, matchRef, round:{type:"letters",phase:"pick",tiles:[],answers:["",""]} }, {
    confirm(message) { prompts.push(message); return false; },
  });
  game.click("free-play");
  game.click("setup-tournament");
  game.submit("tournament-form", {
    team: ["Ένα", "Δύο", "Τρία", "Τέσσερα"], matchFormat: "short", finalFormat: "standard",
  });
  assert.equal(prompts.length, 2);
  assert.match(prompts[0], /Το σκορ και ο γύρος/);
  assert.match(prompts[1], /ταμπλό και η πρόοδός του/);
  assert.deepEqual(game.state().bracket, bracket);
  assert.deepEqual(game.state().match.scores, [5, 2]);
  assert.deepEqual(game.state().matchRef, matchRef);
});

test("replacing a saved bracket warns about a coexisting independent match", () => {
  const bracket = tournament.createBracket(["Α", "Β", "Γ", "Δ"]);
  const match = tournament.createMatch(["Ομάδα Α", "Ομάδα Β"], "free", [6, 4]);
  const round = { type: "numbers", phase: "choose", numbers: [], target: null, answers: ["", ""],recorded:false };
  for (const [action, formId, values] of [
    ["setup-match", "match-form", { team: ["Ένα", "Δύο"], format: "short" }],
    ["setup-tournament", "tournament-form", {
      team: ["Ένα", "Δύο", "Τρία", "Τέσσερα"], matchFormat: "short", finalFormat: "standard",
    }],
  ]) {
    const prompts = [];
    const game = setupBrowser({ view: "home", bracket, match, round, matchRef: null }, {
      confirm(message) { prompts.push(message); return false; },
    });
    game.click(action);
    game.submit(formId, values);
    assert.equal(prompts.length, 1);
    assert.match(prompts[0], /ταμπλό του τουρνουά/);
    assert.match(prompts[0], /σκορ και ο γύρος του ξεχωριστού αγώνα/);
    assert.deepEqual(game.state().bracket, bracket);
    assert.deepEqual(game.state().match, match);
    assert.deepEqual(game.state().round, round);
  }
});

test("a failed winner save is visible until the in-memory bracket is saved successfully", () => {
  let match = tournament.createMatch(["Α", "Β"], "short");
  match=tournament.recordRound(match,{type:"letters",points:[5,3]});
  match=tournament.recordRound(match,{type:"numbers",points:[10,0]});
  const bracket = tournament.createBracket(["Α", "Β", "Γ", "Δ"],{matchFormat:"short"});
  const before = { view: "result", bracket, match, round:{type:"numbers",phase:"reveal",numbers:[2,3,4,6],target:20,settings:{numberCount:4,targetMin:10},answers:["(2+3)*4",""],results:[{ok:true,value:20},null],points:[10,0],recorded:true},matchRef: { round: 0, match: 0, teams: [0, 1] } };
  const storage = { value: JSON.stringify(before), error: new Error("QuotaExceeded") };
  const game = setupBrowser(before, { storage, confirm: () => true });
  game.click("finish-match");
  assert.equal(game.state().bracket.rounds[0][0].winner, null);
  assert.equal(game.notice.hidden, false);
  assert.match(game.notice.textContent, /δεν αποθήκευσε τις τελευταίες αλλαγές/);
  storage.error = null;
  game.click("go-home");
  assert.equal(game.state().bracket.rounds[0][0].winner, 0);
  assert.equal(game.state().match, null);
  assert.equal(game.notice.hidden, true);
  assert.equal(game.notice.textContent, "");
});

function settingsForm(settings, changes = {}) {
  const values = { ...settings, ...changes };
  for (const key of ["sound", "allowProperNames", "classroomFilter"]) values[key] = values[key] ? "on" : null;
  return values;
}

test("a saved legacy letter round keeps Greek rules while English UI and next round are selected", () => {
  const initial = { view: "match", settings: { sound: false, language: "en", allowProperNames: true },
    match: tournament.createMatch(["Α", "Β"], "free"),
    round: { type: "letters", phase: "answers", tiles: [..."ΠΑΤΡΑΜΕΛΙ"], answers: ["ΜΕΛΙ", "ΠΑΤΡΑ"], results: null, overrides: [null, null], recorded: false } };
  const game = setupBrowser(initial);
  game.click("check");
  const checked = game.state();
  assert.equal(checked.round.settings.language, "el");
  assert.equal(checked.round.settings.allowProperNames, false);
  assert.equal(checked.round.results[0].status, "valid");
  assert.equal(checked.round.results[1].status, "proper-name");
  game.click("override", { team:"1", value:"reject" });
  game.click("reveal");
  assert.deepEqual(game.state().match.scores, [4, 0]);
  game.click("next-letters");
  game.click("vowel");
  const next = game.state();
  assert.equal(next.round.settings.language, "en");
  assert.equal(next.round.settings.allowProperNames, true);
  assert.match(next.round.tiles[0], /^[AEIOU]$/);
  assert.deepEqual(next.match.scores, [4, 0]);
  assert.match(game.app.innerHTML, /Vowel/);
});

test("English names mode, judge acceptance, reload and mode switch do not leak into plain word scoring", () => {
  const initial = { view: "match", settings: { sound: false, language: "en", allowProperNames: true },
    match: tournament.createMatch(["Red", "Blue"], "free"),
    round: { type: "letters", phase: "answers", settings: {language:"en",allowProperNames:true,letterCount:9,sound:false,minVowels:2},
      tiles: [..."LONDONABCX"], answers: ["LONDON", "XON"], results: null, overrides: [null, null], recorded: false } };
  // Use a formable unknown token to exercise the judge; the token is not asserted to be a real name.
  initial.round.settings.letterCount = 10;
  initial.round.settings.minVowels = 3;
  const game = setupBrowser(initial);
  game.click("check");
  assert.equal(game.state().round.results[0].status, "valid");
  assert.equal(game.state().round.results[1].status, "dictionary");
  game.click("override", {team:"1",value:"accept"});
  game.click("reveal");
  const first = game.state();
  assert.deepEqual(first.match.scores, [6, 3]);
  assert.match(game.app.innerHTML, /Word suggestions/);
  // An expanded curated list can change the top five. Check the educational
  // and name-isolation contract instead of freezing an incidental word rank.
  const approved = require("../../data/projector-words-en.js");
  const allowed = new Set([...approved.common, ...Object.keys(approved.explained)]);
  const shown = [...game.app.innerHTML.matchAll(/<li>([a-z]+)<span class="len">/g)].map((match) => match[1]);
  assert.ok(shown.length > 0);
  for (const word of shown) {
    assert.ok(allowed.has(word), word);
    assert.ok(require("../../src/letters.js").canForm(word.toUpperCase(), initial.round.tiles), word);
  }
  assert.ok(!shown.includes("london") && !shown.includes("xon"));
  const restored = setupBrowser(first);
  restored.click("open-settings");
  restored.submit("settings-form", settingsForm(restored.state().settings, {allowProperNames:false, language:"en"}));
  assert.equal(restored.state().settings.allowProperNames, false);
  assert.equal(restored.state().round.settings.allowProperNames, true);
  assert.deepEqual(restored.state().match.scores, [6, 3]);
  restored.click("next-letters");
  restored.click("vowel");
  const next = restored.state();
  assert.equal(next.round.settings.allowProperNames, false);
  next.round = {...next.round, phase:"answers", settings:{...next.round.settings,letterCount:10,minVowels:3}, tiles:[..."LONDONABCX"], answers:["XON","CAB"], results:null, overrides:[null,null], recorded:false};
  const plain = setupBrowser(next);
  plain.click("check");
  assert.equal(plain.state().round.results[0].status, "dictionary");
  assert.match(plain.app.innerHTML, /Not found in the dictionary; the judge may accept it/);
  assert.equal(plain.state().round.results[1].status, "valid");
  plain.click("override", { team:"0", value:"reject" });
  plain.click("reveal");
  assert.deepEqual(plain.state().match.scores, [6, 6]);
  const reconsidered = setupBrowser(next);
  reconsidered.click("check");
  reconsidered.click("override", {team:"0",value:"accept"});
  reconsidered.click("reveal");
  assert.deepEqual(reconsidered.state().match.scores, [9, 6]);
  assert.ok(reconsidered.state().acceptedWordsEn.includes("XON"));
});

test("ordinary-sense ruling on a name-only spelling applies to that round across reload, never to future rounds", () => {
  const initial = { view: "match", settings: { sound: false, language: "en", allowProperNames: false },
    match: tournament.createMatch(["Red", "Blue"], "free"),
    round: { type: "letters", phase: "answers", settings: {language:"en",allowProperNames:false,letterCount:10,sound:false},
      tiles: [..."CHILEONABX"], answers: ["CHILE", "XON"], results: null, overrides: [null, null], recorded: false } };
  const game = setupBrowser(initial);
  game.click("check");
  assert.equal(game.state().round.results[0].status, "proper-name");
  assert.equal(game.state().round.results[1].status, "dictionary");
  assert.match(game.app.innerHTML, /Accept as ordinary word/);
  game.click("override", {team:"0",value:"accept"}); // generic acceptance cannot bypass name rule
  assert.equal(game.state().round.overrides[0], null);
  game.click("override", {team:"0",value:"accept-ordinary"});
  game.click("override", {team:"1",value:"accept"});
  const restored = setupBrowser(game.state());
  assert.match(restored.app.innerHTML, /Ordinary sense accepted by the judge/);
  restored.click("reveal");
  const scored = restored.state();
  assert.deepEqual(scored.match.scores, [5, 3]);
  assert.ok(!scored.acceptedWordsEn.includes("CHILE"));
  assert.ok(scored.acceptedWordsEn.includes("XON"));
  const next = {...initial, match: scored.match, acceptedWordsEn: scored.acceptedWordsEn};
  const plain = setupBrowser(next);
  plain.click("check");
  assert.equal(plain.state().round.results[0].status, "proper-name");
  assert.equal(plain.state().round.results[1].status, "valid");
  // Include a stale cached check from the older app where ordinary-mode extras
  // leaked through dictionary.has into names mode. Reload must revalidate it.
  const enabled = setupBrowser({...next, settings:{...next.settings, allowProperNames:true},
    round:{...next.round, settings:{...next.round.settings,allowProperNames:true},
      results:[{status:"valid",word:"CHILE",length:5},{status:"valid",word:"XON",length:3}]}});
  enabled.click("reveal");
  assert.equal(enabled.state().round.phase, "answers");
  enabled.click("override", {team:"1",value:"reject"});
  enabled.click("reveal");
  assert.deepEqual(enabled.state().match.scores, [10, 3]);
  assert.equal(enabled.state().round.results[1].status, "dictionary");
});

function judgeRound(answers, allowProperNames = false, extra = {}) {
  const settings = { sound: false, language: "en", allowProperNames, letterCount: 9 };
  return { view: "match", settings, match: tournament.createMatch(["Red", "Blue"], "free"),
    round: { type: "letters", phase: "answers", settings, tiles: [..."XONIENABC"], answers,
      results: null, overrides: [null, null], recorded: false }, ...extra };
}

test("unlisted words may score once without being remembered; invalid answers cannot override", () => {
  const game = setupBrowser(judgeRound(["XON", "X1N"]));
  game.click("check");
  assert.match(game.app.innerHTML, /Accept this round only/);
  game.click("override", { team:"0", value:"accept-once" });
  game.click("override", { team:"1", value:"accept" });
  game.click("override", { team:"1", value:"accept-once" });
  assert.equal(game.state().round.overrides[1], null);
  const restored = setupBrowser(game.state());
  assert.match(restored.app.innerHTML, /Accepted this round only/);
  restored.click("reveal");
  const scored = restored.state();
  assert.deepEqual(scored.match.scores, [3,0]);
  assert.ok(!scored.acceptedWordsEn.includes("XON"));
  assert.deepEqual(scored.match.history.at(-1).detail.learning.changes, []);
});

test("duplicate remember adds once; undo after reload removes only that round's new learning", () => {
  const initial = judgeRound(["XON", "XON"], false, {acceptedWordsEn:["XEN"], acceptedNamesEn:["XON"]});
  const game = setupBrowser(initial);
  game.click("check");
  assert.match(game.app.innerHTML, /Accept and remember/);
  game.click("override", {team:"0",value:"accept"});
  game.click("override", {team:"1",value:"accept"});
  game.click("reveal");
  const scored = game.state();
  assert.deepEqual(scored.match.scores, [3,3]);
  assert.deepEqual(scored.match.history.at(-1).detail.learning, {
    language:"en",allowProperNames:false,changes:[{word:"XON",added:true}],
  });
  const restored = setupBrowser(scored, {confirm:()=>true});
  restored.click("open-settings");
  restored.submit("settings-form", settingsForm(restored.state().settings, {allowProperNames: true, language: "el"}));
  assert.equal(restored.state().settings.allowProperNames,true);
  restored.click("undo");
  const after = restored.state();
  assert.deepEqual(after.match.scores,[0,0]);
  assert.deepEqual(after.acceptedWordsEn,["XEN"]);
  assert.deepEqual(after.acceptedNamesEn,["XON"]);
});

test("contextual rejection keeps learned entries; explicit forget and undo only affect the recorded language/mode", () => {
  const initial = judgeRound(["XON", "XON"], true, {acceptedWordsEn:["XON"], acceptedNamesEn:["XON"]});
  const contextual = setupBrowser(initial);
  contextual.click("check");
  contextual.click("override", {team:"0",value:"reject"});
  contextual.click("override", {team:"1",value:"reject"});
  contextual.click("reveal");
  assert.deepEqual(contextual.state().acceptedNamesEn,["XON"]);
  const game = setupBrowser(initial);
  game.click("check");
  assert.match(game.app.innerHTML,/Reject and forget/);
  game.click("override", {team:"0",value:"reject-forget"});
  game.click("override", {team:"1",value:"reject-forget"});
  const pending = setupBrowser(game.state());
  assert.match(pending.app.innerHTML,/forget learned word when scored/);
  pending.click("reveal");
  const scored = pending.state();
  assert.deepEqual(scored.match.scores,[0,0]);
  assert.deepEqual(scored.acceptedNamesEn,[]);
  assert.deepEqual(scored.acceptedWordsEn,["XON"]);
  assert.deepEqual(scored.match.history.at(-1).detail.learning.changes,[{word:"XON",added:false}]);
  assert.match(pending.app.innerHTML,/Rejected and forgotten/);
  const restored = setupBrowser(scored, {confirm:()=>true});
  restored.click("open-settings");
  restored.submit("settings-form", settingsForm(restored.state().settings, {allowProperNames: false}));
  assert.equal(restored.state().settings.allowProperNames,false);
  restored.click("undo");
  assert.deepEqual(restored.state().acceptedNamesEn,["XON"]);
  assert.deepEqual(restored.state().acceptedWordsEn,["XON"]);
});

test("undo ignores legacy or malformed learning metadata rather than guessing dictionary changes", () => {
  const initial = judgeRound(["XON","XEN"], false, {acceptedWordsEn:["XON","XEN"]});
  for (const learning of [undefined, {language:"en",allowProperNames:false,changes:[{word:"XON",added:true},{word:"Y1",added:true}]}]) {
    const scored = {...initial, match:tournament.recordRound(initial.match,{type:"letters",points:[3,3],
      detail:{tiles:"XONIENABC",words:["XON","XEN"],learning}})};
    let question;
    const game = setupBrowser(scored,{confirm:(message)=>{question=message; return true;}});
    game.click("undo");
    assert.match(question,/Learned words will stay unchanged/);
    assert.deepEqual(game.state().match.scores,[0,0]);
    assert.deepEqual(game.state().acceptedWordsEn,["XON","XEN"]);
  }
});


test("undo reverses unaffected learning after a later dictionary release promotes a learned word", () => {
  const initial = judgeRound(["XON", "XEN"], false, {acceptedWordsEn:["XEN"]});
  const game = setupBrowser(initial);
  game.click("check");
  game.click("override", {team:"0",value:"accept"});
  game.click("override", {team:"1",value:"reject-forget"});
  game.click("reveal");
  const scored = game.state();
  assert.deepEqual(scored.match.scores,[3,0]);
  assert.deepEqual(scored.acceptedWordsEn,["XON"]);
  assert.deepEqual(scored.match.history.at(-1).detail.learning.changes,[{word:"XON",added:true},{word:"XEN",added:false}]);
  for (const [key, expected] of [["wordsEn","valid"],["properNamesEn","proper-name"]]) {
    const restored = setupBrowser(scored,{confirm:()=>true,dictionaryUpdate:{[key]:"XON"}});
    restored.click("undo");
    const after = restored.state();
    assert.deepEqual(after.match.scores,[0,0]);
    assert.deepEqual(after.acceptedWordsEn,["XEN"]);
    const next = setupBrowser({...initial,match:after.match,acceptedWordsEn:after.acceptedWordsEn},
      {dictionaryUpdate:{[key]:"XON"}});
    next.click("check");
    assert.equal(next.state().round.results[0].status,expected);
    assert.equal(next.state().round.results[1].status,"valid");
  }
  // If the forgotten word itself is now bundled, do not restore an extra.
  const restored = setupBrowser(scored,{confirm:()=>true,dictionaryUpdate:{wordsEn:"XEN"}});
  restored.click("undo");
  assert.deepEqual(restored.state().match.scores,[0,0]);
  assert.deepEqual(restored.state().acceptedWordsEn,[]);
});

test("a newly bundled spelling does not bypass learning-history shape or duplicate validation", () => {
  const initial = judgeRound(["XON","XEN"],false,{acceptedWordsEn:["XEN"]});
  for (const changes of [
    [{word:"XON",added:true},{word:"XON",added:false}],
    [{word:"XEN",added:true},{word:"XEN",added:true}],
    [{word:"XEN",added:true},{word:"XON",added:"true"}],
  ]) {
    const scored = {...initial,match:tournament.recordRound(initial.match,{type:"letters",points:[3,3],
      detail:{tiles:"XONIENABC",words:["XON","XEN"],learning:{language:"en",allowProperNames:false,changes}}})};
    const game = setupBrowser(scored,{confirm:()=>true,dictionaryUpdate:{properNamesEn:"XON"}});
    game.click("undo");
    assert.deepEqual(game.state().match.scores,[0,0]);
    assert.deepEqual(game.state().acceptedWordsEn,["XEN"]);
  }
});


test("restored tied match resumes the tournament and Enter leads to a tiebreak", () => {
  const match = tournament.recordRound(tournament.recordRound(tournament.createMatch(["A", "B"], "short"),
    {type:"letters", points:[3,3]}), {type:"numbers", points:[10,10]});
  const round = {type:"numbers",phase:"reveal",numbers:[2,3,4,6],target:20,settings:{targetMin:10,numberCount:4},answers:["(2+3)*4","(2+3)*4"],
    results:[{ok:true,value:20},{ok:true,value:20}],points:[10,10],recorded:true};
  const bracket = tournament.createBracket(["A","B","C","D"],{matchFormat:"short"});
  const matchRef = {round:0,match:0,teams:[0,1]};
  const initial={view:"match",match,round,bracket,matchRef,settings:{language:"en",sound:false}};
  assert.match(setupBrowser({...initial,view:"result"}).app.innerHTML,/data-action="recover-save"/);
  const game = setupBrowser(initial);
  assert.doesNotMatch(game.app.innerHTML,/winner-banner/);
  assert.match(game.app.innerHTML,/Tie! One more numbers round/);
  game.click("finish-match"); // even a stale finish action cannot discard an undecided match
  assert.deepEqual(game.state().match,match);
  game.key("Enter");
  assert.equal(game.state().view,"match");
  assert.deepEqual(game.state().matchRef,matchRef);
  assert.deepEqual(game.state().match.history,match.history);
  assert.equal(game.state().bracket.rounds[0][0].winner,null);
  assert.equal(game.state().round.type,"numbers");
  assert.equal(game.state().round.phase,"choose");
  const decided = setupBrowser({view:"result",match:{...match,scores:[14,13],adjustments:[1,0]},round,bracket,matchRef}, {confirm:()=>true});
  decided.key("Enter");
  assert.equal(decided.state().bracket.rounds[0][0].winner,0);
  assert.equal(decided.state().match,null);
});

test("editing one checked word keeps the other ruling visible and rechecks the edited word", () => {
  const game=setupBrowser(judgeRound(["XON","XEN"]));
  game.click("check");
  game.click("override",{team:"0",value:"accept"});
  game.click("override",{team:"1",value:"accept-once"});
  game.click("backspace",{team:"1"});
  assert.deepEqual(game.state().round.overrides,["accept",null]);
  assert.equal(game.state().round.results[1].word,"XE");
  assert.match(game.app.innerHTML,/✓ Accept and remember/);
  if (game.state().round.results[1].status === "dictionary") game.click("override",{team:"1",value:"reject"});
  game.click("reveal");
  assert.deepEqual(game.state().acceptedWordsEn,["XON"]);
});

test("pending numbers results are revalidated on reload and errors follow current UI rather than round rules", () => {
  const game=setupBrowser({view:"match", settings:{language:"el",sound:false,scoring:"own"},
    match:tournament.createMatch(["A","B"],"free"), round:{type:"numbers",phase:"answers",numbers:[2,3,4,5],
      target:20,answers:["99","4*5"],results:[{ok:true,value:20},{ok:true,value:20}],recorded:false,
      settings:{language:"el",scoring:"own",secondsNumbers:90,targetMin:10}}});
  assert.match(game.app.innerHTML,/ΑΚΥΡΗ πράξη/);
  game.click("open-settings");
  game.submit("settings-form",settingsForm(game.state().settings,{language:"en",scoring:"classic",secondsNumbers:10}));
  assert.match(game.app.innerHTML,/INVALID calculation/);
  assert.equal(game.state().round.settings.language,"el");
  assert.equal(game.state().round.settings.secondsNumbers,90);
  assert.equal(game.state().round.settings.scoring,"own");
  game.click("reveal");
  assert.equal(game.state().match.scores[0],0);
  assert.equal(game.state().match.scores[1],10);
});

test("invalid zero and oversized numbers show pupil-friendly feedback in either UI language", () => {
  const game=setupBrowser({view:"match", settings:{language:"el",sound:false},
    match:tournament.createMatch(["A","B"],"free"), round:{type:"numbers",phase:"answers",numbers:[2,3,4,5],
      target:20,answers:["0","9007199254740993"],results:null,recorded:false,
      settings:{language:"el",targetMin:10}}});
  game.click("check");
  assert.deepEqual(game.state().round.results.map((result)=>result.code),["unsafe-integer","unsafe-integer"]);
  assert.match(game.app.innerHTML,/μεγαλύτεροι από το μηδέν.*όχι υπερβολικά μεγάλοι/);
  game.click("open-settings");
  game.submit("settings-form",settingsForm(game.state().settings,{language:"en"}));
  assert.match(game.app.innerHTML,/whole numbers greater than zero.*not too large/);
  game.click("reveal");
  assert.deepEqual(game.state().match.scores,[0,0]);
});

test("settings validation has a persistent accessible live region and clears on close or save", () => {
  assert.match(index, /id="settings-status"[^>]*role="alert"/);
  const game=setupBrowser({view:"home",settings:{language:"en",sound:false}});
  game.click("open-settings");
  const invalid=settingsForm(game.state().settings,{letterCount:6,minVowels:4,minConsonants:4});
  game.submit("settings-form",invalid);
  assert.match(game.settingsStatus.textContent,/Minimum vowels and consonants exceed/);
  assert.match(game.app.innerHTML,/id="settings-error"/);
  game.submit("settings-form",settingsForm(game.state().settings,{targetMin:500,targetMax:100}));
  assert.match(game.settingsStatus.textContent,/lower target must be less/);
  game.click("close-modal");
  assert.equal(game.settingsStatus.textContent,"");
  game.click("open-settings");
  game.submit("settings-form",invalid);
  game.submit("settings-form",settingsForm(game.state().settings));
  assert.equal(game.settingsStatus.textContent,"");
});

test("corrupt saved settings fall back to playable ranges and compatible minima", () => {
  const initial={view:"match",settings:{language:"en",sound:false,letterCount:6,minVowels:6,minConsonants:7,
    secondsLetters:0,secondsNumbers:-1,targetMin:700,targetMax:100,bestWords:0,numberCount:99,maxOperations:0},
    match:tournament.createMatch(["A","B"],"short"), round:{type:"letters",phase:"pick",tiles:[],answers:["",""]}};
  const game=setupBrowser(initial,{confirm:()=>true});
  assert.match(game.app.innerHTML,/data-action="recover-save"/);
  assert.deepEqual(game.state(),initial);
  game.click("recover-save");
  game.click("free-play");
  game.click("next-letters");
  game.click("vowel");
  const {settings,round}=game.state();
  assert.equal(round.tiles.length,1);
  assert.equal(settings.letterCount,6);
  assert.ok(settings.minVowels+settings.minConsonants<=6);
  assert.ok(settings.targetMin<settings.targetMax);
  assert.ok(settings.secondsLetters>=10 && settings.secondsNumbers>=10 && settings.bestWords>=1);
  assert.ok(settings.numberCount>=4 && settings.numberCount<=6 && settings.maxOperations>=1);
});


test("legacy hidden rulings are made visible before scoring on reload", () => {
  const initial=judgeRound(["XON","XEN"]);
  initial.round.overrides=["accept",null];
  const game=setupBrowser(initial);
  assert.match(game.app.innerHTML,/✓ Accept and remember/);
  game.click("reveal");
  assert.equal(game.state().round.phase, "answers");
  game.click("override", {team:"1",value:"reject"});
  game.click("reveal");
  assert.deepEqual(game.state().acceptedWordsEn,["XON"]);
});

// Corrupt persisted tiles must never reach either HTML rendering path.
test("restored tile attribute injection is rejected before rendering", () => {
  for (const language of ["el", "en"]) {
    const game = setupBrowser({
      view: "match", settings: { language },
      match: tournament.createMatch(["A", "B"], "short"),
      round: { type: "letters", phase: "answers", settings: { language },
        tiles: [`${language === "el" ? "Α" : "A"}" data-injected="yes`], answers: ["", ""],
        results: null, overrides: [null, null], recorded: false },
    });
    assert.doesNotMatch(game.app.innerHTML, /data-injected/);
    assert.match(game.app.innerHTML, /<main class="home">/);
    game.click("open-help");
    assert.equal(game.state().round.tiles.length, 1, "rejected original must not be overwritten");
    assert.equal(game.notice.hidden, false);
  }
});


test("tournament validation is announced and linked to fields, then clears on success", () => {
  assert.match(index, /id="setup-status"[^>]+role="alert"/);
  const game = setupBrowser({ view: "setup-tournament", settings: { language: "en" } });
  const fields = { team: ["Only One", ""], headStart: [0,0], matchFormat: "standard", finalFormat: "final" };
  game.submit("tournament-form", fields);
  assert.match(game.setupStatus.textContent, /At least two teams/);
  assert.match(game.app.innerHTML, /name="team" aria-describedby="setup-error"/);
  assert.match(game.app.innerHTML, /id="setup-error"/);
  game.submit("tournament-form", { ...fields, team: ["One", "Two"] });
  assert.equal(game.setupStatus.textContent, "");
  assert.equal(game.state().view, "bracket");
});

test("numbers draw failure is announced and linked to retry controls on every attempt", () => {
  assert.match(index, /id="draw-status"[^>]+role="alert"/);
  const game = setupBrowser({ view: "match", settings: { language: "en" },
    match: tournament.createMatch(["A", "B"], "free"),
    round: { type: "numbers", phase: "choose", numbers: [], target: null, answers: ["", ""] } }, { drawFailure: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    game.click("large", { count: "0" });
    assert.equal(game.drawStatus.textContent, "");
    game.flushCallbacks();
    assert.equal(game.drawStatus.textContent, "No reachable target");
    assert.match(game.app.innerHTML, /data-action="large"[^>]+aria-describedby="draw-error"/);
  }
});

test("scoreboard chooser label is true localized text", () => {
  for (const language of ["el", "en"]) {
    const game = setupBrowser({ view: "match", settings: { language },
      match: tournament.createMatch(["A", "B"], "free"),
      round: { type: "numbers", phase: "choose", numbers: [], target: null, answers: ["", ""] } });
    assert.match(game.app.innerHTML, language === "en" ? /class="chooser-note"> • chooses/ : /class="chooser-note"> • διαλέγει/);
    assert.equal((game.app.innerHTML.match(/class="chooser-note"/g) || []).length, 1);
  }
});

test("restore rejects missing winner and inconsistent match references without replacing stored data", () => {
  const bracket = tournament.createBracket(["A","B","C","D"]);
  const match = tournament.createMatch(["A","B"], "short");
  const round = { type: "letters", phase: "pick", tiles: [], answers: ["",""], overrides: [null,null], recorded: false };
  for (const corrupt of [
    {view:"bracket", bracket:{...bracket,rounds:bracket.rounds.map((r,i)=>i===0?r.map((m,j)=>j===0?{slots:m.slots}:m):r)}},
    {view:"match", bracket,match,round,matchRef:{round:0,match:0,teams:[2,3]}},
  ]) {
    const storage={value:JSON.stringify(corrupt)};
    const game=setupBrowser(corrupt,{storage});
    assert.match(game.app.innerHTML, /<main class="home">/);
    assert.equal(game.notice.hidden,false);
    game.click("open-help");game.click("close-modal");
    assert.equal(storage.value,JSON.stringify(corrupt));
  }
});
test("corrupt save reset requires confirmation, preserves raw backup, and fails closed on write failure or newer save", () => {
  const corrupt={view:"match",match:{teams:{}},settings:{language:"en",sound:false}};
  const raw=JSON.stringify(corrupt), storage={value:raw};
  let approve=false;
  const game=setupBrowser(corrupt,{storage,confirm:()=>approve});
  game.click("recover-save");
  assert.equal(storage.value,raw);
  approve=true;storage.backupError=new Error("quota");
  game.click("recover-save");
  assert.equal(storage.value,raw);assert.equal(game.notice.hidden,false);
  delete storage.backupError;
  storage.value=JSON.stringify({view:"home",settings:{language:"el"}});
  const newer=storage.value;game.click("recover-save");
  assert.equal(storage.value,newer);
  storage.value=raw;
  const next=setupBrowser(corrupt,{storage,confirm:()=>true});
  next.click("recover-save");
  assert.ok(Object.values(storage.backups).includes(raw));
  assert.equal(next.state().match,null);assert.equal(next.notice.hidden,true);
});

test("help uses frozen active rules and current UI language, other round shows next settings", () => {
  const match = tournament.createMatch(["A","B"], "short");
  const current = {language:"en",allowProperNames:true,secondsLetters:45,secondsNumbers:30,scoring:"own",sound:false};
  const letter = setupBrowser({view:"match",match,settings:current,round:{
    type:"letters",phase:"answers",settings:{language:"el",allowProperNames:false,secondsLetters:60,scoring:"classic"},
    tiles:[..."ΠΑΤΡΑΜΕΛΙ"],answers:["",""],overrides:[null,null],recorded:false
  }});
  letter.click("open-help");
  assert.match(letter.app.innerHTML,/Each team has 60 seconds/);
  assert.match(letter.app.innerHTML,/Proper names are not allowed/);
  assert.match(letter.app.innerHTML,/Dictionary: Greek/);
  assert.match(letter.app.innerHTML,/Only the longest valid word scores/);
  assert.match(letter.app.innerHTML,/In 30 seconds approach the target/);
  const number=setupBrowser({view:"match",match:tournament.createMatch(["A","B"],"free"),settings:current,round:{
    type:"numbers",phase:"answers",settings:{language:"el",secondsNumbers:90,scoring:"classic",targetMin:10},
    numbers:[1,2,3,4],target:10,answers:["",""],recorded:false
  }});
  number.click("open-help");
  assert.match(number.app.innerHTML,/Each team has 45 seconds/);
  assert.match(number.app.innerHTML,/Proper names are allowed/);
  assert.match(number.app.innerHTML,/In 90 seconds approach the target/);
  assert.match(number.app.innerHTML,/Only the closest answer scores/);
});

test("classroom moderation blocks known inappropriate words and requires a fresh ruling for ambiguous forms", () => {
  const initial = {
    view: "match", settings: { sound: false, language: "en", allowProperNames: true },
    match: tournament.createMatch(["A", "B"], "free"),
    round: { type: "letters", phase: "answers", settings: { language: "en", allowProperNames: true, letterCount: 9, sound: false,minVowels:2 },
      tiles: [..."FUCKBITCH"], answers: ["FUCK", "BITCH"], results: null, overrides: [null, null], recorded: false },
    acceptedNamesEn: ["FUCK", "BITCH"],
  };
  const game = setupBrowser(initial);
  game.click("check");
  assert.deepEqual(game.state().round.results.map(x => x.status), ["inappropriate", "classroom-review"]);
  game.click("override", { team: "0", value: "accept" });
  game.click("override", { team: "0", value: "accept-classroom" });
  game.click("override", { team: "1", value: "accept" });
  assert.deepEqual(game.state().round.overrides, [null,null]);
  game.click("reveal");
  assert.equal(game.state().round.phase, "answers");
  game.click("override", { team: "1", value: "accept-classroom" });
  const pending = setupBrowser(game.state());
  assert.equal(pending.state().round.overrides[1], "accept-classroom");
  assert.match(pending.app.innerHTML, /type="password" data-answer="1"/);
  assert.doesNotMatch(pending.app.innerHTML, /VALID · BITCH/);
  pending.click("reveal");
  assert.deepEqual(pending.state().match.scores, [0,5]);
  assert.equal((pending.app.innerHTML.match(/class="answer-text">Hidden word/g) || []).length, 2);
  assert.doesNotMatch(pending.app.innerHTML, /FUCK|BITCH/);
  assert.deepEqual(pending.state().acceptedNamesEn, ["FUCK", "BITCH"]);
  const fresh = setupBrowser({...initial, acceptedNamesEn:["FUCK","BITCH"]});
  fresh.click("check");
  assert.equal(fresh.state().round.results[1].status, "classroom-review");
  fresh.click("override", {team:"1",value:"reject"});
  fresh.click("reveal");
  assert.deepEqual(fresh.state().match.scores,[0,0]);
});

test("school filter is default-on, frozen for a started round and configurable with saved settings", () => {
  const initial = judgeRound(["FUCK", "BITCH"], false);
  initial.round.tiles = [..."FUCKBITCH"];
  initial.round.settings = {...initial.round.settings,minVowels:2};
  const game = setupBrowser(initial);
  game.click("check");
  assert.equal(game.state().round.settings.classroomFilter, true);
  assert.equal(game.state().round.results[0].status, "inappropriate");
  game.key("Enter");
  assert.equal(game.state().round.phase, "answers");
  const disabled = {...initial, settings:{...initial.settings,classroomFilter:false},
    round:{...initial.round,settings:{...initial.round.settings,classroomFilter:true}}};
  const frozen = setupBrowser(disabled);
  frozen.click("check");
  assert.equal(frozen.state().round.results[0].status,"inappropriate");
  const override = setupBrowser({...disabled,round:{...disabled.round,settings:{...disabled.round.settings,classroomFilter:false}}});
  override.click("check");
  assert.equal(override.state().round.results[0].status,"dictionary");
  assert.equal(override.state().round.results[1].status,"valid");
});

test("marked forms also present in bundled name entries need classroom ruling rather than ordinary-name override", () => {
  const initial=judgeRound(["DICK", "DICK"], false);
  initial.round.tiles=[..."DICKABCOE"];
  const game=setupBrowser(initial, {dictionaryUpdate:{properNamesEn:"DICK"}});
  game.click("check");
  assert.equal(game.state().round.results[0].status,"classroom-review");
  game.click("override",{team:"0",value:"accept-ordinary"});
  assert.equal(game.state().round.overrides[0],null);
  game.click("override",{team:"0",value:"accept-classroom"});
  game.click("override",{team:"1",value:"reject"});
  game.click("reveal");
  assert.deepEqual(game.state().match.scores,[4,0]);
  assert.ok(!game.state().acceptedWordsEn.includes("DICK"));
});

test("Greek classroom moderation masks recognized words and preserves older recorded scores", () => {
  const settings = {sound:false,language:"el",classroomFilter:true,letterCount:9};
  const match = tournament.createMatch(["Α","Β"],"free");
  const round = {type:"letters",phase:"answers",settings,tiles:[..."ΜΑΛΑΚΑΣΟΙ"],answers:["ΜΑΛΑΚΑΣ","ΜΑΛΑΚΑ"],
    results:null,overrides:[null,null],recorded:false};
  const game = setupBrowser({view:"match",settings,match,round,acceptedWords:["ΜΑΛΑΚΑΣ","ΜΑΛΑΚΑ"]});
  game.click("check");
  assert.match(game.app.innerHTML,/ΑΚΑΤΑΛΛΗΛΗ ΛΕΞΗ/);
  assert.match(game.app.innerHTML,/Χρειάζεται κρίση εκπαιδευτικού/);
  assert.match(game.app.innerHTML,/type="password" data-answer="0"/);
  game.click("override",{team:"1",value:"accept-classroom"});
  game.click("reveal");
  assert.deepEqual(game.state().match.scores,[0,6]);
  assert.equal((game.app.innerHTML.match(/class="answer-text">Κρυφή λέξη/g) || []).length,2);
  assert.doesNotMatch(game.app.innerHTML,/ΕΓΚΥΡΗ · ΜΑΛΑΚΑ/);
  const reloaded = setupBrowser(game.state());
  assert.equal(reloaded.notice.hidden,true);
  assert.deepEqual(reloaded.state().match.scores,[0,6]);
  assert.doesNotMatch(reloaded.app.innerHTML,/class="answer-text">ΜΑΛΑΚΑ/);
  const old = {view:"match",settings,match:tournament.recordRound(match,{type:"letters",points:[7,6]}),
    round:{...round,settings:{...settings,classroomFilter:false},phase:"reveal",recorded:true,points:[7,6],results:[{status:"valid",word:"ΜΑΛΑΚΑΣ",length:7},{status:"valid",word:"ΜΑΛΑΚΑ",length:6}]}};
  assert.equal(setupBrowser(old).notice.hidden,true);
  assert.deepEqual(setupBrowser(old).state().match.scores,[7,6]);
  assert.match(setupBrowser({...old,round:{...old.round,settings}}).app.innerHTML,/data-action="recover-save"/);
});

test("a wrong bracket winner can be corrected after confirmation and survives reload", () => {
  let bracket = tournament.createBracket(["Α", "Β", "Γ", "Δ"],{matchFormat:"short",finalFormat:"short"});
  bracket = tournament.setWinner(bracket, 0, 0, 0);
  bracket = tournament.setWinner(bracket, 0, 1, 2);
  bracket = tournament.setWinner(bracket, 1, 0, 0);
  const storage = { value: JSON.stringify({ view: "bracket", bracket }) };
  const questions = [];
  let answer = false;
  const options = { storage, confirm: (text) => { questions.push(text); return answer; } };
  const game = setupBrowser(null, options);
  assert.equal((game.app.innerHTML.match(/data-action="correct-winner"/g) || []).length, 3);
  assert.equal((game.app.innerHTML.match(/screen-reader-only">\(νικητής\)/g) || []).length, 3);
  game.click("correct-winner", { round: "0", match: "0" });
  assert.match(questions[0], /«Β».*«Α»/);
  assert.match(questions[0], /1 /);
  assert.deepEqual(JSON.parse(storage.value).bracket, bracket);
  answer = true;
  game.click("correct-winner", { round: "0", match: "0" });
  const reopened = setupBrowser(null, options);
  const saved = reopened.state().bracket;
  assert.equal(saved.rounds[0][0].winner, 1);
  assert.deepEqual(saved.rounds[1][0], { slots: [1, 2], winner: null });
  assert.equal(reopened.notice.hidden, true);
  assert.match(reopened.app.innerHTML, /Έναρξη ματς/);
});

test("correcting a winner discards only an active match that depends on it", () => {
  let bracket = tournament.createBracket(["Α", "Β", "Γ", "Δ"],{matchFormat:"short",finalFormat:"short"});
  bracket = tournament.setWinner(bracket, 0, 0, 0);
  const semi = { view: "bracket", bracket, match: tournament.createMatch(["Γ", "Δ"], "short"),
    matchRef: { round: 0, match: 1, teams: [2, 3] }, round: {type:"letters",phase:"pick",tiles:[],answers:["",""]} };
  const kept = setupBrowser(semi, { confirm: () => true });
  kept.click("correct-winner", { round: "0", match: "0" });
  assert.deepEqual(kept.state().match.teams, ["Γ", "Δ"]);
  const full = tournament.setWinner(bracket, 0, 1, 2);
  const questions = [];
  const lost = setupBrowser({ ...semi, bracket: full, match: tournament.createMatch(["Α", "Γ"], "short"),
    matchRef: { round: 1, match: 0, teams: [0, 2] } }, { confirm: (q) => { questions.push(q); return true; } });
  lost.click("correct-winner", { round: "0", match: "0" });
  assert.match(questions[0], /ενεργός αγώνας/);
  assert.equal(lost.state().match, null);
  assert.equal(lost.state().matchRef, null);
  assert.equal(lost.state().bracket.rounds[1][0].slots[0], 1);
});

test("a teacher can accept the school word spelled like a flagged form", () => {
  const settings = { language: "el", letterCount: 9, classroomFilter: true };
  const game = setupBrowser({ view: "match", settings, match: tournament.createMatch(["Α", "Β"], "short"),
    round: { type: "letters", phase: "answers", settings, tiles: [..."ΜΑΛΑΚΙΑΟΣ"], answers: ["ΜΑΛΑΚΙΑ", ""],
      results: null, overrides: [null, null], recorded: false } });
  game.click("check");
  game.click("override", { team: "0", value: "accept-classroom" });
  game.click("reveal");
  assert.deepEqual(game.state().match.scores, [7, 0]);
});

test("malformed saved setup rows use the recovery flow instead of stopping startup", () => {
  for (const extra of [{ setupTeams: [{ toString: null }] }, { setupHeadStarts: [{ valueOf: null, toString: null }] },
    { setupTeams: "Α" }]) {
    const value = JSON.stringify({ view: "setup-tournament", ...extra });
    const storage = { value };
    const game = setupBrowser(null, { storage });
    assert.match(game.app.innerHTML, /data-action=/);
    assert.equal(game.notice.hidden, false);
    assert.equal(storage.value, value);
  }
  const good = setupBrowser({ view: "setup-tournament", setupTeams: ["Α", ""], setupHeadStarts: [2, 0] });
  assert.equal(good.notice.hidden, true);
  assert.match(good.app.innerHTML, /value="Α"/);
});

test("ruling buttons, keypads and pending bracket slots expose their state and context", () => {
  const settings = { language: "el", letterCount: 9 };
  const game = setupBrowser({ view: "match", settings, match: tournament.createMatch(["Άλφα", "Βήτα"], "short"),
    round: { type: "letters", phase: "answers", settings, tiles: [..."ΜΑΛΑΚΙΑΟΣ"], answers: ["ΜΑΛΑΚΙΑ", ""],
      results: null, overrides: [null, null], recorded: false } });
  assert.match(game.app.innerHTML, /class="mini-tiles" role="group" aria-label="Πληκτρολόγιο: Βήτα"/);
  game.click("check");
  assert.match(game.app.innerHTML, /data-value="reject" aria-pressed="false"/);
  game.click("override", { team: "0", value: "reject" });
  assert.match(game.app.innerHTML, /data-value="reject" aria-pressed="true"/);
  assert.match(game.app.innerHTML, /data-value="accept-classroom" aria-pressed="false"/);
  const bracket = setupBrowser({ view: "bracket", bracket: tournament.createBracket(["Α", "Β", "Γ", "Δ"]) });
  assert.match(bracket.app.innerHTML, /pending"><span aria-hidden="true">—<\/span><span class="screen-reader-only">Εκκρεμεί ομάδα/);
});

test("an open dialog blocks actions behind it but not its own", () => {
  const game = setupBrowser({ view: "home" });
  game.click("open-help");
  game.click("setup-match", {}, { insideModal: false });
  assert.equal(game.state().view, "home");
  assert.match(game.app.innerHTML, /role="dialog"/);
  game.click("close-modal");
  assert.doesNotMatch(game.app.innerHTML, /role="dialog"/);
  game.click("setup-match", {}, { insideModal: false });
  assert.equal(game.state().view, "setup-match");
});

test("each start button names its round and both teams after the visible label", () => {
  const game = setupBrowser({ view: "bracket", bracket: tournament.createBracket(["Α", "Β", "Γ", "Δ"]) });
  assert.match(game.app.innerHTML, /data-action="play-match"[^>]*aria-label="Έναρξη ματς: Α – Β, Ημιτελικοί"/);
});

test("every screen has one first-level heading and key hints stay out of button names", () => {
  const screens = {
    home: { view: "home" },
    "tournament setup": { view: "setup-tournament" },
    "match setup": { view: "setup-match" },
    bracket: { view: "bracket", bracket: tournament.createBracket(["Α", "Β", "Γ"]) },
    match: { view: "match", match: tournament.createMatch(["Α", "Β"], "free") },
  };
  for (const [label, state] of Object.entries(screens)) {
    const game = setupBrowser(state);
    assert.equal(game.app.innerHTML.includes('class="controls recovery-actions"'), false, label);
    if (label === "match") game.click("next-letters");
    const html = game.app.innerHTML;
    assert.equal(html.match(/<h1[ >]/g)?.length, 1, label);
    assert.doesNotMatch(html, /<kbd(?! aria-hidden="true">)[^>]*>[^<]*<\/kbd><\/button>/, label);
    if (label === "match") assert.match(html, /data-action="vowel"[^>]*>Φωνήεν<kbd aria-hidden="true">/);
  }
});

test("a saved round whose draw does not match its phase goes to recovery", () => {
  const match = tournament.createMatch(["Α", "Β"], "free");
  const lettersRound = (phase, tiles, settings = { language: "el", letterCount: 7 }) =>
    ({ type: "letters", phase, tiles: [...tiles], answers: ["", ""], settings });
  const numbersRound = (phase, drawn, target, settings = { language: "el", numberCount: 5, targetMin:10 }) =>
    ({ type: "numbers", phase, numbers: drawn, target, answers: ["", ""], settings });
  const rejected = (round, settings) => setupBrowser({ view: "match", match, round, settings })
    .app.innerHTML.includes('data-action="recover-save"');
  const invalid = {
    "finished draw still picking": lettersRound("pick", "ΠΑΤΡΑΜΕ"),
    "short draw ready": lettersRound("ready", "ΠΑΤΡ"),
    "short draw without settings": lettersRound("ready", "ΠΑΤΡ", null),
    "short draw without a stored count": lettersRound("ready", "ΠΑΤΡ", { language: "el" }),
    "short draw answered": lettersRound("answers", "ΠΑΤΡΑΜ"),
    "no target": numbersRound("ready", [1, 2, 3, 4, 5], null),
    "too few numbers": numbersRound("answers", [1, 2, 3, 4], 24),
  };
  for (const [label, round] of Object.entries(invalid)) assert.equal(rejected(round), true, label);
  const valid = {
    picking: lettersRound("pick", "ΠΑΤΡΑΜ"),
    "letters ready": lettersRound("ready", "ΠΑΤΡΑΜΕ"),
    "older round without a stored count": lettersRound("answers", "ΠΑΤΡΑΜΕΙ", { language: "el" }),
    choosing: numbersRound("choose", [], null),
    "numbers ready": numbersRound("ready", [1, 2, 3, 4, 5], 15),
  };
  for (const [label, round] of Object.entries(valid)) assert.equal(rejected(round), false, label);
});

test("headings step down one level and score buttons start with their visible text", () => {
  const bracket = setupBrowser({ view: "bracket", bracket: tournament.createBracket(["Α", "Β", "Γ"]) });
  assert.doesNotMatch(bracket.app.innerHTML, /<h3/);
  assert.match(bracket.app.innerHTML, /<h2>Ημιτελικοί<\/h2>/);
  const game = setupBrowser({ view: "match", match: tournament.createMatch(["Α", "Β"], "free") });
  const buttons = [...game.app.innerHTML.matchAll(/data-action="adjust"[^>]*aria-label="([^"]*)">([^<]*)</g)];
  assert.equal(buttons.length, 4);
  for (const [, label, text] of buttons) assert.ok(label.startsWith(text), label);
});

test("an older round without a stored count survives a save and a second reload", () => {
  const match = tournament.createMatch(["Α", "Β"], "free");
  const lettersRound = { type: "letters", phase: "answers", tiles: [..."ΠΑΤΡΑΜΕΙ"], answers: ["ΜΕΛΑ", ""] };
  const numbersRound = { type: "numbers", phase: "answers", numbers: [1, 2, 3, 4], target: 24, answers: ["4*3*2", ""] };
  for (const round of [lettersRound, numbersRound]) for (const settings of [undefined, { language: "el" }]) {
    const first = setupBrowser({ view: "match", match, settings:{targetMin:10}, round: { ...round, settings } });
    first.click("check");
    const saved = first.state();
    assert.ok(saved.round.results, "the first load accepts the round and saves it");
    const second = setupBrowser(saved);
    assert.doesNotMatch(second.app.innerHTML, /data-action="recover-save"/, `${round.type}, settings: ${Boolean(settings)}`);
    assert.match(second.app.innerHTML, /data-action="reveal"/);
  }
});

test("a scored letters round with an incomplete result goes to recovery", () => {
  const complete = { status: "valid", word: "ΠΑΤΡΑ", length: 5 };
  const html = (result) => setupBrowser({ view: "match", match: tournament.recordRound(tournament.createMatch(["Α", "Β"], "free"),{type:"letters",points:[5,0]}),
    round: { type: "letters", phase: "reveal", tiles: [..."ΠΑΤΡΑΜΕ"], answers: ["ΠΑΤΡΑ", ""], recorded: true, points: [5, 0],
      results: [result, { status: "empty", word: "", length: 0 }], settings: { language: "el", letterCount: 7 } } }).app.innerHTML;
  assert.match(html(complete), /ΕΓΚΥΡΗ · ΠΑΤΡΑ · 5/);
  assert.match(html(complete), /<h2>Α<span class="points">\+5<\/span><\/h2>/);
  for (const result of [{ status: "valid" }, { ...complete, length: "5" }, { ...complete, length: -1 }, { ...complete, length: 4 }, { ...complete, length: 6 }, { ...complete, status: "other" }])
    assert.match(html(result), /data-action="recover-save"/);
});

test("the solution is announced as a list of steps", () => {
  const { app } = setupBrowser({ view: "match", match: tournament.recordRound(tournament.createMatch(["Α", "Β"], "free"),{type:"numbers",points:[0,0]}),
    round: { type: "numbers", phase: "reveal", numbers: [2, 3, 4, 6], target: 20, answers: ["", ""], results: [null, null],
      points: [0, 0], recorded: true, settings: { language: "el", numberCount: 4, targetMin:10 },
      solution: { steps: [{ a: 2, op: "+", b: 3, result: 5 }, { a: 5, op: "*", b: 4, result: 20 }] } } });
  assert.match(app.innerHTML, /class="solution" role="list"/);
  assert.equal(app.innerHTML.match(/<span role="listitem">/g).length, 2);
});

test("normalized scored words survive reload with accents, spaces and hyphens ignored", () => {
  for (const [language, tiles, answer, word] of [
    ["el", "ΠΑΤΡΑΜΕ", "Πέ-τρα", "ΠΕΤΡΑ"],
    ["en", "APPLESO", "ap- ple", "APPLE"],
  ]) {
    const initial = { view: "match", settings: { language }, match: tournament.createMatch(["A", "B"], "free"),
      round: { type: "letters", phase: "answers", tiles: [...tiles], answers: [answer, ""],
        settings: { language, letterCount: 7 }, overrides: [null, null], recorded: false } };
    const game = setupBrowser(initial);
    game.click("reveal");
    const saved = game.state();
    assert.equal(saved.round.results[0].word, word);
    assert.equal(saved.round.results[0].length, 5);
    assert.deepEqual(saved.round.points, [5, 0]);
    const reloaded = setupBrowser(saved);
    assert.equal(reloaded.notice.hidden, true);
    assert.match(reloaded.app.innerHTML, new RegExp(word + " · 5"));
  }
});

test("saved number solution steps must be arithmetically correct, use available tiles and reach the target", () => {
  const match = tournament.recordRound(tournament.createMatch(["A", "B"], "free"),{type:"numbers",points:[0,0]});
  const round = { type: "numbers", phase: "reveal", numbers: [2, 3, 4, 6], target: 20,
    answers: ["", ""], results: [null, null], points: [0, 0], recorded: true,
    settings: { language: "en", numberCount: 4, targetMin:10 } };
  const path = [{ a: 2, op: "+", b: 3, result: 5 }, { a: 5, op: "*", b: 4, result: 20 }];
  const valid = setupBrowser({ view: "match", match, round: { ...round, solution: { steps: path } } });
  assert.equal(valid.notice.hidden, true);
  assert.match(valid.app.innerHTML, /5 × 4 = 20/);
  for (const [label, steps, target = round.target] of [
    ["false arithmetic", [{ a: 2, op: "+", b: 3, result: 20 }]],
    ["unavailable operand", [{ a: 5, op: "*", b: 4, result: 20 }]],
    ["reused tile", [{ a: 4, op: "+", b: 4, result: 8 }, { a: 8, op: "+", b: 2, result: 10 }, { a: 10, op: "*", b: 3, result: 30 }], 30],
    ["reused intermediate", [{ a: 2, op: "+", b: 3, result: 5 }, { a: 5, op: "+", b: 5, result: 10 }, { a: 10, op: "*", b: 4, result: 40 }], 40],
    ["fractional arithmetic", [{ a: 3, op: "/", b: 2, result: 1 }, { a: 1, op: "+", b: 4, result: 5 }, { a: 5, op: "*", b: 6, result: 30 }], 30],
    ["wrong final target", path.slice(0, 1)],
    ["false zero step", []],
  ]) {
    const value = JSON.stringify({ view: "match", match, round: { ...round, target, solution: { steps } } });
    const storage = { value };
    const game = setupBrowser(null, { storage });
    assert.match(game.app.innerHTML, /data-action="recover-save"/, label);
    assert.equal(storage.value, value, label);
  }
  const duplicates = setupBrowser({ view: "match", match, round: { ...round, numbers: [2, 3, 5, 4], target: 40,
    solution: { steps: [{ a: 2, op: "+", b: 3, result: 5 }, { a: 5, op: "+", b: 5, result: 10 },
      { a: 10, op: "*", b: 4, result: 40 }] } } });
  assert.equal(duplicates.notice.hidden, true, "one drawn 5 and a distinct computed 5 can be used");
  const legacy = setupBrowser({ view: "match", match, round: { ...round, numbers:[2,3,4,25],target:25, solution: { steps: [] } } });
  assert.equal(legacy.notice.hidden, true);
  assert.match(legacy.app.innerHTML, /στόχος είναι ένας από τους αριθμούς/);
  const missing = setupBrowser({ view: "match", match, round });
  assert.equal(missing.notice.hidden, true);
  assert.match(missing.app.innerHTML, / = 20<\/span>/, "reveal shows the recovered exact solution");
});

test("ruling buttons identify the team in their accessible names and numeric help labels its field", () => {
  const game = setupBrowser({ view: "match", settings: { language: "en" },
    match: tournament.createMatch(["Alpha & Beta", "Gamma"], "free"),
    round: { type: "letters", phase: "answers", tiles: [..."XONIENABC"], answers: ["XON", "XEN"],
      settings: { language: "en", letterCount: 9 }, overrides: [null, null], recorded: false } });
  game.click("check");
  assert.match(game.app.innerHTML, /aria-label="Accept and remember: Alpha &amp; Beta"/);
  assert.match(game.app.innerHTML, /aria-label="Reject: Gamma"/);
  game.click("override", { team: "0", value: "accept" });
  assert.match(game.app.innerHTML, /aria-pressed="true" aria-label="Accept and remember: Alpha &amp; Beta"/);
  game.click("open-settings");
  for (const name of ["numberCount", "maxOperations", "language", "allowProperNames", "classroomFilter"]) {
    assert.match(game.app.innerHTML, new RegExp('id="' + name + '"[^>]*aria-describedby="' + name + '-help"'));
    assert.match(game.app.innerHTML, new RegExp('<small id="' + name + '-help">'));
  }
  assert.doesNotMatch(game.app.innerHTML, /id="secondsLetters"[^>]*aria-describedby/);
});

test("legacy finished letter draws inherit feasible minima before Help and a second reload", () => {
  const match = tournament.createMatch(["A", "B"], "free");
  const settings = { language: "el", letterCount: 9, minVowels: 4, minConsonants: 4 };
  for (const oldSettings of [undefined, null, {}]) {
    const round = { type: "letters", phase: "ready", tiles: [..."ΠΑΤΡΑΜΕ"], answers: ["", ""], settings: oldSettings };
    const game = setupBrowser({ view: "match", match, settings, round });
    game.click("open-help");
    assert.match(game.app.innerHTML, /τουλάχιστον 3 φωνήεντα και 4 σύμφωνα/);
    game.click("close-modal");
    const saved = game.state().round.settings;
    assert.equal(saved.letterCount, 7);
    assert.ok(saved.minVowels + saved.minConsonants <= 7);
    const reloaded = setupBrowser(game.state());
    reloaded.click("open-help");
    assert.match(reloaded.app.innerHTML, /τουλάχιστον 3 φωνήεντα και 4 σύμφωνα/);
  }
});

test("rapid resize events schedule one bracket fit per animation frame", () => {
  const game = setupBrowser({ view: "bracket", bracket: tournament.createBracket(Array.from({ length: 16 }, (_, i) => "Team " + i)) });
  const initial = game.bracketFitCount();
  for (let i = 0; i < 10; i += 1) game.resize();
  assert.equal(game.bracketFitCount(), initial, "no immediate repeated layout");
  game.flushFrames();
  assert.equal(game.bracketFitCount(), initial + 1);
  game.resize();
  game.flushFrames();
  assert.equal(game.bracketFitCount(), initial + 2, "subsequent resize fits again");
});

test("keypad buttons and large-number choices have distinct contextual names", () => {
  const match = tournament.createMatch(["A & B", "C"], "free");
  for (const language of ["en", "el"]) {
    const settings = { language, letterCount: 6, numberCount: 4, targetMin:10 };
    const game = setupBrowser({ view: "match", match, settings,
      round: { type: "letters", phase: "answers", settings, tiles: [...(language === "en" ? "ABCDOE" : "ΑΒΓΔΕΟ")],
        answers: ["", ""], overrides: [null, null] } });
    const first = language === "en" ? "A" : "Α";
    assert.match(game.app.innerHTML, new RegExp('data-text="' + first + '" aria-label="' + first + ': A &amp; B"'));
    assert.match(game.app.innerHTML, new RegExp('data-text="' + first + '" aria-label="' + first + ': C"'));
    assert.match(game.app.innerHTML, new RegExp('data-action="backspace" data-team="0" aria-label="' + (language === "en" ? "Delete" : "Σβήσιμο") + ': A &amp; B"'));
    const numberGame = setupBrowser({ view: "match", match, settings,
      round: { type: "numbers", phase: "answers", settings, numbers: [1, 2, 3, 4], target: 20,
        answers: ["", ""] } });
    assert.match(numberGame.app.innerHTML, /data-text=" 1 " aria-label="1: A &amp; B"/);
    assert.match(numberGame.app.innerHTML, /data-text=" × " aria-label="×: C"/);
    assert.match(numberGame.app.innerHTML, new RegExp('aria-label="' + (language === "en" ? "New step" : "Νέο βήμα") + ': C"'));
    const choose = setupBrowser({ view: "match", match, settings,
      round: { type: "numbers", phase: "choose", numbers: [], target: null, answers: ["", ""] } });
    assert.match(choose.app.innerHTML, new RegExp('data-count="1" aria-label="1 ' + (language === "en" ? "large number" : "μεγάλος αριθμός") + '"'));
    assert.match(choose.app.innerHTML, new RegExp('data-count="4" aria-label="4 ' + (language === "en" ? "large numbers" : "μεγάλοι αριθμοί") + '"'));
  }
});

test("the classroom game identifies its inspiration and independent origin even with a custom title", () => {
  for (const [language, origin, notice, affiliation, privacy] of [
    ["el", /Ανεξάρτητο σχολικό παιχνίδι εμπνευσμένο από τηλεπαιχνίδια/,
      /Δεν αποτελεί επίσημη έκδοση/, /δεν υποδηλώνει συνεργασία ή έγκριση/, /ονόματα παιδιών/],
    ["en", /independent classroom game inspired by TV game shows/,
      /not an official edition/, /implies no affiliation or endorsement/, /children’s names/],
  ]) {
    const game = setupBrowser({ view: "home", settings: { language, title: "School Game", titleIsCustom: true } });
    assert.equal(game.document.title, "School Game");
    assert.match(game.app.innerHTML, origin);
    assert.match(game.app.innerHTML, notice);
    assert.match(game.app.innerHTML, affiliation);
    game.click("open-help");
    const help = game.app.innerHTML.split('role="dialog"').at(-1);
    assert.match(help, /Wikipedia/);
    assert.match(help, /Retromaniax/);
    assert.match(help, origin);
    assert.match(help, notice);
    assert.match(help, affiliation);
    for (const view of ["setup-match", "setup-tournament"]) {
      assert.match(setupBrowser({ view, settings: { language } }).app.innerHTML, privacy);
    }
  }
});

test("an empty saved custom title restores the current language default", () => {
  for (const [language, defaultTitle] of [["el", "Γράμματα & Αριθμοί"], ["en", "Letters & Numbers"]]) {
    for (const title of ["", "  ", "\t"]) {
      const game = setupBrowser({ view: "home", settings: { language, title, titleIsCustom: true } });
      assert.equal(game.document.title, defaultTitle);
      game.click("open-settings");
      assert.match(game.app.innerHTML, new RegExp('id="title"[^>]*value="' + defaultTitle.replace("&", "&amp;") + '"'));
    }
    const custom = setupBrowser({ view: "home", settings: { language, title: "School Game", titleIsCustom: true } });
    assert.equal(custom.document.title, "School Game");
  }
});

test("Greek keyboard mapping keeps unsupported Q invalid, without silently changing the answer", () => {
  const match = tournament.createMatch(["A", "B"], "free");
  const settings = { language: "el", letterCount: 6 };
  const game = setupBrowser({ view: "match", match, settings,
    round: { type: "letters", phase: "answers", settings, tiles: [..."ΠΑΤΡΕΙ"],
      answers: ["", ""], overrides: [null, null], recorded: false } });
  game.enterAnswer(0, "QEPA");
  assert.equal(game.state().round.answers[0], "QΕΠΑ");
  game.click("check");
  assert.equal(game.state().round.results[0].status, "not-greek");
  game.click("open-help");
  assert.match(game.app.innerHTML, /Q δεν αντιστοιχεί σε ελληνικό γράμμα/);
});

test("undo warns before discarding a later unscored round and cancellation preserves it", () => {
  for (const language of ["en", "el"]) {
    const match = tournament.recordRound(tournament.createMatch(["A", "B"], "free"),
      { type: "numbers", points: [10, 5] });
    const settings = { language, letterCount: 6 };
    const round = { type: "letters", phase: "answers", settings, tiles: [...(language === "en" ? "ABCDOE" : "ΑΒΓΔΕΟ")],
      answers: ["ABC", ""], overrides: [null, null], recorded: false };
    const initial = { view: "match", match, settings, round };
    const warning = language === "en" ? /current unscored round.*discarded/ : /τρέχων μη βαθμολογημένος γύρος.*θα χαθεί/;
    const questions = [];
    const cancelled = setupBrowser(initial, { confirm: question => { questions.push(question); return false; } });
    const before = cancelled.state();
    cancelled.click("undo");
    assert.equal(questions.length, 1);
    assert.match(questions[0], warning);
    assert.deepEqual(cancelled.state(), before);
    const accepted = setupBrowser(initial, { confirm: question => { assert.match(question, warning); return true; } });
    accepted.click("undo");
    assert.deepEqual(accepted.state().match.scores, [0, 0]);
    assert.equal(accepted.state().match.history.length, 0);
    assert.equal(accepted.state().round.type, "numbers", "replay undone type in free play");
    assert.equal(accepted.state().round.phase, "choose");
  }
});

test("revealing unchecked unknown and proper-name answers waits for explicit decisions", () => {
  const game = setupBrowser(judgeRound(["XON", "XEN"]));
  game.click("reveal");
  assert.equal(game.state().round.phase, "answers");
  assert.deepEqual(game.state().match.scores, [0, 0]);
  assert.match(game.app.innerHTML, /data-action="reveal" disabled/);
  game.click("override", {team:"0",value:"accept-once"});
  game.key("Enter");
  assert.equal(game.state().round.phase, "answers");
  game.click("override", {team:"1",value:"reject"});
  game.key("Enter");
  assert.deepEqual(game.state().match.scores, [3,0]);

  const nameRound = judgeRound(["CHILE", ""]);
  nameRound.round.tiles = [..."CHILEONAB"];
  const nameGame = setupBrowser(nameRound);
  nameGame.click("reveal");
  assert.equal(nameGame.state().round.results[0].status, "proper-name");
  assert.equal(nameGame.state().round.phase, "answers");
  assert.deepEqual(nameGame.state().match.scores, [0,0]);
  nameGame.click("override", {team:"0",value:"accept-ordinary"});
  nameGame.click("reveal");
  assert.deepEqual(nameGame.state().match.scores, [5,0]);
  assert.ok(!nameGame.state().acceptedWordsEn.includes("CHILE"));
});


test("native button activation repeats and shortcut repeats are suppressed, typing repeats are allowed", () => {
  const snapshot = judgeRound(["",""]);
  snapshot.round = {type:"letters",phase:"pick",tiles:[],answers:["",""]};
  const game = setupBrowser(snapshot);
  game.key("f",{code:"KeyF"});
  assert.equal(game.state().round.tiles.length,1);
  assert.equal(game.key("f",{code:"KeyF",repeat:true}),true);
  assert.equal(game.state().round.tiles.length,1);
  for (const [key,code] of [["Enter","Enter"],[" ","Space"]])
    assert.equal(game.key(key,{code,repeat:true,target:{tagName:"BUTTON"}}),true);
  assert.equal(game.key("f",{code:"KeyF",repeat:true,target:{tagName:"INPUT"}}),false);
  assert.equal(game.key(" ",{code:"Space",repeat:true,target:{tagName:"TEXTAREA"}}),false);
});

test("in-page confirmation is not persisted and cancelling preserves the save exactly", () => {
  const initial = {view:"home",settings:{language:"en"},match:tournament.createMatch(["A","B"],"free")};
  const storage = {value:JSON.stringify(initial)};
  const game = setupBrowser(initial,{storage,autoConfirm:false});
  game.click("free-play");
  assert.match(game.app.innerHTML,/role="alertdialog"/);
  assert.match(game.app.innerHTML,/data-action="close-modal" data-autofocus/);
  assert.equal(storage.value,JSON.stringify(initial));
  game.key("Escape");
  assert.doesNotMatch(game.app.innerHTML,/role="alertdialog"/);
  assert.equal(storage.value,JSON.stringify(initial));
  game.click("free-play");
  game.click("confirm-action");
  assert.equal(game.state().match.format,"free");
  assert.deepEqual(game.state().match.teams,["Team A","Team B"]);
});

test("numeric keypad accepts intermediate digits and deletes a whole numeric token", () => {
  const initial = {view:"match",settings:{language:"en"},match:tournament.createMatch(["A","B"],"free"),
    round:{type:"numbers",phase:"answers",settings:{numberCount:4,targetMin:10,language:"en"},numbers:[25,75,3,5],target:100,answers:["",""]}};
  const game = setupBrowser(initial);
  assert.match(game.app.innerHTML,/aria-label="Digit 1: A"/);
  game.click("type",{team:"0",text:"1"});
  game.click("type",{team:"0",text:"0"});
  game.click("type",{team:"0",text:"0"});
  assert.equal(game.state().round.answers[0],"100");
  game.click("backspace",{team:"0"});
  assert.equal(game.state().round.answers[0],"");
  game.enterAnswer(0,"25+75 = 100");
  game.click("backspace",{team:"0"});
  assert.equal(game.state().round.answers[0],"25+75 =");
});

test("new team labels must be distinct but previous saves are not renamed", () => {
  const game = setupBrowser({view:"setup-match",settings:{language:"en"}});
  game.submit("match-form",{team:["Blue"," blue "],format:"short"});
  assert.match(game.app.innerHTML,/Each team needs a distinct name/);
  assert.match(game.app.innerHTML,/value="Blue"/);
  assert.equal(game.state().match,undefined);
  const old = {view:"home",settings:{language:"en"},match:tournament.createMatch(["Blue","Blue"],"free")};
  const restored = setupBrowser(old);
  restored.click("resume-match");
  assert.deepEqual(restored.state().match.teams,["Blue","Blue"]);
});

test("rescoring the recorded draw reverses the prior learning and retains answers and tiles", () => {
  const game = setupBrowser(judgeRound(["XON","XEN"]), {confirm:()=>true});
  game.click("check");
  game.click("override",{team:"0",value:"accept"});
  game.click("override",{team:"1",value:"reject"});
  game.click("reveal");
  const scored = game.state();
  assert.deepEqual(scored.match.scores,[3,0]);
  assert.match(game.app.innerHTML,/data-action="rescore"/);
  game.click("rescore");
  const reopened = game.state();
  assert.deepEqual(reopened.match.scores,[0,0]);
  assert.equal(reopened.match.history.length,0);
  assert.deepEqual(reopened.acceptedWordsEn,[]);
  assert.deepEqual(reopened.round.tiles,scored.round.tiles);
  assert.deepEqual(reopened.round.answers,scored.round.answers);
  assert.equal(reopened.round.phase,"answers");
  game.click("override",{team:"0",value:"reject"});
  game.click("override",{team:"1",value:"accept-once"});
  game.click("reveal");
  assert.deepEqual(game.state().match.scores,[0,3]);
  assert.equal(game.state().match.history.length,1);
});

test("an oversized proposed answer does not silently replace the accepted input, including a legacy oversized save", () => {
  const initial = judgeRound(["XON",""]);
  const game = setupBrowser(initial);
  game.enterAnswer(0,"X".repeat(65));
  assert.equal(game.state().round.answers[0],"XON");
  const legacy = judgeRound(["X".repeat(65),""]);
  const restored = setupBrowser(legacy);
  restored.click("backspace",{team:"0"});
  assert.equal(restored.state().round.answers[0],"X".repeat(64));
});

test("the stale-tab event warns before the next write, and export retains unsaved edits", async () => {
  const before = { view: "match", match: tournament.createMatch(["A", "B"], "free"),
    round: { type: "numbers", phase: "choose", numbers: [], target: null, answers: ["", ""] } };
  const storage = { value: JSON.stringify(before) };
  const stale = setupBrowser(before, { storage });
  const current = setupBrowser(before, { storage });
  current.click("adjust", { team: "0", delta: "1" });
  const newer = storage.value;
  stale.storageEvent("unrelated");
  assert.equal(stale.notice.hidden, true);
  stale.storageEvent();
  assert.equal(stale.notice.hidden, false);
  assert.match(stale.notice.textContent, /Οι αλλαγές εδώ δεν αποθηκεύονται/);
  stale.click("adjust", { team: "1", delta: "1" });
  stale.click("go-home");
  stale.click("open-data");
  stale.click("export-save");
  const exported = JSON.parse(await stale.downloads[0].text());
  assert.equal(exported.version, 1);
  assert.deepEqual(exported.state.match.scores, [0, 1], "the exported copy must contain the local unsaved edits");
  assert.equal(storage.value, newer);
});

test("import rejects malformed or oversized data and requires confirmation; existing snapshot is backed up", async () => {
  const existing = { view: "match", match: { teams: {} }, settings: { language: "en" } };
  const raw = JSON.stringify(existing);
  const storage = { value: raw };
  let approve = false;
  const game = setupBrowser(existing, { storage, confirm: () => approve });
  const incoming = { view: "home", settings: { title: "Restored", titleIsCustom: true, language: "en" },
    acceptedWords: ["ΟΚ"], acceptedWordsEn: ["CUSTOM"] };
  game.click("open-data");
  assert.match(game.app.innerHTML, /import-save-file/);
  for (const bad of ["{}", "{broken", JSON.stringify({ ...incoming, acceptedWords: [42] }),
    JSON.stringify({ ...incoming, view: "match", match: { teams: {} } }),
    JSON.stringify({ ...incoming, settings: { ...incoming.settings, targetMin: 400, targetMax: 350 } }),
    JSON.stringify({ ...incoming, setupTeams: ["A".repeat(257)] }),
    '{"view":"home","__proto__":{"unsafe":true}}',
    JSON.stringify({ format: "letters-numbers-game", version: 2, state: incoming })]) {
    await game.importFile(bad);
    assert.equal(storage.value, raw);
    assert.equal(game.reloads(), 0);
  }
  await game.importFile(JSON.stringify(incoming), 2 * 1024 * 1024 + 1);
  assert.equal(storage.value, raw);
  await game.importFile(JSON.stringify(incoming));
  assert.equal(storage.value, raw);
  assert.equal(game.reloads(), 0);
  approve = true;
  storage.backupError = new Error("quota");
  await game.importFile(JSON.stringify(incoming));
  assert.equal(storage.value, raw);
  assert.equal(game.reloads(), 0);
  delete storage.backupError;
  await game.importFile(JSON.stringify({ format: "letters-numbers-game", version: 1, state: incoming }));
  assert.ok(Object.values(storage.backups).includes(raw));
  assert.deepEqual(JSON.parse(storage.value), incoming);
  assert.equal(game.reloads(), 1);
});

test("import and delete cannot mutate a newer main snapshot", async () => {
  const before = { view: "home", settings: { language: "en" } };
  const storage = { value: JSON.stringify(before), backups: { "lng-state-v1-recovery": "older" } };
  const game = setupBrowser(before, { storage, confirm: () => true });
  game.click("open-data");
  storage.value = JSON.stringify({ ...before, acceptedWordsEn: ["NEWER"] });
  const newer = storage.value;
  await game.importFile(JSON.stringify({ ...before, acceptedWordsEn: ["IMPORTED"] }));
  game.click("delete-data");
  assert.equal(storage.value, newer);
  assert.equal(storage.backups["lng-state-v1-recovery"], "older");
  assert.equal(game.reloads(), 0);
});

test("confirmed deletion removes only game snapshot and generated recovery keys", () => {
  const before = { view: "home", settings: { language: "en" } };
  const storage = { value: JSON.stringify(before), backups: {
    "lng-state-v1-recovery": "older", "lng-state-v1-recovery-1": "second",
    "lng-state-v1-recovery-other": "preserve", "unrelated": "preserve",
  } };
  let approve = false;
  const game = setupBrowser(before, { storage, confirm: () => approve });
  game.click("open-data");
  game.click("delete-data");
  assert.notEqual(storage.value, null);
  approve = true;
  game.click("delete-data");
  assert.equal(storage.value, null);
  assert.deepEqual(storage.backups, { "lng-state-v1-recovery-other": "preserve", unrelated: "preserve" });
  assert.equal(game.reloads(), 1);
});

test("a save changed while confirmation is open is not replaced or deleted", async () => {
  const before = { view:"home", settings:{language:"en"} };
  const newer = JSON.stringify({ ...before, acceptedWordsEn:["NEWER"] });
  for (const action of ["import","delete"]) {
    const storage = { value:JSON.stringify(before), backups:{"lng-state-v1-recovery":"old"} };
    const game = setupBrowser(before,{storage,confirm:()=>{storage.value=newer;return true;}});
    game.click("open-data");
    if (action === "import") await game.importFile(JSON.stringify({ ...before, acceptedWordsEn:["IMPORTED"] }));
    else game.click("delete-data");
    assert.equal(storage.value,newer);
    assert.deepEqual(storage.backups,{"lng-state-v1-recovery":"old"});
    assert.equal(game.reloads(),0);
  }
});


test("the final result can be corrected before committing a winner", () => {
  const match = tournament.recordRound(tournament.createMatch(["A", "B"], "short"), { type: "letters", points: [5,0] });
  const game = setupBrowser({view:"match", settings:{language:"en",targetMin:10}, match, round:{type:"numbers", phase:"answers", numbers:[25,75,3,5,6,7], target:100, answers:["25+75", ""]}}, {confirm:()=>true});
  game.click("reveal");
  game.click("next");
  assert.equal(game.state().view,"result");
  assert.match(game.app.innerHTML,/data-action="rescore"/);
  game.click("rescore");
  assert.equal(game.state().view,"match");
  assert.equal(game.state().round.phase,"answers");
  assert.deepEqual(game.state().round.answers,["25+75", ""]);
  assert.deepEqual(game.state().match.scores,[5,0]);
});

test("an export outside import limits is still downloaded without truncation and warns", async () => {
  const snapshot = { view:"home", settings:{language:"en", title:"X".repeat(257), titleIsCustom:true} };
  const storage = { value:JSON.stringify(snapshot) };
  const game = setupBrowser(snapshot,{storage});
  game.click("open-data");
  game.click("export-save");
  assert.equal(JSON.parse(await game.downloads[0].text()).state.settings.title,snapshot.settings.title);
  assert.match(game.app.innerHTML,/does not meet the safe import limits/);
  assert.equal(storage.value,JSON.stringify(snapshot));
});

test("the browser draws a first chooser once and preserves its order and scores on reload", () => {
  const snapshot = { view:"setup-match", settings:{language:"en",sound:false} };
  const game = setupBrowser(snapshot, { drawRng: () => 0.99999 });
  game.submit("match-form", { team:["One","Two"],headStart:[0,5],format:"standard" });
  let state = game.state();
  assert.equal(state.match.firstChooser,1);
  assert.match(game.app.innerHTML,/Choosing:.*Two/);
  const reopened = setupBrowser(state,{drawRng:()=>0});
  assert.match(reopened.app.innerHTML,/Choosing:.*Two/);
  reopened.click("vowel");
  assert.equal(reopened.state().match.firstChooser,1);
  assert.deepEqual(reopened.state().match.scores,[0,5]);
});

test("browser brackets default to a fair draw, retain stable team head starts and permit agreed seeded order", () => {
  const initial = { view:"setup-tournament", settings:{language:"en",sound:false} };
  const values = { team:["A","B","C","D","E","F"],headStart:[0,1,2,3,4,5],matchFormat:"standard",finalFormat:"final" };
  const fixed = setupBrowser(initial,{drawRng:()=>0});
  fixed.submit("tournament-form",{...values,bracketDraw:"fixed"});
  assert.deepEqual(fixed.state().bracket.rounds[0].map(m=>m.slots),[[0,"BYE"],[2,3],[1,"BYE"],[4,5]]);
  const shuffled = setupBrowser(initial,{drawRng:()=>0});
  assert.match(shuffled.app.innerHTML,/option value="random" selected/);
  shuffled.submit("tournament-form",values);
  const snapshot = shuffled.state();
  assert.notDeepEqual(snapshot.bracket.rounds,fixed.state().bracket.rounds);
  assert.deepEqual(snapshot.bracket.headStarts,[0,1,2,3,4,5]);
  const reopened = setupBrowser(snapshot,{drawRng:()=>0.99999});
  reopened.click("go-home");
  assert.deepEqual(reopened.state().bracket,snapshot.bracket);
});

test("Gamma preset limits large choices and keeps the selected round's cap after changing settings", () => {
  const initial = {view:"match",settings:{language:"en",sound:false},match:tournament.createMatch(["A","B"],"free"),round:{type:"numbers",phase:"choose",numbers:[],target:null,answers:["",""]}};
  const game = setupBrowser(initial);
  game.click("open-settings");
  game.click("preset",{preset:"g"});
  assert.match(game.app.innerHTML,/name="maxLargeNumbers" value="2"/);
  game.submit("settings-form",settingsForm(game.state().settings,{numberCount:5,maxLargeNumbers:2,targetMin:11,targetMax:100,maxOperations:2}));
  assert.match(game.app.innerHTML,/data-action="large" data-count="2"/);
  assert.doesNotMatch(game.app.innerHTML,/data-action="large" data-count="[34]"/);
  game.click("large",{count:"4"});
  assert.equal(game.state().round.phase,"choose");
  game.click("large",{count:"2"});
  game.flushCallbacks();
  assert.equal(game.state().round.phase,"ready");
  assert.equal(game.state().round.settings.maxLargeNumbers,2);
  game.click("open-settings");
  game.submit("settings-form",settingsForm(game.state().settings,{maxLargeNumbers:4}));
  assert.equal(game.state().settings.maxLargeNumbers,4);
  assert.equal(game.state().round.settings.maxLargeNumbers,2);
});

test("settings reject a target range with no feasible large count; legacy unplayable selection is recoverable", () => {
  const impossible = {language:"en",sound:false,numberCount:4,maxLargeNumbers:0,targetMin:998,targetMax:999,maxOperations:1};
  const game = setupBrowser({view:"home",settings:{language:"en"}});
  game.click("open-settings");
  game.submit("settings-form",settingsForm(game.state().settings,impossible));
  assert.match(game.settingsStatus.textContent,/No large-number choice/);
  const old = setupBrowser({view:"match",settings:impossible,match:tournament.createMatch(["A","B"],"free"),round:{type:"numbers",phase:"choose",numbers:[],target:null,answers:["",""]}});
  assert.doesNotMatch(old.app.innerHTML,/data-action="large"/);
  assert.match(old.app.innerHTML,/These settings cannot produce a target/);
});

test("restoring a partial English draw preserves the old bag and new empty draws select calibrated version 2", () => {
  for (const [tiles, expected] of [[["S"],1],[[],2]]) {
    const game = setupBrowser({view:"match",settings:{language:"en",sound:false},match:tournament.createMatch(["A","B"],"short"),
      round:{type:"letters",phase:"pick",settings:{language:"en"},tiles,answers:["",""],results:null,overrides:[null,null],recorded:false}});
    game.click("vowel");
    assert.equal(game.state().round.englishBagVersion,expected);
    assert.deepEqual(game.state().round.tiles.slice(0,tiles.length),tiles);
  }
});


test("restored unstarted rounds use current settings instead of stale round caps or language", () => {
  const match = tournament.createMatch(["A", "B"], "free");
  const numbers = setupBrowser({view:"match", match, settings:{language:"en",numberCount:5,maxLargeNumbers:2,targetMin:11,targetMax:100},round:{type:"numbers",phase:"choose",settings:{language:"el",maxLargeNumbers:4},numbers:[],target:null,answers:["",""]}});
  assert.doesNotMatch(numbers.app.innerHTML,/data-action="large" data-count="4"/);
  const letters = setupBrowser({view:"match", match, settings:{language:"en"},round:{type:"letters",phase:"pick",settings:{language:"el"},tiles:[],answers:["",""]}});
  letters.click("vowel");
  assert.equal(letters.state().round.settings.language,"en");
  assert.match(letters.state().round.tiles[0],/^[A-Z]$/);
});

test("import rejects incompatible round bookkeeping without replacing the current save", async () => {
  const snapshot = { view:"match", settings:{language:"en", sound:false,targetMin:10}, match:tournament.createMatch(["A","B"],"free"),
    round:{type:"numbers",phase:"answers",numbers:[1,2,3,4,5,6],target:21,answers:["",""],recorded:false} };
  const existing = { view:"home" };
  for (const bad of [{overrides:"x"}, {overrides:[null,null]}, {recorded:true}]) {
    const malformed = {...snapshot, round:{...snapshot.round,...bad}};
    const game=setupBrowser(existing, {confirm:()=>true});
    game.click("open-data");
    await game.importFile(JSON.stringify(malformed));
    assert.equal(game.reloads(),0, JSON.stringify(bad));
    assert.deepEqual(game.state(),existing);
    assert.match(game.app.innerHTML,/Μη έγκυρο αρχείο παιχνιδιού/);
    const restored=setupBrowser(malformed);
    assert.match(restored.app.innerHTML,/data-action="recover-save"/);
  }
  // Old saved rounds that predate the recorded flag remain recoverable.
  const legacy = {...snapshot, round:{...snapshot.round}};
  delete legacy.round.recorded;
  const game=setupBrowser(existing, {confirm:()=>true});
  game.click("open-data");
  await game.importFile(JSON.stringify(legacy));
  assert.equal(game.reloads(),1);
  setupBrowser(game.state()).enterAnswer(0,"1+2");
});

test("import rejects malformed saved number errors and verdicts before replacing a good save", async () => {
  const prior = { view:"home", settings:{language:"el"} };
  const raw = JSON.stringify(prior);
  const match = tournament.createMatch(["A","B"], "short");
  const choose = { type:"numbers", phase:"choose", numbers:[], target:null, answers:["",""] };
  const revealed = { ...choose, phase:"reveal", numbers:[1,2,3,4,5,6], target:21,
    recorded:true, points:[0,0], results:[null,null] };
  const malformed = [
    { ...choose, error:{toString:0} },
    { ...choose, error:"error", errorEn:{toString:0} },
    { ...revealed, results:[{ok:false,message:{toString:0}},null] },
    { ...revealed, results:[{ok:false,messageEl:{toString:0}},null] },
    { ...revealed, results:[{ok:false,messageEn:{toString:0}},null] },
    { ...revealed, results:[{ok:"yes",value:21},null] },
  ];
  for (const round of malformed) {
    for (const language of ["el","en"]) {
      const bad = { view:"match", settings:{language}, match, round };
      const storage = { value:raw };
      const game = setupBrowser(prior,{storage,confirm:()=>true});
      game.click("open-data");
      await game.importFile(JSON.stringify(bad));
      assert.equal(storage.value,raw,"never replace current storage with an unrenderable save");
      assert.equal(game.reloads(),0);
      assert.match(game.app.innerHTML,/Μη έγκυρο αρχείο|Invalid game file/);
      const oldRaw=JSON.stringify(bad);
      const oldStorage={value:oldRaw};
      const recovered=setupBrowser(bad,{storage:oldStorage});
      assert.match(recovered.app.innerHTML,/data-action="recover-save"/);
      assert.equal(oldStorage.value,oldRaw,"malformed previously stored snapshot is retained exactly");
    }
  }
});

test("closing and reopening the data panel invalidates a delayed file read", async () => {
  const prior = { view:"home", settings:{language:"en"} };
  const storage = { value:JSON.stringify(prior) };
  const game = setupBrowser(prior,{storage,confirm:()=>true});
  let finishRead;
  const delayed = new Promise((resolve) => { finishRead = resolve; });
  game.click("open-data");
  const pending = game.importFile(delayed, 100);
  game.click("close-modal");
  game.click("open-data");
  const current = storage.value;
  finishRead(JSON.stringify({ ...prior, acceptedWordsEn:["TOOLATE"] }));
  await pending;
  assert.equal(storage.value,current);
  assert.equal(game.reloads(),0);
  assert.doesNotMatch(game.app.innerHTML,/confirm-question/);
});


test("pre-answer saved rounds cannot carry stale or malformed answer results", async () => {
  const prior = {view:"home", settings:{language:"en"}};
  const match = tournament.createMatch(["A","B"], "free");
  const cases = [
    {type:"numbers", numbers:[1,2,3,4,5,6], target:21, results:[{ok:false,messageEl:{toString:null},messageEn:{toString:null}},null]},
    {type:"letters", tiles:[..."ABCDOFEHI"], settings:{language:"en"}, results:[{status:"valid",word:{toString:null},length:1},null]},
    {type:"numbers", numbers:[1,2,3,4,5,6], target:21, results:[{ok:true,value:21},null]},
  ];
  for (const phase of ["ready","running"]) for (const entry of cases) {
    const round = {...entry,phase,answers:["",""],recorded:false, ...(phase==="running"?{endsAt:Date.now()+60000}:{})};
    const bad = {view:"match",settings:{language:"en"},match,round};
    const game = setupBrowser(prior,{confirm:()=>true});
    game.click("open-data");
    await game.importFile(JSON.stringify(bad));
    assert.equal(game.reloads(),0,`${entry.type} ${phase}`);
    assert.deepEqual(game.state(),prior);
    const restored = setupBrowser(bad);
    assert.match(restored.app.innerHTML,/data-action="recover-save"/);
  }
});


test("pre-answer saved letter rounds cannot carry old rulings", async () => {
  const prior = {view:"home", settings:{language:"en"}};
  const match = tournament.createMatch(["A","B"], "free");
  for (const phase of ["pick","ready","running"]) {
    for (const override of ["accept", "accept-once", "accept-ordinary", "accept-classroom", "reject", "reject-forget"]) {
      const round = {type:"letters", tiles:[...(phase === "pick" ? "ABC" : "ABCDOFEHI")],
        settings:{language:"en"}, phase, answers:["",""], results:null,
        overrides:[null,override], recorded:false,
        ...(phase === "running" ? {endsAt:Date.now()+60000} : {})};
      const bad = {view:"match",settings:{language:"en"},match,round};
      const game = setupBrowser(prior,{confirm:()=>true});
      game.click("open-data");
      await game.importFile(JSON.stringify(bad));
      assert.equal(game.reloads(),0,`${phase}: ${override}`);
      assert.deepEqual(game.state(),prior);
      const stored = JSON.stringify(bad);
      const storage = {value:stored};
      const restored = setupBrowser(bad,{storage});
      assert.match(restored.app.innerHTML,/data-action="recover-save"/);
      assert.equal(storage.value,stored);
      const clean = {...bad,view:"home",round:{...round,overrides:[null,null]}};
      assert.doesNotMatch(setupBrowser(clean).app.innerHTML,/data-action="recover-save"/);
    }
  }
});

test("setup edits, invalid submission and modal round trips stay isolated and private until committed", async () => {
  const committed = tournament.createBracket(["Saved A", "Saved B"]);
  const snapshot = { view:"home", settings:{language:"en",sound:false}, bracket:committed,
    setupTeams:["Saved A","Saved B"], setupHeadStarts:[2,3], setupMatchFormat:"standard", setupFinalFormat:"final",
    setupBracketDraw:"random" };
  let approved=false;
  const game=setupBrowser(snapshot,{confirm:()=>approved});
  game.click("setup-tournament");
  const invalid = { team:["Sensitive unsent name",""], headStart:["1e",""], matchFormat:"short", finalFormat:"standard", bracketDraw:"fixed" };
  game.editSetup("tournament-form", invalid);
  assert.match(game.app.innerHTML,/data-action="open-settings"/);
  assert.match(game.app.innerHTML,/data-action="open-help"/);
  game.click("open-settings"); game.click("close-modal");
  assert.match(game.app.innerHTML,/value="Sensitive unsent name"/);
  assert.match(game.app.innerHTML,/name="headStart"[^>]+value="1e"/);
  assert.match(game.app.innerHTML,/option value="fixed" selected/);
  game.click("open-help"); game.click("close-modal");
  game.submit("tournament-form", invalid);
  assert.match(game.setupStatus.textContent,/0–50/);
  assert.deepEqual(game.state().setupTeams,snapshot.setupTeams);
  // A structurally invalid single-team draft used to overwrite the committed defaults.
  game.submit("tournament-form",{...invalid,headStart:["1",""]});
  assert.match(game.setupStatus.textContent,/At least two teams/);
  assert.deepEqual(game.state().setupTeams,snapshot.setupTeams);
  game.click("go-home"); game.click("open-data"); game.click("export-save");
  const exported=await game.downloads[0].text();
  assert.ok(!exported.includes("Sensitive unsent name"),"data export must not persist a transient draft");
  assert.ok(!JSON.stringify(game.state()).includes("Sensitive unsent name"));
  game.click("close-modal");
  game.click("setup-match");
  const single={team:["Private single",""],headStart:["-","0"],format:"free"};
  game.editSetup("match-form",single,"change");
  game.click("go-home"); game.click("setup-tournament");
  assert.match(game.app.innerHTML,/value="Sensitive unsent name"/);
  game.click("reset-setup"); // canceled
  assert.match(game.app.innerHTML,/value="Sensitive unsent name"/);
  approved=true;
  game.click("reset-setup");
  assert.doesNotMatch(game.app.innerHTML,/Sensitive unsent name/);
  assert.match(game.app.innerHTML,/value="Saved A"/);
  assert.deepEqual(game.state().bracket,committed,"resetting a draft cannot replace the bracket");
  game.click("go-home"); game.click("setup-match");
  assert.match(game.app.innerHTML,/value="Private single"/);
  assert.match(game.app.innerHTML,/name="headStart"[^>]+value="-"/);
  assert.match(game.app.innerHTML,/option value="free" selected/);
  game.submit("match-form",{team:["New A","New B"],headStart:["50",""],format:"free"});
  assert.deepEqual(game.state().match.teams,["New A","New B"]);
  assert.deepEqual(game.state().match.headStart,[50,0]);
  game.click("go-home"); game.click("setup-match");
  assert.doesNotMatch(game.app.innerHTML,/Private single|New A/);
});

test("setup head starts reject non-integers and out-of-range values without truncating drafts", () => {
  for (const raw of ["-", "1e", "1.5", "-1", "51", "99999999999999999999999999999"]) {
    const game=setupBrowser({view:"setup-match",settings:{language:"en"}});
    game.submit("match-form",{team:["One","Two"],headStart:[raw,""],format:"short"});
    assert.match(game.setupStatus.textContent,/0–50/);
    assert.ok(game.app.innerHTML.includes('value="'+raw+'"'));
    assert.equal(game.state().match,undefined);
  }
  const game=setupBrowser({view:"setup-match",settings:{language:"en"}});
  game.submit("match-form",{team:["One","Two"],headStart:["05"," "],format:"short"});
  assert.deepEqual(game.state().match.headStart,[5,0]);
});

test("the result preview remains reversible and a manual correction survives same-draw scoring", () => {
  const match = tournament.recordRound(tournament.createMatch(["A","B"],"short"),
    {type:"letters",points:[0,0],detail:{tiles:"ΑΕΙΚΛΜΝΟΠ",words:["",""],learning:{language:"el",allowProperNames:false,changes:[]}}});
  const settings = { language:"en", sound:false, numberCount:6, targetMin:11, targetMax:100 };
  const round = {type:"numbers",phase:"answers",settings,numbers:[1,2,3,4,5,6],target:21,
    solution:{steps:[{a:6,op:"*",b:4,result:24},{a:24,op:"-",b:3,result:21}]},
    answers:["6*4-3",""],results:null,recorded:false};
  const game = setupBrowser({view:"match",match,settings,round},{confirm:()=>true});
  game.click("reveal");
  assert.deepEqual(game.state().match.scores,[10,0]);
  game.click("adjust",{team:"0",delta:"-1"});
  assert.deepEqual(game.state().match.scores,[9,0]);
  game.click("next");
  assert.equal(game.state().view,"result");
  assert.match(game.app.innerHTML,/data-action="back-to-match"/);
  game.click("back-to-match");
  assert.equal(game.state().view,"match");
  assert.match(game.app.innerHTML,/data-action="rescore"/);
  game.click("rescore");
  const reopened = game.state();
  assert.equal(reopened.round.phase,"answers");
  assert.deepEqual(reopened.round.answers,round.answers);
  assert.deepEqual(reopened.round.numbers,round.numbers);
  assert.deepEqual(reopened.match.scores,[0,0]);
  assert.deepEqual(reopened.match.adjustments,[-1,0]);
  assert.match(game.app.innerHTML,/Carried deduction: 1/);
  game.click("reveal");
  assert.deepEqual(game.state().match.scores,[9,0]);
  assert.deepEqual(game.state().match.adjustments,[-1,0]);
});

test("carried deductions are explicitly reconciled before a deciding tiebreak", () => {
  const match = tournament.recordRound(tournament.createMatch(["A","B"],"short"),
    {type:"letters",points:[0,0],detail:{tiles:"ΑΕΙΚΛΜΝΟΠ",words:["",""],learning:{language:"el",allowProperNames:false,changes:[]}}});
  const settings = {language:"en",sound:false,numberCount:6,targetMin:11,targetMax:100};
  const round = {type:"numbers",phase:"answers",settings,numbers:[1,2,3,4,5,6],target:21,
    solution:{steps:[{a:6,op:"*",b:4,result:24},{a:24,op:"-",b:3,result:21}]},
    answers:["6*4-3",""],results:null,recorded:false};
  const storage = {value:JSON.stringify({view:"match",match,settings,round})};
  const game = setupBrowser(JSON.parse(storage.value),{storage,autoConfirm:false});
  game.click("reveal");
  game.click("adjust",{team:"0",delta:"-1"});
  game.click("rescore"); game.click("confirm-action");
  game.enterAnswer(0,"");
  game.click("reveal"); // 0–0 visible, A still carries the manual deduction.
  const before = storage.value;
  assert.deepEqual(game.state().match.adjustments,[-1,0]);
  assert.match(game.app.innerHTML,/data-action="next" disabled/);
  game.click("next");
  game.key("Enter");
  assert.equal(storage.value,before);
  game.click("reconcile-deductions");
  assert.match(game.app.innerHTML,/Cancel the carried deductions \(A: 1\)/);
  game.click("close-modal");
  assert.equal(storage.value,before,"declining reconciliation preserves the exact save");
  game.key("Enter");
  assert.equal(storage.value,before);
  game.click("reconcile-deductions"); game.click("confirm-action");
  assert.deepEqual(game.state().match.adjustments,[0,0]);
  assert.deepEqual(game.state().match.scores,[0,0]);
  game.key("Enter");
  assert.equal(game.state().round.phase,"choose");
  const started = game.state();
  const tiebreak = setupBrowser({...started,round:{...round}}, {autoConfirm:false});
  // A manual score edit can break the visible tie while entering an answer.
  tiebreak.click("adjust",{team:"1",delta:"1"});
  assert.match(tiebreak.app.innerHTML,/Restore a tie with score adjustments/);
  tiebreak.click("reveal");
  tiebreak.key("Enter");
  assert.equal(tiebreak.state().round.phase,"answers");
  tiebreak.click("adjust",{team:"1",delta:"-1"});
  tiebreak.key("Enter");
  assert.deepEqual(tiebreak.state().match.scores,[1,0]);
  assert.equal(tournament.winnerOf(tiebreak.state().match),0);
  // Reopening a previously scored one-point tiebreak can also carry debt.
  tiebreak.click("adjust",{team:"0",delta:"-1"});
  tiebreak.click("rescore"); tiebreak.click("confirm-action");
  assert.deepEqual(tiebreak.state().match.adjustments,[-1,0]);
  assert.match(tiebreak.app.innerHTML,/data-action="reveal" disabled/);
  tiebreak.click("reveal"); tiebreak.key("Enter");
  assert.equal(tiebreak.state().round.phase,"answers");
  tiebreak.click("reconcile-deductions"); tiebreak.click("confirm-action");
  tiebreak.key("Enter");
  assert.deepEqual(tiebreak.state().match.scores,[1,0]);
  assert.equal(tournament.winnerOf(tiebreak.state().match),0);
});

test("semantic validator rejects forged format, score, reveal linkage and numeric tiles on import and restore", async () => {
  const prior = { view:"home", settings:{language:"en"} };
  const raw = JSON.stringify(prior);
  const match = tournament.createMatch(["A","B"], "standard");
  const readyLetters = { type:"letters", phase:"reveal", tiles:[..."APPLEORST"],
    settings:{language:"en",letterCount:9,minVowels:3,minConsonants:4}, answers:["APPLE",""],
    results:[{status:"valid",word:"APPLE",length:5},{status:"empty",word:"",length:0}],recorded:true,points:[5,0] };
  const hugeNumbers = { type:"numbers",phase:"answers",numbers:[Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER,1,1],
    settings:{language:"en",numberCount:4,targetMin:10,targetMax:100},target:21,answers:["",""],results:null,recorded:false };
  const scored = tournament.recordRound(match,{type:"letters",points:[5,0]});
  const validLetterSave={view:"match",match:scored,round:readyLetters};
  const validNumberRound={type:"numbers",phase:"answers",numbers:[1,2,3,4,5,6],target:21,
    settings:{language:"en",numberCount:6,targetMin:10,targetMax:100,maxOperations:2},answers:["",""],results:null,recorded:false,
    solution:{steps:[{a:5,op:"*",b:4,result:20},{a:20,op:"+",b:1,result:21}]}};
  const scoredForNumbers=tournament.recordRound(scored,{type:"letters",points:[0,0]});
  const validNumberSave={view:"match",match:scoredForNumbers,round:validNumberRound};
  // Every valid control starts from the same raw file and imports without a repair.
  for (const snapshot of [validLetterSave,validNumberSave,{...validNumberSave,match:{...scoredForNumbers,adjustments:[-5,1],scores:[0,1]}}]) {
    const restored=setupBrowser(snapshot);
    assert.equal(restored.notice.hidden,true);
    const game=setupBrowser(prior,{confirm:()=>true});
    game.click("open-data");
    await game.importFile(JSON.stringify(snapshot));
    assert.equal(game.reloads(),1);
    assert.equal(setupBrowser(game.state()).notice.hidden,true);
  }
  const forged = [
    {view:"result",match:{...match,rounds:[],scores:[5,0]}},
    {view:"match",match:{...match,rounds:["numbers","numbers","numbers"]},round:null},
    {view:"match",match:{...match,scores:[5,0]},round:{type:"letters",phase:"pick",tiles:[],answers:["",""]}},
    {view:"match",match,round:readyLetters},
    {view:"match",match:tournament.createMatch(["A","B"],"free"),round:hugeNumbers},
    {...validLetterSave,round:{...readyLetters,tiles:[..."APPLEOXXT"]}},
    {...validLetterSave,round:{...readyLetters,settings:{...readyLetters.settings,minVowels:4}}},
    {...validLetterSave,round:{...readyLetters,settings:{language:"en",minVowels:6}}},
    {...validLetterSave,round:{...readyLetters,points:[6,0]}},
    {...validLetterSave,match:{...scored,history:[{type:"numbers",points:[5,0]}]}},
    {...validLetterSave,match:{...scored,adjustments:null}},
    {...validLetterSave,match:{...scored,headStart:null}},
    {...validLetterSave,match:{...scored,adjustments:[1,0]}},
    {...validNumberSave,match},
    {...validNumberSave,round:{...validNumberRound,numbers:[1,1,1,4,5,6]}},
    {...validNumberSave,round:{...validNumberRound,settings:{...validNumberRound.settings,maxOperations:1}}},
    {...validNumberSave,round:{...validNumberRound,settings:{...validNumberRound.settings,targetMin:22}}},
    {...validNumberSave,round:{...validNumberRound,phase:"running",endsAt:Date.now()+3600000}},
    {...validNumberSave,acceptedNamesEn:[false]},

  ];
  for (const bad of forged) {
    const storage={value:raw};
    const game=setupBrowser(prior,{storage,confirm:()=>true});
    game.click("open-data");
    await game.importFile(JSON.stringify(bad));
    assert.equal(storage.value,raw,JSON.stringify(bad));
    assert.equal(game.reloads(),0);
    const badRaw=JSON.stringify(bad), badStorage={value:badRaw};
    assert.match(setupBrowser(bad,{storage:badStorage}).app.innerHTML,/data-action="recover-save"/);
    assert.equal(badStorage.value,badRaw);
  }
});

test("explicit recovery preserves original overbound data and saves only compatible fields", () => {
  const snapshot={view:"home",settings:{language:"en",title:"X".repeat(257),titleIsCustom:true},
    acceptedNamesEn:["X".repeat(65),"XON"],acceptedWords:[false,"ΜΕΛΙ"]};
  const raw=JSON.stringify(snapshot),storage={value:raw};
  const game=setupBrowser(snapshot,{storage,confirm:()=>true});
  assert.equal(game.notice.hidden,false);
  game.click("recover-save");
  assert.ok(Object.values(storage.backups).includes(raw));
  assert.equal(game.state().settings.title,"Letters & Numbers");
  assert.deepEqual(game.state().acceptedNamesEn,["XON"]);
  assert.deepEqual(game.state().acceptedWords,["ΜΕΛΙ"]);
  assert.equal(setupBrowser(game.state()).notice.hidden,true);
});


test("save validation bounds unrecognised data without imposing arbitrary long-game limits", async () => {
  const prior={view:"home",settings:{language:"en"}};
  const match=tournament.createMatch(["A","B"],"free");
  const rejected=[{...prior,unused:"extra field"},
    {...prior,unused:"x".repeat(1_000_000)},
    {...prior,match:{...match,unused:"x".repeat(1_000_000)}},
    {...prior,match:{...match,["x".repeat(1_000_000)]:true}}];
  for(const snapshot of rejected) {
    const storage={value:JSON.stringify(prior)};
    const game=setupBrowser(prior,{storage,confirm:()=>true});
    game.click("open-data");await game.importFile(JSON.stringify(snapshot));
    assert.equal(game.reloads(),0);
    assert.equal(storage.value,JSON.stringify(prior));
    const raw=JSON.stringify(snapshot), original={value:raw};
    assert.match(setupBrowser(snapshot,{storage:original}).app.innerHTML,/data-action="recover-save"/);
    assert.equal(original.value,raw);
  }
  const wrapped=setupBrowser(prior,{confirm:()=>true});
  wrapped.click("open-data");
  await wrapped.importFile(JSON.stringify({format:"letters-numbers-game",version:1,state:prior,unexpected:true}));
  assert.equal(wrapped.reloads(),0);
  const history=Array.from({length:5000},()=>({type:"letters",points:[0,0]}));
  const sustained={...prior,match:{...match,history}};
  const game=setupBrowser(prior,{confirm:()=>true});
  game.click("open-data");await game.importFile(JSON.stringify(sustained));
  assert.equal(game.reloads(),1,"coherent long practice history remains importable within resource bounds");
  assert.equal(setupBrowser(game.state()).notice.hidden,true);
});


test("unreleased saves with missing ruling or deadline require explicit recovery", async () => {
  const prior={view:"home",settings:{language:"en"}};
  const game=setupBrowser(judgeRound(["XON",""]));
  game.click("check");
  assert.equal(game.state().round.results[0].status,"dictionary");
  game.click("reveal");
  assert.equal(game.state().round.phase,"answers","live scoring also requires the ruling");
  game.click("override",{team:"0",value:"reject"});
  game.click("reveal");
  const scored=game.state();
  assert.equal(setupBrowser(scored).notice.hidden,true);
  const noRuling={...scored,round:{...scored.round,overrides:[null,null]}};
  const nameRound=judgeRound(["CHILE",""]);
  nameRound.round.tiles=[..."CHILEONABX"];
  nameRound.round.settings={...nameRound.round.settings,letterCount:10};
  const nameGame=setupBrowser(nameRound);
  nameGame.click("check");
  assert.equal(nameGame.state().round.results[0].status,"proper-name");
  nameGame.click("override",{team:"0",value:"reject"});nameGame.click("reveal");
  const nameScored=nameGame.state();
  assert.equal(setupBrowser(nameScored).notice.hidden,true);
  const noNameRuling={...nameScored,round:{...nameScored.round,overrides:[null,null]}};
  const noDeadline=judgeRound(["",""]);
  noDeadline.view="home";
  noDeadline.round.phase="running";
  const validDeadline={...noDeadline,round:{...noDeadline.round,endsAt:Date.now()+10000}};
  assert.equal(setupBrowser(validDeadline).notice.hidden,true);
  for(const snapshot of [noRuling,noNameRuling,noDeadline]) {
    const raw=JSON.stringify(snapshot),storage={value:raw};
    const restored=setupBrowser(snapshot,{storage});
    assert.match(restored.app.innerHTML,/data-action="recover-save"/);
    assert.equal(storage.value,raw);
    const importer=setupBrowser(prior,{confirm:()=>true});
    importer.click("open-data");await importer.importFile(raw);
    assert.equal(importer.reloads(),0);
    assert.deepEqual(importer.state(),prior);
  }
});

test("independent pointer gestures are not blocked by a stale phase click count", () => {
  const at=(x,y,timeStamp,detail)=>({pointer:{clientX:x,clientY:y,timeStamp,detail}});
  for(const [x,y,t,detail] of [[400,100,150,2],[100,100,2000,2]]) {
    const game=setupBrowser(judgeRound(["", ""]));
    game.click("reveal",{},at(100,100,100,1));
    assert.equal(game.state().round.phase,"reveal");
    game.click("next-letters",{},at(x,y,t,detail));
    assert.equal(game.state().round.phase,"pick","a distinct or stale gesture advances immediately");
  }
  for(const [t,detail] of [[300,1],[700,2]]) {
    const game=setupBrowser(judgeRound(["", ""]));
    game.click("reveal",{},at(100,100,100,1));
    const before=game.state();
    game.click("next-letters",{},at(104,100,t,detail));
    assert.deepEqual(game.state(),before,"a nearby gesture still leaves the reveal intact");
    game.click("next-letters",{},at(400,100,t+10,1));
    assert.equal(game.state().round.phase,"pick");
  }
});

test("the vacated phase button protects a continuous pointer burst, including overlapping rapid controls", () => {
  const box = {left:20,right:180,top:80,bottom:120};
  const at=(x,y,timeStamp,detail=1)=>({pointer:{clientX:x,clientY:y,timeStamp,detail,bounds:box}});
  for(const [x,y] of [[109,100],[115,100],[165,110],[185,100]]) {
    const game=setupBrowser(judgeRound(["",""]));
    game.click("reveal",{},at(100,100,100));
    const revealed=game.state();
    game.click("next-letters",{},at(x,y,280));
    assert.deepEqual(game.state(),revealed,"a click inside the former control or its edge slop must not leave the reveal");
  }

  const game=setupBrowser(judgeRound(["",""]));
  game.click("reveal",{},at(100,100,100));
  const revealed=game.state();
  // A button replacement can reset detail to 1 after every click. Protect
  // the entire ongoing burst, not only the first second.
  for(const time of [400,700,1000,1300,1600]) {
    game.click("next-letters",{},at(100,100,time));
    assert.deepEqual(game.state(),revealed);
  }
  game.click("adjust",{team:"0",delta:"1"},at(115,100,1900));
  assert.deepEqual(game.state(),revealed,"a replacement rapid control must not receive the old phase gesture");
  // A genuinely separate click elsewhere remains immediate despite its count.
  game.click("adjust",{team:"0",delta:"1"},at(400,100,1910,2));
  game.click("adjust",{team:"0",delta:"1"},at(400,100,1920,3));
  assert.equal(game.state().match.scores[0],revealed.match.scores[0]+2);
  // A quiet interval permits intentionally clicking the replacement itself.
  const resumed=setupBrowser(judgeRound(["",""]));
  resumed.click("reveal",{},at(100,100,100));
  resumed.click("next-letters",{},at(115,100,280));
  assert.equal(resumed.state().round.phase,"reveal");
  resumed.click("next-letters",{},at(115,100,780));
  assert.equal(resumed.state().round.phase,"pick");
  // Keyboard/assistive activation is never throttled.
  const accessible=setupBrowser(judgeRound(["",""]));
  accessible.click("reveal",{},at(100,100,100));
  accessible.click("next-letters");
  assert.equal(accessible.state().round.phase,"pick");
});

test("ordinary modal navigation does not throttle a distinct nearby close", () => {
  const box={left:20,right:180,top:80,bottom:120};
  const at=(x,timeStamp)=>({pointer:{clientX:x,clientY:100,timeStamp,detail:1,bounds:box}});
  const game=setupBrowser(judgeRound(["",""]));
  game.click("open-data",{},at(100,100));
  assert.match(game.app.innerHTML,/data-action="close-modal"/);
  game.click("close-modal",{},at(120,200));
  assert.doesNotMatch(game.app.innerHTML,/data-action="close-modal"/);
});

test("keyboard Escape cancels a pointer-opened timer prompt and permits an immediate pointer retry", () => {
  const snapshot=judgeRound(["",""]);
  snapshot.round.phase="running";
  snapshot.round.endsAt=Date.now()+10000;
  const game=setupBrowser(snapshot,{autoConfirm:false});
  const at=(timeStamp)=>({pointer:{clientX:100,clientY:100,timeStamp,detail:1}});
  game.click("end-timer",{},at(100));
  assert.match(game.app.innerHTML,/id="confirm-question"/);
  game.key("Escape");
  assert.doesNotMatch(game.app.innerHTML,/id="confirm-question"/);
  assert.equal(game.state().round.phase,"running");
  game.click("end-timer",{},at(200));
  assert.match(game.app.innerHTML,/id="confirm-question"/);
  assert.equal(game.state().round.phase,"running");
});

test("malformed running draw with future deadline retains settings and learned words in explicit recovery", () => {
  for(const type of ["letters","numbers"]) {
    const snapshot=judgeRound(["", ""]);
    snapshot.settings={...snapshot.settings,title:"Classroom saved title",titleIsCustom:true};
    snapshot.acceptedWordsEn=["XON",42];
    snapshot.acceptedNamesEl=["ΠΑΤΡΑ"];
    snapshot.round={type,phase:"running",endsAt:Date.now()+3600000,answers:["", ""]};
    const raw=JSON.stringify(snapshot),storage={value:raw};
    const game=setupBrowser(snapshot,{storage,confirm:()=>true});
    assert.match(game.notice.textContent,/cannot be restored safely/);
    assert.doesNotMatch(game.app.innerHTML,/data-action="start-timer"/);
    assert.equal(storage.value,raw);
    game.click("recover-save");
    assert.ok(Object.values(storage.backups).includes(raw));
    assert.equal(game.state().settings.language,"en");
    assert.equal(game.state().settings.title,"Classroom saved title");
    assert.deepEqual(game.state().acceptedWordsEn,["XON"]);
    assert.deepEqual(game.state().acceptedNamesEl,["ΠΑΤΡΑ"]);
    assert.equal(game.state().round,null);
    assert.equal(setupBrowser(game.state()).notice.hidden,true);
  }
});

test("running import rechecks its deadline at confirmation and immediately before replacement", async () => {
  const original=JSON.stringify({view:"home",settings:{language:"en"},acceptedWordsEn:["XON"]});
  const incoming=judgeRound(["", ""]);
  incoming.round.phase="running";
  const now=Date.now(); incoming.round.endsAt=now+10000;
  const raw=JSON.stringify(incoming);
  for(const stage of ["confirmation","backup","unchanged"]) {
    let time=now;
    const storage={value:original};
    const game=setupBrowser(JSON.parse(original),{storage,clockNow:()=>time,autoConfirm:false});
    game.click("open-data");await game.importFile(raw);
    assert.match(game.app.innerHTML,/id="confirm-question"/);
    assert.equal(storage.value,original);
    if(stage==="confirmation") time-=3600000;
    if(stage==="backup") storage.afterBackup=()=>{time-=3600000;};
    game.click("confirm-action");
    if(stage==="unchanged") {
      assert.equal(storage.value,raw);
      assert.equal(game.reloads(),1);
      assert.ok(Object.values(storage.backups).includes(original));
    } else {
      assert.equal(storage.value,original);
      assert.equal(game.reloads(),0);
      assert.match(game.app.innerHTML,/deadline|clock/i);
      if(stage==="confirmation") assert.equal(Object.keys(storage.backups||{}).length,0);
    }
  }
});

test("clock rollback recovers an otherwise coherent match without guessing the timer", async () => {
  const snapshot=judgeRound(["", ""]);
  snapshot.match=tournament.recordRound(snapshot.match,{type:"letters",points:[4,2]});
  snapshot.round.phase="running";
  snapshot.round.endsAt=Date.now()+3600000;
  const raw=JSON.stringify(snapshot), storage={value:raw};
  const game=setupBrowser(snapshot,{storage,autoConfirm:false});
  assert.match(game.notice.textContent,/clock|deadline/i);
  assert.match(game.app.innerHTML,/data-action="start-timer"/);
  assert.equal(storage.value,raw);
  game.click("start-timer");
  assert.equal(storage.value,raw);
  game.click("recover-save");game.click("close-modal");
  assert.equal(storage.value,raw);
  game.click("recover-save");game.click("confirm-action");
  assert.ok(Object.values(storage.backups).includes(raw));
  assert.deepEqual(game.state().match,snapshot.match);
  assert.deepEqual(game.state().round.tiles,snapshot.round.tiles);
  assert.equal(game.state().round.phase,"ready");
  assert.equal(game.state().round.endsAt,undefined);
  assert.equal(setupBrowser(game.state()).notice.hidden,true);
  const failedStorage={value:raw,backupError:new Error("quota")};
  const failed=setupBrowser(snapshot,{storage:failedStorage,confirm:()=>true});
  failed.click("recover-save");
  assert.equal(failedStorage.value,raw);
  assert.match(failed.notice.textContent,/backup.*failed/i);
  assert.match(failed.app.innerHTML,/data-action="start-timer" disabled/);
  const bad={...snapshot,round:{...snapshot.round,answers:["XON",""]}};
  const badGame=setupBrowser(bad);
  assert.doesNotMatch(badGame.app.innerHTML,/data-action="start-timer"/);
  const prior={view:"home",settings:{language:"en"}};
  const importer=setupBrowser(prior,{confirm:()=>true});
  importer.click("open-data");await importer.importFile(raw);
  assert.equal(importer.reloads(),0);
  assert.deepEqual(importer.state(),prior);
});

test("recovery from a malformed snapshot without title uses a safe default", () => {
  const snapshot={view:"match",match:{teams:{}},settings:{language:"en"}};
  const raw=JSON.stringify(snapshot),storage={value:raw};
  const game=setupBrowser(snapshot,{storage,confirm:()=>true});
  game.click("recover-save");
  assert.ok(Object.values(storage.backups).includes(raw));
  assert.equal(typeof game.state().settings.title,"string");
  assert.equal(setupBrowser(game.state()).notice.hidden,true);
});

function savedFreeRound(round) {
  return {
    view: "match",
    settings: { language: "en", sound: false },
    match: tournament.createMatch(["Blue", "Orange"], "free"),
    round: { answers: ["", ""], ...round },
  };
}

const beforeNumberDraw = { type: "numbers", phase: "choose", numbers: [], target: null };
const savedBracket = tournament.createBracket(["Blue", "Orange"]);

test("save boundary restores a missing solution without changing the saved draw or score", async () => {
  const state = savedFreeRound({ type: "numbers", phase: "ready", numbers: [1, 2, 25, 100], target: 125 });
  const storage = { value: JSON.stringify({ view: "home" }) };
  const game = setupBrowser(null, { storage, confirm: () => true });
  game.click("open-data");
  await game.importFile(JSON.stringify(state));
  assert.equal(game.reloads(), 1);
  assert.deepEqual(game.state(), state, "import preserves the selected snapshot before play resumes");
  const resumed = setupBrowser(null, { storage, confirm: () => true });
  resumed.click("start-timer");
  resumed.click("end-timer");
  resumed.enterAnswer(0, "100 + 25");
  resumed.click("reveal");
  assert.deepEqual(resumed.state().match.scores, [10, 0]);
  assert.deepEqual(resumed.state().round.numbers, state.round.numbers);
  assert.match(resumed.app.innerHTML, /100 \+ 25 = 125/);
  const reloaded = setupBrowser(null, { storage });
  assert.equal(reloaded.notice.hidden, true);
  assert.match(reloaded.app.innerHTML, /100 \+ 25 = 125/);
});

for (const [label, state] of [
  ["numbers with non-iterable letter tiles", savedFreeRound({ ...beforeNumberDraw, tiles: {} })],
  ["inferred count of two numbers", savedFreeRound({
    type: "numbers", phase: "ready", numbers: [25, 100], target: 125,
  })],
  ["inferred count of seven numbers", savedFreeRound({
    type: "numbers", phase: "ready", numbers: [1, 2, 3, 4, 5, 25, 100], target: 125,
  })],
  ["inferred count of five letters", savedFreeRound({ type: "letters", phase: "ready", tiles: [..."ΣΠΙΤΙ"] })],
  ["inferred count of eleven letters", savedFreeRound({ type: "letters", phase: "ready", tiles: [..."ΕΛΕΥΘΕΡΙΑΣΑ"] })],
  ["array as match format", {
    ...savedFreeRound(beforeNumberDraw), match: { ...tournament.createMatch(["Blue", "Orange"], "free"), format: ["free"] },
  }],
  ["array as bracket match format", { view: "bracket", bracket: { ...savedBracket, matchFormat: ["short"] } }],
  ["free play as bracket final", { view: "bracket", bracket: { ...savedBracket, finalFormat: ["free"] } }],
  ["object as setup match format", { view: "home", setupMatchFormat: { toString: null } }],
  ["free play as setup final", { view: "home", setupFinalFormat: "free" }],
  ["invalid setup draw", { view: "home", setupBracketDraw: ["random"] }],
]) {
  test("save boundary rejects import before replacement - " + label, async () => {
    const original = JSON.stringify({ view: "home", settings: { language: "en", title: "Keep me" } });
    const storage = { value: original };
    const game = setupBrowser(null, { storage, confirm: () => true });
    game.click("open-data");
    await game.importFile(JSON.stringify({ format: "letters-numbers-game", version: 1, state }));
    assert.equal(game.reloads(), 0, "an invalid import must not trigger replacement and reload");
    assert.equal(storage.value, original);
    assert.equal(storage.backups, undefined);
    assert.match(game.app.innerHTML, /Invalid game file/);
  });

  test("save boundary preserves local bytes and offers recovery - " + label, () => {
    const raw = JSON.stringify(state);
    const storage = { value: raw };
    const game = setupBrowser(null, { storage });
    assert.ok(game.app.innerHTML.includes('data-action="recover-save"'), "recovery must be available");
    game.click("setup-match");
    assert.equal(storage.value, raw);
  });
}

for (const [label, round] of [
  ["numbers before draw", beforeNumberDraw],
  ["inferred count of four numbers", { type: "numbers", phase: "ready", numbers: [1, 2, 25, 100], target: 125 }],
  ["inferred count of six numbers", { type: "numbers", phase: "ready", numbers: [1, 2, 3, 4, 25, 100], target: 125 }],
  ["inferred count of six letters", { type: "letters", phase: "ready", tiles: [..."ΝΗΔΕΣΟ"] }],
  ["inferred count of ten letters", { type: "letters", phase: "ready", tiles: [..."ΕΛΕΥΘΕΡΙΑΣ"] }],
]) {
  test("save boundary accepts a compatible legacy round through two reloads - " + label, async () => {
    const original = JSON.stringify({ view: "home", settings: { language: "en" } });
    const storage = { value: original };
    const game = setupBrowser(null, { storage, confirm: () => true });
    game.click("open-data");
    await game.importFile(JSON.stringify(savedFreeRound(round)));
    assert.equal(game.reloads(), 1);
    assert.ok(Object.values(storage.backups).includes(original));
    const first = setupBrowser(null, { storage });
    assert.equal(first.notice.hidden, true);
    first.click("go-home");
    const second = setupBrowser(null, { storage });
    assert.equal(second.notice.hidden, true);
    second.click("resume-match");
    assert.equal(second.state().view, "match");
    const resumed = second.state().round;
    assert.equal(resumed.phase, round.phase);
    assert.equal(resumed.target, round.target);
    assert.deepEqual(resumed.numbers ?? resumed.tiles, round.numbers ?? round.tiles);
    if (round.phase === "ready") {
      if (round.type === "letters") assert.equal(resumed.settings.letterCount, round.tiles.length);
      else assert.equal(resumed.settings.numberCount, round.numbers.length);
    }
  });
}
