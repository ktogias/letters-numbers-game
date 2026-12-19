/*
 * Letters round: drawing vowels and consonants, checking a declared word and
 * finding the longest possible words.
 */
(function (root, factory) {
  const isNode = typeof module === "object" && module.exports;
  const deps = isNode
    ? { greek: require("./greek.js"), random: require("./random.js") }
    : { greek: root.LNG.greek, random: root.LNG.random };
  const api = factory(deps.greek, deps.random);
  if (isNode) {
    module.exports = api;
  } else {
    root.LNG.letters = api;
  }
})(typeof self !== "undefined" ? self : this, function (greek, random) {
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
    const vowels = createBag(opts.vowelTiles || DEFAULT_VOWEL_TILES, rng, picked);
    const consonants = createBag(
      opts.consonantTiles || DEFAULT_CONSONANT_TILES,
      rng,
      picked
    );
    return {
      drawVowel: () => vowels.draw(),
      drawConsonant: () => consonants.draw(),
    };
  }

  function countKinds(picked) {
    let vowels = 0;
    for (const letter of picked) if (greek.isVowel(letter)) vowels += 1;
    return { vowels, consonants: picked.length - vowels };
  }

  /**
   * Whether the next tile may be a vowel / consonant without making the
   * minimum vowel or consonant count impossible to reach.
   */
  function allowedKinds(picked, rules) {
    const r = Object.assign({}, DEFAULT_RULES, rules);
    const { vowels, consonants } = countKinds(picked);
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
   * "valid", "empty", "not-greek", "letters" (uses unavailable tiles) or
   * "dictionary" (not found in the dictionary).
   */
  function checkWord(input, letters, dictionary) {
    const word = greek.normalize(input);
    if (!word) return { status: "empty", word, length: 0 };
    if (!greek.isGreekWord(word)) {
      return { status: "not-greek", word, length: word.length };
    }
    if (!canForm(word, letters)) {
      return { status: "letters", word, length: word.length };
    }
    if (dictionary && !dictionary.has(word)) {
      return { status: "dictionary", word, length: word.length };
    }
    return { status: "valid", word, length: word.length };
  }

  /**
   * The longest dictionary words that can be formed from the tiles,
   * longest first, then alphabetically; at most `limit` words. An optional
   * `accept(word)` filter excludes words from the result.
   */
  function findLongestWords(letters, words, limit, accept) {
    const max = typeof limit === "number" ? limit : 10;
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
    found.sort((a, b) => b.length - a.length || a.localeCompare(b, "el"));
    return found.slice(0, max);
  }

  /** Suggest approved forms only, ordering each group by length. */
  function createProjectorSuggestions(list, dictionary) {
    const common = new Map();
    const explained = new Map();
    for (const word of list?.common || []) {
      const key = greek.normalize(word);
      if (dictionary.has(key)) common.set(key, Object.freeze({ word, length: key.length }));
    }
    for (const [word, explanation] of Object.entries(list?.explained || {})) {
      const key = greek.normalize(word);
      if (dictionary.has(key) && explanation && !common.has(key)) {
        explained.set(key, Object.freeze({ word, length: key.length, explanation }));
      }
    }
    return function suggest(tiles, limit = 5) {
      if (!Number.isInteger(limit) || limit < 1) return [];
      const familiar = findLongestWords(tiles, common.keys(), limit).map((key) => common.get(key));
      const remaining = limit - familiar.length;
      if (remaining === 0) return familiar;
      const withExplanations = findLongestWords(tiles, explained.keys(), remaining)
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
