"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const numbers = require("../../src/numbers.js");
const random = require("../../src/random.js");

test("solver solutions are accepted by the answer checker (40 seeded rounds)", () => {
  const rng = random.seeded(2026);
  for (let i = 0; i < 40; i += 1) {
    const round = numbers.createRound(i % 5, {}, rng);
    const written = round.solution.steps.map(numbers.stepText).join("\n");
    const checked = numbers.checkCalculation(written, round.numbers);
    assert.equal(checked.ok, true, `${round.numbers} → ${round.target}: ${written}`);
    assert.equal(checked.value, round.target);
  }
});

test("easy targets (at most two operations) exist for every large-number choice", () => {
  const rng = random.seeded(99);
  for (let large = 0; large <= 4; large += 1) {
    for (let i = 0; i < 5; i += 1) {
      const round = numbers.createRound(large, { targetMin: 101, targetMax: 500, maxOperations: 2 }, rng);
      assert.ok(round.solution.operations <= 2);
      assert.ok(round.target >= 101 && round.target <= 500);
    }
  }
});

test("a full analysis of six numbers stays fast enough for a live show", () => {
  const started = Date.now();
  numbers.analyze([100, 75, 50, 25, 10, 9]);
  const elapsed = Date.now() - started;
  assert.ok(elapsed < 3000, `analysis took ${elapsed} ms`);
});
