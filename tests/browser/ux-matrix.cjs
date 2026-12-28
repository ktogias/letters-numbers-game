"use strict";
// Optional real-browser UX matrix (Node 22+, Chrome/Chromium, no npm dependencies).
// Run: LNG_CHROME_BIN=/path/to/chrome node tests/browser/ux-matrix.cjs
// LNG_GAME_ROOT points to an unpacked classroom ZIP or another checkout.
// Use a trusted game build matching the harness revision; it is loaded only
// in the browser, never required into the developer's Node process.
// LNG_UX_OUTPUT points to an evidence directory (default: a new temp dir).
// LNG_UX_LONG_NAMES=1 uses deliberately extreme 40-character team labels.
// LNG_UX_REQUIRE_GESTURE_SAFE=0 collects baseline evidence without asserting
// the rapid-pointer invariant. The default treats a skipped reveal as a failure.
// Mobile is CDP touch/viewport emulation, not physical hardware. Vertical
// scrolling is recorded rather than rejected except for inaccessible controls.
// This is an exploratory supplement to the required pinned browser smoke.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const root = process.env.LNG_GAME_ROOT ? path.resolve(process.env.LNG_GAME_ROOT) : path.resolve(__dirname, "../..");
const T = require("../../src/tournament.js");
const evidence = process.env.LNG_UX_OUTPUT
  ? path.resolve(process.env.LNG_UX_OUTPUT)
  : fs.mkdtempSync(path.join(os.tmpdir(), "lng-ux-evidence-"));
fs.mkdirSync(evidence, { recursive: true });
for (const name of ["layout.json", "gestures.json"]) {
  if (fs.existsSync(path.join(evidence, name))) throw Error("Refusing to overwrite UX evidence: " + name);
}
console.log("Evidence:", evidence);
const output = (name) => path.join(evidence, name);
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
async function reload() {
  const before = await evaluate("performance.timeOrigin");
  await command("Page.reload", { ignoreCache: true });
  await ready(before);
}
async function seed(snapshot) {
  await evaluate(`localStorage.setItem("lng-state-v1",${JSON.stringify(JSON.stringify(snapshot))})`);
  await reload();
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
  const version = await command("Browser.getVersion");
  console.log("Browser:", version.product, "Node:", process.version);
  await command("Page.navigate", { url: pathToFileURL(path.join(root, "index.html")).href });
  await ready();
}

const matrixRows=[],problems=[];
async function inspect(label) {
 const g=await evaluate(`(()=>{const root=document.documentElement;const modal=document.querySelector(".modal");const elements=[...document.querySelectorAll("button,input,textarea,select")].filter(e=>e.getClientRects().length&&!e.disabled&&!e.closest("[hidden]"));
 const clipped=elements.filter(e=>{const r=e.getBoundingClientRect();return (r.left < -2 || r.right > innerWidth+2)&&!e.closest(".bracket")}).map(e=>({label:e.textContent.trim().slice(0,40)||e.getAttribute("aria-label")||e.name,action:e.dataset.action,rect:JSON.stringify(e.getBoundingClientRect().toJSON())}));
 const small=elements.filter(e=>{const r=e.getBoundingClientRect();return r.width<24 || r.height<24}).map(e=>e.dataset.action||e.name||e.textContent.trim().slice(0,30));
 const unnamed=elements.filter(e=>{if(e.type==="hidden")return false; return !e.textContent.trim()&&!e.getAttribute("aria-label")&&!e.getAttribute("aria-labelledby")&&!e.labels?.length&&!e.getAttribute("title")}).map(e=>e.outerHTML.slice(0,250));
 return {width:innerWidth,height:innerHeight,docW:root.scrollWidth,docH:root.scrollHeight,modal:modal?{w:modal.clientWidth,sw:modal.scrollWidth,h:modal.clientHeight,sh:modal.scrollHeight}:null,clipped,small,unnamed};})()`);
 matrixRows.push({label,...g});
 if(g.docW>g.width+2||g.clipped.length||g.unnamed.length||g.modal?.sw>g.modal?.w+2) problems.push({label,...g});
}
async function physical(selector,touch) {
  const pos=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e||e.disabled)throw Error('control unavailable');e.scrollIntoView({block:"center",inline:"center"});const r=e.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;const hit=document.elementFromPoint(x,y);if(!e.contains(hit))throw Error("control obscured "+${JSON.stringify(selector)}+" by "+hit?.outerHTML.slice(0,100));return {x,y}})()`);
  if(touch){await command("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[pos]});await command("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});}
  else {for (const type of ["mousePressed","mouseReleased"])await command("Input.dispatchMouseEvent",{type,...pos,button:"left",clickCount:1});}
}
async function runCell(language,width,height,touch) {
  const key=language+" "+width+"x"+height+(touch?" touch":" mouse");
  await command("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:touch});
  await command("Emulation.setTouchEmulationEnabled",{enabled:touch,maxTouchPoints:touch?5:1});
  await seed({view:"home",settings:{language,sound:false}});
  await inspect(key+" home");
  await physical('[data-action="open-settings"]',touch);await inspect(key+" settings");
  await physical('#settings-form button[type=submit]',touch);
  assert.ok(!await evaluate('Boolean(document.querySelector(".modal"))'),key+" settings closes");
  await physical('[data-action="open-help"]',touch);await inspect(key+" help");await physical('[data-action="close-modal"]',touch);
  assert.ok(!await evaluate('Boolean(document.querySelector(".modal"))'),key+" help closes");
  await physical('[data-action="open-data"]',touch);await inspect(key+" data");await physical('[data-action="close-modal"]',touch);
  assert.ok(!await evaluate('Boolean(document.querySelector(".modal"))'),key+" data closes");
  await physical('[data-action="setup-match"]',touch);await inspect(key+" setup match");
  await physical('#match-form button[type=submit]',touch);await inspect(key+" letters pick");
  const langSettings={language,sound:false,letterCount:9,secondsLetters:45,secondsNumbers:30,targetMin:10};
  const match=T.createMatch((process.env.LNG_UX_LONG_NAMES ? ["A".repeat(40),"B".repeat(40)] : ["Team A","Team B"]),"free");
  const letters={type:"letters",phase:"answers",settings:langSettings,tiles:[...(language==="el"?"ΠΟΡΤΑΝΕΙΣ":"STONEAIRL")],answers:language==="el"?["ΠΟΡΤΑ","ΝΕΡΟ"]:["STONE","AIR"],results:null,overrides:[null,null],recorded:false};
  await seed({view:"match",match,settings:langSettings,round:letters});
  await inspect(key+" letters answers");
  await physical('[data-action="check"]',touch);
  await inspect(key+" letters checked");
  const reveal=await evaluate('document.querySelector("[data-action=reveal]")?.disabled');
  if(reveal) { const selectors=await evaluate('[...document.querySelectorAll("[data-action=override][data-value=reject]")].map(e=>e.dataset.team)');for(const team of selectors)await physical('[data-action=override][data-value=reject][data-team="'+team+'"]',touch); }
  await physical('[data-action="reveal"]',touch);
  assert.equal((await read()).round.phase,"reveal");await inspect(key+" letters reveal");
  const revealed=await read();await reload();assert.deepEqual((await read()).round,revealed.round);
  const numbers={type:"numbers",phase:"answers",numbers:[1,2,3,4,5,6],target:21,solution:{steps:[{a:5,op:"*",b:4,result:20},{a:20,op:"+",b:1,result:21}]},answers:["5*4+1","5*4"],results:null,recorded:false,settings:langSettings};
  await seed({view:"match",match,settings:langSettings,round:numbers});
  await inspect(key+" numbers answers");await physical('[data-action=check]',touch);await inspect(key+" numbers checked");await physical('[data-action=reveal]',touch);assert.equal((await read()).round.phase,"reveal");await inspect(key+" numbers reveal");
  assert.deepEqual((await read()).round.points,[10,7]); // exact and one-away awards
  await seed({view:"home",settings:{language,sound:false}});
  await physical('[data-action=setup-tournament]',touch);await inspect(key+" tournament setup");
  await evaluate(`(()=>{const f=document.querySelector("#tournament-form");for(const [i,e] of [...f.querySelectorAll("[name=team]")].entries()){e.value=(i+1)+"-"+"Α".repeat(36);e.dispatchEvent(new Event("input",{bubbles:true}));}})()`);
  await physical('#tournament-form button[type=submit]',touch);await inspect(key+" 16team bracket");
  console.log("CELL PASS",key);
}
async function gestureMatrix() {
  const settings = { language: "en", sound: false, letterCount: 9 };
  const snapshots = [
    { view: "match", match: T.createMatch(["Team A", "Team B"], "standard"), settings,
      round: { type: "letters", phase: "answers", settings, tiles: [..."STONEAIRL"],
        answers: ["STONE", "AIR"], results: null, overrides: [null, null], recorded: false } },
    { view: "match", match: T.createMatch(["Team A", "Team B"], "free"), settings,
      round: { type: "numbers", phase: "answers", numbers: [1,2,3,4,5,6], target: 21,
        solution: { steps: [{ a:5,op:"*",b:4,result:20 },{ a:20,op:"+",b:1,result:21 }] },
        answers: ["5*4+1", "5*4"], results: null, recorded: false,
        settings: { ...settings, targetMin: 10 } } },
  ];
  const point = () => evaluate(`(() => {
    const e = document.querySelector("[data-action=reveal]");
    e.scrollIntoView({block:"center"});
    const r = e.getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  })()`);
  const results = [];
  const viewports = [[320,568,true],[390,844,true],[1024,768,false],
    [1366,768,false],[1600,900,false],[1920,1080,false]];
  // x/y offset, inter-click delay, native mouse click count (5 denotes a burst).
  // Touch dispatch does not set clickCount: the browser determines event.detail.
  const variants = [[0,0,180,2],[9,0,180,2],[15,0,180,1],
    [0,0,500,2],[0,0,500,1],[0,0,300,5]];
  for (const [w,h,touch] of viewports) {
    await command("Emulation.setDeviceMetricsOverride",
      {width:w,height:h,deviceScaleFactor:1,mobile:touch});
    await command("Emulation.setTouchEmulationEnabled",
      {enabled:touch,maxTouchPoints:touch?5:1});
    for (const snapshot of snapshots) {
      for (const variant of variants) {
        const [dx,dy,pause,count] = variant;
        await seed(snapshot);
        const p = await point();
        const dispatch = async (position, clickCount) => {
          if (touch) {
            await command("Input.dispatchTouchEvent",
              {type:"touchStart",touchPoints:[position]});
            await command("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
          } else {
            for (const type of ["mousePressed","mouseReleased"])
              await command("Input.dispatchMouseEvent",
                {type,...position,button:"left",clickCount});
          }
        };
        await dispatch(p,1);
        const after = await read();
        if (after.round.phase !== "reveal") {
          results.push({w,h,touch,kind:snapshot.round.type,variant,initialPhase:after.round.phase});
          continue;
        }
        const second = {x:p.x+dx,y:p.y+dy};
        let hit;
        for (let i=1;i<(count===5?5:2);i++) {
          await sleep(pause);
          hit = await evaluate(`document.elementFromPoint(${second.x},${second.y})?.closest("[data-action]")?.dataset.action`);
          await dispatch(second,count===5?i+1:count);
        }
        const last = await read();
        results.push({w,h,touch,kind:snapshot.round.type,variant,p,second,hit,
          phase:last.round.phase,history:last.match.history.length,
          tiles:last.round.tiles,numbers:last.round.numbers});
      }
    }
  }
  fs.writeFileSync(output("gestures.json"), JSON.stringify(results,null,2), {flag:"wx"});
  console.log("GESTURES",JSON.stringify(results.filter(r=>r.phase!=="reveal")));
  const initialFailures = results.filter(r => r.initialPhase !== undefined);
  assert.deepEqual(initialFailures, [], "the first explicit reveal must succeed");
  if (process.env.LNG_UX_REQUIRE_GESTURE_SAFE !== "0") {
    const rapid = results.filter(r => r.variant[2]===180 || r.variant[3]===5);
    assert.equal(rapid.length,48);
    assert.deepEqual(rapid.filter(r=>r.phase!=="reveal" || r.history!==1), [],
      "rapid same-area repeated pointer must preserve the scored reveal");
  }
}

async function main() {
  await openOfflineGame();
  const viewports = [[320,568,true],[360,800,true],[390,844,true],[1024,768,false],
    [1366,768,false],[1600,900,false],[1920,1080,false]];
  for (const language of ["el","en"]) {
    for (const [w,h,touch] of viewports) {
      try {
        await runCell(language,w,h,touch);
      } catch (e) {
        problems.push({label:language+" "+w,exception:e.message});
        console.log("CELL FAIL",language,w,e.message);
      }
    }
  }
  fs.writeFileSync(output("layout.json"),JSON.stringify({matrixRows,problems},null,2),{flag:"wx"});
  console.log("LAYOUT",matrixRows.length,"problems",JSON.stringify(problems));
  await gestureMatrix();
  console.log("NETWORK",requests.filter(u=>/^https?:/.test(u)),"EXCEPTIONS",exceptions);
  assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
  assert.deepEqual(exceptions,[]);
  assert.deepEqual(problems,[]);
  assert.equal(matrixRows.length,196);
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
