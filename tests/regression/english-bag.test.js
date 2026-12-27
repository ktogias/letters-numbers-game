"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../../src/letters.js");

test("English calibrated tile weights are closer to letter-occurrence frequencies across bundled dictionary forms", () => {
  const count = Object.fromEntries([... "ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(letter=>[letter,0]));
  const words = require("../../data/words-en.js").split("\n");
  for (const word of words) for (const letter of word) count[letter] += 1;
  const variation = bag => {
    const letters = Object.keys(bag);
    const total = letters.reduce((s,c)=>s+count[c],0);
    const tiles = letters.reduce((s,c)=>s+bag[c],0);
    return letters.reduce((s,c)=>s+Math.abs(count[c]/total - bag[c]/tiles),0)/2;
  };
  assert.ok(variation(L.EN_VOWEL_TILES) < variation(L.LEGACY_EN_VOWEL_TILES));
  assert.ok(variation(L.EN_CONSONANT_TILES) < variation(L.LEGACY_EN_CONSONANT_TILES));
});
