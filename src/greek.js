/*
 * Greek alphabet helpers: normalisation and vowel/consonant classification.
 *
 * Loaded as a classic script in the browser (so the game also works when the
 * page is opened directly from disk) and as a CommonJS module by the tests.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.LNG = root.LNG || {};
    root.LNG.greek = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const VOWELS = Object.freeze(["Α", "Ε", "Η", "Ι", "Ο", "Υ", "Ω"]);
  const CONSONANTS = Object.freeze([
    "Β", "Γ", "Δ", "Ζ", "Θ", "Κ", "Λ", "Μ", "Ν",
    "Ξ", "Π", "Ρ", "Σ", "Τ", "Φ", "Χ", "Ψ",
  ]);
  const ALPHABET = Object.freeze(VOWELS.concat(CONSONANTS));
  const ALPHABET_SET = new Set(ALPHABET);
  const VOWEL_SET = new Set(VOWELS);

  /**
   * Normalise Greek text for comparison: remove accents and diaeresis, map
   * final sigma to sigma, upper-case, and drop spaces and hyphens.
   * Returns a string of upper-case Greek letters (and any other characters the
   * input contained, so callers can reject them).
   */
  function normalize(text) {
    if (typeof text !== "string") return "";
    return text
      .normalize("NFD")
      .replace(/[\u0300-\u0344\u0346-\u036f]/g, "") // U+0345, iota subscript, is not an accent
      .replace(/[\s\-]+/g, "")
      .replace(/[α-ω]/g, (letter) => letter.toUpperCase())
      .normalize("NFC");
  }

  function isGreekWord(normalized) {
    if (!normalized) return false;
    for (const ch of normalized) {
      if (!ALPHABET_SET.has(ch)) return false;
    }
    return true;
  }

  function isVowel(letter) {
    return VOWEL_SET.has(letter);
  }

  function isConsonant(letter) {
    return ALPHABET_SET.has(letter) && !VOWEL_SET.has(letter);
  }

  return Object.freeze({
    VOWELS,
    CONSONANTS,
    ALPHABET,
    normalize,
    isGreekWord,
    isVowel,
    isConsonant,
  });
});
