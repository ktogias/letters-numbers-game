/*
 * Word dictionary built from the generated word list (data/words-el.js).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.LNG = root.LNG || {};
    root.LNG.dictionary = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /**
   * @param {string} text newline-separated, already normalised words
   * @param {string[]} [extraWords] presenter-accepted words, normalised
   */
  function createDictionary(text, extraWords) {
    const words = text ? text.split("\n").filter(Boolean) : [];
    const set = new Set(words);
    const extra = new Set(Array.from(extraWords || []).filter((word) => !set.has(word)));
    return {
      words,
      get size() {
        return set.size + extra.size;
      },
      has(word) {
        return set.has(word) || extra.has(word);
      },
      hasListed(word) {
        return set.has(word);
      },
      accept(word) {
        if (word && !set.has(word)) extra.add(word);
      },
      reject(word) {
        extra.delete(word);
      },
      get accepted() {
        return Array.from(extra);
      },
    };
  }

  return Object.freeze({ createDictionary });
});
