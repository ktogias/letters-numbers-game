"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const greek = require("../../src/greek.js");
const letters = require("../../src/letters.js");
const random = require("../../src/random.js");
const { createDictionary } = require("../../src/dictionary.js");
const { readFileSync } = require("node:fs");
const { gunzipSync } = require("node:zlib");
const path = require("node:path");
const list = require("../../data/projector-words-el.js");
const dictionary = createDictionary(require("../../data/words-el.js"));
const suggest = letters.createProjectorSuggestions(list, dictionary);

// A deterministic sample of legal production draws, with choices varied where
// the configured minima permit. This checks coverage, not an exhaustive
// proof or a target for substituting unchecked full-dictionary suggestions.
const samples = 400;
const metrics = [];
for (const total of [6, 7, 8, 9, 10]) {
  // Six is a custom draw size, not a grade preset. Two of each kind
  // permits varied legal selections; the school presets retain their minima.
  const minimum = total === 6 ? 2 : total === 7 ? 3 : 4;
  const rng = random.seeded(257319 + total);
  let empty = 0;
  let best = 0;
  let first = 0;
  for (let i = 0; i < samples; i += 1) {
    const source = letters.createLetterSource({ rng });
    const tiles = [];
    while (tiles.length < total) {
      const allowed = letters.allowedKinds(tiles, { total, minVowels: minimum, minConsonants: minimum });
      const vowel = allowed.vowel && (!allowed.consonant || rng() < 0.5);
      assert.ok(vowel || allowed.consonant);
      tiles.push(vowel ? source.drawVowel() : source.drawConsonant());
    }
    const choices = suggest(tiles, 5);
    if (!choices.length) empty += 1;
    best += Math.max(0, ...choices.map((choice) => choice.length));
    first += choices[0]?.length ?? 0;
    for (const choice of choices) {
      const normalized = greek.normalize(choice.word);
      assert.ok(letters.canForm(normalized, tiles));
      assert.equal(letters.checkWord(choice.word, tiles, dictionary).status, "valid");
      assert.equal(choice.length, normalized.length);
    }
  }
  metrics.push({ total, empty, best: best / samples, first: first / samples });
}

test("Greek curated projector suggestions cover varied legal draws", (t) => {
  const targets = { 6: [36, 3.4], 7: [12, 4.4], 8: [4, 5.0], 9: [3, 5.4], 10: [1, 6.0] };
  for (const result of metrics) {
    t.diagnostic(JSON.stringify(result));
    const [maxEmpty, minMean] = targets[result.total];
    assert.ok(result.empty <= maxEmpty, `${result.total}: ${result.empty} empty draws`);
    assert.ok(result.first >= minMean, `${result.total}: mean first suggestion ${result.first}`);
  }
});

// Accentless membership alone is not sufficient for words displayed to pupils.
// Compare to the pinned source's actual spelling; these four explicitly curated
// loanwords are the independent additions listed by the dictionary generator.
test("Greek projector spellings match the accented source and avoid flagged forms", () => {
  const source = gunzipSync(readFileSync(path.join(__dirname, "../../data/source/el_GR.dic.gz")));
  const spellings = new Set(new TextDecoder("iso-8859-7").decode(source).split(/\r?\n/).slice(1)
    .map((line) => line.trim().split("/", 1)[0].normalize("NFC")));
  const loans = new Set(["σέλφι", "τάμπλετ", "λάπτοπ", "μπλογκ"]);
  const seen = new Set();
  for (const word of list.common.concat(Object.keys(list.explained))) {
    const key = greek.normalize(word);
    assert.ok(!seen.has(key), word);
    assert.ok(dictionary.hasListed(key), word);
    assert.ok(spellings.has(word) || loans.has(word), `accented source mismatch: ${word}`);
    assert.equal(letters.classroomContent(key), null, word);
    seen.add(key);
  }
});
