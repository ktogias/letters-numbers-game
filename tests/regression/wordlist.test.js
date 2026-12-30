"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const greek = require("../../src/greek.js");
const letters = require("../../src/letters.js");
const { createDictionary } = require("../../src/dictionary.js");
const projectorWords = require("../../data/projector-words-el.js");

const ROOT = path.resolve(__dirname, "../..");
const WORDS_FILE = path.join(ROOT, "data", "words-el.js");
const text = require(WORDS_FILE);
const dict = createDictionary(text);

test("the word list header matches its content", () => {
  const header = fs.readFileSync(WORDS_FILE, "utf8").slice(0, 1200);
  const match = header.match(/Words: (\d+), lengths 2\.\.(\d+)/);
  assert.ok(match, "header with word count");
  assert.equal(dict.words.length, Number(match[1]));
  assert.equal(Number(match[2]), 10);
});

test("every word is normalised Greek of 2 to 10 letters, sorted and unique", () => {
  let previous = "";
  for (const word of dict.words) {
    assert.ok(word.length >= 2 && word.length <= 10, word);
    assert.ok(greek.isGreekWord(word), word);
    assert.equal(greek.normalize(word), word);
    assert.ok(word > previous, `${previous} >= ${word}`);
    previous = word;
  }
});

test("the list is large enough and contains everyday words", () => {
  assert.ok(dict.words.length > 250000);
  for (const word of ["σπίτι", "σχολείο", "δάσκαλος", "μολύβι", "δέντρο", "αστέρι", "αριθμός", "γράμματα"]) {
    assert.equal(dict.has(greek.normalize(word)), true, word);
  }
});

test("proper nouns and words longer than ten letters are excluded", () => {
  for (const word of ["ΑΘΗΝΑ", "ΑΑΧΕΝ", "ΑΖΤΕΚΟΙ"]) assert.equal(dict.has(word), false, word);
  assert.equal(dict.has(greek.normalize("ακυμάτιστους")), false); // 12 letters
});

test("projector forms are distinct dictionary words and explanations are readable", () => {
  const keys = new Set();
  for (const word of projectorWords.common.concat(Object.keys(projectorWords.explained))) {
    const key = greek.normalize(word);
    assert.ok(dict.has(key), word);
    assert.ok(!keys.has(key), word);
    assert.equal(word, word.normalize("NFC").toLocaleLowerCase("el"), word);
    keys.add(key);
  }
  for (const [word, explanation] of Object.entries(projectorWords.explained)) {
    assert.ok(explanation.trim() && !/[<>\n]/.test(explanation), word);
  }
});

test("the reported draw suggests familiar forms without changing dictionary answers", () => {
  const tiles = [..."ΥΥΡΟΟΩΔΦΠ"];
  const suggest = letters.createProjectorSuggestions(projectorWords, dict);
  const suggestions = suggest(tiles, 5);
  assert.equal(suggestions[0].word, "δώρου");
  assert.ok(suggestions.some(({ word }) => word === "δώρο"));
  const expanded = suggest(tiles, 20);
  assert.ok(expanded.some(({ word, explanation }) => word === "ύδωρ" && explanation.includes("νερό")));
  assert.ok(expanded.indexOf(expanded.find(({ word }) => word === "ύδωρ")) > expanded.findIndex(({ word }) => word === "δώρο"));
  for (const word of ["ΦΡΟΥΔΟΥ", "ΟΔΥΡΟΥ", "ΠΟΡΔΟΥ", "ΠΟΥΡΟΥ", "ΦΟΥΡΟΥ"]) {
    assert.ok(expanded.every((entry) => greek.normalize(entry.word) !== word), word);
  }
  for (const word of ["ΔΩΡΟΥ", "ΥΔΩΡ", "ΦΡΟΥΔΟΥ"]) {
    assert.equal(letters.checkWord(word, tiles, dict).status, "valid");
  }
});

test("the licence notice for the derived word list is present", () => {
  const notice = fs.readFileSync(path.join(ROOT, "data", "LICENSE-words-el.txt"), "utf8");
  assert.match(notice, /Mozilla Public License/);
  assert.match(notice, /GNU General Public License/);
  assert.match(notice, /GNU Lesser General Public License/);
  assert.match(notice, /The Initial Developer of the Original Code is Steve Stavropoulos/);
  assert.match(notice, /2002 Evripidis Papakostas/);
  assert.match(notice, /2006 Steve Stavropoulos/);
});

test("40 seeded legal nine-letter draws have a valid word of at least three letters", () => {
  const random = require("../../src/random.js");
  const candidates = dict.words.filter((word) => word.length >= 3 && word.length <= 9);
  for (let seed = 1; seed <= 40; seed += 1) {
    const source = letters.createLetterSource({ rng: random.seeded(seed) });
    const tiles = [];
    // Preserve the original representative distribution and check each call
    // through the production minimum-vowel/consonant selection guard.
    const kinds = ["vowel","vowel","vowel","consonant","consonant","consonant","consonant",seed % 2 ? "vowel" : "consonant","vowel"];
    for (const kind of kinds) {
      assert.equal(letters.allowedKinds(tiles)[kind], true);
      tiles.push(kind === "vowel" ? source.drawVowel() : source.drawConsonant());
    }
    assert.ok(candidates.some((word) => letters.canForm(word, tiles)), `seed ${seed}: ${tiles.join("")}`);
  }
});

test("the offline dictionary sources match the pins and the Greek notice travels with the list", () => {
  const { createHash } = require("node:crypto");
  const { gunzipSync } = require("node:zlib");
  const source = (name) => fs.readFileSync(path.join(ROOT, "data", "source", name));
  const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
  const greekHash = hash(gunzipSync(source("el_GR.dic.gz")));
  assert.equal(greekHash, "e5b9b9c2cf05bbc59e03fe302b462dae85968f822f4fc219a8ed2879d6943720");
  assert.equal(hash(source("hunspell-en_US-2026.02.25.zip")),
    "ac8e73310e951d88c52c2cf2ba54ceaca34f8486a81630ac8a75dc5f931179f9");
  assert.equal(hash(source("hunspell-en_GB-ise-2026.02.25.zip")),
    "d6fbb91ae7824c52fb02f74d7bc2cd9092f130faec60f42326a59437fa7247a3");
  const header = fs.readFileSync(WORDS_FILE, "utf8").split("*/", 1)[0];
  const notice = fs.readFileSync(path.join(ROOT, "data", "LICENSE-words-el.txt"), "utf8");
  assert.ok(header.includes(greekHash));
  assert.ok(header.replace(/^ \* ?/gm, "").includes(notice.trim()));
  assert.ok(fs.existsSync(path.join(ROOT, "data", "MPL-1.1.txt")));
});


test("modern common Greek words and calendar names retain their different policies", () => {
  const names = createDictionary(require("../../data/proper-names-el.js"));
  for (const word of ["ΣΕΛΦΙ", "ΤΑΜΠΛΕΤ", "ΛΑΠΤΟΠ", "ΜΠΛΟΓΚ"]) {
    assert.ok(dict.has(word), word);
    assert.equal(letters.checkWord(word, [...word], dict, { properNames: names }).status, "valid");
  }
  for (const word of ["ΙΑΝΟΥΑΡΙΟΣ", "ΦΛΕΒΑΡΗΣ", "ΜΑΡΤΙΟΣ", "ΣΕΠΤΕΜΒΡΗΣ", "ΔΕΚΕΜΒΡΙΟΣ", "ΠΑΣΧΑ", "ΘΕΟΦΑΝΕΙΑ"]) {
    assert.ok(names.has(word), word);
    assert.equal(dict.has(word), false, word);
    assert.equal(letters.checkWord(word, [...word], dict, { properNames: names }).status, "proper-name");
    assert.equal(letters.checkWord(word, [...word], dict, { properNames: names, allowProperNames: true }).status, "valid");
  }
  assert.equal(names.has("ΧΡΙΣΤΟΥΓΕΝΝΑ"), false); // 12 letters, impossible with supported draws
});
