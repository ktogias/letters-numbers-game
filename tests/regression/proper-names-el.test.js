"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createDictionary } = require("../../src/dictionary.js");
const { checkWord, classroomContent } = require("../../src/letters.js");
const { normalize } = require("../../src/greek.js");

const ordinary = createDictionary(require("../../data/words-el.js"));
const names = createDictionary(require("../../data/proper-names-el.js"));

// Common given names reported missing in the owner-directed review. Their
// coverage is an observable editorial requirement, not an exhaustive roster.
test("reported common names are admitted only with proper-name mode enabled", () => {
  const reported = ["Δημήτρης", "Δημήτριος", "Βασίλης", "Παναγιώτης",
    "Θανάσης", "Μιχάλης", "Στέλιος", "Σπύρος", "Αλέξης", "Αντώνης",
    "Ηλίας", "Μανώλης", "Χριστίνα"];
  for (const display of reported) {
    const word = normalize(display);
    const tiles = [...word];
    assert.equal(ordinary.hasListed(word), false, word);
    assert.equal(names.hasListed(word), true, word);
    assert.equal(checkWord(display, tiles, ordinary, { properNames: names }).status, "proper-name", word);
    const result = checkWord(display, tiles, ordinary, { properNames: names, allowProperNames: true });
    assert.equal(result.status, "valid", word);
    assert.equal(result.properName, true, word);
    assert.equal(result.length, tiles.length, word);
    assert.equal(checkWord(display, tiles.slice(1), ordinary,
      { properNames: names, allowProperNames: true }).status, "letters", word);
  }
});

test("the Greek name list spans familiar names and school geography categories", () => {
  const examples = {
    givenNames: ["Αλεξάνδρα", "Ελένη", "Βασιλική", "Ελευθέριος", "Ευαγγελία", "Νεκτάριος"],
    cities: ["Πάτρα", "Καλαμάτα", "Τρίκαλα", "Ναύπλιο", "Βιέννη", "Βαρσοβία"],
    islands: ["Κρήτη", "Σάμος", "Κάλυμνος", "Κάρπαθος", "Ικαρία"],
    mountains: ["Όλυμπος", "Παρνασσός", "Σμόλικας", "Χελμός", "Άτλας"],
    waters: ["Νείλος", "Αχελώος", "Ευρώτας", "Δούναβης", "Τριχωνίδα"],
    countries: ["Ελλάδα", "Αίγυπτος", "Καναδάς", "Κένυα", "Αρμενία", "Νιγηρία", "Τσεχία"],
    mythsAndAstronomy: ["Ηρακλής", "Αριάδνη", "Περσέας", "Κρόνος", "Σείριος"],
    calendar: ["Ιανουάριος", "Πάσχα"],
  };
  for (const [category, forms] of Object.entries(examples)) {
    for (const form of forms) {
      const word = normalize(form);
      assert.ok(names.hasListed(word), `${category}: ${form}`);
      assert.equal(checkWord(form, [...word], ordinary,
        { properNames: names, allowProperNames: true }).status, "valid", form);
    }
  }
});

test("expanded Greek proper-name data is canonical and cannot bypass ordinary or safety policy", () => {
  let previous = "";
  for (const word of names.words) {
    assert.match(word, /^[Α-Ω]{2,10}$/u);
    assert.equal(word, normalize(word));
    assert.ok(word > previous, `${previous} >= ${word}`);
    assert.equal(classroomContent(word, "el"), null, word);
    previous = word;
  }
  // Proper-name-only forms are never introduced into public suggestions.
  const projector = require("../../data/projector-words-el.js");
  for (const display of [...projector.common, ...Object.keys(projector.explained)]) {
    const word = normalize(display);
    if (names.hasListed(word)) assert.ok(ordinary.hasListed(word), word);
  }
  // Homographs in the ordinary dictionary retain their ordinary eligibility.
  for (const word of ["ΧΑΡΑ", "ΕΛΠΙΔΑ", "ΕΙΡΗΝΗ", "ΔΑΦΝΗ", "ΠΕΡΙΣΤΕΡΙ", "ΑΙΓΑΙΟ"]) {
    assert.ok(names.hasListed(word), word);
    assert.ok(ordinary.hasListed(word), word);
    for (const allowProperNames of [false, true]) {
      const result = checkWord(word, [...word], ordinary, { properNames: names, allowProperNames });
      assert.equal(result.status, "valid", word);
      assert.equal(result.properName, undefined, word);
    }
  }
  // Do not invent truncated names that happen to fit the tiles.
  assert.equal(names.hasListed("ΚΩΝΣΤΑΝΤΙΝΟΣ"), false);
  assert.equal(names.hasListed("ΘΕΣΣΑΛΟΝΙΚΗ"), false);
});
