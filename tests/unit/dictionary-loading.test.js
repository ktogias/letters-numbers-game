"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createLanguageLoader, LANGUAGE_ASSETS } = require("../../src/dictionary.js");

function fixture() {
  const source = {};
  const requests = [];
  const controls = new Map();
  const creations = [];
  const loader = createLanguageLoader(source, (path) => {
    requests.push(path);
    return new Promise((resolve, reject) => controls.set(path, { resolve, reject }));
  }, (...args) => { creations.push(args); return args; });
  function provide(language, index) {
    const [path, key] = LANGUAGE_ASSETS[language][index];
    source[key] = index < 2 ? "WORD" : { common: ["WORD"], explained: {} };
    controls.get(path).resolve();
  }
  return { source, requests, controls, creations, loader, provide };
}

test("a language loads once on demand; sibling languages stay unloaded", async () => {
  const f = fixture();
  assert.equal(f.loader.get("en"), undefined);
  assert.deepEqual(f.requests, []);
  const en = f.loader.load("en");
  assert.equal(f.loader.load("en").promise, en.promise);
  assert.equal(f.loader.load("en", true), en);
  await Promise.resolve();
  assert.deepEqual(f.requests, LANGUAGE_ASSETS.en.map(([path]) => path));
  f.provide("en", 0);
  f.provide("en", 1);
  assert.equal(en.status, "loading");
  f.provide("en", 2);
  assert.equal(await en.promise, en);
  assert.equal(en.status, "ready");
  assert.equal(f.loader.load("en", true), en);
  assert.equal(f.creations.length, 1);
  assert.equal(f.loader.get("el"), undefined);
});

test("a failed asset cannot create a dictionary; retries wait for siblings and preserve completed data", async () => {
  const f = fixture();
  const el = f.loader.load("el");
  await Promise.resolve();
  f.controls.get("data/words-el.js").reject(new Error("missing"));
  f.provide("el", 1);
  // One script is still in flight; don't issue duplicate requests on retry.
  assert.equal(f.loader.load("el", true), el);
  f.provide("el", 2);
  assert.equal((await el.promise).status, "error");
  assert.equal(el.value, null);
  assert.equal(f.loader.load("el"), el);
  const retry = f.loader.load("el", true);
  await Promise.resolve();
  assert.deepEqual(f.requests.slice(3), ["data/words-el.js"]);
  f.provide("el", 0);
  assert.equal((await retry.promise).status, "ready");
  assert.equal(f.creations.length, 1);
});

test("script success without its required export is an error, never an empty dictionary", async () => {
  const f = fixture();
  const en = f.loader.load("en");
  await Promise.resolve();
  f.source.wordsEn = "";
  f.controls.get("data/words-en.js").resolve();
  f.provide("en", 1);
  f.provide("en", 2);
  assert.equal((await en.promise).status, "error");
  assert.equal(f.creations.length, 0);
  assert.throws(() => f.loader.load("__proto__"), /Unsupported/);
});

test("independent concurrent loads may settle in either order without crossing languages", async () => {
  const f = fixture();
  const el = f.loader.load("el");
  const en = f.loader.load("en");
  await Promise.resolve();
  for (const i of [2, 0, 1]) f.provide("en", i);
  assert.equal((await en.promise).status, "ready");
  assert.equal(el.status, "loading");
  for (const i of [1, 0, 2]) f.provide("el", i);
  assert.equal((await el.promise).status, "ready");
  assert.deepEqual(f.creations.map(([language]) => language), ["en", "el"]);
  assert.notEqual(en.value, el.value);
});
