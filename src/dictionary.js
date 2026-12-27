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

  // Explicit local assets: the school ZIP contains every entry even though
  // index.html does not load them eagerly. Classic scripts work from file://.
  const LANGUAGE_ASSETS = Object.freeze({
    el: Object.freeze([
      ["data/words-el.js", "wordsEl"],
      ["data/proper-names-el.js", "properNamesEl"],
      ["data/projector-words-el.js", "projectorWordsEl"],
    ].map(Object.freeze)),
    en: Object.freeze([
      ["data/words-en.js", "wordsEn"],
      ["data/proper-names-en.js", "properNamesEn"],
      ["data/projector-words-en.js", "projectorWordsEn"],
    ].map(Object.freeze)),
  });

  function validAsset(index, value) {
    return index < 2 ? typeof value === "string" && value.trim().length > 0
      : value && Array.isArray(value.common) && value.explained &&
        typeof value.explained === "object" && !Array.isArray(value.explained);
  }

  /** Cache one completed or in-flight load per language; failures require retry.
   * Raw globals may already be available (e.g. after a partial load). A language
   * becomes usable only when every required asset is valid and initialization
   * completes. The returned pending Promise always settles with a record, so a
   * failed script never creates an unhandled rejection.
   */
  function createLanguageLoader(source, requestScript, initialize) {
    const records = new Map();
    function load(language, retry = false) {
      if (!Object.hasOwn(LANGUAGE_ASSETS, language)) throw new Error("Unsupported dictionary language");
      const previous = records.get(language);
      if (previous && !(retry && previous.status === "error")) return previous;
      const record = { status: "loading", value: null, promise: null };
      records.set(language, record);
      const assets = LANGUAGE_ASSETS[language];
      const missing = () => assets.filter(([, key], i) => !validAsset(i, source[key]));
      function complete() {
        try {
          if (missing().length) throw new Error("Dictionary asset missing or invalid");
          record.value = initialize(language, ...assets.map(([, key]) => source[key]));
          record.status = "ready";
        } catch {
          record.status = "error";
        }
        return record;
      }
      const paths = missing();
      if (!paths.length) {
        complete();
        record.promise = Promise.resolve(record);
      } else {
        // Wait for every sibling script to settle before retrying. Otherwise a
        // still-running script from the previous load could publish late.
        record.promise = Promise.allSettled(paths.map(([path]) =>
          Promise.resolve().then(() => requestScript(path))))
          .then((results) => {
            if (results.some((result) => result.status === "rejected")) {
              record.status = "error";
              return record;
            }
            return complete();
          });
      }
      return record;
    }
    return Object.freeze({ load, get: (language) => records.get(language) });
  }

  function loadClassicScript(document, path) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = path;
      let settled = false;
      const finish = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        script.onload = script.onerror = null;
        script.remove();
        if (error) reject(error);
        else resolve();
      };
      // A stalled hosted script should leave a retryable failure, rather than
      // block the next letters round indefinitely.
      const timeout = setTimeout(() => finish(new Error("Timed out loading " + path)), 15000);
      script.onload = () => finish();
      script.onerror = () => finish(new Error("Cannot load " + path));
      try {
        document.head.appendChild(script);
      } catch (error) {
        finish(error);
      }
    });
  }

  return Object.freeze({ createDictionary, createLanguageLoader, loadClassicScript, LANGUAGE_ASSETS });
});
