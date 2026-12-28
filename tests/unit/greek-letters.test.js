"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const greek = require("../../src/greek.js");
const letters = require("../../src/letters.js");
const random = require("../../src/random.js");
const { createDictionary } = require("../../src/dictionary.js");

test("normalize removes accents, diaeresis and final sigma", () => {
  assert.equal(greek.normalize("τραπέζι"), "ΤΡΑΠΕΖΙ");
  assert.equal(greek.normalize("Προϊόντος"), "ΠΡΟΙΟΝΤΟΣ");
  assert.equal(greek.normalize("  ΐσως "), "ΙΣΩΣ");
  assert.equal(greek.normalize("ΰ"), "Υ");
});

test("isGreekWord rejects Latin look-alikes and digits", () => {
  assert.equal(greek.isGreekWord("ΚΑΛΟ"), true);
  // Latin K and O look like Greek letters but are not.
  assert.equal(greek.isGreekWord("KAΛO"), false);
  assert.equal(greek.isGreekWord("ΑΒ1"), false);
  assert.equal(greek.isGreekWord(""), false);
});

test("vowels and consonants partition the 24 letters", () => {
  assert.equal(greek.VOWELS.length, 7);
  assert.equal(greek.CONSONANTS.length, 17);
  assert.deepEqual([...new Set([...greek.VOWELS,...greek.CONSONANTS])].sort(), [..."ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ"].sort());
  assert.deepEqual([...greek.ALPHABET].sort(), [..."ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ"].sort());
  for (const v of greek.VOWELS) assert.equal(greek.isVowel(v), true);
  for (const c of greek.CONSONANTS) assert.equal(greek.isConsonant(c), true);
});

test("letter bags only produce letters of the requested kind", () => {
  const source = letters.createLetterSource({ rng: random.seeded(7) });
  for (let i = 0; i < 200; i += 1) {
    assert.equal(greek.isVowel(source.drawVowel()), true);
    assert.equal(greek.isConsonant(source.drawConsonant()), true);
  }
});

test("a bag is drawn without replacement until it refills", () => {
  const bag = letters.createBag({ Α: 2, Ε: 1 }, random.seeded(1));
  const firstCycle = [bag.draw(), bag.draw(), bag.draw()].sort();
  assert.deepEqual(firstCycle, ["Α", "Α", "Ε"]);
  assert.ok(["Α", "Ε"].includes(bag.draw()));
});

test("restoring a partial draw consumes the already drawn tiles", () => {
  const source = letters.createLetterSource({
    vowelTiles: { Α: 2, Ε: 1 },
    consonantTiles: { Β: 1, Γ: 1 },
    picked: ["Α", "Β", "Α"],
    rng: () => 0,
  });
  assert.equal(source.drawVowel(), "Ε");
  assert.equal(source.drawConsonant(), "Γ");
});

test("allowedKinds keeps the minimum vowels and consonants reachable", () => {
  const rules = { total: 9, minVowels: 3, minConsonants: 4 };
  // 5 consonants picked, 4 slots left, 3 vowels still needed: both allowed.
  assert.deepEqual(letters.allowedKinds([..."ΒΓΔΖΘ"], rules), { vowel: true, consonant: true });
  // 6 consonants, 3 slots left, 3 vowels needed: only vowels.
  assert.deepEqual(letters.allowedKinds([..."ΒΓΔΖΘΚ"], rules), { vowel: true, consonant: false });
  // 5 vowels, 4 slots left, 4 consonants needed: only consonants.
  assert.deepEqual(letters.allowedKinds([..."ΑΕΗΙΟ"], rules), { vowel: false, consonant: true });
  // Board full.
  assert.deepEqual(letters.allowedKinds([..."ΑΕΗΒΓΔΖΘΚ"], rules), { vowel: false, consonant: false });
});

test("canForm respects how many times each tile appears", () => {
  const tiles = [..."ΑΡΤΟΠΟΙΕΣ"];
  assert.equal(letters.canForm("ΠΟΤΟ", tiles), true);
  assert.equal(letters.canForm("ΠΑΠΑ", tiles), false);
  assert.equal(letters.canForm("ΟΟΟ", tiles), false);
});

test("checkWord classifies answers", () => {
  const dict = createDictionary("ΑΡΤΟΣ\nΠΟΤΟ\nΣΤΟΑ");
  const tiles = [..."ΑΡΤΟΠΟΙΕΣ"];
  assert.equal(letters.checkWord("άρτος", tiles, dict).status, "valid");
  assert.equal(letters.checkWord("", tiles, dict).status, "empty");
  assert.equal(letters.checkWord("τοστ", tiles, dict).status, "letters");
  assert.equal(letters.checkWord("ΠΟΡΤΑ", tiles, dict).status, "dictionary");
  assert.equal(letters.checkWord("porta", tiles, dict).status, "not-greek");
});

test("a presenter-accepted word becomes valid", () => {
  const dict = createDictionary("ΑΡΤΟΣ");
  const tiles = [..."ΑΡΤΟΠΟΙΕΣ"];
  assert.equal(letters.checkWord("ΠΟΡΤΑ", tiles, dict).status, "dictionary");
  dict.accept("ΠΟΡΤΑ");
  assert.equal(letters.checkWord("πόρτα", tiles, dict).status, "valid");
  dict.reject("ΠΟΡΤΑ");
  assert.equal(letters.checkWord("πόρτα", tiles, dict).status, "dictionary");
});

test("findLongestWords returns the longest formable words first", () => {
  const words = ["ΑΡΤΟΣ", "ΠΟΤΟ", "ΣΤΟΑ", "ΑΡΤΟΠΟΙΕΣ", "ΚΑΛΗΜΕΡΑ", "ΤΟ"];
  const best = letters.findLongestWords([..."ΑΡΤΟΠΟΙΕΣ"], words, 3);
  assert.deepEqual(best, ["ΑΡΤΟΠΟΙΕΣ", "ΑΡΤΟΣ", "ΠΟΤΟ"]);
});

test("classic scoring: only the longest valid word scores, nine letters double", () => {
  const rules = { total: 9, scoring: "longest" };
  const valid = (length) => ({ status: "valid", length });
  assert.deepEqual(letters.awardLetters([valid(6), valid(5)], rules), [6, 0]);
  assert.deepEqual(letters.awardLetters([valid(6), valid(6)], rules), [6, 6]);
  assert.deepEqual(letters.awardLetters([valid(9), null], rules), [18, 0]);
  assert.deepEqual(
    letters.awardLetters([{ status: "dictionary", length: 8 }, valid(4)], rules),
    [0, 4]
  );
  assert.deepEqual(letters.awardLetters([null, null], rules), [0, 0]);
});

test("default scoring: every valid word scores its own length", () => {
  const valid = (length) => ({ status: "valid", length });
  assert.deepEqual(letters.awardLetters([valid(6), valid(5)], { total: 9 }), [6, 5]);
  assert.deepEqual(letters.awardLetters([valid(9), { status: "letters", length: 7 }], { total: 9 }), [18, 0]);
  assert.deepEqual(letters.awardLetters([null, valid(3)], { total: 9 }), [0, 3]);
});

test("projector suggestions show only approved forms, with everyday words first", () => {
  const dict = createDictionary("ΔΩΡΟ\nΔΩΡΟΥ\nΥΔΩΡ\nΦΡΟΥΔΟΥ\nΠΟΡΔΟΥ\nΠΟΡΟ");
  const suggest = letters.createProjectorSuggestions({
    common: ["δώρο", "δώρου", "πυρ", "πόρο"],
    explained: { ύδωρ: "Παλιά λέξη για το νερό." },
  }, dict);
  const tiles = [..."ΥΥΡΟΟΩΔΦΠ"];
  const suggestions = suggest(tiles, 5);
  assert.deepEqual(suggestions.map((entry) => entry.word), ["δώρου", "δώρο", "πόρο", "ύδωρ"]);
  assert.equal(suggestions.at(-1).explanation, "Παλιά λέξη για το νερό.");
  assert.deepEqual(suggest(tiles, 1).map((entry) => entry.word), ["δώρου"]);
  assert.deepEqual(suggest([..."ΠΟΡΔΟΥ"], 5).map((entry) => entry.word), ["πόρο"]);
  assert.deepEqual(suggest([..."ΦΦΦΥΥ"], 5), []);
  assert.equal(letters.checkWord("ΦΡΟΥΔΟΥ", tiles, dict).status, "valid");
});

test("proper names are opt-in and still require Greek letters and available tiles", () => {
  const dict = createDictionary("ΠΟΤΑΜΙ\nΡΟΔΟΣ");
  const names = createDictionary("ΠΑΤΡΑ\nΜΑΡΙΑ\nΡΟΔΟΣ");
  const opts = { properNames: names, allowProperNames: false };
  assert.equal(letters.checkWord("Πάτρα", [..."ΠΑΤΡΑ"], dict, opts).status, "proper-name");
  assert.equal(letters.checkWord("Πάτρα", [..."ΠΑΤΡΑ"], dict, { ...opts, allowProperNames: true }).status, "valid");
  assert.equal(letters.checkWord("Πάτρα", [..."ΠΑΤΡΟ"], dict, { ...opts, allowProperNames: true }).status, "letters");
  assert.equal(letters.checkWord("Ρόδος", [..."ΡΟΔΟΣ"], dict, opts).status, "valid"); // ordinary-word homograph
  assert.equal(letters.checkWord("X", ["Χ"], dict, { ...opts, allowProperNames: true }).status, "not-greek");
});

test("English draws, vowel constraints, alphabet and normalisation are independent of Greek", () => {
  const source = letters.createLetterSource({ language: "en", rng: random.seeded(17) });
  for (let i = 0; i < 100; i += 1) {
    assert.match(source.drawVowel(), /^[AEIOU]$/);
    assert.match(source.drawConsonant(), /^[B-DF-HJ-NP-TV-Z]$/);
  }
  assert.deepEqual(letters.allowedKinds([..."BCDFGH"], { language: "en", total: 9, minVowels: 3, minConsonants: 4 }), { vowel: true, consonant: false });
  const dict = createDictionary("APPLE\nCAT");
  const tiles = [..."APPLECAT"];
  assert.equal(letters.checkWord("apple", tiles, dict, {language:"en"}).status, "valid");
  assert.equal(letters.checkWord("ΑPPLE", tiles, dict, {language:"en"}).status, "not-greek");
  assert.equal(letters.checkWord("apple", [..."APLECAT"].filter((c,i)=>i!==6), dict, {language:"en"}).status, "letters");
  assert.equal(letters.checkWord("apple", tiles, dict).status, "not-greek");
  const suggest = letters.createProjectorSuggestions({common:["apple", "cat", "άλογο"]}, dict, {language:"en"});
  assert.deepEqual(suggest(tiles).map((w)=>w.word), ["apple", "cat"]);
  // The Greek ranking metadata never changes English length ordering.
  const english = letters.createProjectorSuggestions({
    common: ["apple", "plate", "tale"],
    verbPractice: ["plate"],
    explained: { pale: "Light in colour." },
  }, createDictionary("APPLE\nPLATE\nTALE\nPALE"), {language:"en"});
  assert.deepEqual(english([..."APPLET"], 3).map((w)=>w.word), ["apple", "plate", "tale"]);
});

test("mode-specific judge approval can be reconsidered as an ordinary word; seeded names stay gated", () => {
  const dict = createDictionary("CAT");
  const names = createDictionary("LONDON");
  names.accept("XON");
  const opts = { language: "en", properNames: names };
  assert.equal(letters.checkWord("XON", [..."XON"], dict, {...opts, allowProperNames:true}).accepted, true);
  assert.equal(letters.checkWord("XON", [..."XON"], dict, opts).status, "dictionary");
  assert.equal(letters.checkWord("LONDON", [..."LONDON"], dict, opts).status, "proper-name");
});

test("ordinary and names-mode extra approvals are isolated, unlike shared listed words", () => {
  const ordinary = createDictionary("CAB\nROSE", ["XON", "CHILE"]);
  const names = createDictionary("CHILE\nROSE", ["XEN"]);
  const check = (word, allowProperNames) => letters.checkWord(word, [...word], ordinary, {
    language: "en", properNames: names, allowProperNames,
  });
  assert.equal(check("XON", false).accepted, true);
  assert.equal(check("XON", true).status, "dictionary");
  assert.equal(check("XEN", true).accepted, true);
  assert.equal(check("XEN", false).status, "dictionary");
  assert.equal(check("CHILE", false).status, "proper-name");
  assert.equal(check("CHILE", true).properName, true);
  for (const word of ["CAB", "ROSE"]) for (const mode of [false, true]) {
    assert.equal(check(word, mode).status, "valid");
    assert.equal(check(word, mode).properName, undefined);
  }
});

test("English proper names ignore whitespace and ASCII hyphens, but not other punctuation or non-ASCII letters", () => {
  const ordinary = createDictionary("APPLE");
  const names = createDictionary("NEWYORK"); // representative normalized multiword name
  const tiles = [..."NEWYORK"];
  const opts = { language: "en", properNames: names };
  for (const spelling of ["New York", "New-York", " New  York ", "NEWYORK"]) {
    assert.equal(letters.checkWord(spelling, tiles, ordinary, opts).status, "proper-name");
    const result = letters.checkWord(spelling, tiles, ordinary, { ...opts, allowProperNames: true });
    assert.equal(result.status, "valid");
    assert.equal(result.properName, true);
    assert.equal(result.word, "NEWYORK");
    assert.equal(result.length, 7);
  }
  for (const spelling of ["New.York", "New–York", "Néw York", "NΕw York"]) {
    assert.equal(letters.checkWord(spelling, tiles, ordinary, { ...opts, allowProperNames: true }).status, "not-greek");
  }
  assert.equal(letters.checkWord("New York", [..."NEWYOR"], ordinary, { ...opts, allowProperNames: true }).status, "letters");
  assert.equal(letters.checkWord("ap-ple", [..."APPLE"], ordinary, opts).status, "valid");
});

test("Greek symbol variants cannot be normalized into valid alphabet tiles", () => {
  for (const [input,regular] of [["ϐΑΡΟΣ","ΒΑΡΟΣ"],["ϑΕΑ","ΘΕΑ"],["ϕΩΣ","ΦΩΣ"],["ϖΑΙ","ΠΑΙ"]]) {
    assert.equal(greek.isGreekWord(greek.normalize(input)),false,input);
    assert.equal(letters.checkWord(input,[...regular],createDictionary(regular)).status,"not-greek");
  }
  assert.equal(greek.normalize("βάρος"),"ΒΑΡΟΣ");
});
test("dictionary seed approvals do not duplicate listed forms", () => {
  const d=createDictionary("ΑΒ\nΓΔ",["ΑΒ","ΕΖ","ΕΖ"]);
  assert.deepEqual(d.accepted,["ΕΖ"]);
  assert.equal(d.size,3);
  assert.equal(d.hasListed("ΑΒ"),true);
});

test("findLongestWords honours nonpositive and fractional limits", () => {
  const tiles = [..."ΑΡΤΟΠΟΙΕΣ"];
  const words = ["ΑΡΤΟΣ", "ΠΟΡΤΑ", "ΤΟ"];
  assert.deepEqual(letters.findLongestWords(tiles, words, -1), []);
  assert.deepEqual(letters.findLongestWords(tiles, words, 0), []);
  assert.equal(letters.findLongestWords(tiles, words, 1.8).length, 1);
});

test("classroom policy uses exact normalized forms in both languages and keeps ordinary words", () => {
  for (const [language, input, tiles, status] of [
    ["el", "μα-λάκας", "ΜΑΛΑΚΑΣ", "inappropriate"],
    ["el", "ΣΚΑΤΑ", "ΣΚΑΤΑ", "inappropriate"],
    ["el", "ΜΑΛΑΚΑ", "ΜΑΛΑΚΑ", "classroom-review"],
    ["en", "f-u c k", "FUCK", "inappropriate"],
    ["en", "BITCH", "BITCH", "classroom-review"],
    ["en", "CLASS", "CLASS", "valid"],
    ["en", "GAY", "GAY", "valid"],
    ["en", "LESBIAN", "LESBIAN", "valid"],
    ["el", "ΓΟΥΡΟΥΝΙ", "ΓΟΥΡΟΥΝΙ", "valid"],
    ["el", "ΜΑΛΑΚΟΣ", "ΜΑΛΑΚΟΣ", "valid"],
    ["el", "ΜΑΛΑΚΙΟ", "ΜΑΛΑΚΙΟ", "valid"],
    ["el", "ΑΡΧΙΔΟΥΚΑΣ", "ΑΡΧΙΔΟΥΚΑΣ", "valid"],
    ["el", "ΓΑΜΗΛΙΟΣ", "ΓΑΜΗΛΙΟΣ", "valid"],
    ["en", "WHORL", "WHORL", "valid"],
    ["el", "ΓΑΜΗΜΕΝΕ", "ΓΑΜΗΜΕΝΕ", "inappropriate"],
    ["en", "SLUTTY", "SLUTTY", "inappropriate"],
  ]) {
    const dictionary = { has: () => true };
    const result = letters.checkWord(input, [...tiles], dictionary,{language});
    assert.equal(result.status,status,input);
  }
  assert.equal(letters.checkWord("FUCK", [..."APPLE"], {has:()=>true}, {language:"en"}).status, "letters");
});

test("classroom filter can be disabled but projector suggestions always exclude marked forms", () => {
  const dictionary = { has: () => true };
  for (const [language, blocked, ambiguous, safe] of [
    ["el", "ΜΑΛΑΚΑΣ", "ΜΑΛΑΚΑ", "ΜΑΛΑΚΟΣ"],
    ["en", "FUCK", "BITCH", "CLASS"],
  ]) {
    for (const word of [blocked, ambiguous]) {
      assert.equal(letters.checkWord(word, [...word], dictionary, {language, classroomFilter:false}).status, "valid");
    }
    const suggest = letters.createProjectorSuggestions({
      common:[blocked,safe], verbPractice:[blocked,safe,ambiguous], explained:{[ambiguous]:"test meaning"}
    },dictionary,{language});
    assert.deepEqual(suggest([...blocked,...ambiguous,...safe],20).map(x=>x.word),[safe]);
  }
});

test("marked forms cannot bypass classroom policy via common, learned or name-only eligibility", () => {
  const absent = { has: () => false, hasListed: () => false };
  const common = { has: () => true, hasListed: () => true };
  const learned = { has: () => true, hasListed: () => false };
  for (const [dictionary, properNames] of [[common,absent],[learned,absent],[absent,common],[absent,learned]]) {
    for (const allowProperNames of [false,true]) {
      const options={language:"en",properNames,allowProperNames};
      assert.equal(letters.checkWord("BITCH",[..."BITCH"],dictionary,options).status,"classroom-review");
      assert.equal(letters.checkWord("FUCK",[..."FUCK"],dictionary,options).status,"inappropriate");
    }
  }
});

test("homographs of school words need a teacher ruling instead of an unappealable block", () => {
  const dictionary = { has: () => true };
  for (const word of ["ΜΑΛΑΚΙΑ", "ΜΑΛΑΚΙΩΝ", "ΚΑΡΙΟΛΑ", "ΚΑΥΛΟΣ", "ΚΩΛΟ", "ΚΩΛΟΥ", "ΚΩΛΩΝ"]) {
    assert.equal(letters.checkWord(word, [...word], dictionary).status, "classroom-review", word);
  }
});

test("a round never exhausts either bag, so tiles are drawn without replacement", () => {
  for (const tiles of [letters.DEFAULT_VOWEL_TILES, letters.DEFAULT_CONSONANT_TILES,
    letters.EN_VOWEL_TILES, letters.EN_CONSONANT_TILES]) {
    assert.ok(Object.values(tiles).reduce((a, b) => a + b, 0) >= 10);
  }
});

test("iota subscript is not silently dropped as if it were an accent", () => {
  assert.equal(greek.isGreekWord(greek.normalize("ᾳ")), false);
  assert.equal(greek.isGreekWord(greek.normalize("τῷ")), false);
  assert.equal(greek.normalize("άϊΐ"), "ΑΙΙ");
});

test("English calibrated and legacy finite bags retain all letters and consume saved tiles", () => {
  const count = tiles => Object.values(tiles).reduce((a,b) => a+b,0);
  for (const [version, vowels, consonants] of [
    [1,letters.LEGACY_EN_VOWEL_TILES,letters.LEGACY_EN_CONSONANT_TILES],
    [2,letters.EN_VOWEL_TILES,letters.EN_CONSONANT_TILES],
  ]) {
    assert.equal(count(vowels),42);
    assert.equal(count(consonants),56);
    const picked = ["A","S","S"];
    const source = letters.createLetterSource({language:"en",englishBagVersion:version,picked,rng:random.seeded(1927)});
    const drawnVowels = picked.filter(v=>Object.hasOwn(vowels,v));
    const drawnConsonants = picked.filter(c=>Object.hasOwn(consonants,c));
    for(let i=drawnVowels.length;i<count(vowels);i++) drawnVowels.push(source.drawVowel());
    for(let i=drawnConsonants.length;i<count(consonants);i++) drawnConsonants.push(source.drawConsonant());
    for(const [bag,draw] of [[vowels,drawnVowels],[consonants,drawnConsonants]]) {
      for(const [letter,n] of Object.entries(bag)) assert.equal(draw.filter(x=>x===letter).length,n,letter);
    }
  }
  assert.notDeepEqual(letters.EN_CONSONANT_TILES, letters.LEGACY_EN_CONSONANT_TILES);
});
