"use strict";
// Real offline entry point. No packages, actual user profile, or live HTTP game service.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const T = require("../../src/tournament.js");
const root = process.env.LNG_GAME_ROOT ? path.resolve(process.env.LNG_GAME_ROOT) : path.resolve(__dirname, "../..");
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "lng-browser-"));
const browser = spawn(process.env.LNG_CHROME_BIN || "google-chrome", [
  "--headless=new", "--disable-gpu", "--mute-audio", "--no-first-run",
  "--no-default-browser-check", "--disable-background-networking", "--disable-component-update",
  "--disable-sync", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0",
  "--user-data-dir=" + profile,
  ...(process.env.LNG_CHROME_NO_SANDBOX === "1" ? ["--no-sandbox"] : []),
  "about:blank",
], { stdio: "ignore", detached: true });
let ws, id = 0, launchError;
const pending = new Map(), exceptions = [], requests = [];
browser.on("error", (e) => { launchError = e; });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(fn, description, ms = 10000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (launchError) throw launchError;
    const value = await fn();
    if (value) return value;
    await sleep(50);
  }
  throw Error("Timed out: " + description);
}
function command(method, params = {}) {
  const current = ++id;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { pending.delete(current); reject(Error("CDP timeout: " + method)); }, 10000);
    pending.set(current, { resolve, reject, timeout });
    ws.send(JSON.stringify({ id: current, method, params }));
  });
}
async function evaluate(expression) {
  const response = await command("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  assert.ok(!response.exceptionDetails, response.exceptionDetails?.exception?.description || response.exceptionDetails?.text);
  return response.result.value;
}
async function ready(previous = null) {
  await until(() => evaluate(`performance.timeOrigin !== ${JSON.stringify(previous)} && !!window.LNG &&
    !!document.querySelector('[data-action]') &&
    !document.querySelector('[data-dictionary-status="loading"]')`).catch(() => false), "offline game load");
}
function read() { return evaluate("JSON.parse(localStorage.getItem('lng-state-v1'))"); }
async function click(selector, trusted = false) {
  await until(() => evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});return Boolean(e && !e.disabled && !e.closest('[hidden]'));})()`), "enabled control " + selector);
  if (trusted) {
    const position = await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});
      if(!e||e.disabled||e.closest('[hidden]'))throw Error("Unavailable control"); e.scrollIntoView({block:"center"});
      const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    for (const type of ["mousePressed", "mouseReleased"])
      await command("Input.dispatchMouseEvent", { type, ...position, button: "left", clickCount: 1 });
  } else {
    await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});
      if(!e||e.disabled||e.closest('[hidden]'))throw Error("Unavailable control");e.click();return true;})()`);
  }
}
async function reload() {
  const before = await evaluate("performance.timeOrigin");
  await command("Page.reload", { ignoreCache: true });
  await ready(before);
}
async function seed(snapshot) {
  await evaluate(`localStorage.setItem("lng-state-v1",${JSON.stringify(JSON.stringify(snapshot))})`);
  await reload();
}
async function settings(values) {
  await click('[data-action="open-settings"]');
  await evaluate(`(()=>{const f=document.querySelector("#settings-form");
    for(const [k,v] of Object.entries(${JSON.stringify(values)})){
      const e=f.elements.namedItem(k);if(e.type==="checkbox")e.checked=v;else e.value=String(v);
      e.dispatchEvent(new Event("input",{bubbles:true}));
    }f.requestSubmit();return true;})()`);
}
async function enterAnswer(team, answer) {
  await until(() => evaluate(`!!document.querySelector('[data-answer="${team}"]')`), "answer field");
  await evaluate(`(()=>{const e=document.querySelector('[data-answer="${team}"]');
    e.value=${JSON.stringify(answer)};e.dispatchEvent(new Event("input",{bubbles:true}));return true;})()`);
}
async function geometry() {
  return evaluate(`(()=>{const m=document.querySelector(".modal"),f=document.querySelector(".footer"),
    save=document.querySelector("#settings-form button[type=submit]");
    return {w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,
      vw:innerWidth,vh:innerHeight,footer:f?.getBoundingClientRect().bottom,
      modalHeight:m?.clientHeight,modalScroll:m?.scrollHeight,saveBottom:save?.getBoundingClientRect().bottom};})()`);
}
function assertFit(g, label) {
  assert.ok(g.w <= g.vw + 1 && g.h <= g.vh + 1, label + ": " + JSON.stringify(g));
  if (g.footer !== undefined) assert.ok(g.footer <= g.vh + 1, label + ": footer");
  if (g.saveBottom !== undefined) assert.ok(g.modalScroll <= g.modalHeight + 1 && g.saveBottom <= g.vh,
    label + ": settings scroll");
}

async function openOfflineGame() {
  const port = await until(() => {
    try { return fs.readFileSync(path.join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]; }
    catch { return false; }
  }, "Chrome debugger");
  const response = await fetch("http://127.0.0.1:" + port + "/json/list");
  const tabs = await response.json();
  ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      clearTimeout(entry.timeout);
      if (message.error) entry.reject(Error(message.error.message)); else entry.resolve(message.result);
    } else if (message.method === "Runtime.exceptionThrown") {
      exceptions.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    } else if (message.method === "Network.requestWillBeSent") requests.push(message.params.request.url);
    else if (message.method === "Page.javascriptDialogOpening") {
      exceptions.push("Unexpected browser dialog: " + message.params.message);
      command("Page.handleJavaScriptDialog", { accept: false }).catch((e) => exceptions.push(e.message));
    }
  });
  await command("Page.enable");
  await command("Runtime.enable");
  await command("Network.enable");
  await command("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await command("Emulation.setDeviceMetricsOverride", { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  // Inspect the existing audio graph state and scheduled cue count, not sound output.
  await command("Page.addScriptToEvaluateOnNewDocument", { source: `(()=>{
    const Original=window.AudioContext; window.__audioContexts=[]; window.__cueStarts=0; window.__cueFrequencies=[];
    if(!Original)return;
    const originalCreate=Original.prototype.createOscillator;
    Original.prototype.createOscillator=function(...args){
      const o=originalCreate.apply(this,args);const start=o.start;
      o.start=function(...args){window.__cueStarts++;window.__cueFrequencies.push(this.frequency.value);return start.apply(this,args)};return o;
    };
    window.AudioContext=new Proxy(Original,{construct(Target,args){const a=new Target(...args);window.__audioContexts.push(a);return a}});
  })()` });
  const version = await command("Browser.getVersion");
  console.log("Browser:", version.product, "Node:", process.version);
  await command("Page.navigate", { url: pathToFileURL(path.join(root, "index.html")).href });
  await ready();
}

async function checkLazyDictionaries() {
  assert.deepEqual(await evaluate('[typeof LNG.wordsEl, typeof LNG.wordsEn]'), ["undefined", "undefined"]);
  const match = T.createMatch(["A", "B"], "free");
  const history = {
    acceptedWords: ["ΔΟΚΙΜΗ"], acceptedWordsEn: ["ZTEST"],
    acceptedNamesEl: ["ΝΕΟΝ"], acceptedNamesEn: ["ZNAME"],
  };
  await seed({ ...history, view: "match", match, settings: { language: "en", sound: false },
    round: { type: "numbers", phase: "choose", numbers: [], target: null, answers: ["", ""] } });
  await click('[data-action="adjust"][data-team="0"][data-delta="1"]');
  assert.deepEqual(await evaluate('[typeof LNG.wordsEl, typeof LNG.wordsEn]'), ["undefined", "undefined"]);
  for (const [key, words] of Object.entries(history)) assert.deepEqual((await read())[key], words);
  // Restore an English ready round with the UI set to Greek. Block its
  // local main dictionary, verify the round cannot start, and retry in place.
  await command("Network.setBlockedURLs", { urls: ["*data/words-en.js"] });
  await seed({ ...history, view: "match", match, settings: { language: "el", sound: false },
    round: { type: "letters", phase: "ready", tiles: [..."APPLEORST"], answers: ["", ""],
      settings: { language: "en", secondsLetters: 45, letterCount: 9,minVowels:3 }, recorded: false } });
  await until(() => evaluate('!!document.querySelector("[data-action=retry-dictionary]")'), "missing dictionary");
  assert.equal(await evaluate('!!document.querySelector("[data-action=start-timer]")'), false);
  await evaluate('document.body.dispatchEvent(new KeyboardEvent("keydown",{key:" ",code:"Space",bubbles:true}))');
  assert.equal((await read()).round.phase, "ready");
  // A restored answer with stale precomputed validity must not score while
  // its dictionary is unavailable. After retry revalidate the actual answer.
  await seed({ ...history, view: "match", match, settings: { language: "el", sound: false },
    round: { type: "letters", phase: "answers", tiles: [..."APPLEORST"], answers: ["APPLE", ""],
      settings: { language: "en", secondsLetters: 45, letterCount: 9,minVowels:3 }, recorded: false,
      results: [{ status: "letters", word: "APPLE", length: 5 }, null], overrides: [null, null] } });
  assert.equal(await evaluate('!!document.querySelector("[data-action=reveal]")'), false);
  await evaluate('document.body.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",code:"Enter",bubbles:true}))');
  assert.equal((await read()).match.history.length, 0);
  await command("Network.setBlockedURLs", { urls: [] });
  await click('[data-action="retry-dictionary"]');
  await until(() => evaluate('!!document.querySelector("[data-action=check]")'), "dictionary retry");
  assert.deepEqual(await evaluate('[typeof LNG.wordsEl, typeof LNG.wordsEn]'), ["undefined", "string"]);
  assert.equal((await read()).round.settings.language, "en");
  await click('[data-action="reveal"]');
  assert.deepEqual((await read()).round.points, [5, 0]);
  for (const [key, words] of Object.entries(history)) assert.deepEqual((await read())[key], words);

  // History may refer to a different language than the active numbers round.
  // Requesting undo loads it without mutating score or remembered words;
  // only the subsequent confirmed undo reverses that specific learning.
  const prior = T.recordRound(match, { type: "letters", points: [3,0], detail: {
    tiles: "XONIENABC", words: ["XON", ""],
    learning: { language: "en", allowProperNames: false, changes: [{ word: "XON", added: true }] },
  } });
  await seed({ ...history, acceptedWordsEn: ["ZTEST", "XON"], view: "match", match: prior,
    settings: { language: "el", sound: false },
    round: { type: "numbers", phase: "choose", numbers: [], target: null, answers: ["", ""] } });
  assert.deepEqual(await evaluate('[typeof LNG.wordsEl, typeof LNG.wordsEn]'), ["undefined", "undefined"]);
  await click('[data-action="undo"]');
  await until(() => evaluate('typeof LNG.wordsEn === "string" && !document.querySelector("[data-dictionary-status=loading]")'), "historical dictionary");
  assert.deepEqual((await read()).match.scores, [3,0]);
  assert.deepEqual((await read()).acceptedWordsEn, ["ZTEST", "XON"]);
  await click('[data-action="undo"]');
  await click('[data-action="confirm-action"]');
  await until(async () => (await read()).match.history.length === 0, "confirmed historical undo");
  assert.deepEqual((await read()).acceptedWordsEn, ["ZTEST"]);
  assert.deepEqual((await read()).acceptedWords, history.acceptedWords);
  await evaluate('localStorage.removeItem("lng-state-v1")');
  await reload();
  console.log("PASS lazy language load, numbers-only state, frozen language and retry");
}

async function checkRunningUndoRetry() {
  const prior = T.recordRound(T.createMatch(["A","B"], "free"), { type: "letters", points: [3,0], detail: {
    tiles: "XONIENABC", words: ["XON", ""],
    learning: { language: "en", allowProperNames: false, changes: [{ word: "XON", added: true }] },
  } });
  await command("Network.setBlockedURLs", { urls: ["*data/words-en.js"] });
  await seed({ acceptedWordsEn:["XON"], view:"match", match:prior, settings:{language:"en",sound:false},
    round:{type:"letters",phase:"running",tiles:[..."APPLEORST"],answers:["",""],recorded:false,
      endsAt:Date.now()+120000,settings:{language:"en",letterCount:9,minVowels:3,secondsLetters:120}} });
  await click('[data-action="undo"]');
  await until(() => evaluate('!!document.querySelector("[data-action=retry-dictionary]")'), "historical dictionary failure while active timer runs", 3000);
  assert.equal((await read()).round.phase,"running");
  assert.deepEqual((await read()).match.scores,[3,0]);
  const deadline=(await read()).round.endsAt;
  await command("Network.setBlockedURLs", { urls: [] });
  await click('[data-action="retry-dictionary"]');
  await until(() => evaluate('typeof LNG.wordsEn==="string" && !document.querySelector("[data-dictionary-status=loading]")'), "historical reload");
  assert.equal((await read()).round.endsAt,deadline);
  await click('[data-action="undo"]');
  await click('[data-action="confirm-action"]');
  assert.equal((await read()).match.history.length,0);
  assert.deepEqual((await read()).acceptedWordsEn,[]);
  console.log("PASS running same-language historical undo exposes dictionary retry without changing timer or score");
}

async function checkLateLanguageLoad() {
  // Hold the English script insertions in the test page, not the application,
  // then change the unstarted round to Greek before releasing them.
  await evaluate(`(()=>{
    const append = document.head.appendChild.bind(document.head);
    const held = [];
    document.head.appendChild = (node) => {
      if (/data\\/(?:words|proper-names|projector-words)-en\\.js$/.test(node.src)) {
        held.push(node); return node;
      }
      return append(node);
    };
    window.releaseEnglishScripts = () => { for (const node of held.splice(0)) append(node); };
    window.heldEnglishScripts = () => held.length;
  })()`);
  await settings({ language: "en", sound: false });
  await click('[data-action="free-play"]');
  await click('[data-action="next-letters"]');
  await until(() => evaluate('heldEnglishScripts() === 3'), "held English assets");
  await click('[data-action="go-home"]');
  await settings({ language: "el" });
  await click('[data-action="resume-match"]');
  await until(() => evaluate('typeof LNG.wordsEl === "string" && !document.querySelector("[data-dictionary-status=loading]")'), "Greek dictionary");
  assert.equal(await evaluate('typeof LNG.wordsEn'), "undefined");
  await evaluate('releaseEnglishScripts()');
  await until(() => evaluate('typeof LNG.wordsEn === "string" && typeof LNG.properNamesEn === "string" && !!LNG.projectorWordsEn'), "late English publication");
  // The late load did not change the active language, pick or score.
  await click('[data-action="vowel"]');
  const current = await read();
  assert.equal(current.round.settings.language, "el");
  assert.match(current.round.tiles[0], /^[Α-Ω]$/);
  assert.equal(current.match.history.length, 0);
  await evaluate('localStorage.removeItem("lng-state-v1")');
  await reload();
  console.log("PASS stale language completion leaves active draw unchanged");
}

async function checkFreePlay() {
  await settings({ language: "en", sound: false, secondsLetters: 45, secondsNumbers: 30, allowProperNames: true, classroomFilter: true });
  let state = await read();
  assert.equal(state.settings.secondsLetters, 45);
  assert.equal(state.settings.secondsNumbers, 30);
  await click('[data-action="free-play"]');
  await click('[data-action="next-letters"]');
  await click('[data-action="vowel"]');
  const partial = await read();
  assert.equal(partial.round.phase,"pick");
  assert.equal(partial.round.tiles.length,1);
  await reload();
  assert.equal(await evaluate('!!document.querySelector("[data-action=recover-save]")'),false);
  assert.equal((await read()).round.phase,"pick");
  assert.deepEqual((await read()).round.tiles,partial.round.tiles);
  for (let i = 1; i < 9; i++) await click('[data-action="' + (i < 4 ? "vowel" : "consonant") + '"]');
  const start = Date.now();
  await click('[data-action="start-timer"]', true);
  state = await read();
  assert.ok(Math.abs(state.round.endsAt - start - 45000) < 1000);
  const deadline = state.round.endsAt;
  await reload();
  assert.equal((await read()).round.endsAt, deadline);
  await settings({ language: "el", secondsLetters: 15, secondsNumbers: 30, allowProperNames: false, classroomFilter: false });
  state = await read();
  assert.equal(state.round.settings.language, "en");
  assert.equal(state.round.settings.secondsLetters, 45);
  assert.equal(state.round.settings.allowProperNames, true);
  assert.equal(state.round.settings.classroomFilter, true);
  assert.equal(state.settings.classroomFilter, false);
  await click('[data-action="open-help"]');
  assert.match(await evaluate('document.querySelector(".modal").textContent'), /Επιτρέπονται κύρια ονόματα/);
  assert.match(await evaluate('document.querySelector(".modal").textContent'), /Λεξικό: Αγγλικά/);
  await click('[data-action="close-modal"]');
  await click('[data-action="end-timer"]');
  await click('[data-action="confirm-action"]');
  await enterAnswer(0, state.round.tiles.join(""));
  await click('[data-action="check"]');
  if ((await read()).round.results[0].status === "dictionary")
    await click('[data-action="override"][data-team="0"][data-value="accept-once"]');
  await click('[data-action="reveal"]');
  assert.equal((await read()).match.history.length, 1);
  assert.deepEqual((await read()).round.points,[18,0]);
  assert.deepEqual((await read()).match.scores,[18,0]);
  const letterHistory=(await read()).match.history;
  await reload();
  assert.equal(await evaluate('!!document.querySelector("[data-action=recover-save]")'),false);
  assert.deepEqual((await read()).match.history,letterHistory);
  console.log("PASS actual offline 45s letters, partial draw and timer reload, frozen language and scoring");
  await click('[data-action="next-numbers"]');
  assert.deepEqual(await evaluate('(({backgroundColor,boxShadow})=>[backgroundColor,boxShadow])(getComputedStyle(document.querySelector(".tile.number.empty")))'),
    ["rgba(0, 0, 0, 0)", "none"], "undrawn number slots look empty");
  await click('[data-action="large"][data-count="2"]');
  await until(async () => (await read()).round.phase === "ready", "numbers draw");
  const drawn = (await read()).round;
  assert.equal(await evaluate('document.querySelector("#answer-status").textContent'),
    `Αριθμοί: ${drawn.numbers.join(", ")}. Στόχος: ${drawn.target}`);
  const numberStarted = Date.now();
  await click('[data-action="start-timer"]', true);
  state = await read();
  assert.ok(Math.abs(state.round.endsAt - numberStarted - 30000) < 1000);
  await click('[data-action="end-timer"]');
  await click('[data-action="confirm-action"]');
  const solution = state.round.solution.steps.map((s) => s.a + s.op + s.b + "=" + s.result).join("\n") ||
    String(state.round.target);
  await enterAnswer(0, solution);
  await click('[data-action="check"]');
  await click('[data-action="reveal"]');
  assert.equal((await read()).round.results[0].value, state.round.target);
  assert.deepEqual((await read()).round.points,[10,0]);
  assert.deepEqual((await read()).match.scores,[28,0]);
  const numberHistory=(await read()).match.history;
  await reload();
  assert.equal(await evaluate('!!document.querySelector("[data-action=recover-save]")'),false);
  assert.deepEqual((await read()).match.history,numberHistory);
  assertFit(await geometry(), "numbers reveal");
  console.log("PASS numbers 30s and score");
}

async function checkClassroomFilter(match) {
  const schoolSettings = {language:"en", sound:false, classroomFilter:true, allowProperNames:true, letterCount:9,minVowels:2};
  await seed({view:"match",match,settings:schoolSettings,
    round:{type:"letters",phase:"answers",settings:schoolSettings,tiles:[..."FUCKBITCH"],
      answers:["",""],results:null,overrides:[null,null],recorded:false}});
  await enterAnswer(0,"FUCK");
  await enterAnswer(1,"BITCH");
  assert.equal(await evaluate(`document.querySelector('[data-answer="0"]').type`),"password");
  assert.equal(await evaluate(`document.querySelector('[data-answer="1"]').type`),"password");
  await click('[data-action="check"]');
  assert.equal(await evaluate(`document.querySelector('[data-action="reveal"]').disabled`),true);
  await click('[data-action="override"][data-team="1"][data-value="accept-classroom"]');
  await reload();
  assert.equal((await read()).round.overrides[1],"accept-classroom");
  assert.equal(await evaluate(`document.querySelector('[data-answer="1"]').type`),"password");
  assert.equal(await evaluate(`document.querySelectorAll(".verdict")[1].textContent.includes("BITCH")`),false);
  await click('[data-action="reveal"]');
  assert.deepEqual((await read()).round.points,[0,5]);
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".answer-text"), el => el.textContent)'),["Hidden word","Hidden word"]);
  assert.equal(await evaluate('document.querySelectorAll(".verdict")[1].textContent.includes("BITCH")'),false);
  console.log("PASS classroom filter default, live masking, explicit ruling across reload and scoring");
}

async function checkAttestedProperNames() {
  for (const [language, word, tiles] of [["en", "IRELAND", "IRELANDOT"], ["el", "ΜΑΣΣΑΛΙΑ", "ΜΑΣΣΑΛΙΑΡ"]]) {
    for (const allowProperNames of [false, true]) {
      const settings = { language, sound: false, classroomFilter: true, allowProperNames };
      await seed({ view: "match", match: T.createMatch(["A", "B"], "free"), settings,
        round: { type: "letters", phase: "answers", settings, tiles: [...tiles],
          answers: ["", ""], results: null, overrides: [null, null], recorded: false } });
      await enterAnswer(0, word);
      await click('[data-action="check"]');
      const result = (await read()).round.results[0];
      assert.equal(result.status, allowProperNames ? "valid" : "proper-name", word);
      if (allowProperNames) assert.equal(result.properName, true, word);
      else {
        assert.equal(await evaluate(`document.querySelector('[data-action="reveal"]').disabled`), true);
        await click('[data-action="override"][data-team="0"][data-value="reject"]');
      }
      await click('[data-action="reveal"]');
      const points = [allowProperNames ? word.length : 0, 0];
      assert.deepEqual((await read()).match.scores, points);
      await reload();
      assert.deepEqual((await read()).match.scores, points);
      assert.equal((await read()).round.phase, "reveal");
      await until(() => evaluate('!!document.querySelector(".word-suggestions li")'), "restored ordinary suggestions");
      const suggestions = await evaluate(`Array.from(document.querySelectorAll(".word-suggestions li"),
        el => LNG.letters.normalizeWord(el.firstChild.textContent, ${JSON.stringify(language)}))`);
      assert.ok(suggestions.length > 0 && !suggestions.includes(word), word + " must stay out of automatic suggestions");
    }
  }
  console.log("PASS attested proper names in both languages: opt-in, scoring, reload and projector exclusion");
}

async function checkTournament() {
  const bracket = T.createBracket(Array.from({ length: 16 }, (_, i) => "Team " + (i + 1)));
  for (const language of ["en", "el"]) {
    await seed({ view: "home", bracket, settings: { language, sound: false } });
    assertFit(await geometry(), language + " home with saved tournament");
    const origin = await evaluate('document.querySelector(".home .title + .origin").innerText');
    assert.match(origin, language === "en" ? /not an official edition/ : /Δεν αποτελεί επίσημη έκδοση/);
    await seed({ view: "bracket", bracket, settings: { language, sound: false } });
    assertFit(await geometry(), language + " 16-team bracket");
    await click('[data-action="open-settings"]');
    assertFit(await geometry(), language + " settings");
    await click('[data-action="close-modal"]');
  }
  let completed = bracket;
  while (T.championOf(completed) === null) {
    const m = T.playableMatches(completed)[0];
    completed = T.setWinner(completed,m.round,m.match,m.teams[0]);
  }
  await seed({view:"bracket",bracket:completed,settings:{language:"en",sound:false}});
  assertFit(await geometry(),"16-team champion bracket");
  assert.equal(await evaluate('document.querySelectorAll("[data-action=correct-winner]").length'), 15);
  await click('[data-action="correct-winner"][data-round="0"][data-match="0"]', true);
  await click('[data-action="confirm-action"]');
  await until(async () => (await read()).bracket.rounds[0][0].winner === 1, "corrected bracket winner");
  const corrected = (await read()).bracket;
  assert.deepEqual(corrected.rounds.map((round) => round[0].winner), [1, null, null, null]);
  await reload();
  assert.deepEqual((await read()).bracket, corrected);
  assert.equal(await evaluate('document.querySelector("#save-notice").hidden'), true);
  assertFit(await geometry(), "16-team corrected bracket");
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".bracket-team.loser .bracket-name")).opacity'), "1");
  assert.equal(await evaluate('document.querySelector("main.bracket h1").textContent'), "Bracket");
  console.log("PASS bracket winner correction, dependent results cleared, reload");
}

async function checkGreekSuggestionBalance(match) {
  await seed({ view: "match", match, settings: { language: "el", sound: false, bestWords: 5 },
    round: { type: "letters", phase: "answers", tiles: [..."ΕΣΚΕΔΟΗΑΒ"],
      answers: ["ΕΔΕΣΑ", "ΚΑΔΟΣ"], results: null, overrides: [null, null], recorded: false } });
  assert.equal(await evaluate('!!document.querySelector(".word-suggestions")'), false);
  await click('[data-action="reveal"]', true);
  const readSuggestions = () => evaluate(`Array.from(document.querySelectorAll(".word-suggestions li"), e => ({
    word:e.firstChild.textContent.trim(), explanation:e.querySelector(".word-explanation")?.textContent || null
  }))`);
  const entries = await readSuggestions();
  assert.deepEqual(entries.map(({word}) => word), ["έδεσα", "κάδος", "βάση", "δάση", "βοσκή"]);
  assert.equal(entries.at(-1).explanation, "Όταν ζώα όπως τα πρόβατα τρώνε χορτάρι στο ύπαιθρο.");
  assert.deepEqual((await read()).match.scores, [5, 5]);
  await reload();
  assert.deepEqual(await readSuggestions(), entries);
  assert.deepEqual((await read()).match.scores, [5, 5]);
  console.log("PASS Greek familiar lead, varied examples, explanation and score after reload");
}

async function checkProjectorAndNarrowLayouts(match) {
  const longBracket = (steps, count = 16, name = (i) => `${i + 1} `.padEnd(40, "Ω")) => {
    let b = T.createBracket(Array.from({ length: count }, (_, i) => name(i)));
    for (let i = 0; i < steps; i += 1) {
      const m = T.playableMatches(b)[0];
      b = T.setWinner(b, m.round, m.match, m.teams[i % 2]);
    }
    return b;
  };
  // Every permitted name must be shown in full, whatever its length or word breaks.
  const names = {
    widest: undefined,
    "same start": (i) => "Northside Elementary School Class " + (i + 1),
    "18 capitals": (i) => "WESTWOOD SCHOOL " + String(i + 1).padStart(2, "0"),
    "long words": (i) => "CHAMPIONSHIP MATHEMATICS WESTWOOD TEAM " + "ABCDEFGHIJKLMNOP"[i],
  };
  for (const [label, name] of Object.entries(names)) for (const [count, steps] of [[16, 0], [16, 9], [16, 15], [9, 0]]) {
    await seed({ view: "bracket", bracket: longBracket(steps, count, name), settings: { language: "el", sound: false } });
    assertFit(await geometry(), `${count} teams, ${label}, ${steps} matches`);
    const fitted = await evaluate(`Array.from(document.querySelectorAll(".bracket-name"), (el) => ({ name: el.textContent,
      cut: el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1, px: parseFloat(getComputedStyle(el).fontSize) }))`);
    assert.deepEqual(fitted.filter((el) => el.cut || (name && el.px < 10)), [], label);
  }
  // A visible storage warning must not push the controls off the screen.
  await seed({ view: "match", match: T.createMatch(["Α", "Β"], "free"), round: { type: "numbers", phase: "choose",
    numbers: [], target: null, answers: ["", ""] }, settings: { language: "el", sound: false } });
  await evaluate(`{ const n = document.querySelector("#save-notice"); n.textContent = "x"; n.hidden = false; }`);
  assertFit(await geometry(), "match with a storage warning");
  // Dialog focus: moves in, stays in, and returns to the control that opened it.
  await evaluate(`document.querySelector('[data-action="open-help"]').focus()`);
  await click('[data-action="open-help"]');
  const inDialog = 'Boolean(document.activeElement.closest(".modal"))';
  assert.equal(await evaluate(inDialog), true, "focus enters the dialog");
  for (const modifiers of [0, 0, 8]) {
    for (const type of ["keyDown", "keyUp"])
      await command("Input.dispatchKeyEvent", { type, key: "Tab", code: "Tab", windowsVirtualKeyCode: 9, modifiers });
    assert.equal(await evaluate(inDialog), true, "focus stays in the dialog");
  }
  await click('[data-action="close-modal"]');
  assert.equal(await evaluate("document.activeElement.dataset.action"), "open-help", "focus returns to the opener");
  // Phones and small windows may scroll, but the page itself must not overflow sideways.
  await command("Emulation.setDeviceMetricsOverride", { width: 390, height: 800, deviceScaleFactor: 1, mobile: false });
  for (const [label, snapshot] of [
    ["bracket", { view: "bracket", bracket: longBracket(9) }],
    ["tournament setup", { view: "setup-tournament" }],
    ["answers", { view: "match", match: T.createMatch(["Α", "Β"], "short"), round: { type: "letters", phase: "answers",
      settings: { language: "el" }, tiles: [..."ΑΒΓΔΕΖΗΘΙ"], answers: ["", ""], results: null, overrides: [null, null], recorded: false } }],
  ]) {
    await seed({ ...snapshot, settings: { language: "el", sound: false } });
    const narrow = await evaluate(`({ w: document.documentElement.scrollWidth, fields: Array.from(
      document.querySelectorAll('input[name="team"], [data-answer]'), (el) => el.getBoundingClientRect().width) })`);
    assert.ok(narrow.w <= 391, `narrow ${label}: ${narrow.w}`);
    assert.ok(narrow.fields.every((width) => width >= 200), `narrow ${label} fields: ${narrow.fields}`);
  }
  await command("Emulation.setDeviceMetricsOverride", { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  console.log("PASS longest team names on the projector and narrow layouts");
  await seed({ view: "match", match, settings: { language: "en", sound: false },
    round: { type: "letters", phase: "answers", settings: { language: "en", letterCount: 9 },
      tiles: [..."ABCDOEIJK"], answers: ["ABCDOEIJK", "KJIEODCBA"], overrides: [null, null], recorded: false } });
  await click('[data-action="check"]');
  assertFit(await geometry(), "two checked unknown words");
  console.log("PASS 1600×900 bracket, both settings languages and checked words");
}

// Browser semantics and 200%-equivalent reflow for the presenter controls.
async function checkAccessibleDialogAndFooter() {
  const match = T.createMatch(["LongTeamNameLongTeamNameLongTeamName1234", "ΜΕΓΑΛΗΟΜΑΔΑΜΕΓΑΛΗΟΜΑΔΑΜΕΓΑΛΗΟΜΑΔΑ1234"], "free");
  const numbers = { type: "numbers", phase: "answers", numbers: [1,2,3,4,5,6], target: 21,
    solution: { steps: [{ a:5,op:"*",b:4,result:20 },{ a:20,op:"+",b:1,result:21 }] },
    answers: ["",""], results: null, recorded: false };
  for (const language of ["el","en"]) {
    const settings = { language, sound:false, targetMin:10 };
    await command("Emulation.setDeviceMetricsOverride", { width:1600,height:900,deviceScaleFactor:1,mobile:false });
    await seed({ view:"home",settings });
    await evaluate('document.querySelector("[data-action=open-settings]").focus()');
    await click('[data-action="open-settings"]');
    assert.equal(await evaluate(`(()=>{const form=document.querySelector("#settings-form"),d=form.closest('[role=dialog]');
      return Boolean(d && d!==form && d.getAttribute("aria-modal")==="true" && document.getElementById(d.getAttribute("aria-labelledby")) && d.contains(document.activeElement));})()`),true,
      language + ": the semantic dialog contains the form and initial focus");
    for (const modifiers of [0,8]) {
      for (const type of ["keyDown","keyUp"]) await command("Input.dispatchKeyEvent",{type,key:"Tab",code:"Tab",windowsVirtualKeyCode:9,modifiers});
      assert.equal(await evaluate('Boolean(document.activeElement.closest(".modal"))'),true);
    }
    await click('[data-action="close-modal"]');
    assert.equal(await evaluate("document.activeElement.dataset.action"),"open-settings");
    await seed({view:"bracket",bracket:T.createBracket(["A","B"]),settings});
    assert.equal(await evaluate('Boolean(document.querySelector("header.bracket-stage"))'),true);
    await seed({view:"match",match,settings,round:{...numbers,settings:{...settings,secondsNumbers:30},phase:"running",endsAt:Date.now()+20000}});
    await click('[data-action="end-timer"]');
    assert.equal(await evaluate('Boolean(document.querySelector(".modal-clock [role=timer]")?.getAttribute("aria-label"))'),true);
    await click('[data-action="confirm-action"]');
    await enterAnswer(0,"5*4=20\n20+1=21");
    await click('[data-action="reveal"]');
    await command("Emulation.setDeviceMetricsOverride", { width:800,height:450,deviceScaleFactor:2,mobile:false });
    const g=await geometry();
    assert.ok(g.w <= g.vw+1, language + ": presenter footer must wrap at the 800px CSS viewport: " + JSON.stringify(g));
    assert.equal(await evaluate(`(()=>{const e=document.querySelector("[data-action=undo]"); if(!e)return false;
      e.scrollIntoView({block:"center"});const b=e.getBoundingClientRect();return b.x>=0&&b.right<=innerWidth+1&&e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));})()`),true);
  }
  await command("Emulation.setDeviceMetricsOverride", { width:1600,height:900,deviceScaleFactor:1,mobile:false });
  console.log("PASS semantic settings dialog, keyboard focus, tournament landmark, named confirmation timer and bilingual 200%-equivalent footer reflow");
}

// A long team name may wrap, but +10 and the maximal +20 badge must stay
// readable as a single number, even at a narrow/200%-equivalent viewport.
async function checkRevealedScoreBadges() {
  const match=T.createMatch(["LongTeamNameLongTeamNameLongTeamName1234", "ΜΕΓΑΛΗΟΜΑΔΑΜΕΓΑΛΗΟΜΑΔΑΜΕΓΑΛΗΟΜΑΔΑ1234"],"free");
  for (const language of ["el","en"]) {
    const settings={language,sound:false,targetMin:10,letterCount:10,minVowels:3,minConsonants:4};
    const word=language==="el"?"ΑΝΘΡΩΠΙΝΟΣ":"PLAYGROUND";
    const rounds=[
      {type:"numbers",phase:"answers",numbers:[1,2,3,4,5,6],target:21,
        solution:{steps:[{a:5,op:"*",b:4,result:20},{a:20,op:"+",b:1,result:21}]},
        answers:["5*4=20\n20+1=21",""],results:null,recorded:false,settings},
      {type:"letters",phase:"answers",tiles:[...word],answers:[word,""],overrides:[null,null],results:null,recorded:false,settings},
    ];
    for (const round of rounds) {
      await command("Emulation.setDeviceMetricsOverride",{width:1600,height:900,deviceScaleFactor:1,mobile:false});
      await seed({view:"match",match,settings,round});
      await click('[data-action="reveal"]');
      const points=round.type==="numbers"?"+10":"+20";
      for (const [width,height,deviceScaleFactor] of [[800,450,2],[320,640,1]]) {
        await command("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor,mobile:false});
        const r=await evaluate(`(()=>{const e=document.querySelector(".answer .points"),range=document.createRange();
          range.selectNodeContents(e);
          const lines=Array.from(range.getClientRects()).filter(b=>b.width>0);
          const box=e.getBoundingClientRect();
          return {text:e.textContent,lines:lines.length,left:box.left,right:box.right,vw:innerWidth,scrollWidth:document.documentElement.scrollWidth};})()`);
        assert.equal(r.text,points,language + " scoring fixture");
        assert.ok(r.lines===1&&r.left>=0&&r.right<=r.vw+1&&r.scrollWidth<=r.vw+1,
          language + " " + round.type + " " + width + "px: a score badge must stay in one readable line: " + JSON.stringify(r));
      }
    }
  }
  await command("Emulation.setDeviceMetricsOverride",{width:1600,height:900,deviceScaleFactor:1,mobile:false});
  console.log("PASS +10/+20 score badges stay intact in both languages, mobile widths and 200%-equivalent reflow");
}

async function checkCalculationInput(match, numbers) {
  await seed({ view:"match", match, round:numbers, settings:{language:"en",sound:false} });
  const oversized = "(".repeat(20000) + "1" + ")".repeat(20000);
  await enterAnswer(0, oversized);
  assert.equal(await evaluate('document.querySelector("#answer-size-warning").hidden'), false);
  assert.equal((await read()).round.answers[0], "");
  // Oversized persisted input is rejected without replacing the original.
  // A new valid draw can still be scored after explicit recovery.
  await seed({ view:"match", match, round:{...numbers, answers:[oversized,""]}, settings:{language:"en",sound:false} });
  assert.equal(await evaluate('!!document.querySelector("[data-action=recover-save]")'),true);
  assert.equal((await read()).round.answers[0], oversized);
  const rejectedRaw=await evaluate('localStorage.getItem("lng-state-v1")');
  await click('[data-action="recover-save"]');
  await click('[data-action="close-modal"]');
  assert.equal(await evaluate('localStorage.getItem("lng-state-v1")'),rejectedRaw);
  await click('[data-action="recover-save"]',true);
  await click('[data-action="confirm-action"]');
  await until(async()=> (await read()).match===null,"recovery of oversized original");
  assert.ok((await evaluate('Object.keys(localStorage).filter(k=>k.startsWith("lng-state-v1-recovery")).map(k=>localStorage.getItem(k))')).includes(rejectedRaw));
  assert.equal(await evaluate('document.querySelector("#save-notice").hidden'),true);
  await seed({ view:"match", match, round:numbers, settings:{language:"en",sound:false} });
  await enterAnswer(0, "0");
  await enterAnswer(1, "9007199254740993");
  await click('[data-action="check"]');
  assert.deepEqual((await read()).round.results.map((result)=>result.code),["unsafe-integer","unsafe-integer"]);
  assert.match(await evaluate('document.querySelector(".verdict.bad .detail").textContent'),/whole numbers greater than zero.*not too large/);
  await settings({language:"el"});
  assert.match(await evaluate('document.querySelector(".verdict.bad .detail").textContent'),/μεγαλύτεροι από το μηδέν.*όχι υπερβολικά μεγάλοι/);
  await settings({language:"en"});
  await enterAnswer(1, "");
  await enterAnswer(0, "5*4+1");
  await click('[data-action="reveal"]');
  assert.equal((await read()).round.results[0].value, 21);
  assert.deepEqual((await read()).round.points,[10,0]);
  console.log("PASS overcomplex paste localized, explicit oversized-save recovery, bilingual zero/overflow feedback and corrected calculation scores");
}

async function checkRecovery(match, numbers) {
  const corrupt = { view:"match", match:T.recordRound(match,{type:"letters",points:[5,3]}),
    bracket:T.createBracket(["Team A","Team B","Team C","Team D"]), matchRef:{round:0,match:0,teams:[0,1]},
    round:{...numbers, answers:null}, settings:{language:"en",sound:false} };
  await seed(corrupt);
  assert.equal(await evaluate('document.querySelector("#save-notice").hidden'), false);
  await click('[data-action="open-settings"]'); await click('[data-action="close-modal"]');
  assert.deepEqual(await read(), corrupt);
  await click('[data-action="recover-save"]', true);
  await click('[data-action="confirm-action"]');
  await until(async () => (await read()).match === null, "explicit recovery backup");
  const savedBackup = await evaluate(`Object.keys(localStorage).filter(k=>k.startsWith("lng-state-v1-recovery"))
    .map(k=>localStorage.getItem(k))`);
  assert.ok(savedBackup.includes(JSON.stringify(corrupt)));
  assert.equal(await evaluate('document.querySelector("#save-notice").hidden'), true);
  console.log("PASS rejected original preserved until explicit verified backup");
}

async function checkClockRecovery(match, numbers) {
  const interrupted={view:"match", match:T.recordRound(match,{type:"letters",points:[5,3]}),
    settings:{language:"en",sound:false},round:{...numbers,phase:"running",endsAt:Date.now()+3600000}};
  await seed(interrupted);
  assert.match(await evaluate('document.querySelector("#save-notice").textContent'),/clock/i);
  assert.equal(await evaluate(`document.querySelector('[data-action="start-timer"]').disabled`),true);
  assert.deepEqual(await read(),interrupted);
  await click('[data-action="recover-save"]',true);await click('[data-action="close-modal"]');
  assert.deepEqual(await read(),interrupted);
  await click('[data-action="recover-save"]',true);await click('[data-action="confirm-action"]');
  await until(async()=> (await read()).round.phase==="ready","clock recovery keeps draw");
  const recovered=await read();
  assert.deepEqual(recovered.match,interrupted.match);
  assert.deepEqual(recovered.round.numbers,interrupted.round.numbers);
  assert.equal(recovered.round.endsAt,undefined);
  assert.equal(await evaluate('document.querySelector("#save-notice").hidden'),true);
  assert.ok((await evaluate('Object.keys(localStorage).filter(k=>k.startsWith("lng-state-v1-recovery")).map(k=>localStorage.getItem(k))')).includes(JSON.stringify(interrupted)));
  await click('[data-action="start-timer"]');
  await until(async()=> (await read()).round.phase==="running","explicit fresh countdown");
  assert.ok((await read()).round.endsAt<=Date.now()+31000);
  const malformed={...interrupted,settings:{...interrupted.settings,title:"Saved classroom",titleIsCustom:true},
    acceptedWordsEn:["XON",42],acceptedNamesEl:["ΠΑΤΡΑ"],round:{...interrupted.round}};
  delete malformed.round.numbers;
  await seed(malformed);
  assert.match(await evaluate('document.querySelector("#save-notice").textContent'),/cannot be restored safely/);
  assert.deepEqual(await read(),malformed);
  await click('[data-action="recover-save"]',true);await click('[data-action="confirm-action"]');
  await until(async()=> (await read()).round===null,"malformed draw explicit recovery");
  const partial=await read();
  assert.equal(partial.settings.language,"en");
  assert.equal(partial.settings.title,"Saved classroom");
  assert.deepEqual(partial.acceptedWordsEn,["XON"]);
  assert.deepEqual(partial.acceptedNamesEl,["ΠΑΤΡΑ"]);
  assert.ok((await evaluate('Object.keys(localStorage).filter(k=>k.startsWith("lng-state-v1-recovery")).map(k=>localStorage.getItem(k))')).includes(JSON.stringify(malformed)));
  console.log("PASS clock-discrepant local save retains scores and draw, malformed draw retains settings/words, backup, explicit fresh countdown");
}

async function checkRestoredTimer(match, numbers) {
  // Restore a partially elapsed 30-second round without a user gesture.
  // Synthetic deadlines are short so CI doesn't wait an entire classroom round.
  const restored = (ms) => ({ view:"match", match, settings:{language:"en",sound:true,secondsNumbers:30},
    round:{...numbers,phase:"running",endsAt:Date.now()+ms} });
  const almostExpired = restored(6000);
  await seed(almostExpired);
  assert.equal((await read()).round.endsAt, almostExpired.round.endsAt);
  assert.equal(await evaluate('document.querySelector("#audio-notice").hidden'), false);
  assert.equal(await evaluate("navigator.userActivation.hasBeenActive"), false);
  await until(async () => (await read()).round.phase === "answers", "expiry without audio gesture", 12000);
  assert.equal(await evaluate("__cueStarts"), 0, "never queue stale cues");
  const newRound = restored(10000);
  await seed(newRound);
  await click('[data-action="enable-audio"]', true);
  await until(() => evaluate('__audioContexts.some(a=>a.state==="running")'), "audio resumed by user gesture");
  assert.equal(await evaluate('document.querySelector("#audio-notice").hidden'), true);
  assert.equal((await read()).round.endsAt, newRound.round.endsAt);
  await until(async()=> (await read()).round.phase==="answers", "expiry with sound enabled", 15000);
  assert.deepEqual(await evaluate("__cueFrequencies.slice(-3)"), [784,659,523], "expiry cue independently verified; ticks alone cannot pass");
  console.log("PASS restored countdown, explicit audio gesture, no queued stale cues");
}

async function checkOperatorSafety(match, numbers) {
  const keys = async (key, code, windowsVirtualKeyCode) => {
    const press = { type:"keyDown", key, code, windowsVirtualKeyCode, nativeVirtualKeyCode:windowsVirtualKeyCode,
      ...(key === "Enter" ? {text:"\r",unmodifiedText:"\r"} : {}) };
    await command("Input.dispatchKeyEvent", press);
    for (let i=0; i<4; i++) await command("Input.dispatchKeyEvent", {...press, autoRepeat:true});
    await command("Input.dispatchKeyEvent", {type:"keyUp", key, code, windowsVirtualKeyCode });
  };
  const settings = { language:"en", sound:false, letterCount:9 };
  await seed({view:"match",match,settings,
    round:{type:"letters",phase:"pick",tiles:[],answers:["",""],overrides:[null,null],recorded:false}});
  await keys("f","KeyF",70);
  assert.equal((await read()).round.tiles.length,1,"one vowel per press");
  const round = {type:"letters",phase:"answers",settings,tiles:[..."XONIENABC"],answers:["XON","XEN"],
    results:null,overrides:[null,null],recorded:false};
  await seed({view:"match",match,settings,round});
  await click('[data-action="reveal"]');
  assert.equal((await read()).round.phase,"answers","cannot score without decisions");
  assert.equal(await evaluate('document.querySelector("[data-action=reveal]").disabled'),true);
  await click('[data-action="override"][data-team="0"][data-value="accept"]');
  await click('[data-action="override"][data-team="1"][data-value="reject"]');
  await evaluate('document.querySelector("[data-action=reveal]").focus()');
  await keys("Enter","Enter",13);
  assert.equal((await read()).round.phase,"reveal","held focused Enter cannot skip the result");
  assert.deepEqual((await read()).match.scores,[3,0]);
  // Reopen the current score without redrawing or retaining accidental learning.
  await click('[data-action="rescore"]');
  await click('[data-action="confirm-action"]');
  assert.deepEqual((await read()).round.answers,["XON","XEN"]);
  assert.deepEqual((await read()).round.tiles,round.tiles);
  assert.deepEqual((await read()).match.scores,[0,0]);
  assert.ok(!(await read()).acceptedWordsEn.includes("XON"));
  await click('[data-action="override"][data-team="0"][data-value="reject"]');
  await click('[data-action="override"][data-team="1"][data-value="accept-once"]');
  await click('[data-action="reveal"]');
  assert.deepEqual((await read()).match.scores,[0,3]);

  await seed({view:"match",match,settings,
    round:{type:"numbers",phase:"choose",numbers:[],target:null,answers:["",""]}});
  await keys("2","Numpad2",98);
  await until(async ()=>(await read()).round.phase==="ready","numpad chooses large numbers");
  assert.equal((await read()).round.numbers.filter(n=>n>=25).length,2);

  const countdown = {...numbers,phase:"running",endsAt:Date.now()+6500};
  await seed({view:"match",match,settings,round:countdown});
  await click('[data-action="fullscreen"]',true);
  await until(()=>evaluate("Boolean(document.fullscreenElement)"),"fullscreen");
  await click('[data-action="end-timer"]',true);
  assert.equal(await evaluate('document.activeElement.dataset.action'),"close-modal");
  assert.equal(await evaluate("Boolean(document.fullscreenElement)"),true);
  assert.equal((await read()).round.endsAt,countdown.endsAt);
  await click('[data-action="close-modal"]');
  assert.equal((await read()).round.phase,"running");
  await click('[data-action="open-help"]');
  assert.match(await evaluate('document.querySelector(".modal-clock").textContent'),/Timer continues/);
  const remaining = await evaluate('Number(document.querySelector("#modal-timer-seconds").textContent)');
  await until(()=>evaluate(`Number(document.querySelector("#modal-timer-seconds")?.textContent)<${remaining}`),"visible modal countdown",3000);
  await until(async ()=>(await read()).round.phase==="answers","natural expiry during dialog",10000);
  assert.match(await evaluate('document.querySelector(".modal-clock").textContent'),/Time ended/);
  assert.equal(await evaluate("Boolean(document.fullscreenElement)"),true);
  await click('[data-action="close-modal"]');
  await click('[data-action="fullscreen"]',true);
  await until(()=>evaluate("!document.fullscreenElement"),"exit fullscreen");
  console.log("PASS held shortcut suppression, explicit rulings, same-draw rescore, numpad and live fullscreen confirmation");
}

async function checkPhaseDoubleClick(numbers) {
  // Use real pointer events at the first button's screen coordinates; the
  // DOM is replaced on click, so the second click can hit a different control.
  const point = (selector) => evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});
    e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  const pointer = async (position, clickCount, touch = false) => {
    if (touch) {
      await command("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[position]});
      await command("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
    } else for (const type of ["mousePressed","mouseReleased"])
      await command("Input.dispatchMouseEvent", {type,...position,button:"left",clickCount});
  };
  const settings={language:"en",sound:false,letterCount:9};
  const snapshots=[
    {view:"match",match:T.createMatch(["Team A","Team B"],"standard"),settings,
      round:{type:"letters",phase:"answers",settings,tiles:[..."STONEAIRL"],answers:["STONE","AIR"],results:null,overrides:[null,null],recorded:false}},
    {view:"match",match:T.createMatch(["Team A","Team B"],"free"),settings,
      round:{...numbers,answers:["5*4+1","5*4"]}},
  ];
  for(const [width,height,touch] of [[320,568,true],[390,844,true],[1366,768,false],[1600,900,false],[1920,1080,false]]) {
    await command("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:touch});
    await command("Emulation.setTouchEmulationEnabled",{enabled:touch,maxTouchPoints:touch?5:1});
    for (const snapshot of snapshots) {
      await seed(snapshot);
      const p=await point('[data-action="reveal"]');
      await pointer(p,1,touch);
      const revealed=await read();
      assert.equal(revealed.round.phase,"reveal");
      assert.equal(revealed.match.history.length,1);
      await sleep(180);
      // Actual hand or touch displacement, even when the browser resets detail
      // after DOM replacement, must not activate a control in the former box.
      const offset={x:p.x+(width===1600?15:9),y:p.y};
      await pointer(offset,width===1600?1:2,touch);
      assert.deepEqual(await read(),revealed,`displaced second pointer click must not skip the ${snapshot.round.type} reveal at ${width}x${height}`);
      if(width===320||width===1600) {
        // Sustained presses can last longer than the old one-second cutoff.
        for(let i=0;i<5;i++) {
          await sleep(300);
          await pointer(p,1,touch);
          assert.deepEqual(await read(),revealed,`continuing pointer burst must keep the ${snapshot.round.type} reveal at ${width}x${height}`);
        }
      }
      assert.ok(await evaluate('Boolean(document.querySelector("[data-action=rescore]"))'));
      const next = await evaluate(`document.querySelector('[data-action="next"],[data-action="next-letters"],[data-action="next-numbers"]').dataset.action`);
      // A deliberate keyboard/script activation remains responsive, with no
      // waiting for the pointer suppression interval to expire.
      if (width===1600) {
        await evaluate(`document.querySelector('[data-action="${next}"]').focus()`);
        for (const type of ["keyDown","keyUp"])
          await command("Input.dispatchKeyEvent", {type,key:"Enter",code:"Enter",windowsVirtualKeyCode:13,nativeVirtualKeyCode:13,
            ...(type==="keyDown"?{text:"\r",unmodifiedText:"\r"}:{})});
      } else if (width===1920 || touch) {
        await sleep(500);
        // Retry at the original location when it still contains a next
        // control; otherwise deliberately choose the visible next action.
        const hit = await evaluate(`document.elementFromPoint(${p.x},${p.y})?.closest("[data-action]")?.dataset.action`);
        const nextPosition=["next","next-letters","next-numbers"].includes(hit)
          ? p : await point(`[data-action="${next}"]`);
        await pointer(nextPosition,1,touch);
      } else await click(`[data-action="${next}"]`); // accessibility/programmatic activation
      assert.notEqual((await read()).round.phase,"reveal",`intentional activation must advance at ${width}x${height} ${snapshot.round.type}`);
    }
  }
  await command("Emulation.setDeviceMetricsOverride",{width:1600,height:900,deviceScaleFactor:1,mobile:false});
  await command("Emulation.setTouchEmulationEnabled",{enabled:false,maxTouchPoints:1});
  await seed(snapshots[1]);
  const original=await point('[data-action="reveal"]');
  await pointer(original,1);
  const help=await point('[data-action="open-help"]');
  assert.ok(Math.hypot(help.x-original.x,help.y-original.y)>8);
  await pointer(help,2); // a separate distant multi-click must not be swallowed
  assert.ok(await evaluate('Boolean(document.querySelector(".modal"))'));
  await click('[data-action="close-modal"]');
  await seed({...snapshots[1],round:{...snapshots[1].round,phase:"running",endsAt:Date.now()+10000,answers:["",""]}});
  const end=await point('[data-action="end-timer"]');
  await pointer(end,1);
  assert.ok(await evaluate('Boolean(document.querySelector("#confirm-question"))'));
  for(const type of ["keyDown","keyUp"]) await command("Input.dispatchKeyEvent",{type,key:"Escape",code:"Escape",windowsVirtualKeyCode:27,nativeVirtualKeyCode:27});
  assert.equal(await evaluate('Boolean(document.querySelector("#confirm-question"))'),false);
  await pointer(end,1);
  assert.ok(await evaluate('Boolean(document.querySelector("#confirm-question"))'),"immediate deliberate retry after keyboard cancellation");
  await click('[data-action="close-modal"]');
  await seed(snapshots[1]);
  const plus=await point('[data-action="adjust"][data-team="0"][data-delta="1"]');
  await pointer(plus,1); await pointer(plus,2);
  assert.equal((await read()).match.scores[0],2,"two fast +1 clicks both count");
  await enterAnswer(0,"");
  const keypad=await point('[data-action="type"][data-team="0"][data-text="1"]');
  await pointer(keypad,1); await pointer(keypad,2);
  assert.equal((await read()).round.answers[0],"11","two fast keypad clicks both count");
  await seed({...snapshots[0],round:{...snapshots[0].round,phase:"pick",tiles:[],answers:["",""]}});
  for(let i=0;i<3;i++) {
    await pointer(await point('[data-action="vowel"]'),i+1);
    assert.equal((await read()).round.tiles.length,i+1,"three fast same-phase vowel choices all count");
  }
  console.log("PASS displaced mouse/touch and sustained burst preserve reveal at five sizes; independent and rapid controls remain enabled");
}

async function checkResultCorrection() {
  await seed({view:"home",settings:{language:"en",sound:false}});
  await click('[data-action="setup-match"]');
  await evaluate(`(() => {const form=document.querySelector("#match-form");
    form.querySelector('[name=format]').value="short"; form.requestSubmit(); return true;})()`);
  for (let i=0;i<9;i++) await click('[data-action="' + (i<4?"vowel":"consonant") + '"]');
  await until(() => evaluate('Boolean(document.querySelector("[data-action=start-timer]"))'), "loaded dictionary");
  await click('[data-action="start-timer"]');
  await click('[data-action="end-timer"]');
  await click('[data-action="confirm-action"]');
  await click('[data-action="reveal"]');
  assert.deepEqual((await read()).match.scores,[0,0]);
  await click('[data-action="next"]');
  await click('[data-action="large"][data-count="2"]');
  await until(async ()=>(await read()).round.phase==="ready","numbers ready");
  const drawn = (await read()).round;
  await click('[data-action="start-timer"]');
  await click('[data-action="end-timer"]');
  await click('[data-action="confirm-action"]');
  const solution = drawn.solution.steps.map(s=>s.a+s.op+s.b+"="+s.result).join("\n");
  await enterAnswer(0,solution);
  await click('[data-action="reveal"]');
  assert.deepEqual((await read()).match.scores,[10,0]);
  await click('[data-action="adjust"][data-team="0"][data-delta="-1"]');
  assert.deepEqual((await read()).match.scores,[9,0]);
  await click('[data-action="next"]');
  assert.equal((await read()).view,"result");
  await click('[data-action="back-to-match"]');
  assert.equal((await read()).view,"match");
  await click('[data-action="rescore"]');
  await click('[data-action="confirm-action"]');
  let reopened = await read();
  assert.deepEqual(reopened.match.scores,[0,0]);
  assert.deepEqual(reopened.match.adjustments,[-1,0]);
  assert.deepEqual(reopened.round.numbers,drawn.numbers);
  assert.equal(reopened.round.answers[0],solution);
  assert.match(await evaluate('document.querySelector(".team.a").textContent'),/Carried deduction: 1/);
  assertFit(await geometry(),"numbers answer with carried deduction");
  await reload();
  reopened = await read();
  assert.deepEqual(reopened.match.adjustments,[-1,0]);
  assert.match(await evaluate('document.querySelector(".team.a").textContent'),/Carried deduction: 1/);
  await click('[data-action="reveal"]');
  assert.deepEqual((await read()).match.scores,[9,0]);
  await click('[data-action="next"]');
  await click('[data-action="finish-match"]');
  await click('[data-action="close-modal"]');
  assert.equal((await read()).view,"result");
  await click('[data-action="back-to-match"]');
  assert.equal((await read()).view,"match");
  // If a corrected final round leaves both visible scores tied at zero,
  // the retained deduction must be reconciled explicitly before a tiebreak.
  await click('[data-action="rescore"]');
  await click('[data-action="confirm-action"]');
  await enterAnswer(0,"");
  await click('[data-action="reveal"]');
  assert.deepEqual((await read()).match.adjustments,[-1,0]);
  assert.equal(await evaluate('document.querySelector("[data-action=next]").disabled'),true);
  const tieBefore = await evaluate('localStorage.getItem("lng-state-v1")');
  await click('[data-action="reconcile-deductions"]');
  await click('[data-action="close-modal"]');
  assert.equal(await evaluate('localStorage.getItem("lng-state-v1")'),tieBefore);
  await click('[data-action="reconcile-deductions"]');
  await click('[data-action="confirm-action"]');
  assert.deepEqual((await read()).match.adjustments,[0,0]);
  await click('[data-action="next"]');
  await click('[data-action="large"][data-count="2"]');
  await until(async ()=>(await read()).round.phase==="ready","tiebreak numbers ready");
  const tieDraw = (await read()).round;
  await click('[data-action="start-timer"]');
  await click('[data-action="end-timer"]');
  await click('[data-action="confirm-action"]');
  await enterAnswer(0,tieDraw.solution.steps.map(s=>s.a+s.op+s.b+"="+s.result).join("\n"));
  await click('[data-action="reveal"]');
  assert.deepEqual((await read()).match.scores,[1,0]);
  assert.equal(T.winnerOf((await read()).match),0);
  console.log("PASS result preview return, manual correction, same-draw rescore, reload and explicit tiebreak reconciliation");
}

async function selectImportFile(source, snapshot) {
  fs.writeFileSync(source, JSON.stringify(snapshot));
  await command("DOM.enable");
  const nodeId = (await command("DOM.getDocument")).root.nodeId;
  const input = (await command("DOM.querySelector", { nodeId, selector: "#import-save-file" })).nodeId;
  assert.ok(input);
  await command("DOM.setFileInputFiles", { nodeId: input, files: [source] });
}

async function checkIncompatibleDraws() {
  const original = { view: "home", settings: { language: "en", sound: false } };
  const match = T.createMatch(["A", "B"], "free");
  for (const round of [
    { type: "numbers", phase: "choose", numbers: [], target: null, tiles: {} },
    { type: "numbers", phase: "ready", numbers: [25, 100], target: 125 },
    { type: "letters", phase: "ready", tiles: [..."ΣΠΙΤΙ"] },
  ]) {
    const invalid = { ...original, view: "match", match, round: { ...round, answers: ["", ""] } };
    await seed(original);
    await click('[data-action="open-data"]');
    await selectImportFile(path.join(profile, "invalid.json"), invalid);
    await until(() => evaluate('!!document.querySelector(".modal .error-text")'), "invalid import message");
    assert.match(await evaluate('document.querySelector(".modal .error-text").textContent'), /Invalid game file/);
    assert.equal(await evaluate('!!document.querySelector("[data-action=confirm-action]")'), false);
    assert.equal(await evaluate('localStorage.getItem("lng-state-v1")'), JSON.stringify(original));

    // The same bytes already on disk must leave the app usable for recovery.
    await seed(invalid);
    assert.equal(await evaluate('!!document.querySelector("[data-action=recover-save]")'), true);
    assert.equal(await evaluate('localStorage.getItem("lng-state-v1")'), JSON.stringify(invalid));
  }
  console.log("PASS incompatible draws rejected on file import and preserved for local recovery");
}

async function checkDataBackups() {
  const snapshot = { view:"home", settings:{language:"en", sound:false}, acceptedWordsEn:["ZEBRATEST"] };
  await seed(snapshot);
  const original = JSON.stringify(snapshot);
  const recoveryEntries = () => evaluate('Object.entries(localStorage).filter(([key]) => /^lng-state-v1-recovery(?:-[1-9][0-9]?)?$/.test(key))');
  const previousBackups = Object.fromEntries(await recoveryEntries());
  await click('[data-action="open-data"]');
  assert.match(await evaluate('document.querySelector(".modal").textContent'), /unsaved changes/);
  const downloads = path.join(profile, "backup-downloads");
  fs.mkdirSync(downloads);
  await command("Browser.setDownloadBehavior", { behavior:"allow", downloadPath:downloads });
  await click('[data-action="export-save"]', true);
  const exportedPath = path.join(downloads, "letters-numbers-save.json");
  await until(() => fs.existsSync(exportedPath), "export download");
  const exported = JSON.parse(fs.readFileSync(exportedPath,"utf8"));
  assert.equal(exported.version, 1);
  assert.deepEqual(exported.state.acceptedWordsEn, ["ZEBRATEST"]);

  // Use an actual file input from the disposable browser profile. No server.
  const source = path.join(profile,"import.json");
  // An import that was valid at selection can become invalid if only the
  // page clock moves backward while confirmation is open. Do not change the
  // actual machine clock; the disposable page is the only affected context.
  const running={view:"match",settings:snapshot.settings,match:T.createMatch(["A","B"],"free"),
    round:{type:"letters",phase:"running",settings:{...snapshot.settings,letterCount:9},
      tiles:[..."STONEAIRL"],answers:["",""],results:null,overrides:[null,null],recorded:false,endsAt:Date.now()+10000}};
  await selectImportFile(source, running);
  await until(()=>evaluate('!!document.querySelector("[data-action=confirm-action]")'),"running import confirmation");
  await evaluate('window.originalNow=Date.now;Date.now=()=>window.originalNow()-3600000');
  try {
    await click('[data-action="confirm-action"]');
    assert.match(await evaluate('document.querySelector(".modal").textContent'),/deadline.*device clock/);
    assert.equal(await evaluate('localStorage.getItem("lng-state-v1")'),original);
    assert.deepEqual(Object.fromEntries(await recoveryEntries()),previousBackups);
  } finally { await evaluate('Date.now=window.originalNow;delete window.originalNow'); }
  const imported = { ...snapshot, settings:{...snapshot.settings, title:"Imported classroom", titleIsCustom:true},
    acceptedWordsEn:["IMPORTEDWORD"] };
  const before = await evaluate("performance.timeOrigin");
  await selectImportFile(source, { format: "letters-numbers-game", version: 1, state: imported });
  await until(() => evaluate('!!document.querySelector("[data-action=confirm-action]")'), "import confirmation");
  await click('[data-action="confirm-action"]');
  await ready(before);
  assert.equal(await evaluate("document.title"),"Imported classroom");
  assert.deepEqual((await read()).acceptedWordsEn,["IMPORTEDWORD"]);
  const backups = Object.fromEntries(await recoveryEntries());
  assert.ok(Object.values(backups).includes(original), "import keeps exact previous snapshot");
  for (const [key, raw] of Object.entries(previousBackups)) assert.equal(backups[key], raw, "older backup survives");

  await evaluate('localStorage.setItem("other-game-key","preserve")');
  await click('[data-action="open-data"]');
  const beforeDelete = await evaluate("performance.timeOrigin");
  await click('[data-action="delete-data"]');
  await click('[data-action="confirm-action"]');
  await ready(beforeDelete);
  assert.equal(await evaluate('localStorage.getItem("lng-state-v1")'),null);
  assert.deepEqual(await recoveryEntries(), []);
  assert.equal(await evaluate('localStorage.getItem("other-game-key")'),"preserve");
  console.log("PASS local file import/export, deadline rechecked at confirmation, exact prior-save backup and scoped deletion");
}

// Setup values (including selects) are observed through the actual form.
async function draftValues(formId) {
  return evaluate(`Array.from(new FormData(document.getElementById(${JSON.stringify(formId)})))`);
}

async function editDraft(formId, fields) {
  await evaluate(`(()=>{
    const form=document.getElementById(${JSON.stringify(formId)});
    for(const [name,index,value,event] of ${JSON.stringify(fields)}){
      const el=form.querySelectorAll('[name="'+name+'"]')[index];
      el.value=value; el.dispatchEvent(new Event(event||"input",{bubbles:true}));
    }
    return true;
  })()`);
}

async function checkSetupDrafts() {
  await seed({view:"setup-match",settings:{language:"en",sound:false}});
  const matchForm="match-form", tourForm="tournament-form";
  const values = (id,name) => draftValues(id).then(entries=>entries.filter(([key])=>key===name).map(([,value])=>value));
  await editDraft(matchForm,[["team",0,"Private Draft Red"],["team",1,"Draft Blue"],
    ["headStart",0,"17"],["headStart",1,""],["format",0,"final","change"]]);
  const start = await draftValues(matchForm);
  // Established user path: Back -> Home -> Settings -> reenter setup.
  await click('[data-action="go-home"]'); await click('[data-action="open-settings"]');
  await click('[data-action="close-modal"]'); await click('[data-action="setup-match"]');
  assert.deepEqual(await draftValues(matchForm),start,"Back/Home reentry preserves unsent fields");
  // A text field with numeric input mode must preserve a raw incomplete token.
  await editDraft(matchForm,[["headStart",0,"-"],["team",1,""]]);
  const matchDraft=await draftValues(matchForm);
  assert.deepEqual(await values(matchForm,"headStart"),["-",""]);
  await click('[data-action="open-settings"]');
  await evaluate(`(()=>{const e=document.querySelector('#settings-form [name=language]');e.value='el';e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await click('[data-action="close-modal"]');
  assert.equal((await read()).settings.language,"en");
  assert.deepEqual(await draftValues(matchForm),matchDraft,"cancel settings keeps both raw names and invalid numeric text");
  await settings({language:"el"});
  assert.equal((await read()).settings.language,"el");
  assert.deepEqual(await draftValues(matchForm),matchDraft,"saving settings keeps exact draft despite language change");
  await evaluate(`document.querySelector('[data-action="open-help"]').focus()`);
  await click('[data-action="open-help"]'); await click('[data-action="close-modal"]');
  assert.equal(await evaluate("document.activeElement.dataset.action"),"open-help");
  assert.deepEqual(await draftValues(matchForm),matchDraft,"closing Help keeps draft");
  await evaluate('document.getElementById("match-form").requestSubmit()');
  assert.equal(await evaluate('!!document.querySelector("#setup-error")'),true);
  assert.deepEqual(await draftValues(matchForm),matchDraft,"invalid submit leaves literal token intact");
  assert.ok(!(await evaluate('localStorage.getItem("lng-state-v1")')).includes("Private Draft Red"));
  // The other setup has independent transient state, including all selects.
  await click('[data-action="go-home"]'); await click('[data-action="setup-tournament"]');
  await editDraft(tourForm,[["team",0,"Private Tournament"],["team",1,"Yellow"],["team",2,""],["team",3,""],
    ["headStart",0,"1e"],["headStart",1,"51"],["bracketDraw",0,"fixed","change"],
    ["matchFormat",0,"short","change"],["finalFormat",0,"standard","change"]]);
  const tourDraft=await draftValues(tourForm);
  assert.deepEqual((await values(tourForm,"headStart")).slice(0,2),["1e","51"]);
  await settings({language:"en"});
  await click('[data-action="open-help"]'); await click('[data-action="close-modal"]');
  assert.deepEqual(await draftValues(tourForm),tourDraft);
  await evaluate('document.getElementById("tournament-form").requestSubmit()');
  assert.match(await evaluate('document.querySelector("#setup-error").textContent'),/0–50/);
  assert.deepEqual(await draftValues(tourForm),tourDraft);
  assert.ok(!(await evaluate('localStorage.getItem("lng-state-v1")')).includes("Private Tournament"));
  await click('[data-action="go-home"]'); await click('[data-action="setup-match"]');
  assert.deepEqual(await draftValues(matchForm),matchDraft,"opening another setup does not overwrite this draft");
  await click('[data-action="reset-setup"]'); await click('[data-action="close-modal"]');
  assert.deepEqual(await draftValues(matchForm),matchDraft,"cancel resets does not discard a draft");
  await click('[data-action="reset-setup"]'); await click('[data-action="confirm-action"]');
  assert.deepEqual(await values(matchForm,"team"),["Team A","Team B"]);
  assert.deepEqual(await values(matchForm,"headStart"),["0","0"]);
  await editDraft(matchForm,[["team",0,"Committed Red"],["team",1,"Committed Blue"],
    ["headStart",0,"5"],["headStart",1,"0"],["format",0,"short","change"]]);
  await evaluate('document.getElementById("match-form").requestSubmit()');
  assert.deepEqual((await read()).match.teams,["Committed Red","Committed Blue"]);
  await click('[data-action="go-home"]'); await click('[data-action="setup-match"]');
  assert.deepEqual(await values(matchForm,"team"),["Team A","Team B"],"successful submit clears this draft");
  await click('[data-action="go-home"]'); await click('[data-action="setup-tournament"]');
  assert.deepEqual(await draftValues(tourForm),tourDraft,"other draft survives single match start");
  // A reload drops the ephemeral draft, while keeping only committed game.
  await reload();
  assert.ok(!(await values(tourForm,"team")).includes("Private Tournament"));
  assert.deepEqual((await read()).match.teams,["Committed Red","Committed Blue"]);
  console.log("PASS independent transient setup drafts across Back, settings, help, reset and submit");
}

async function checkFairDrawAndCaps() {
  await seed({ view:"setup-match", settings:{language:"en",sound:false} });
  await evaluate(`(()=>{window.LNG.random={...window.LNG.random,system:()=>0.999999};
    document.querySelector("#match-form").requestSubmit();return true;})()`);
  const match = (await read()).match;
  assert.equal(match.firstChooser,1);
  await reload();
  assert.equal((await read()).match.firstChooser,1);

  await seed({view:"setup-tournament",settings:{language:"en",sound:false}});
  await evaluate(`(()=>{window.LNG.random={...window.LNG.random,system:()=>0};
    document.querySelector("#tournament-form").requestSubmit();return true;})()`);
  const bracket = (await read()).bracket;
  assert.deepEqual(bracket.rounds[0].map(m=>m.slots),[[1,2],[3,0]]);
  await reload();
  assert.deepEqual((await read()).bracket,bracket);

  await seed({view:"match",settings:{language:"en",sound:false},
    match:T.createMatch(["A","B"],"free"),round:{type:"numbers",phase:"choose",numbers:[],target:null,answers:["",""]}});
  await click('[data-action="open-settings"]');
  await click('[data-action="preset"][data-preset="g"]');
  assert.equal(await evaluate('document.querySelector("#maxLargeNumbers").value'),"2");
  await evaluate('document.querySelector("#settings-form").requestSubmit()');
  assert.equal(await evaluate(`!!document.querySelector('[data-action="large"][data-count="4"]')`),false);
  await click('[data-action="large"][data-count="2"]');
  await until(async()=> (await read()).round.phase==="ready","Gamma number draw");
  assert.equal((await read()).round.settings.maxLargeNumbers,2);
  assert.equal((await read()).round.numbers.filter(n=>n>=25).length,2);
  await reload();
  assert.equal((await read()).round.settings.maxLargeNumbers,2);
  console.log("PASS randomized chooser/bracket persisted, real grade 3 preset cap");
}

async function main() {
  await openOfflineGame();
  await checkRunningUndoRetry();
  await evaluate('localStorage.removeItem(\"lng-state-v1\")');
  await reload();
  await checkLazyDictionaries();
  await checkLateLanguageLoad();
  await checkFreePlay();
  const match = T.createMatch(["Team A", "Team B"], "free");
  await checkClassroomFilter(match);
  await checkAttestedProperNames();
  await checkGreekSuggestionBalance(match);
  await checkTournament();
  await checkProjectorAndNarrowLayouts(match);
  await checkAccessibleDialogAndFooter();
  await checkRevealedScoreBadges();
  const numbers = { type: "numbers", phase: "answers", numbers: [1,2,3,4,5,6], target: 21,
    solution: { steps: [{ a:5,op:"*",b:4,result:20 },{ a:20,op:"+",b:1,result:21 }] },
    answers: ["",""], results: null, recorded: false, settings: { language:"en", secondsNumbers:30,targetMin:10 } };
  await checkCalculationInput(match, numbers);
  await checkOperatorSafety(match, numbers);
  await checkPhaseDoubleClick(numbers);
  await checkResultCorrection();
  await checkRecovery(match, numbers);
  await checkClockRecovery(match, numbers);
  await checkRestoredTimer(match, numbers);
  await checkFairDrawAndCaps();
  await checkSetupDrafts();
  await checkIncompatibleDraws();
  await checkDataBackups();
  assert.deepEqual(exceptions, []);
  assert.deepEqual(requests.filter((u) => /^https?:/.test(u)), []);
  console.log("PASS no page HTTP(S) requests or uncaught exceptions");
}

/** Signal the browser's own process group; false once no process is left in it. */
function signalGroup(signal) {
  try { return Boolean(browser.pid) && process.kill(-browser.pid, signal); }
  catch (err) { if (err.code === "ESRCH") return false; throw err; }
}
function removeProfile() {
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
}
// The group no longer receives the terminal's signals, so pass them on.
for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143]]) {
  process.once(signal, () => {
    signalGroup("SIGKILL");
    try { removeProfile(); } catch (err) { console.error(err.message); }
    process.exit(code);
  });
}

main().catch((err) => { console.error(err); process.exitCode = 1; }).finally(async () => {
  for (const entry of pending.values()) { clearTimeout(entry.timeout); entry.reject(Error("Closing browser")); }
  pending.clear();
  try { ws?.close(); } catch {}
  if (browser.exitCode === null && browser.signalCode === null) {
    const exited = once(browser, "exit").catch(() => {});
    browser.kill("SIGTERM");
    await Promise.race([exited, sleep(2000)]);
  }
  // Orphaned Chromium children can outlive the parent and keep writing profile
  // entries. Stop the whole group this test started and wait until it is empty.
  for (let i = 0; i < 50 && signalGroup("SIGKILL"); i += 1) await sleep(100);
  // Retry only transient filesystem errors, with a bounded cleanup interval; a
  // real persistent cleanup failure still fails CI.
  removeProfile();
});
