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
  assert.match(file, /SCOWL en_GB-ise 2026\.02\.25/);
  assert.match(file, /4fdb00d235ac2f0634f455f757ba15036261f1557e1b693ac264ee42dbd7c7eb/);
  assert.match(file, /e5478627cc7413a2874134b518c9a3dc667a8886414c72ed47eea65185bd3a88/);
  assert.match(licence, /hunspell-en_GB-ise-2026\.02\.25\.zip/);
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
    [properEn, /^[A-Z]{2,10}$/, ["ALICE", "LONDON", "EVEREST", "GREECE", "JANUARY", "CHRISTMAS"]],
    [properEl, /^[Α-Ω]{2,10}$/, ["ΜΑΡΙΑ", "ΠΑΤΡΑ", "ΟΛΥΜΠΟΣ", "ΕΛΛΑΔΑ"]],
  ]) {
    assert.ok(entries.every((word) => pattern.test(word)));
    assert.equal(new Set(entries).size, entries.length);
    assert.deepEqual([...entries].sort(), entries);
    for (const sample of examples) assert.ok(entries.includes(sample), sample);
  }
});

test("the curated English list includes all single-token EU country names that fit the draw", () => {
  // Public labels: https://european-union.europa.eu/principles-countries-history/eu-countries_en
  // NETHERLANDS is eleven letters: omit it rather than truncate it.
  const shortlist = "AUSTRIA BELGIUM BULGARIA CROATIA CYPRUS CZECHIA DENMARK ESTONIA FINLAND FRANCE GERMANY GREECE HUNGARY IRELAND ITALY LATVIA LITHUANIA LUXEMBOURG MALTA POLAND PORTUGAL ROMANIA SLOVAKIA SLOVENIA SPAIN SWEDEN".split(" ");
  for (const country of shortlist) assert.ok(properEn.includes(country), country);
  assert.ok(!properEn.includes("NETHERLANDS"));
});

test("attested Greek city variants are admitted alongside the familiar existing spellings", () => {
  for (const spelling of ["ΜΑΡΣΕΙΓ", "ΜΑΣΣΑΛΙΑ", "ΒΑΛΕΤΑ", "ΒΑΛΕΤΤΑ"]) {
    assert.ok(properEl.includes(spelling), spelling);
  }
});

test("all bundled names preserve ordinary homographs and proper-only mode and tile rules", () => {
  const { createDictionary } = require("../../src/dictionary.js");
  const { checkWord } = require("../../src/letters.js");
  for (const [language, entries, ordinaryWords] of [
    ["en", properEn, words], ["el", properEl, require("../../data/words-el.js").split("\n")],
  ]) {
    const dictionary = createDictionary(ordinaryWords.join("\n"));
    const properNames = createDictionary(entries.join("\n"));
    const ordinary = new Set(ordinaryWords);
    for (const word of entries) {
      const opts = { language, properNames, allowProperNames: false };
      if (ordinary.has(word)) {
        for (const allowProperNames of [false, true]) {
          const result = checkWord(word, [...word], dictionary, { ...opts, allowProperNames });
          assert.equal(result.status, "valid", word);
          assert.equal(result.properName, undefined, word);
        }
        continue;
      }
      assert.equal(checkWord(word, [...word], dictionary, opts).status, "proper-name", word);
      const enabled = { ...opts, allowProperNames: true };
      const result = checkWord(word, [...word], dictionary, enabled);
      assert.equal(result.status, "valid", word);
      assert.equal(result.properName, true, word);
      assert.equal(result.length, word.length, word);
      assert.equal(checkWord(word, [...word].slice(1), dictionary, enabled).status, "letters", word);
    }
  }
});

test("known abbreviation-only forms are excluded without removing ordinary homographs", () => {
  const dictionary = new Set(words);
  for (const word of "ABBR ABBREV ABBREVS ADJ ADV ASAP AKA APPROX ASSN ASSOC AVG BLDG BLVD CF DEPT ETC EXCL GOVT INCL INTL KPH LTD MISC MPH MTN NATL OZ PG PP QTY RESP RPM TSP TBSP UNIV VS WK YR YRS KG BPM VHF SSH HDQRS PREV KM HP HR HRS".split(" ")) {
    assert.ok(!dictionary.has(word), word);
  }
  for (const word of ["ID", "AD", "CORPS", "FIG", "MIN", "REF", "TEMP", "AM", "US", "PSST"]) {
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


test("common American and British variants work in either proper-name mode", () => {
  const { createDictionary } = require("../../src/dictionary.js");
  const { checkWord } = require("../../src/letters.js");
  const dictionary = createDictionary(words.join("\n"));
  const properNames = createDictionary(properEn.join("\n"));
  for (const allowProperNames of [false, true]) {
    const options = { language: "en", properNames, allowProperNames };
    for (const word of ["GRAY", "GREY", "COLOR", "COLOUR", "CENTER", "CENTRE", "FAVORITE", "FAVOURITE",
      "NEIGHBOR", "NEIGHBOUR", "ORGANIZE", "ORGANISE", "LITER", "LITRE", "THEATER", "THEATRE"]) {
      assert.equal(checkWord(word, [...word], dictionary, options).status, "valid", word);
    }
    for (const word of ["KG", "BPM", "VHF", "SSH", "HDQRS", "PREV", "KM", "HP", "HR", "HRS"]) {
      assert.equal(checkWord(word, [...word], dictionary, options).status, "dictionary", word);
    }
    assert.equal(checkWord("PSST", [..."PSST"], dictionary, options).status, "valid");
  }
});

test("seven-letter English draws have useful curated suggestions", () => {
  const random = require("../../src/random.js");
  const letters = require("../../src/letters.js");
  const { createDictionary } = require("../../src/dictionary.js");
  const dictionary = createDictionary(words.join("\n"));
  const suggestions = letters.createProjectorSuggestions({ common, explained }, dictionary, { language: "en" });
  let empty = 0;
  const rng = random.seeded(7654321);
  for (let i = 0; i < 200; i += 1) {
    const source = letters.createLetterSource({ rng, language: "en" });
    const tiles = Array.from({ length: 7 }, (_, j) => j < 3 ? source.drawVowel() : source.drawConsonant());
    const choices = suggestions(tiles, 5);
    if (!choices.length) empty += 1;
    for (const choice of choices) assert.ok(letters.canForm(choice.word.toUpperCase(), tiles));
  }
  assert.ok(empty <= 20, `too many empty draws: ${empty}/200`);
});
