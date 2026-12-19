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
  assert.ok(suggestions.some(({ word, explanation }) => word === "ύδωρ" && explanation.includes("νερό")));
  for (const word of ["ΦΡΟΥΔΟΥ", "ΟΔΥΡΟΥ", "ΠΟΡΔΟΥ", "ΠΟΥΡΟΥ", "ΦΟΥΡΟΥ"]) {
    assert.ok(suggestions.every((entry) => greek.normalize(entry.word) !== word), word);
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
});

test("every nine-letter draw from the bags has a valid word of three or more letters", () => {
  // Characterisation over fixed seeds: the bag distribution and minimum
  // vowel rule should never leave the children without a reasonable answer.
  const random = require("../../src/random.js");
  for (let seed = 1; seed <= 40; seed += 1) {
    const source = letters.createLetterSource({ rng: random.seeded(seed) });
    const tiles = [];
    for (let i = 0; i < 3; i += 1) tiles.push(source.drawVowel());
    for (let i = 0; i < 4; i += 1) tiles.push(source.drawConsonant());
    tiles.push(seed % 2 ? source.drawVowel() : source.drawConsonant());
    tiles.push(source.drawVowel());
    const best = letters.findLongestWords(tiles, dict.words, 1);
    assert.ok(best.length === 1 && best[0].length >= 3, `seed ${seed}: ${tiles.join("")}`);
  }
});
