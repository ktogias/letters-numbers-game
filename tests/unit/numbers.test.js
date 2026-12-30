"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const numbers = require("../../src/numbers.js");
const random = require("../../src/random.js");

/** Replay solver steps and check that they are legal and reach `value`. */
function assertLegalSteps(drawn, steps, value) {
  const pool = drawn.slice();
  let last = null;
  for (const s of steps) {
    for (const operand of [s.a, s.b]) {
      const idx = pool.indexOf(operand);
      assert.ok(idx >= 0, `operand ${operand} not available in ${pool}`);
      pool.splice(idx, 1);
    }
    let r;
    if (s.op === "+") r = s.a + s.b;
    else if (s.op === "-") r = s.a - s.b;
    else if (s.op === "*") r = s.a * s.b;
    else if (s.op === "/") r = s.a / s.b;
    else assert.fail(`unexpected solver operator ${s.op}`);
    assert.equal(r, s.result);
    assert.ok(Number.isInteger(r) && r > 0, `illegal intermediate ${r}`);
    pool.push(r);
    last = r;
  }
  assert.equal(last === null ? drawn.find((n) => n === value) : last, value);
}

test("drawNumbers takes the requested count of large numbers", () => {
  const rng = random.seeded(3);
  for (let large = 0; large <= 4; large += 1) {
    const drawn = numbers.drawNumbers(large, rng);
    assert.equal(drawn.length, 6);
    assert.equal(drawn.filter((n) => numbers.LARGE.includes(n)).length, large);
  }
});

test("rounds can use five numbers for younger pupils", () => {
  const round = numbers.createRound(1, { count: 5, targetMin: 11, targetMax: 100, maxOperations: 2 }, random.seeded(8));
  assert.equal(round.numbers.length, 5);
  assert.ok(round.target >= 11 && round.target <= 100);
  assert.ok(round.solution.operations <= 2);
  assertLegalSteps(round.numbers, round.solution.steps, round.target);
});

test("solve finds an exact solution with legal steps", () => {
  const drawn = [100, 75, 50, 25, 6, 3];
  const best = numbers.solve(drawn, 952);
  assert.equal(best.distance, 0);
  assertLegalSteps(drawn, best.steps, 952);
});

test("solve prefers the solution with fewer operations", () => {
  const best = numbers.solve([100, 75, 50, 25, 6, 3], 175);
  assert.equal(best.operations, 1); // 100 + 75
});

test("among equally short solutions, solve prefers smaller intermediate results", () => {
  // 117 = 100 + 9 + 8 (peak 117) is better for children than 1000 ÷ 8 − 8.
  const best = numbers.solve([100, 10, 9, 8, 8, 1], 117);
  assert.equal(best.distance, 0);
  assert.equal(best.operations, 2);
  assert.ok(Math.max(...best.steps.map((s) => s.result)) <= 117, JSON.stringify(best.steps));
});

test("solve returns the closest value when the target is unreachable", () => {
  const drawn = [1, 1, 2, 2, 3, 3];
  const best = numbers.solve(drawn, 999);
  assert.equal(best.value, 81);
  assert.equal(best.distance, 918);
  assertLegalSteps(drawn, best.steps, best.value);
});

test("createRound always offers a target that can be reached exactly", () => {
  const rng = random.seeded(11);
  for (let i = 0; i < 5; i += 1) {
    const round = numbers.createRound(i % 5, { targetMin: 101, targetMax: 999 }, rng);
    assert.ok(round.target >= 101 && round.target <= 999);
    assert.equal(round.solution.distance, 0);
    assertLegalSteps(round.numbers, round.solution.steps, round.target);
  }
});

test("chooseTarget honours a maximum number of operations", () => {
  const drawn = [100, 25, 8, 6, 4, 2];
  const analysis = numbers.analyze(drawn);
  const target = numbers.chooseTarget(drawn, { targetMin: 101, targetMax: 300, maxOperations: 2 }, random.seeded(5), analysis);
  assert.ok(target >= 101 && target <= 300);
  assert.ok(analysis.get(target).operations <= 2);
});

test("checkCalculation accepts one expression with precedence and parentheses", () => {
  const drawn = [75, 25, 3, 7, 1, 2];
  const res = numbers.checkCalculation("(75 + 25) × 3 − 7", drawn);
  assert.deepEqual([res.ok, res.value], [true, 293]);
  assert.equal(numbers.checkCalculation("75 + 25 × 3", drawn).value, 150);
  assert.equal(numbers.checkCalculation("[75 - 25] : 2", drawn).value, 25);
  assert.equal(numbers.checkCalculation("7 x 3", drawn).value, 21);
});

test("checkCalculation accepts written steps that reuse earlier results", () => {
  const drawn = [75, 25, 3, 7, 1, 2];
  const res = numbers.checkCalculation("75 + 25 = 100\n100 × 3 = 300\n300 - 7 = 293", drawn);
  assert.deepEqual([res.ok, res.value, res.steps.length], [true, 293, 3]);
});

test("checkCalculation rejects illegal calculations with a reason", () => {
  const drawn = [75, 25, 3, 7, 1, 2];
  const cases = [
    ["75 + 75", "unavailable"],
    ["50 + 25", "unavailable"],
    ["7 ÷ 2", "fraction"],
    ["3 - 7", "non-positive"],
    ["7 - 7", "unavailable"],
    ["75 + 25 = 99", "arithmetic"],
    ["75 + 25 =", "syntax"],
    ["75 + 25 = 50 + 50", "syntax"],
    ["75 + 25 = 100, 100 × 3 =", "syntax"],
    ["75 +", "syntax"],
    ["(75 + 25", "syntax"],
    ["[75 + 25)", "syntax"],
    ["75 # 2", "syntax"],
    ["", "empty"],
    ["=", "syntax"],
    ["= \n ;,", "syntax"],
  ];
  for (const [text, code] of cases) {
    const res = numbers.checkCalculation(text, drawn);
    assert.equal(res.ok, false, text);
    assert.equal(res.code, code, text);
    assert.ok(res.message.length > 0);
  }
});

test("a step result cannot be used twice", () => {
  const res = numbers.checkCalculation("3 + 7 = 10, 10 + 10 = 20", [3, 7, 1, 2, 25, 75]);
  assert.equal(res.ok, false);
  assert.equal(res.code, "unavailable");
});

test("classic numbers scoring: only the closest valid answer scores", () => {
  const ok = (value) => ({ ok: true, value });
  const closest = { scoring: "closest" };
  assert.deepEqual(numbers.awardNumbers([ok(500), ok(497)], 500, closest), [10, 0]);
  assert.deepEqual(numbers.awardNumbers([ok(504), ok(496)], 500, closest), [7, 7]);
  assert.deepEqual(numbers.awardNumbers([ok(509), ok(480)], 500, closest), [5, 0]);
  assert.deepEqual(numbers.awardNumbers([ok(520), ok(530)], 500, closest), [0, 0]);
  assert.deepEqual(numbers.awardNumbers([{ ok: false }, ok(530)], 500, closest), [0, 0]);
  assert.deepEqual(numbers.awardNumbers([{ ok: false }, ok(503)], 500, closest), [0, 7]);
});

test("default numbers scoring: every valid answer scores by its distance", () => {
  const ok = (value) => ({ ok: true, value });
  assert.deepEqual(numbers.awardNumbers([ok(500), ok(497)], 500), [10, 7]);
  assert.deepEqual(numbers.awardNumbers([ok(509), ok(520)], 500), [5, 0]);
  assert.deepEqual(numbers.awardNumbers([{ ok: false }, null], 500), [0, 0]);
});

test("a tiebreak awards one point for the uniquely closest valid answer", () => {
  const ok = (value) => ({ ok: true, value });
  const rules = { scoring: "tiebreak" };
  assert.deepEqual(numbers.awardNumbers([ok(502), ok(505)], 500, rules), [1, 0]);
  assert.deepEqual(numbers.awardNumbers([ok(520), ok(483)], 500, rules), [0, 1]);
  assert.deepEqual(numbers.awardNumbers([null, ok(530)], 500, rules), [0, 1]);
  assert.deepEqual(numbers.awardNumbers([ok(496), ok(504)], 500, rules), [0, 0]);
  assert.deepEqual(numbers.awardNumbers([{ ok: false }, null], 500, rules), [0, 0]);
});

test("calculation failure evidence can be displayed in either UI language", () => {
  const el = numbers.checkCalculation("7 / 3", [7, 3]);
  const en = numbers.checkCalculation("7 / 3", [7, 3], "en");
  assert.equal(en.code, "fraction");
  assert.equal(en.message, en.messageEn);
  assert.equal(el.message, en.messageEl);
  assert.match(en.message, /whole number/);
  assert.deepEqual(numbers.checkCalculation("7 + 3", [7, 3], "en"), numbers.checkCalculation("7 + 3", [7, 3]));
});

test("zero and numbers beyond the arithmetic limit get clear bilingual error messages", () => {
  const max = Number.MAX_SAFE_INTEGER;
  for (const [source, tiles] of [["0", [1, 2]], ["9007199254740993", [1, 2]], [`${max}+1`, [max, 1]]]) {
    for (const language of ["el", "en"]) {
      const result = numbers.checkCalculation(source, tiles, language);
      assert.equal(result.ok, false, source);
      assert.equal(result.code, "unsafe-integer", source);
      assert.match(result.messageEl, /μεγαλύτεροι από το μηδέν.*όχι υπερβολικά μεγάλοι/);
      assert.match(result.messageEn, /whole numbers greater than zero.*not too large/);
      assert.equal(result.message, language === "en" ? result.messageEn : result.messageEl);
    }
  }
  assert.equal(numbers.checkCalculation(`${max}`, [max]).value, max);
});

test("overlong, over-nested and over-tokenized calculations return localized errors, not exceptions", () => {
  const tiles = [1, 2, 3, 4, 5, 6];
  for (const language of ["el", "en"]) {
    for (const source of [
      "(".repeat(20000) + "1" + ")".repeat(20000),
      "(".repeat(33) + "1" + ")".repeat(33),
      "1+".repeat(70) + "1",
      ("1=1\n").repeat(33),
    ]) {
      const result = numbers.checkCalculation(source, tiles, language);
      assert.equal(result.ok, false);
      assert.equal(result.code, "too-complex");
      assert.ok(result.messageEl && result.messageEn);
      assert.equal(result.message, language === "en" ? result.messageEn : result.messageEl);
    }
    assert.equal(numbers.checkCalculation("(1+2)*3", tiles, language).value, 9);
  }
});

test("a drawn number is never the target, so every target needs a calculation", () => {
  const rules = { targetMin: 11, targetMax: 100, maxOperations: 2 };
  for (let seed = 0; seed < 40; seed += 1) {
    const round = numbers.createRound(4, { ...rules, count: 5 }, random.seeded(seed));
    assert.ok(!round.numbers.includes(round.target));
    assert.ok(round.solution.operations >= 1);
  }
  assert.equal(numbers.chooseTarget([25, 50], { targetMin: 50, targetMax: 50, maxOperations: 1 }), null);
});

test("a lone drawn number is a legal answer, with or without a restated result", () => {
  for (const text of ["25", "25 = 25"]) assert.equal(numbers.checkCalculation(text, [25, 3]).value, 25);
});

test("large choices respect the preset cap and filter provably impossible target ranges", () => {
  assert.deepEqual(numbers.allowedLargeCounts({ count: 5, maxLargeNumbers: 2, targetMin: 11, targetMax: 100, maxOperations: 2 }), [0,1,2]);
  assert.deepEqual(numbers.allowedLargeCounts({ count: 4, maxLargeNumbers: 0, targetMin: 998, targetMax: 999, maxOperations: 1 }), []);
  assert.deepEqual(numbers.allowedLargeCounts({ count: 4, maxLargeNumbers: 4, targetMin: 998, targetMax: 999, maxOperations: 1 }), []);
  assert.deepEqual(numbers.allowedLargeCounts({ count: 4, maxLargeNumbers: 4, targetMin: 500, targetMax: 501, maxOperations: 1 }), [1,2,3]);
  assert.throws(() => numbers.createRound(4, {count:5,maxLargeNumbers:2,targetMin:11,targetMax:100,maxOperations:2}, random.seeded(1)), /στόχος/);
  const old = numbers.createRound(4,{count:5,targetMin:11,targetMax:100,maxOperations:2},random.seeded(1));
  assert.equal(old.numbers.filter(v => v >= 25).length,4);
});

test("integer arithmetic fails closed for unsafe literals, operands and intermediate results", () => {
  const max = Number.MAX_SAFE_INTEGER;
  for (const [text, tiles] of [
    [`${max}*${max}`, [max,max]],
    ["9007199254740993", [9007199254740992]],
    [`${max}+1`, [max,1]],
    [`1+1=9007199254740993`, [1,1]],
    ["0", [0]],
  ]) {
    assert.equal(numbers.checkCalculation(text,tiles).ok,false,text);
  }
});
