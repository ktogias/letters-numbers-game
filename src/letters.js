/*
 * Letters round: drawing vowels and consonants, checking a declared word and
 * finding the longest possible words.
 */
(function (root, factory) {
  const isNode = typeof module === "object" && module.exports;
  const deps = isNode
    ? { greek: require("./greek.js"), random: require("./random.js"), classroom: require("./classroom.js") }
    : { greek: root.LNG.greek, random: root.LNG.random, classroom: root.LNG.classroom };
  const api = factory(deps.greek, deps.random, deps.classroom);
  if (isNode) {
    module.exports = api;
  } else {
    root.LNG.letters = api;
  }
})(typeof self !== "undefined" ? self : this, function (greek, random, classroom) {
  "use strict";

  /*
   * Tile counts for the two bags. They follow the letter frequencies of the
   * Greek word list (see knowledge/requirements/letters-round.md),
   * rounded, with rare letters kept at one or two tiles so that every letter
   * can appear but seldom does.
   */
  const DEFAULT_VOWEL_TILES = Object.freeze({
    Α: 11, Ε: 9, Ο: 9, Ι: 8, Η: 5, Υ: 4, Ω: 4,
  });
  const DEFAULT_CONSONANT_TILES = Object.freeze({
    Σ: 7, Τ: 7, Ν: 7, Ρ: 5, Κ: 5, Μ: 4, Π: 4, Λ: 4,
    Γ: 3, Δ: 3, Θ: 2, Φ: 2, Χ: 2, Β: 2, Ζ: 1, Ξ: 1, Ψ: 1,
  });

  // Legacy English distribution: only used for an already started v1 draw.
  // Y remains a consonant. Preserving the old finite bag avoids adding tiles
  // on reload or silently changing the remaining letters of an active round.
  const LEGACY_EN_VOWEL_TILES = Object.freeze({ A: 9, E: 12, I: 9, O: 8, U: 4 });
  const LEGACY_EN_CONSONANT_TILES = Object.freeze({ B: 2, C: 2, D: 4, F: 2, G: 3,
    H: 2, J: 1, K: 1, L: 4, M: 2, N: 6, P: 2, Q: 1, R: 6, S: 4, T: 6,
    V: 2, W: 2, X: 1, Y: 2, Z: 1 });
  // Version 2: separate type-letter frequencies in the bundled English list,
  // apportioned to the same 42/56 tile counts with at least one of each letter
  // (Decision 0013). This does not deem arbitrary dictionary words classroom-safe.
  const EN_VOWEL_TILES = Object.freeze({ A: 8, E: 14, I: 9, O: 7, U: 4 });
  const EN_CONSONANT_TILES = Object.freeze({ B: 2, C: 3, D: 4, F: 1, G: 3,
    H: 2, J: 1, K: 1, L: 5, M: 2, N: 5, P: 2, Q: 1, R: 6, S: 8, T: 5,
    V: 1, W: 1, X: 1, Y: 1, Z: 1 });
  function normalizeWord(text, language = "el") {
    if (language !== "en") return greek.normalize(text);
    // Like Greek, ignore whitespace and ASCII hyphens; uppercase ASCII letters
    // only, retaining other characters so alphabet validation can reject them.
    return typeof text === "string" ? text.replace(/[\s-]+/g, "").replace(/[a-z]/g, (c) => c.toUpperCase()) : "";
  }
  function classroomContent(input, language = "el") {
    const word = normalizeWord(input, language);
    const list = classroom.LISTS[language === "en" ? "en" : "el"];
    if (list.blocked.has(word)) return "inappropriate";
    if (list.review.has(word)) return "classroom-review";
    return null;
  }

  function validWord(word, language) {
    return language === "en" ? /^[A-Z]+$/.test(word) : greek.isGreekWord(word);
  }

  const DEFAULT_RULES = Object.freeze({
    total: 9,
    minVowels: 4,
    minConsonants: 4,
    allLettersBonus: true,
    /** "own": every valid word scores; "longest": only the longest scores. */
    scoring: "own",
  });

  function expandTiles(counts) {
    const tiles = [];
    for (const letter of Object.keys(counts)) {
      for (let i = 0; i < counts[letter]; i += 1) tiles.push(letter);
    }
    return tiles;
  }

  /** A bag that is drawn without replacement and refilled when empty. */
  function createBag(counts, rng, picked = []) {
    const full = expandTiles(counts);
    let remaining = random.shuffle(rng, full);
    for (const tile of picked) {
      const index = remaining.indexOf(tile);
      if (index !== -1) remaining.splice(index, 1);
    }
    return {
      draw() {
        if (remaining.length === 0) remaining = random.shuffle(rng, full);
        return remaining.pop();
      },
      get remaining() {
        return remaining.length;
      },
    };
  }

  function createLetterSource(options) {
    const opts = options || {};
    const rng = opts.rng || random.system;
    const picked = opts.picked || [];
    const english = opts.language === "en";
    const legacyEnglish = opts.englishBagVersion === 1;
    const englishVowels = legacyEnglish ? LEGACY_EN_VOWEL_TILES : EN_VOWEL_TILES;
    const englishConsonants = legacyEnglish ? LEGACY_EN_CONSONANT_TILES : EN_CONSONANT_TILES;
    const vowels = createBag(opts.vowelTiles || (english ? englishVowels : DEFAULT_VOWEL_TILES), rng, picked);
    const consonants = createBag(
      opts.consonantTiles || (english ? englishConsonants : DEFAULT_CONSONANT_TILES),
      rng,
      picked
    );
    return {
      drawVowel: () => vowels.draw(),
      drawConsonant: () => consonants.draw(),
    };
  }

  function countKinds(picked, language) {
    let vowels = 0;
    for (const letter of picked) if (language === "en" ? Object.hasOwn(EN_VOWEL_TILES, letter) : greek.isVowel(letter)) vowels += 1;
    return { vowels, consonants: picked.length - vowels };
  }

  /**
   * Whether the next tile may be a vowel / consonant without making the
   * minimum vowel or consonant count impossible to reach.
   */
  function allowedKinds(picked, rules) {
    const r = Object.assign({}, DEFAULT_RULES, rules);
    const { vowels, consonants } = countKinds(picked, r.language);
    const slotsLeft = r.total - picked.length;
    if (slotsLeft <= 0) return { vowel: false, consonant: false };
    const vowelsNeeded = Math.max(0, r.minVowels - vowels);
    const consonantsNeeded = Math.max(0, r.minConsonants - consonants);
    return {
      vowel: slotsLeft - 1 >= consonantsNeeded,
      consonant: slotsLeft - 1 >= vowelsNeeded,
    };
  }

  function letterCounts(letters) {
    const counts = new Map();
    for (const letter of letters) {
      counts.set(letter, (counts.get(letter) || 0) + 1);
    }
    return counts;
  }

  /** True when `word` (normalised) can be spelt with the given tiles. */
  function canForm(word, letters) {
    const available = letterCounts(letters);
    for (const ch of word) {
      const n = available.get(ch) || 0;
      if (n === 0) return false;
      available.set(ch, n - 1);
    }
    return true;
  }

  /**
   * Check a declared word.
   * Returns { status, word, length } where status is one of
   * "valid", "empty", "not-greek" (legacy code: wrong alphabet),
   * "letters" (unavailable tiles), "dictionary" (not found), or
   * "proper-name" (known proper name while that mode is disabled),
   * "inappropriate" (blocked) or "classroom-review" (explicit ruling required).
   */
  function checkWord(input, letters, dictionary, options = {}) {
    const { language = "el", properNames, allowProperNames = false, classroomFilter = true } = options;
    const word = normalizeWord(input, language);
    if (!word) return { status: "empty", word, length: 0 };
    if (!validWord(word, language)) {
      return { status: "not-greek", word, length: word.length };
    }
    if (!canForm(word, letters)) {
      return { status: "letters", word, length: word.length };
    }
    // Evaluate before bundled and learned dictionary membership; a previously
    // remembered spelling cannot bypass the currently enabled school policy.
    const content = classroomFilter ? classroomContent(word, language) : null;
    if (content) return { status: content, word, length: word.length };
    if (!dictionary) return { status: "valid", word, length: word.length };
    // Listed common forms are eligible in either mode, even when a spelling
    // also appears in the proper-name list. Learned extra approvals are not
    // part of that shared vocabulary.
    const listedCommon = dictionary.hasListed?.(word) ?? dictionary.has(word);
    if (listedCommon) return { status: "valid", word, length: word.length };
    if (properNames?.hasListed?.(word) ?? properNames?.has(word)) {
      return allowProperNames
        ? { status: "valid", word, length: word.length, properName: true }
        : { status: "proper-name", word, length: word.length };
    }
    const modeDictionary = allowProperNames ? properNames : dictionary;
    if (modeDictionary?.has(word)) {
      return { status: "valid", word, length: word.length, accepted: true };
    }
    return { status: "dictionary", word, length: word.length };
  }

  /**
   * The longest dictionary words that can be formed from the tiles,
   * longest first, then alphabetically; at most `limit` words. An optional
   * `accept(word)` filter excludes words from the result.
   */
  function findLongestWords(letters, words, limit, accept, language = "el") {
    const max = typeof limit === "number" ? Math.max(0, Math.floor(limit)) : 10;
    if (!max) return [];
    const available = letterCounts(letters);
    const found = [];
    const counts = new Map();
    outer: for (const word of words) {
      if (word.length > letters.length || word.length < 2) continue;
      counts.clear();
      for (const ch of word) {
        const used = (counts.get(ch) || 0) + 1;
        if (used > (available.get(ch) || 0)) continue outer;
        counts.set(ch, used);
      }
      if (accept && !accept(word)) continue;
      found.push(word);
    }
    found.sort((a, b) => b.length - a.length || a.localeCompare(b, language === "en" ? "en" : "el"));
    return found.slice(0, max);
  }

  /** Suggest approved forms only; preserve the longest familiar example. */
  function createProjectorSuggestions(list, dictionary, { language = "el" } = {}) {
    const common = new Map();
    const explained = new Map();
    for (const word of list?.common || []) {
      const key = normalizeWord(word, language);
      if (!classroomContent(key, language) && dictionary.has(key)) common.set(key, Object.freeze({ word, length: key.length }));
    }
    for (const [word, explanation] of Object.entries(list?.explained || {})) {
      const key = normalizeWord(word, language);
      if (!classroomContent(key, language) && dictionary.has(key) && explanation && !common.has(key)) {
        explained.set(key, Object.freeze({ word, length: key.length, explanation }));
      }
    }
    // The Greek curated list explicitly identifies its extended practice
    // paradigms. Do not infer familiarity from the shape of an inflection or
    // claim corpus frequency. Other lists retain their usual ordering.
    const practice = new Set((language === "el" ? list?.verbPractice || [] : [])
      .map((word) => normalizeWord(word, language)).filter((key) => common.has(key)));
    const everyday = practice.size ? [...common.keys()].filter((key) => !practice.has(key)) : [];
    const byLength = (a, b) => b.length - a.length || a.localeCompare(b, "el");
    const rank = (key) => key.length - Number(practice.has(key));
    const byVariety = (a, b) => rank(b) - rank(a) ||
      Number(practice.has(a)) - Number(practice.has(b)) || byLength(a, b);

    return function suggest(tiles, limit = 5) {
      if (!Number.isInteger(limit) || limit < 1) return [];
      if (practice.size) {
        const eligible = findLongestWords(tiles, everyday, limit, undefined, language)
          .concat(findLongestWords(tiles, practice, limit, undefined, language)).sort(byLength);
        // Keep the first familiar word identical to pure length ordering. In
        // subsequent slots, prefer an ordinary/topic form to a practice form
        // at equal effective length (at most one letter of actual difference).
        const familiar = eligible.length
          ? [eligible[0], ...eligible.slice(1).sort(byVariety)].slice(0, limit)
          : [];
        const withExplanations = findLongestWords(tiles, explained.keys(), limit, undefined, language);
        // Reserve at most one slot on a full list, never the longest example.
        // An explained form may be longer, but must be no more than one
        // letter shorter than the displaced word.
        if (limit >= 3 && familiar.length === limit && withExplanations.length &&
            withExplanations[0].length >= familiar.at(-1).length - 1) familiar.pop();
        return familiar.map((key) => common.get(key)).concat(
          withExplanations.slice(0, limit - familiar.length).map((key) => explained.get(key)));
      }
      const familiar = findLongestWords(tiles, common.keys(), limit, undefined, language).map((key) => common.get(key));
      const remaining = limit - familiar.length;
      if (remaining === 0) return familiar;
      const withExplanations = findLongestWords(tiles, explained.keys(), remaining, undefined, language)
        .map((key) => explained.get(key));
      return familiar.concat(withExplanations);
    };
  }

  /** Points for a valid word of the given length. */
  function wordPoints(length, rules) {
    const r = Object.assign({}, DEFAULT_RULES, rules);
    if (length <= 0) return 0;
    return r.allLettersBonus && length === r.total ? length * 2 : length;
  }

  /**
   * Award a letters round. `results` holds one checkWord() result (or null for
   * no answer) per team. With scoring "own" every valid word scores its
   * points; with "longest" only the longest valid word scores (equal lengths
   * both score).
   */
  function awardLetters(results, rules) {
    const r = Object.assign({}, DEFAULT_RULES, rules);
    if (r.scoring === "own") {
      return results.map((res) => (res && res.status === "valid" ? wordPoints(res.length, r) : 0));
    }
    let best = 0;
    for (const res of results) {
      if (res && res.status === "valid" && res.length > best) best = res.length;
    }
    return results.map((res) =>
      res && res.status === "valid" && best > 0 && res.length === best
        ? wordPoints(res.length, rules)
        : 0
    );
  }

  return Object.freeze({
    DEFAULT_VOWEL_TILES,
    DEFAULT_CONSONANT_TILES,
    EN_VOWEL_TILES,
    EN_CONSONANT_TILES,
    LEGACY_EN_VOWEL_TILES,
    LEGACY_EN_CONSONANT_TILES,
    normalizeWord,
    classroomContent,
    DEFAULT_RULES,
    createBag,
    createLetterSource,
    allowedKinds,
    canForm,
    checkWord,
    findLongestWords,
    createProjectorSuggestions,
    wordPoints,
    awardLetters,
  });
});
