"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const words = require("../../data/words-en.js").split("\n");
const { common, explained } = require("../../data/projector-words-en.js");
const properEn = require("../../data/proper-names-en.js").split("\n");
const properEl = require("../../data/proper-names-el.js").split("\n");
const root = path.resolve(__dirname, "../..");

test("English offline list is a substantial sorted set of normalized word forms", () => {
  const unique = new Set(words);
  assert.ok(words.length > 50_000);
  assert.equal(unique.size, words.length);
  assert.deepEqual([...words].sort(), words);
  assert.ok(words.every((word) => /^[A-Z]{2,10}$/.test(word)));
  for (const word of ["CAT", "CATS", "WALK", "WALKED", "WALKING", "HAPPIEST", "READING", "TEACHER", "TEACHERS"]) {
    assert.ok(unique.has(word), word);
  }
  assert.ok(!unique.has("LONDON"));
  assert.ok(!unique.has("EVEREST"));
  assert.ok(!unique.has("FUCK"));
  assert.ok(!unique.has("FUCKING"));
  const file = fs.readFileSync(path.join(root, "data/words-en.js"), "utf8");
  const licence = fs.readFileSync(path.join(root, "data/LICENSE-words-en.txt"), "utf8");
  assert.match(file, /Copyright 2000-2026 by Kevin Atkinson/);
  assert.match(licence, /Permission to use, copy, modify, distribute, and sell any part of SCOWLv2/);
});

test("English projector suggestions are approved dictionary forms, not unexplained arbitrary words", () => {
  assert.ok(common.length > 500);
  assert.equal(new Set(common).size, common.length);
  const dictionary = new Set(words);
  for (const word of [...common, ...Object.keys(explained)]) {
    assert.ok(dictionary.has(word.toUpperCase()), word);
  }
  assert.ok(Object.values(explained).every((description) => description.length > 5));
  assert.ok(!common.some((word) => Object.hasOwn(explained, word)));
});

test("proper-name examples are separate normalized lists covering each requested category", () => {
  for (const [entries, pattern, examples] of [
    [properEn, /^[A-Z]{2,10}$/, ["ALICE", "LONDON", "EVEREST", "GREECE"]],
    [properEl, /^[Α-Ω]{2,10}$/, ["ΜΑΡΙΑ", "ΠΑΤΡΑ", "ΟΛΥΜΠΟΣ", "ΕΛΛΑΔΑ"]],
  ]) {
    assert.ok(entries.every((word) => pattern.test(word)));
    assert.equal(new Set(entries).size, entries.length);
    for (const sample of examples) assert.ok(entries.includes(sample), sample);
  }
});

test("known abbreviation-only forms are excluded without removing ordinary homographs", () => {
  const dictionary = new Set(words);
  for (const word of "ABBR ABBREV ABBREVS ADJ ADV ASAP AKA APPROX ASSN ASSOC AVG BLDG BLVD CF DEPT ETC EXCL GOVT INCL INTL KPH LTD MISC MPH MTN NATL OZ PG PP QTY RESP RPM TSP TBSP UNIV VS WK YR YRS".split(" ")) {
    assert.ok(!dictionary.has(word), word);
  }
  for (const word of ["ID", "AD", "CORPS", "FIG", "MIN", "REF", "TEMP", "AM", "US"]) {
    assert.ok(dictionary.has(word), word);
  }
});

test("abbreviation-only entries require judge adjudication in both modes", () => {
  const { createDictionary } = require("../../src/dictionary.js");
  const { checkWord } = require("../../src/letters.js");
  const dictionary = createDictionary(words.join("\n"));
  const properNames = createDictionary(properEn.join("\n"));
  for (const allowProperNames of [false, true]) {
    const options = { language: "en", properNames, allowProperNames };
    assert.equal(checkWord("ABBR", [..."ABBREIONT"], dictionary, options).status, "dictionary");
    assert.equal(checkWord("ASAP", [..."ASAPELNOT"], dictionary, options).status, "dictionary");
    assert.equal(checkWord("ID", [..."IDRECTION"], dictionary, options).status, "valid");
  }
});

test("Roman numerals are not words, while real words made of the same letters stay", () => {
  const listed = new Set(require("../../data/words-en.js").split("\n"));
  const numeral = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;
  assert.deepEqual([...listed].filter((word) => numeral.test(word)), ["DIV", "MI", "MIX", "XI"]);
  for (const word of ["DIM", "CIVIL", "LIVID", "MILD", "VIM", "ILL"]) assert.ok(listed.has(word), word);
});
