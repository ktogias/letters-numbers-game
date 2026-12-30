/*
 * Random number sources. The game uses Math.random by default; tests use the
 * seeded generator so that draws and targets are reproducible.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.LNG = root.LNG || {};
    root.LNG.random = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /** Deterministic PRNG (mulberry32). Returns a function yielding [0, 1). */
  function seeded(seed) {
    let state = seed >>> 0;
    return function next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function system() {
    return Math.random();
  }

  /** Integer in [min, max] inclusive. */
  function integer(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  function pick(rng, items) {
    return items[Math.floor(rng() * items.length)];
  }

  function shuffle(rng, items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  return Object.freeze({ seeded, system, integer, pick, shuffle });
});
