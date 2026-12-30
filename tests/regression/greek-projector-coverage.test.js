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
// Characterization of the previous policy using the exact same curated words:
// no practice grouping, explanations only after familiar entries run out.
const longestOnly = letters.createProjectorSuggestions(
  { common: list.common, explained: list.explained }, dictionary
);
const practice = new Set(list.verbPractice.map(greek.normalize));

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
  let previousPractice = 0, currentPractice = 0;
  let previousExplained = 0, currentExplained = 0;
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
    const previous = longestOnly(tiles, 5);
    assert.equal(choices[0]?.word, previous[0]?.word, `first suggestion changed on ${tiles.join("")}`);
    assert.ok(Math.max(0, ...choices.map((choice) => choice.length)) >=
      Math.max(0, ...previous.map((choice) => choice.length)), "longest displayed length regressed");
    assert.equal(choices.length, previous.length, "candidate availability changed");
    previousPractice += previous.filter(({word}) => practice.has(greek.normalize(word))).length;
    currentPractice += choices.filter(({word}) => practice.has(greek.normalize(word))).length;
    previousExplained += Number(previous.some(({explanation}) => explanation));
    currentExplained += Number(choices.some(({explanation}) => explanation));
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
  metrics.push({ total, empty, best: best / samples, first: first / samples,
    previousPractice, currentPractice, previousExplained, currentExplained });
}

test("Greek curated projector suggestions cover varied legal draws", (t) => {
  const targets = { 6: [36, 3.4], 7: [12, 4.4], 8: [4, 5.0], 9: [3, 5.4], 10: [1, 6.0] };
  for (const result of metrics) {
    t.diagnostic(JSON.stringify(result));
    const [maxEmpty, minMean] = targets[result.total];
    assert.ok(result.empty <= maxEmpty, `${result.total}: ${result.empty} empty draws`);
    assert.ok(result.first >= minMean, `${result.total}: mean first suggestion ${result.first}`);
    assert.ok(result.currentPractice < result.previousPractice, "practice paradigms still dominate equally often");
    assert.ok(result.currentExplained > result.previousExplained, "explained words did not gain visible slots");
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
  assert.ok(practice.has("ΕΔΕΣΑ") && !practice.has("ΚΑΔΟΣ"));
  assert.equal(practice.size, list.verbPractice.length, "practice metadata repeats a normalized form");
  const common = new Set(list.common);
  for (const word of list.verbPractice) assert.ok(common.has(word), `unlisted practice form: ${word}`);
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


test("Greek projector balances practice paradigms and an explained example without losing the longest familiar word", () => {
  const tiles = [..."ΕΣΚΕΔΟΗΑΒ"];
  const choices = suggest(tiles, 5);
  assert.deepEqual(choices.map((entry) => entry.word), ["έδεσα", "κάδος", "βάση", "δάση", "βοσκή"]);
  assert.ok(choices.at(-1).explanation);
  assert.deepEqual(suggest(tiles, 1).map((entry) => entry.word), ["έδεσα"]);
  assert.deepEqual(suggest(tiles, 2).map((entry) => entry.word), ["έδεσα", "κάδος"]);
  for (const limit of [1, 2, 3, 5, 20]) {
    const result = suggest(tiles, limit);
    assert.ok(result.length <= limit);
    assert.equal(new Set(result.map((entry) => greek.normalize(entry.word))).size, result.length);
    assert.equal(result[0].word, "έδεσα");
    for (const entry of result) assert.ok(letters.canForm(greek.normalize(entry.word), tiles));
  }
});

test("a substantially shorter explained entry cannot displace a familiar form", () => {
  const tiles = [..."ΕΣΠΕΠΤΡΑΙ"];
  // All entries are from the actual Greek dictionary. The artificial
  // grouping isolates the one-letter replacement bound.
  const suggest = letters.createProjectorSuggestions({
    common: ["πατέρες", "περάσει", "περάστε"],
    verbPractice: ["περάσει", "περάστε"],
    explained: { πείρα: "Δοκιμή." },
  }, dictionary);
  assert.deepEqual(suggest(tiles, 3).map(({word}) => word), ["πατέρες", "περάσει", "περάστε"]);
  assert.deepEqual(suggest(tiles, 4).map(({word}) => word), ["πατέρες", "περάσει", "περάστε", "πείρα"]);
  assert.deepEqual(suggest(tiles, 0), []);
  assert.deepEqual(suggest(tiles, 2.5), []);
});

// The educational reservation bounds a length loss, not a length gain.
test("a longer explained entry can replace a shorter secondary familiar one", () => {
  const tiles = [..."ΝΗΔΕΣΟ"];
  const familiar = letters.createProjectorSuggestions({ ...list, explained: {} }, dictionary);
  const baseline = familiar(tiles, 5);
  const selected = suggest(tiles, 5);
  assert.deepEqual(baseline.map(({word}) => word), ["νέος", "δεν", "νέο", "δε", "σε"]);
  assert.deepEqual(selected.slice(0, -1), baseline.slice(0, -1));
  assert.equal(selected.at(-1).word, "δόση");
  assert.ok(selected.at(-1).explanation);
  assert.equal(selected.at(-1).length - baseline.at(-1).length, 2);
});
